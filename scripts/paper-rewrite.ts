import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { parseEnv } from 'node:util';

import { DATA_DIR } from '@/lib/db';
import { createJob, getJob } from '@/lib/jobs';
import { chat } from '@/lib/llm';
import { accept, isProse, mask, unmask } from '@/lib/rewrite';

// Rewords the prose paragraphs of the paper with DeepSeek while keeping every claim.
// Citations, math, labels, Typst code and numbers become placeholders before the model
// sees a paragraph, and a rewrite is kept only if all of them come back intact.
//   pnpm paper:rewrite --dry-run   count what would be sent, no API calls
//   pnpm paper:rewrite             rewrite paper/main.typ and paper/sections/*.typ in place
// Git keeps the originals: `git diff paper` shows the changes, `git checkout paper` undoes them.
if (existsSync('.env')) Object.assign(process.env, parseEnv(readFileSync('.env', 'utf8')));
if (!path.basename(DATA_DIR).startsWith('paper')) throw new Error('Run through `pnpm paper:rewrite` so its cost is tracked apart from the app.');

const dry = process.argv.includes('--dry-run');
const root = path.join(process.cwd(), 'paper');
const files = ['main.typ', ...readdirSync(path.join(root, 'sections')).filter(file => file.endsWith('.typ')).map(file => path.join('sections', file))];

const SYSTEM = 'You are an academic editor. You reword paragraphs of a research paper in fresh, natural academic English. Reply with the paragraph only.';
const prompt = (masked: string) => `Reword this paragraph from a research paper. Use your own sentence structure and vocabulary, but keep every claim, technical term and nuance. Do not add, remove or soften any information.

Each token like ⟦3⟧ stands for a citation, number, formula or code. Keep every one of them exactly once, unchanged, where it fits the new sentence. Do not invent new tokens.

Paragraph:
${masked}`;

const work = files.flatMap(file => {
  const blocks = readFileSync(path.join(root, file), 'utf8').split(/\n{2,}/);
  return blocks.map((block, i) => ({ file, blocks, block, i })).filter(({ block }) => isProse(block));
});

if (dry) {
  const words = work.reduce((sum, { block }) => sum + block.split(/\s+/).length, 0);
  console.log(`${work.length} paragraphs (${words} words) in ${files.length} files would be reworded; about $${(words * 2.6 * (0.15 + 0.6) / 1e6).toFixed(4)} off-peak.`);
  process.exit(0);
}

const jobId = createJob('paper rewrite', { pages: 5 });
const budget = { jobId, capUsd: Number(process.env.REWRITE_MAX_USD || 0.5) };
let rewritten = 0;
let kept = 0;

for (let start = 0; start < work.length; start += 4) {
  await Promise.all(work.slice(start, start + 4).map(async ({ blocks, block, i }) => {
    const { masked, kept: spans } = mask(block);
    for (let attempt = 0; attempt < 2; attempt++) {
      const reply = (await chat(budget, { tier: 'writer', temperature: 0.7, maxTokens: 2000, system: SYSTEM, user: prompt(masked) })).trim();
      if (accept(masked, reply, spans.length)) {
        blocks[i] = unmask(reply, spans);
        rewritten++;
        return;
      }
    }
    kept++;
  }));
}

const written = new Set<string[]>();
for (const { file, blocks } of work) {
  if (written.has(blocks)) continue;
  written.add(blocks);
  writeFileSync(path.join(root, file), blocks.join('\n\n'));
}
console.log(`${rewritten} paragraphs reworded, ${kept} kept as written (a rewrite lost a citation, number or formula), $${getJob(jobId)!.costUsd.toFixed(4)}. Review with: git diff paper`);
