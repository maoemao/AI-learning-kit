import { spawn } from 'node:child_process';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';

import type { ToolSpec } from './types.ts';

export const specToolName = 'read_iphone_spec';
type WireLog = (direction: string, message: string) => void;

// 每次连接拥有自己的进程与消息编号。调用者可将同一份协议记录送到终端或网页。
export async function querySpecService(args?: Record<string, unknown>, log?: WireLog) {
  const child = spawn(process.execPath, [fileURLToPath(new URL('../labs/mcp-server.ts', import.meta.url))],
    { stdio: ['pipe', 'pipe', 'inherit'], env: {} });
  // 服务若在发单时退出，读端会看到 EOF；避免断管错误终止整个网页进程。
  child.stdin.on('error', () => child.kill());
  const closed = new Promise<number | null>((resolve, reject) => {
    child.once('error', reject);
    child.once('close', resolve);
  });
  const lines = createInterface({ input: child.stdout, crlfDelay: Infinity })[Symbol.asyncIterator]();
  const timeout = setTimeout(() => child.kill(), 10_000);
  let nextID = 0;
  function send(message: object) {
    const json = JSON.stringify({ jsonrpc: '2.0', ...message });
    log?.('客户 → 服务', json);
    child.stdin.write(json + '\n');
  }
  async function request(method: string, params: object) {
    // 同一条连接依次发请求、等回信。数字 id 配对两行 MCP 消息，模型那一层的 tool_call_id 由 harness.ts 处理。
    const id = ++nextID;
    send({ id, method, params });
    const line = await lines.next();
    if (line.done) throw Error('服务提前退出或等待超时');
    log?.('服务 → 客户', line.value);
    const response = JSON.parse(line.value);
    if (response.jsonrpc !== '2.0' || response.id !== id) throw Error('响应编号未与请求配对');
    if (response.error) throw Error(response.error.message);
    return response.result;
  }
  try {
    const version = '2025-11-25';
    const hello = await request('initialize', { protocolVersion: version, capabilities: {},
      clientInfo: { name: 'iphone-classroom', version: '1.0.0' } });
    if (hello.protocolVersion !== version || !hello.capabilities?.tools) throw Error('服务未协商到预期版本或工具能力');
    // 这一行是通知，服务端收到就进入就绪状态。客户端直接发 tools/list，下一行回信属于这次清单请求。
    send({ method: 'notifications/initialized' });
    const { tools } = await request('tools/list', {});
    const spec = tools.find((item: { name: string }) => item.name === specToolName);
    if (!spec) throw Error('服务未提供规格查询工具');
    // MCP 把参数说明放在 inputSchema，聊天模型从 parameters 读它。把同一份说明换到模型认得的位置。
    const tool: ToolSpec = { type: 'function', function: {
      name: spec.name, description: spec.description, parameters: spec.inputSchema,
    } };
    if (!args) return { tool };
    const result = await request('tools/call', { name: spec.name, arguments: args });
    const text = result?.content?.[0]?.text;
    if (typeof text !== 'string' || !text) throw Error('规格服务没有返回文本证据');
    if (result.isError) throw Error(text);
    return { tool, text };
  } finally {
    child.stdin.end();
    try {
      if (await closed !== 0) throw Error('规格服务未正常退出');
      log?.('连接关闭，规格服务已退出。', '');
    } finally { clearTimeout(timeout); }
  }
}

// 只缓存这一个只读工具的描述。查询结果始终来自本次协议调用。
let discovery: Promise<ToolSpec> | undefined;
export function discoverSpecTool() {
  // 两轮同时启动时可等待同一个 Promise。发现失败就清空它，下一轮提问还能重新连接。
  discovery ??= querySpecService().then(result => result.tool).catch(error => {
    discovery = undefined;
    throw error;
  });
  return discovery;
}
