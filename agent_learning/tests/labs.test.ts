import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { runTurn } from '../src/graph.ts';
import { openMemory } from '../src/memory.ts';
import { demoModel } from '../src/models/demo.ts';
import { liveModel } from '../src/models/live.ts';

function run(file: string, args: string[] = [], input?: string) {
  const path = fileURLToPath(new URL(`../labs/${file}.ts`, import.meta.url));
  return execFileSync(process.execPath, [path, ...args], { input, encoding: 'utf8', timeout: 15_000 });
}

test('规格检索逐条排序，保留原始证据，缺少价格仍展示候选', () => {
  const chips = run('search', ['--top', '2', '芯片']);
  assert.match(chips, /前 2\/8 条/);
  assert.match(chips, /\[iphone-17\/芯片\] A19/);
  const ranks = [...chips.matchAll(/^(\d\.\d{4})  /gm)].map(match => Number(match[1]));
  assert.equal(ranks.length, 2);
  assert.ok(ranks[0] >= ranks[1]);
  const price = run('search', ['今日售价']);
  assert.match(price, /无同名字段/);
  assert.equal((price.match(/^0\.0000  /gm) ?? []).length, 3);
});

test('MCP 客户端跨进程发现、查证据及查缺项', () => {
  assert.doesNotMatch(run('mcp-client', ['--list']), /"method":"tools\/call"/);
  const chip = run('mcp-client', ['iphone-17', '芯片']);
  assert.match(chip, /"method":"initialize".*"protocolVersion":"2025-11-25"/);
  assert.match(chip, /"id":3,"result".*\[iphone-17\/芯片\] A19。.*125089/);
  assert.match(chip, /规格服务已退出/);
  assert.match(run('mcp-client', ['iphone-8', '今日售价']), /未收录「今日售价」/);
});

test('规格服务要求先握手、区分通知和请求、拒绝无效型号', () => {
  const rpc = (method: string, id?: number, params?: object) => JSON.stringify({ jsonrpc: '2.0', method, id, params });
  const input = [
    rpc('tools/list', 1),
    rpc('initialize', 2, { protocolVersion: '2025-11-25', capabilities: {}, clientInfo: { name: 'test', version: '1' } }),
    rpc('notifications/initialized'),
    rpc('tools/call', 3, { name: 'read_iphone_spec', arguments: { model: 'unknown', field: '芯片' } }),
    rpc('tools/list', 4),
  ].join('\n') + '\n';
  const replies = run('mcp-server', [], input).trim().split('\n').map(line => JSON.parse(line));
  assert.deepEqual(replies.map(reply => reply.id), [1, 2, 3, 4]);
  assert.ok(replies[0].error);
  assert.equal(replies[2].result.isError, true);
  assert.equal(replies[3].result.tools[0].name, 'read_iphone_spec');
});

test('同题对照指出首次工具参数差异，点名银行卡后故障不再出现', () => {
  const baseline = run('trace', ['我的余额有多少']);
  assert.match(baseline, /本题 2\/4 项通过/);
  assert.match(baseline, /第一处差异在第 1 次/);
  assert.match(baseline, /"scope":"all"/);
  const named = run('trace', ['我的银行卡余额有多少']);
  assert.equal((named.match(/本题 4\/4 项通过/g) ?? []).length, 2);
  assert.match(named, /工具名与参数相同/);
});

test('聊天助手实际选择 MCP 工具，按本轮回执发布原文或缺项', async t => {
  const memory = openMemory(':memory:');
  t.after(() => memory.close());
  const deps = { model: demoModel(), memory };
  for (const [question, expected] of [
    ['iPhone 17 用什么芯片？', /\[iphone-17\/芯片\] A19/],
    ['iPhone 17 今日售价是多少？', /未收录「今日售价」/],
    ['iPhone 8 用什么芯片？', /\[iphone-8\/芯片\] A11/],
  ] as const) {
    const turn = await runTurn(deps, 'learner', question);
    assert.match(turn.answer, expected);
    assert.match(turn.answer, /https:\/\/support\.apple\.com\//);
    assert.equal(turn.card, null);
    const tools = turn.trace.filter(step => step.node === 'tools');
    assert.deepEqual(tools.map(step => step.title), ['read_iphone_spec']);
    const { mcp, result } = tools[0].detail as { mcp: string[]; result: { ref: string; text: string } };
    // 沿一次提问核对三件事：服务收到 tools/call，本轮保存了回执，最后回答和回执里的原文一致。
    assert.match(mcp.join('\n'), /"method":"tools\/call"/);
    assert.equal(result.ref, 'f1');
    assert.equal(result.text, turn.answer);
  }
});

test('只有可短暂等待的 429 会重发一次相同模型请求', async () => {
  for (const [statuses, retryAfter, expected] of [
    [[429, 200], '0', 2], [[401, 200], '0', 1], [[429, 429, 200], '0', 2], [[429, 200], '30', 1],
  ] as const) {
    // 存下每次发送的请求体。数组长度给出发送次数，去重后只剩一项说明重发时传入的消息与工具清单相同。
    const bodies: string[] = [];
    const model = liveModel({ MODEL_BASE_URL: 'http://localhost', MODEL_NAME: 'test', MODEL_API_KEY: 'test' },
      async (_url, options) => {
        const status = statuses[bodies.length];
        bodies.push(String(options?.body));
        return status === 200 ? Response.json({ choices: [{ message: { role: 'assistant', content: '好' } }] })
          : new Response(null, { status, headers: { 'Retry-After': retryAfter } });
      });
    const request = model.next([{ role: 'user', content: '请确认收到' }], []);
    if (statuses[expected - 1] === 200) assert.equal((await request).content, '好');
    else await assert.rejects(request, /模型服务返回 HTTP/);
    assert.equal(bodies.length, expected);
    assert.equal(new Set(bodies).size, 1);
  }
});

test('回读后把原文放回预算，缺证据或预算过小时不给答案', () => {
  assert.match(run('backpack', ['1200', 'iphone-17/屏幕']), /回读 0 次/);
  const smaller = run('backpack', ['320', 'iphone-17/屏幕']);
  const parts = smaller.split('包内只有编号');
  assert.equal(parts.length, 2);
  assert.doesNotMatch(parts[0], /6\.27/);
  assert.match(parts[1], /回答　\[iphone-17\/屏幕\].*6\.27.*125089/);
  for (const match of smaller.matchAll(/输入（(\d+)\/(\d+) 字符）/g)) assert.ok(+match[1] <= +match[2]);
  assert.match(run('backpack', ['320', 'iphone-17/今日售价']), /无法从资料确认/);
  const file = fileURLToPath(new URL('../labs/backpack.ts', import.meta.url));
  const tiny = spawnSync(process.execPath, [file, '280', 'iphone-17/屏幕'], { encoding: 'utf8' });
  assert.equal(tiny.status, 1);
  assert.doesNotMatch(tiny.stdout, /^回答　/m);
  assert.match(tiny.stderr, /停止回答/);
});
