import OpenAI from 'openai';
import type { ChatCompletion, ChatCompletionCreateParamsNonStreaming } from 'openai/resources/chat/completions';
import type { z } from 'zod';

import { charge, type Budget } from '@/lib/budget';
import { isPeak, PRICES } from '@/lib/prices';

export type Tier = 'planner' | 'writer';
export type { Budget };
export { isPeak };

let client: OpenAI | undefined;

// OpenRouter when its key is set, DeepSeek's own API otherwise.
const viaRouter = () => Boolean(process.env.OPENROUTER_API_KEY);

function api() {
  const apiKey = viaRouter() ? process.env.OPENROUTER_API_KEY : process.env.DEEPSEEK_API_KEY;
  if (!apiKey) throw new Error('Set OPENROUTER_API_KEY or DEEPSEEK_API_KEY');
  if (client?.apiKey !== apiKey) {
    const baseURL = viaRouter() ? 'https://openrouter.ai/api/v1' : process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com';
    client = new OpenAI({ apiKey, baseURL, timeout: 10 * 60 * 1000 });
  }
  return client;
}

// The same snapshots on OpenRouter. DeepSeek's own endpoint may train on prompts, which the
// account's privacy settings exclude, so the cheapest host that runs them at fp8 or better
// serves them, never above DeepSeek's list price. Relace serves V4 Pro at fp4 and does not
// state the precision of Flash, so it is skipped.
const ROUTED: Record<string, string> = {
  'deepseek-flash': 'deepseek/deepseek-v4.1-flash-1017',
  'deepseek-v4-pro': 'deepseek/deepseek-v4-pro-0813',
};

function model(tier: Tier) {
  return tier === 'planner'
    ? process.env.DEEPSEEK_PLANNER_MODEL || 'deepseek-v4-pro'
    : process.env.DEEPSEEK_WRITER_MODEL || 'deepseek-flash';
}

type Usage = ChatCompletion['usage'] & { prompt_cache_hit_tokens?: number; prompt_cache_miss_tokens?: number; cost?: number };

const price = (name: string) => PRICES[name] ?? PRICES['deepseek-v4-pro'];

export function usageCost(name: string, usage: Usage | undefined, peak = isPeak()) {
  if (!usage) return 0;
  const { hit: hitPrice, miss: missPrice, out: outPrice } = price(name);
  const hit = usage.prompt_cache_hit_tokens ?? 0;
  const miss = usage.prompt_cache_miss_tokens ?? usage.prompt_tokens - hit;
  const usd = (hit * hitPrice + miss * missPrice + usage.completion_tokens * outPrice) / 1e6;
  return peak ? usd * 2 : usd;
}

export type ChatOptions = {
  tier: Tier;
  system: string;
  user: string;
  maxTokens: number;
  temperature?: number;
  json?: boolean;
};

// Both APIs answer 429 when too many calls run at once; wait and try again a few times.
async function withBackoff<T>(call: () => Promise<T>, tries = 5): Promise<T> {
  for (let attempt = 1; ; attempt++) {
    try {
      return await call();
    } catch (error) {
      const status = (error as { status?: number }).status;
      if (status !== 429 || attempt >= tries) throw error;
      await new Promise(resolve => setTimeout(resolve, 2000 * 2 ** (attempt - 1) + Math.random() * 1000));
    }
  }
}

export async function chat(budget: Budget, options: ChatOptions) {
  const name = model(options.tier);
  const router = viaRouter();
  // Thinking tokens bill as output, so only the planner reasons, and only briefly.
  const thinks = options.tier === 'planner';
  const body = {
    model: router ? ROUTED[name] ?? name : name,
    messages: [
      { role: 'system', content: options.system },
      { role: 'user', content: options.user },
    ],
    max_tokens: options.maxTokens,
    ...(thinks ? {} : { temperature: options.temperature ?? 1 }),
    ...(router
      ? {
          reasoning: thinks ? { effort: 'low' } : { enabled: false },
          provider: { sort: 'price', ignore: ['relace'], quantizations: ['fp8', 'bf16', 'fp16', 'unknown'], max_price: { prompt: price(name).miss, completion: price(name).out }, require_parameters: true },
          usage: { include: true },
        }
      : thinks ? { thinking: { type: 'enabled' }, reasoning_effort: 'low' } : { thinking: { type: 'disabled' } }),
    ...(options.json ? { response_format: { type: 'json_object' } } : {}),
  };
  const response = await withBackoff(() => api().chat.completions.create(body as ChatCompletionCreateParamsNonStreaming));
  // OpenRouter reports the exact charge; DeepSeek's is worked out from the token counts.
  const usage = response.usage as Usage | undefined;
  charge(budget, typeof usage?.cost === 'number' ? usage.cost : usageCost(name, usage));
  const choice = response.choices[0];
  if (choice?.finish_reason === 'length') {
    // A long climax or a long list of fixes can outgrow the limit; retry with twice the room, up to 16,000.
    if (options.maxTokens < 16000) return chat(budget, { ...options, maxTokens: Math.min(16000, options.maxTokens * 2) });
    throw new Error(`The ${options.tier} model stopped at the token limit of ${options.maxTokens}`);
  }
  return choice?.message.content?.trim() ?? '';
}

// JSON call validated by zod plus optional semantic checks; errors go back to the model.
export async function chatJson<T>(
  budget: Budget,
  schema: z.ZodType<T>,
  options: Omit<ChatOptions, 'json'> & { validate?: (value: T) => string[] },
) {
  let feedback = '';
  for (let attempt = 0; attempt < 3; attempt++) {
    const user = feedback ? `${options.user}\n\nYour previous answer had these problems:\n${feedback}\nReturn the corrected JSON only.` : options.user;
    const text = await chat(budget, { ...options, user, json: true });
    let value: T;
    try {
      value = schema.parse(JSON.parse(text));
    } catch (error) {
      feedback = error instanceof Error ? error.message.slice(0, 1500) : String(error);
      continue;
    }
    const problems = options.validate?.(value) ?? [];
    if (!problems.length) return value;
    feedback = problems.map(problem => `- ${problem}`).join('\n');
  }
  throw new Error(`Model returned invalid JSON after 3 attempts: ${feedback.slice(0, 300)}`);
}
