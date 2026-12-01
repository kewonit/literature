// Minimal client for Sunra's queue API: submit, poll status, fetch the result.
const QUEUE = 'https://api.sunra.ai/v1/queue';

function headers() {
  const key = process.env.SUNRA_KEY;
  if (!key) throw new Error('SUNRA_KEY is not set');
  return { Authorization: `Key ${key}`, 'Content-Type': 'application/json' };
}

async function json<T>(response: Response, label: string): Promise<T> {
  if (!response.ok) throw new Error(`Sunra ${label} failed: ${response.status} ${(await response.text()).slice(0, 300)}`);
  return response.json() as Promise<T>;
}

type Status = { status: 'IN_QUEUE' | 'IN_PROGRESS' | 'COMPLETED'; success?: boolean; error?: { message?: string } | null };

export async function sunraRun<T>(model: string, input: object, { timeoutMs = 5 * 60_000, pollMs = 2000 } = {}): Promise<T> {
  const { request_id: id } = await json<{ request_id: string }>(
    await fetch(`${QUEUE}/${model}`, { method: 'POST', headers: headers(), body: JSON.stringify(input) }),
    model,
  );
  const deadline = Date.now() + timeoutMs;
  for (;;) {
    const status = await json<Status>(await fetch(`${QUEUE}/requests/${id}/status`, { headers: headers() }), 'status');
    if (status.status === 'COMPLETED') {
      if (status.success === false) throw new Error(`Sunra ${model}: ${status.error?.message ?? 'generation failed'}`);
      break;
    }
    if (Date.now() > deadline) throw new Error(`Sunra ${model} timed out`);
    await new Promise(resolve => setTimeout(resolve, pollMs));
  }
  const result = await json<T | { output: T }>(await fetch(`${QUEUE}/requests/${id}`, { headers: headers() }), 'result');
  return (typeof result === 'object' && result && 'output' in result ? result.output : result) as T;
}

type ImageOutput = { images: { url: string; content_type: string }[]; units: number };

// FLUX 3 Image Klein: $0.011 per image up to 1536×1536.
export async function generateImage(prompt: string, size: { width: number; height: number }) {
  const output = await sunraRun<ImageOutput>('black-forest-labs/flux-3-image-klein/text-to-image', {
    prompt,
    width: size.width,
    height: size.height,
    output_format: 'jpeg',
  });
  const image = output.images[0];
  if (!image) throw new Error('Sunra returned no image');
  return { url: image.url, usd: output.units };
}
