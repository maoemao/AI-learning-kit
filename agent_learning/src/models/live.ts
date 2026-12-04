import type { Assistant, Model, ToolCall } from '../types.ts';
import { setTimeout as sleep } from 'node:timers/promises';

// 只为明确的限流等待一次。服务要求等待超过课堂上限时，把状态交给调用方。
function rateLimitDelay(header: string | null) {
  if (!header) return 250;
  const ms = /^\d+$/.test(header) ? Number(header) * 1000 : Date.parse(header) - Date.now();
  return Number.isFinite(ms) && ms <= 2000 ? Math.max(0, ms) : undefined;
}

function isCall(value: unknown): value is ToolCall {
  if (!value || typeof value !== 'object') return false;
  const call = value as Partial<ToolCall>;
  return call.type === 'function' && typeof call.id === 'string' && call.id.length > 0
    && typeof call.function?.name === 'string' && typeof call.function.arguments === 'string';
}

// 网页使用默认的 fetch。lab:retry 从这个参数传入固定回执，因此离线时也能执行下面同一段重试逻辑。
export function liveModel(env: NodeJS.ProcessEnv, transport: typeof fetch = fetch): Model {
  const { MODEL_BASE_URL, MODEL_NAME, MODEL_API_KEY } = env;
  if (!MODEL_BASE_URL || !MODEL_NAME || !MODEL_API_KEY) {
    throw new Error('live 模式需要在 .env.local 设置 MODEL_BASE_URL、MODEL_NAME、MODEL_API_KEY');
  }
  const url = new URL(MODEL_BASE_URL.replace(/\/+$/, '') + '/chat/completions');
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))) {
    throw new Error('远端模型请使用 HTTPS 基址');
  }
  return { async next(messages, tools) {
    // 真实模式把 messages 和工具说明发给模型服务。tool_choice 为 auto，模型可请求工具，也可直接提交回复。
    const send = () => transport(url, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(20000),
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${MODEL_API_KEY}` },
      body: JSON.stringify({ model: MODEL_NAME, messages, tools, tool_choice: 'auto' }),
    });
    let response = await send();
    // 第二次 send 仍在同一次 next 内，沿用相同的消息与工具菜单。即使再次限流，也会走下面的错误出口。
    if (response.status === 429) {
      const delay = rateLimitDelay(response.headers.get('Retry-After'));
      if (delay !== undefined) {
        await response.body?.cancel();
        await sleep(delay);
        response = await send();
      }
    }
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error(`模型服务返回 HTTP ${response.status}`);
    }
    const message = (await response.json()).choices?.[0]?.message;
    const calls = message?.tool_calls ?? [];
    if (message?.role !== 'assistant' || !Array.isArray(calls) || !calls.every(isCall)
        || (message.content != null && typeof message.content !== 'string')) {
      throw new Error('模型响应格式不符合 Chat Completions 工具协议');
    }
    const answer: Assistant = { role: 'assistant', content: message.content ?? null };
    if (calls.length) answer.tool_calls = calls;
    return answer;
  } };
}
