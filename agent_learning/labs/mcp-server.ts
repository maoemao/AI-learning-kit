import { createInterface } from 'node:readline';
import { sheets } from '../src/spec-materials.ts';

// 教学服务只实现这一版协议的 stdio、ping 和只读 tools 能力。
const version = '2025-11-25';
const tool = {
  name: 'read_iphone_spec', description: '按型号与字段查本地 iPhone 规格，返回原文、证据 ID 与 Apple 来源。',
  annotations: { readOnlyHint: true },
  inputSchema: { type: 'object', properties: {
    model: { type: 'string', enum: sheets.map(sheet => sheet.id) },
    field: { type: 'string', minLength: 1, description: '例如 芯片、屏幕、解锁、重量' },
  }, required: ['model', 'field'], additionalProperties: false },
};
const info = { name: 'iphone-specs', version: '1.0.0' };
// 一次握手分两步。回复 initialize 后进入 negotiated，收到客户端的 initialized 通知后进入 ready，此时可以查工具。
let phase: 'new' | 'negotiated' | 'ready' = 'new';
const fail = (code: number, message: string) => ({ error: { code, message } });
function content(text: string, isError = false) {
  return { result: { content: [{ type: 'text', text }], isError } };
}

function handle(method: string, params: Record<string, any>) {
  if (method === 'ping') return { result: {} };
  if (method === 'initialize') {
    if (phase !== 'new') return fail(-32600, '已初始化');
    if (typeof params.protocolVersion !== 'string' || !params.capabilities || !params.clientInfo?.name) {
      return fail(-32602, '缺少客户端初始化信息');
    }
    phase = 'negotiated';
    return { result: { protocolVersion: version, capabilities: { tools: {} }, serverInfo: info } };
  }
  if (phase !== 'ready') return fail(-32600, '请先完成 MCP 握手');
  if (method === 'tools/list') return { result: { tools: [tool] } };
  if (method !== 'tools/call') return fail(-32601, '未知方法');
  if (params.name !== tool.name) return fail(-32602, '未知工具');
  const args = params.arguments;
  const sheet = sheets.find(item => item.id === args?.model);
  if (!sheet || typeof args.field !== 'string' || !args.field.trim() ||
      Object.keys(args).some(key => key !== 'model' && key !== 'field')) {
    return content('参数无效：请指定工具清单中的 model 和非空 field。', true);
  }
  const field = args.field.trim();
  // “今日售价”能通过参数检查。查不到这个字段时也要回信，告诉客户本地资料收录了哪些字段。
  if (!Object.hasOwn(sheet.specs, field)) {
    return content(`${sheet.model} 的本地规格未收录「${field}」。可查：${Object.keys(sheet.specs).join('、')}。资料来源 ${sheet.source}`);
  }
  return content(`[${sheet.id}/${field}] ${sheet.specs[field]} Apple 官方来源 ${sheet.source}`);
}

// 每行一条 JSON-RPC 消息。stdout 只发送协议响应，通知不带 id，也不产生响应。
for await (const line of createInterface({ input: process.stdin, crlfDelay: Infinity })) {
  let message;
  try { message = JSON.parse(line); } catch {
    console.log(JSON.stringify({ jsonrpc: '2.0', id: null, ...fail(-32700, 'JSON 无效') }));
    continue;
  }
  if (message?.jsonrpc !== '2.0' || typeof message.method !== 'string') {
    console.log(JSON.stringify({ jsonrpc: '2.0', id: null, ...fail(-32600, '请求格式无效') }));
    continue;
  }
  if (!Object.hasOwn(message, 'id')) {
    if (phase === 'negotiated' && message.method === 'notifications/initialized') phase = 'ready';
    continue;
  }
  const reply = handle(message.method, message.params ?? {});
  console.log(JSON.stringify({ jsonrpc: '2.0', id: message.id, ...reply }));
}
