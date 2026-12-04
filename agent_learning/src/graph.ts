import type { Memory } from './memory.ts';
import { initialMessages } from './prompt.ts';
import { toolSpecs } from './tools.ts';
import { discoverSpecTool } from './spec-client.ts';
import { maxModelSteps, publishReply, returnToolResults } from './harness.ts';
import type { Assistant, Fact, LedgerScenario, Message, Model, TurnResult, Trace } from './types.ts';

/**
 * 一次提问对应一次 runTurn。读 switch 时可以跟着“iPhone 17 用什么芯片？”走一遍：
 * memory 取默认钱包 → model 提出查规格 → tools 收回原文 → model 提交引用 → publish 发布答案。
 * 在网页右侧展开 model 或 tools 节点，再找到这里的同名 case，可以对照当时的输入和回执。
 */
export async function runTurn(
  deps: { model: Model; memory: Memory }, userId: string, question: string, scenario: LedgerScenario = 'normal',
): Promise<TurnResult> {
  // 每次提问都会新建这三样东西：trace 给页面回放，facts 保存可引用的工具结果，messages 作为模型输入。
  const trace: Trace[] = [];
  const facts = new Map<string, Fact>();
  const ctx = { userId, question, facts, memory: deps.memory, scenario };
  let messages: Message[] = [];
  let reply: Assistant = { role: 'assistant', content: null };
  let node: 'memory' | 'model' | 'tools' | 'publish' = 'memory';
  // steps 统计进入模型节点的次数。retried 单独记发布草稿是否已改写过，两者每轮都从头计。
  let steps = 0;
  let retried = false;

  // node 是当前状态。只有这里决定下一站；每次回到 model 都带上已经追加的消息。
  try {
    // 把规格服务实际公布的参数说明放进本轮菜单。发现失败时，余额和购物工具仍可独立使用。
    const spec = await discoverSpecTool().catch(() => undefined);
    const availableTools = spec ? [...toolSpecs, spec] : toolSpecs;
    if (!spec) trace.push({ node: 'discovery', title: '规格服务未连接，本轮仅提供钱包工具' });
    while (true) {
      switch (node) {
        case 'memory': {
          const saved = deps.memory.read(userId);
          messages = initialMessages(question, saved);
          // 留下进入模型前的消息快照，回看这一节点时不会提前看到后续的工具结果。
          trace.push({ node, title: '读取默认钱包', detail: { saved, messages: [...messages] } });
          node = 'model';
          break;
        }
        case 'model': {
          if (steps >= maxModelSteps) throw new Error('达到模型调用上限');
          steps++;
          // 首次调用带上规则、默认钱包和问题。查完账再走到这里时，messages 还带着刚才的工具请求和结果。
          reply = await deps.model.next(messages, availableTools);
          trace.push({ node, title: `第 ${steps} 次模型决策`, detail: {
            output: reply, input: { messages: [...messages], tools: availableTools },
          } });
          // 先保留模型原话（包括 tool_calls），下一次调用才能把每个工具结果与对应的请求配对。
          messages.push(reply);
          node = reply.tool_calls?.length ? 'tools' : 'publish';
          break;
        }
        case 'tools': {
          await returnToolResults(reply, ctx, messages, trace, !!spec);
          // returnToolResults 已经把 role 为 tool 的消息追加进数组。while 的下一圈会用更新后的数组再次调用模型。
          node = 'model';
          break;
        }
        case 'publish': {
          try {
            const published = publishReply(reply.content, facts);
            trace.push({ node, title: '回复通过校验', detail: { draft: reply.content, ...published } });
            trace.push({ node: 'done', title: '返回给客户' });
            return { status: 'ok', ...published, steps, trace };
          } catch (error) {
            const feedback = error instanceof Error ? error.message : '引用无效';
            trace.push({ node, title: '回复被拒', detail: { draft: reply.content, feedback } });
            if (retried) throw new Error('改写后仍未通过校验');
            retried = true;
            // 这条消息是运行框架给模型的改写反馈，role 沿用 user。客户无需在页面上再发一条消息。
            messages.push({ role: 'user', content: `发布校验反馈：${feedback}` });
            node = 'model';
            break;
          }
        }
      }
    }
  } catch (error) {
    const reason = error instanceof Error ? error.message : '执行失败';
    trace.push({ node: 'stop', title: '本轮停止', detail: { reason } });
    return { status: 'stopped', answer: '本轮未能生成可发布的回答。请查看执行记录。', card: null, steps, trace };
  }
}
