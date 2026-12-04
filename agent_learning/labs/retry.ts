import { liveModel } from '../src/models/live.ts';
import { demoModel } from '../src/models/demo.ts';
import { runTurn } from '../src/graph.ts';
import { openMemory } from '../src/memory.ts';
import type { Message, Model } from '../src/types.ts';

async function probeHTTP(first: number, persistent: boolean) {
  let sent = 0;
  // 模拟服务只决定每次发回什么状态。429 场景第二次会回 200，持续 429 每次都回 429，是否重发由 liveModel 决定。
  const transport: typeof fetch = async () => {
    const status = ++sent === 1 || persistent ? first : 200;
    console.log(`第 ${sent} 次发送同一个模型请求 → HTTP ${status}`);
    if (status !== 200) return new Response(null, { status, headers: { 'Retry-After': '0' } });
    return Response.json({ choices: [{ message: { role: 'assistant', content: '收到示例回执' } }] });
  };
  const model = liveModel({ MODEL_BASE_URL: 'http://127.0.0.1/v1', MODEL_NAME: 'fixture', MODEL_API_KEY: 'fixture' }, transport);
  console.log('离线 HTTP 回执模拟 · 问题固定为「请确认收到」。使用网页真实模型适配器的重试规则。');
  try {
    const reply = await model.next([{ role: 'user', content: '请确认收到' }], []);
    console.log('结果', reply.content);
  } catch (error) {
    console.log('结果　停止本次模型请求。', error instanceof Error ? error.message : '请求失败');
  }
  console.log(`模型决策 1 次；模拟 HTTP 请求 ${sent} 次；工具执行 0 次。`);
}

async function probeTurn(rewrite: boolean) {
  const base = demoModel();
  // 只改第一份发布草稿。校验指出引用无效后，脚本从已收到的工具消息取回真实编号。
  const model: Model = rewrite ? { async next(messages, tools) {
    const last = messages.at(-1)!;
    if (last.role === 'tool' && JSON.parse(last.content).kind === 'total') {
      return { role: 'assistant', content: JSON.stringify({ replyTo: 'missing' }) };
    }
    if (last.role === 'user' && last.content.startsWith('发布校验反馈')) {
      const receipt = messages.findLast((m): m is Extract<Message, {role: 'tool'}> => m.role === 'tool');
      return { role: 'assistant', content: JSON.stringify({ replyTo: JSON.parse(receipt!.content).ref }) };
    }
    return base.next(messages, tools);
  } } : base;
  // 下半组实验执行完整的一轮对话，使用临时 SQLite 和离线模型。读输出时可数一数“工具”和“发布”各出现几次。
  const memory = openMemory(':memory:');
  try {
    const turn = await runTurn({ model, memory }, 'learner', '我的全部钱包有多少钱？', rewrite ? 'normal' : 'bank_timeout');
    console.log('离线脚本 · 模拟账本');
    for (const step of turn.trace) {
      if (step.node === 'tools') {
        const { result } = step.detail as { result: { ref: string; missing?: unknown[] } };
        console.log(`工具　${step.title} → ${result.ref}`, result.missing?.length ? JSON.stringify(result.missing) : '');
      } else if (step.node === 'publish') {
        const { draft, feedback } = step.detail as { draft: string; feedback?: string };
        console.log(`${step.title}　${draft}`, feedback ?? '');
      }
    }
    console.log('回答', turn.answer);
    console.log(`模型决策 ${turn.steps} 次；模型 HTTP 请求 0 次；工具执行 ${turn.trace.filter(s => s.node === 'tools').length} 次。`);
  } finally { memory.close(); }
}

const scenario = process.argv[2] ?? '429';
switch (scenario) {
  case '429': case '401': await probeHTTP(Number(scenario), false); break;
  case '持续429': await probeHTTP(429, true); break;
  case '改写': case '银行卡超时': await probeTurn(scenario === '改写'); break;
  default: console.error('请选择 429、401、持续429、改写 或 银行卡超时。'); process.exitCode = 1;
}
