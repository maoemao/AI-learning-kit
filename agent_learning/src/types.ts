export type Wallet = 'alipay' | 'bank';
// Scope 表示“查询哪些钱包”，可以选 all；实际付款与每条余额明细都只对应一个 Wallet。
export type Scope = Wallet | 'all';
export type LedgerScenario = 'normal' | 'bank_timeout';
export type MissingWallet = { wallet: Wallet; reason: 'timeout' };
export const scopeNames: Record<Scope, string> = {
  all: '全部钱包', alipay: '支付宝', bank: '银行卡',
};
export function isScope(value: unknown): value is Scope {
  return value === 'all' || value === 'alipay' || value === 'bank';
}

export type Preference = { scope: Scope; quote: string; updatedAt: string };
export type Row = { wallet: Wallet; amount: string };
export type PhoneReadiness = {
  kind: 'phone_readiness'; sku: string; name: string; price: string; currency: 'CNY';
  wallet: Wallet; budget: string | null; available: string | null;
  decision: 'over_budget' | 'insufficient_balance' | 'wallet_unavailable' | 'ready';
  source: string; asOf: string;
};
export type PhoneCard = {
  type: 'phone_purchase_preview'; name: string;
  prefill: { sku: string; quantity: 1; price: string; currency: 'CNY'; wallet: Wallet };
};
export type PublishedReply = { answer: string; card: PhoneCard | null };
// 工具执行后留在本轮的证据。kind 决定如何读它：balances 里有明细和缺项，total 里才有算好的总额。
export type Fact =
  | PhoneReadiness
  | { kind: 'iphone_spec'; text: string }
  | { kind: 'balances'; scope: Scope; rows: Row[]; missing: MissingWallet[]; source: string; asOf: string }
  | { kind: 'total'; scope: Scope; amount: string; source: string; asOf: string }
  | { kind: 'preference'; preference: Preference };

// 请求中的 arguments 仍是 JSON 文本，例如 '{"scope":"bank"}'。交给工具前要解析并校验。
export type ToolCall = {
  id: string; type: 'function'; function: { name: string; arguments: string };
};
export type Assistant = { role: 'assistant'; content: string | null; tool_calls?: ToolCall[] };
// 同一轮里，assistant 消息可以提出工具请求，tool 消息用 tool_call_id 回应它。两条都会进入下次模型调用。
export type Message =
  | { role: 'system' | 'user'; content: string }
  | Assistant
  | { role: 'tool'; tool_call_id: string; content: string };
export type ToolSpec = {
  type: 'function';
  function: { name: string; description: string; parameters: Record<string, unknown> };
};
export interface Model {
  next(messages: Message[], tools: ToolSpec[]): Promise<Assistant>;
}

export type NodeName = 'discovery' | 'memory' | 'model' | 'tools' | 'publish' | 'done' | 'stop';
// trace 给人回看经过；messages 在下一次决策时交给模型。网页右侧展开的是 trace 里的 detail。
export type Trace = { node: NodeName; title: string; detail?: unknown };
export type TurnResult = PublishedReply & {
  status: 'ok' | 'stopped'; steps: number; trace: Trace[];
};
