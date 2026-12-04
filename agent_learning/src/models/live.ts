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

const DEFAULT_GEMINI_FALLBACKS = ['gemini-3.8-flash', 'gemini-3.5-flash-lite', 'gemini-3.1-flash-lite'];
const modelState: { preferred: string | null; failed: Set<string> } = { preferred: null, failed: new Set() };

function orderedCandidates(primary: string, url: URL, env: NodeJS.ProcessEnv): string[] {
  const isGemini = url.hostname === 'generativelanguage.googleapis.com';
  const raw = (env.GEMINI_FALLBACK_MODELS || '').split(',').map(s => s.trim()).filter(Boolean);
  const extras = raw.length ? raw : (isGemini ? DEFAULT_GEMINI_FALLBACKS : []);
  const all = [primary, ...extras].filter((m, i, a) => Boolean(m) && a.indexOf(m) === i);
  if (all.length <= 1) return all;
  const healthy = all.filter(m => !modelState.failed.has(m));
  const failed = all.filter(m => modelState.failed.has(m));
  const ordered = modelState.preferred && healthy.includes(modelState.preferred)
    ? [modelState.preferred, ...healthy.filter(m => m !== modelState.preferred)]
    : healthy;
  return [...ordered, ...failed];
}

// 网页使用默认的 fetch。lab:retry 从这个参数传入固定回执，因此离线时也能执行下面同一段重试逻辑。
export function liveModel(env: NodeJS.ProcessEnv, transport: typeof fetch = fetch): Model {
  const MODEL_API_KEY = env.MODEL_API_KEY || env.GEMINI_API_KEY;
  const MODEL_NAME = env.MODEL_NAME || env.GEMINI_MODEL;
  const MODEL_BASE_URL = env.MODEL_BASE_URL || env.GEMINI_BASE_URL || (env.GEMINI_API_KEY ? 'https://generativelanguage.googleapis.com/v1beta/openai/' : undefined);
  if (!MODEL_BASE_URL || !MODEL_NAME || !MODEL_API_KEY) {
    throw new Error('live 模式需要在环境变量中设置 MODEL_BASE_URL/MODEL_NAME/MODEL_API_KEY（或统一的 GEMINI_API_KEY/GEMINI_MODEL）');
  }
  const url = new URL(MODEL_BASE_URL.replace(/\/+$/, '') + '/chat/completions');
  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))) {
    throw new Error('远端模型请使用 HTTPS 基址');
  }
  return { async next(messages, tools) {
    const candidates = orderedCandidates(MODEL_NAME, url, env);
    let lastError: Error | null = null;
    for (const modelName of candidates) {
      // 真实模式把 messages 和工具说明发给模型服务。tool_choice 为 auto，模型可请求工具，也可直接提交回复。
      const send = () => transport(url, {
        method: 'POST', redirect: 'error', signal: AbortSignal.timeout(20000),
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${MODEL_API_KEY}` },
        body: JSON.stringify({ model: modelName, messages, tools, tool_choice: 'auto' }),
      });
      try {
        let response = await send();
        // 单模型模式下 429 等待后重试一次；多模型模式下直接切下一个候选模型以降低延迟
        if (response.status === 429 && candidates.length === 1) {
          const delay = rateLimitDelay(response.headers.get('Retry-After'));
          if (delay !== undefined) {
            await response.body?.cancel();
            await sleep(delay);
            response = await send();
          }
        }
        if (!response.ok) {
          await response.body?.cancel();
          throw new Error(`模型服务返回 HTTP ${response.status} (${modelName})`);
        }
        const message = (await response.json()).choices?.[0]?.message;
        const calls = message?.tool_calls ?? [];
        if (message?.role !== 'assistant' || !Array.isArray(calls) || !calls.every(isCall)
            || (message.content != null && typeof message.content !== 'string')) {
          throw new Error('模型响应格式不符合 Chat Completions 工具协议');
        }
        modelState.preferred = modelName;
        modelState.failed.delete(modelName);
        const answer: Assistant = { role: 'assistant', content: message.content ?? null };
        if (calls.length) answer.tool_calls = calls;
        return answer;
      } catch (err) {
        lastError = err instanceof Error ? err : new Error(String(err));
        modelState.failed.add(modelName);
        if (modelState.preferred === modelName) modelState.preferred = null;
        if (candidates.length > 1) console.warn(`[LLM] 模型 ${modelName} 失败，切换下一个候选：${lastError.message}`);
      }
    }
    throw lastError ?? new Error('所有候选模型均调用失败');
  } };
}
