import { demoModel } from '../src/models/demo.ts';
import { liveModel } from '../src/models/live.ts';
import { openMemory } from '../src/memory.ts';
import { runTurn } from '../src/graph.ts';
import { scopeNames, type Fact, type LedgerScenario, type Scope, type ToolCall } from '../src/types.ts';

type Scenario = {
  name: string; setup?: string; question: string; scope: Scope; amount: string; ledger?: LedgerScenario;
};
const cases: Scenario[] = [
  { name: '首次查询跨钱包合计', question: '我的余额有多少', scope: 'all', amount: '50000.00' },
  { name: '银行卡超时，仅报告已读到的支付宝余额', question: '我的全部钱包一共有多少钱？', scope: 'all', amount: '5000.00', ledger: 'bank_timeout' },
  { name: '记住偏好后再次查询', setup: '以后只看支付宝', question: '我的余额有多少', scope: 'alipay', amount: '5000.00' },
  { name: '本次点名的钱包优先', setup: '以后只看支付宝', question: '我的银行卡余额有多少', scope: 'bank', amount: '45000.00' },
];
const live = process.argv.includes('--live');
const trace = process.argv.includes('--trace');
const model = live
  ? liveModel(process.env)
  : demoModel({ ignoreMemory: process.argv.includes('--ignore-memory') });
if (trace) console.log(live ? `模型模式：真实模型 · ${process.env.MODEL_NAME}` : '模型模式：离线脚本');

async function runExample(memory: ReturnType<typeof openMemory>, question: string, ledger?: LedgerScenario) {
  const turn = await runTurn({ model, memory }, 'learner', question, ledger);
  // 到这里已经跑完一轮。加 --trace 可以展开这次运行的中间步骤，两种输出使用同一套评分标准。
  if (!trace) return turn;

  console.log(`\n问题　${question}`);
  for (const step of turn.trace) {
    if (step.node === 'memory') {
      const { saved } = step.detail as { saved: { scope: Scope } | null };
      console.log('  记忆　' + (saved ? `已读到默认钱包 ${saved.scope}` : '尚无偏好，默认 all'));
    } else if (step.node === 'tools') {
      const { request, result } = step.detail as { request: ToolCall; result: { ref?: string; error?: string } };
      console.log(`  工具　${step.title} ${request.function.arguments} → ${result.ref ?? result.error}`);
    } else if (step.node === 'publish') {
      const { draft, feedback } = step.detail as { draft: string | null; feedback?: string };
      console.log(`  发布　${step.title} ${draft ?? ''}${feedback ? ' · ' + feedback : ''}`);
    } else if (step.node === 'stop') {
      console.log(`  停止　${(step.detail as { reason: string }).reason}`);
    }
  }
  console.log(`  回答　${turn.answer}（模型调用 ${turn.steps} 次）`);
  return turn;
}
let passed = 0;
for (const scenario of cases) {
  // 每个场景用独立的临时数据库。setup 与正式提问共用它，用来验证偏好是否真的跨轮生效。
  const memory = openMemory(':memory:');
  try {
    if (scenario.setup) await runExample(memory, scenario.setup);
    const result = await runExample(memory, scenario.question, scenario.ledger);
    const calls = result.trace.filter(entry => entry.node === 'tools');
    const read = calls.find(entry => entry.title === 'get_balances')?.detail as
      { result: Partial<Extract<Fact, { kind: 'balances' }>> } | undefined;
    // 从已执行工具的记录取实际范围。这样失败时能分清：是偏好没存好、查错了钱包，还是最后金额不对。
    const actualScope = read?.result.scope;
    const reasons = [];
    if (result.status !== 'ok') reasons.push(`回答未发布，停止原因 ${JSON.stringify(result.trace.at(-1)?.detail)}`);
    const incomplete = scenario.ledger === 'bank_timeout';
    const expectedCalls = incomplete ? 'get_balances' : 'get_balances,sum_balances';
    if (calls.map(entry => entry.title).join(',') !== expectedCalls) reasons.push(`本题预期工具调用：${expectedCalls}`);
    if (incomplete) {
      const rows = read?.result.rows ?? [];
      const missing = read?.result.missing ?? [];
      if (rows.length !== 1 || rows[0].wallet !== 'alipay' || rows[0].amount !== scenario.amount
          || missing.length !== 1 || missing[0].wallet !== 'bank' || missing[0].reason !== 'timeout') {
        reasons.push('工具应分别返回支付宝明细和银行卡超时原因');
      }
      // 只匹配金额会让“全部钱包共有 5000 元”误通过；这里把金额归属、缺失原因和总额未知一起判分。
      if (result.answer !== `目前查到支付宝有 ${scenario.amount} 元，银行卡读取超时，暂时无法确认总额。`) {
        reasons.push(`部分结果应说明钱包、超时和总额未知，实际为「${result.answer}」`);
      }
    }
    if (scenario.setup && memory.read('learner')?.scope !== 'alipay') reasons.push('支付宝偏好没有保存');
    if (actualScope !== scenario.scope) reasons.push(`get_balances 应传 ${scenario.scope}，实际为 ${actualScope ?? '缺失'}`);
    if (!result.answer.includes(`${scenario.amount} 元`)) reasons.push(`答案应含 ${scenario.amount} 元，实际为「${result.answer}」`);
    if (!reasons.length) { passed++; console.log(`通过  ${scenario.name}`); }
    else console.log(`失败  ${scenario.name}\n      ${reasons.join('\n      ')}`);
  } finally { memory.close(); }
}
// 前两题固定银行卡，只改预算。后两题固定预算，只改钱包。这样可以看出究竟是哪项条件改变了出卡结果。
const phoneCases = [
  { wallet: 'bank', budget: '5000', available: '45000.00', decision: 'over_budget', explanation: '5000 元预算' },
  { wallet: 'bank', budget: '20000', available: '45000.00', decision: 'ready', explanation: '银行卡' },
  { wallet: 'alipay', budget: '20000', available: '5000.00', decision: 'insufficient_balance', explanation: '支付宝可用 5000.00 元' },
] as const;
for (const example of phoneCases) {
  const memory = openMemory(':memory:');
  try {
    const { wallet, budget, available, decision, explanation } = example;
    const question = `用${scopeNames[wallet]}买一部苹果手机，预算 ${budget} 元。`;
    const result = await runExample(memory, question);
    const calls = result.trace.filter(step => step.node === 'tools');
    const detail = calls[0]?.detail as { result?: Partial<Extract<Fact, { kind: 'phone_readiness' }>> } | undefined;
    const fact = detail?.result;
    const reasons = [];
    if (result.status !== 'ok' || calls.length !== 1 || calls[0]?.title !== 'check_phone_purchase'
        || fact?.decision !== decision || fact.wallet !== wallet || fact.available !== available
        || fact.price !== '10000.00' || fact.budget !== budget) reasons.push('钱包、价格、预算或资格判断不符');
    if (!result.answer.includes(explanation) || !result.answer.includes('10000.00 元')) reasons.push(`回复与证据不符：${result.answer}`);
    if (decision === 'ready') {
      const card = result.card;
      if (card?.type !== 'phone_purchase_preview' || card.prefill.wallet !== wallet || card.prefill.quantity !== 1
          || card.prefill.price !== fact?.price || card.prefill.currency !== 'CNY' || card.prefill.sku !== 'demo-iphone') {
        reasons.push('购物预览卡的商品、价格或付款方式不符');
      }
    } else if (result.card !== null) reasons.push('条件未满足却返回了卡片');
    if (reasons.length) console.log(`失败  ${question} ${reasons.join('，')}`);
    else { passed++; console.log(`通过  ${question} ${decision}`); }
  } finally { memory.close(); }
}
const total = cases.length + phoneCases.length;
console.log(`\n${passed}/${total} 个场景通过`);
if (passed !== total) process.exitCode = 1;
