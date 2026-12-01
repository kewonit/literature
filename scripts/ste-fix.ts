import { readFileSync, writeFileSync } from 'node:fs';

import { normalizeSte } from '@/lib/ste';

// Applies the deterministic ASD-STE100 fixes to text files in place. Usage: pnpm ste:fix <files...>
for (const file of process.argv.slice(2)) {
  const before = readFileSync(file, 'utf8').trim();
  const after = normalizeSte(before);
  if (after !== before) writeFileSync(file, `${after}\n`);
  console.log(`${file}: ${after === before ? 'unchanged' : 'fixed'}`);
}
