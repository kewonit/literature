import { readFileSync } from 'node:fs';

import { steCheck, wordCount } from '@/lib/ste';

// Prints ASD-STE100 rule violations for text files. Usage: pnpm ste <files...>
let blocking = 0;
for (const file of process.argv.slice(2).filter(arg => !arg.startsWith('--'))) {
  const text = readFileSync(file, 'utf8');
  const { issues, sentences } = steCheck(text);
  const counts: Record<string, number> = {};
  for (const issue of issues) counts[issue.rule] = (counts[issue.rule] ?? 0) + 1;
  const words = text.split(/\s+/).filter(Boolean).length;
  console.log(`${file}: ${words} words, ${sentences} sentences, ${JSON.stringify(counts)}`);
  for (const issue of issues.filter(issue => ['length', 'dash', 'contraction', 'paragraph'].includes(issue.rule))) {
    blocking++;
    console.log(`  ${issue.rule}${issue.rule === 'length' ? ` (${wordCount(issue.text)})` : ''}: ${issue.text.slice(0, 140)}`);
  }
  if (process.argv.includes('--verbose')) for (const issue of issues.filter(issue => issue.rule === 'ing' || issue.rule === 'passive')) console.log(`  ${issue.rule}: ${issue.text.slice(0, 140)}`);
}
process.exitCode = blocking ? 1 : 0;
