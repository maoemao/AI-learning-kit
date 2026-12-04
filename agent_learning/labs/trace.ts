import { runTurn } from '../src/graph.ts';
import { openMemory } from '../src/memory.ts';
import { demoModel } from '../src/models/demo.ts';
import type { Preference, ToolCall } from '../src/types.ts';

const questions = new Map([
  ['我的余额有多少', { scope: 'alipay', amount: '5000.00', wallet: '支付宝' }],
  ['我的银行卡余额有多少', { scope: 'bank', amount: '45000.00', wallet: '银行卡' }],
  ['我的全部钱包有多少钱', { scope: 'all', amount: '50000.00', wallet: '全部钱包' }],
]);

async function observe(question: string, ignoreMemory: boolean) {
  // 每版各用一个临时库。在一版实验内，两轮共享这份库，第一轮保存偏好，第二轮才能测出模型有没有用上它。
  const memory = openMemory(':memory:');
  const deps = { memory, model: demoModel({ ignoreMemory }) };
  try {
    const setup = await runTurn(deps, 'learner', '以后只看支付宝');
    if (setup.status !== 'ok') throw Error('准备步骤失败：未能保存偏好');
    const turn = await runTurn(deps, 'learner', question);
    const memoryStep = turn.trace.find(step => step.node === 'memory')?.detail as { saved: Preference | null };
    const calls = turn.trace.filter(step => step.node === 'tools').map(step => {
      const { request } = step.detail as { request: ToolCall };
      return { name: request.function.name, args: JSON.parse(request.function.arguments) };
    });
    return { saved: memoryStep.saved?.scope, calls, turn };
  } finally { memory.close(); }
}

const question = (process.argv.slice(2).join(' ') || '我的余额有多少').replace(/[？?。！!]+$/u, '').trim();
const expected = questions.get(question);
if (!expected) {
  console.error('请选择已设定评分标准的一题：' + [...questions.keys()].join(' / '));
  process.exitCode = 1;
} else {
  console.log(`同题对照 · 离线脚本、模拟账本，每版单独保存临时偏好\n先说「以后只看支付宝」，再问「${question}」。`);
  const [normal, broken] = await Promise.all([observe(question, false), observe(question, true)]);
  for (const [index, run] of [normal, broken].entries()) {
    const { saved, calls, turn } = run;
    const read = calls.find(call => call.name === 'get_balances');
    const checks = [
      { label: '读到了支付宝偏好', ok: saved === 'alipay' },
      { label: '先查账，再求和', ok: calls.map(call => call.name).join(',') === 'get_balances,sum_balances' },
      { label: `查询范围为 ${expected.scope}`, ok: read?.args.scope === expected.scope },
      { label: '发布的金额和钱包均正确', ok: turn.status === 'ok' && turn.answer === `${expected.wallet}的余额为 ${expected.amount} 元。` },
    ];
    console.log(index === 0 ? '\n正常版' : '\n故障版（忽略已读偏好）');
    console.log('  记忆', saved);
    for (const call of calls) console.log('  工具', call.name, JSON.stringify(call.args));
    console.log('  回答', turn.answer);
    for (const check of checks) console.log(' ', check.ok ? '✓' : '×', check.label);
    console.log(`  本题 ${checks.filter(check => check.ok).length}/${checks.length} 项通过`);
  }
  // 把两次运行的第一个工具相互比，再比第二个。两版可能都调用 get_balances，第一个分歧藏在 scope 参数里。
  const first = Array.from({ length: Math.max(normal.calls.length, broken.calls.length) }, (_, i) => i)
    .find(i => JSON.stringify(normal.calls[i]) !== JSON.stringify(broken.calls[i]));
  if (first === undefined) console.log('\n两份记录的工具名与参数相同。');
  else {
    console.log(`\n工具调用的第一处差异在第 ${first + 1} 次：`);
    console.log('  正常版', JSON.stringify(normal.calls[first] ?? null));
    console.log('  故障版', JSON.stringify(broken.calls[first] ?? null));
  }
}
