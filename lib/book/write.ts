import { z } from 'zod';

import type { Chapter } from '@/lib/db/schema';
import { chat, chatJson, type Budget } from '@/lib/llm';
import { normalizeSte, STE, STE_RULES, steCheck } from '@/lib/ste';
import { draftEnergy, pickDraft, steer } from './control';
import { scoring } from './metrics';
import { focusOf, selectMemory, tail, threadDirectives } from './memory';
import type { Bible, Beat, Thread } from './schema';
import { AUDIENCE_BRIEF, chapterWords, DEFAULT_CONTROL, DEFAULT_FORMULAS, ENDING_BRIEF, STRICT, type BookSettings, type Control } from './settings';
import { factsAbout, saveChapter, type Fact } from './store';

export type PlannedBook = { id: string; bible: Bible; beats: Beat[]; threads: Thread[]; settings?: Pick<BookSettings, 'story' | 'formulas'> & { pages?: number; control?: Control } };

const settingsFor = (book: PlannedBook): NonNullable<PlannedBook['settings']> => book.settings ?? { story: {}, formulas: DEFAULT_FORMULAS };

const FactSchema = z.object({ subject: z.string().min(1), predicate: z.string().min(1), object: z.string().min(1) });

const ExtractSchema = z.object({
  summary: z.string().min(1),
  tension: z.coerce.number().min(0).max(1),
  entities: z.array(z.string()),
  facts: z.array(FactSchema).transform(list => list.slice(0, 15)),
  closed: z.array(z.string()),
});

const CheckSchema = z.object({
  contradictions: z.array(z.object({ quote: z.string(), fact: z.string(), fix: z.string() })),
});

type Contradiction = z.infer<typeof CheckSchema>['contradictions'][number];

const RewriteSchema = z.object({ rewrites: z.array(z.object({ quote: z.string(), fix: z.string() })) });

// Deterministic fixes first, then one model pass that splits the sentences
// that are still longer than the ASD-STE100 limit.
export async function enforceSte(budget: Budget, text: string) {
  const fixed = normalizeSte(text);
  const long = [...new Set(steCheck(fixed).issues.filter(issue => issue.rule === 'length').map(issue => issue.text))].slice(0, 40);
  if (!long.length) return fixed;
  const { rewrites } = await chatJson(budget, RewriteSchema, {
    tier: 'writer',
    temperature: 0,
    maxTokens: 4000,
    system: 'You edit fiction into ASD-STE100 Simplified Technical English without changing its meaning. Reply with JSON only.',
    user: `${STE_RULES}

Rewrite each sentence below as two or more sentences of at most ${STE.sentenceWords - 5} words each. Keep every fact, name and line of dialogue.

${long.map((sentence, i) => `${i + 1}. ${sentence}`).join('\n')}

Return JSON: { "rewrites": [{ "quote": the original sentence copied exactly, "fix": the rewritten sentences }] }`,
  });
  return normalizeSte(applyFixes(fixed, rewrites));
}

// Everything here is identical for every chapter, so DeepSeek serves it from the prefix cache.
export function writerSystem(book: PlannedBook) {
  const { bible, beats, threads } = book;
  const { audience } = settingsFor(book).story;
  return `You are the author of "${bible.title}". ${bible.style}
Write in ${bible.pov}, in the ${bible.tense} tense.${audience ? ` Write for ${AUDIENCE_BRIEF[audience]}.` : ''}

Rules:
- Output only chapter prose. No title, headings, notes or markdown.
- Prefer concrete, specific detail to abstraction. Let dialogue carry character; each character speaks in their own voice.
- Never contradict the story bible, the world rules or established facts.
- Avoid stock phrases such as "a testament to", "tapestry", "the weight of", "a sense of", "little did", "in that moment", "palpable".

${STE_RULES}

# Story bible
${JSON.stringify(bible, null, 1)}

# Outline
${beats.map(beat => `${beat.index}. ${beat.title}: ${beat.summary}`).join('\n')}${threads.length ? `

# Threads
${threads.map(thread => `- ${thread.key}: ${thread.label} (opens in chapter ${thread.opens}, pays off in chapter ${thread.closes})`).join('\n')}` : ''}`;
}

// A number alone barely moves the writer, so each target comes with what it means on the page.
export function tensionBand(value: number) {
  if (value < 0.25) return 'calm: aftermath and reflection, nothing new threatens';
  if (value < 0.45) return 'low: quiet unease and small questions';
  if (value < 0.65) return 'rising: real setbacks and growing stakes';
  if (value < 0.85) return 'high: open conflict and a costly turn';
  return 'peak: the crisis itself, with everything at stake';
}

export function writerPrompt(book: PlannedBook, k: number, done: readonly Chapter[], ledger: (Fact & { chapter: number })[]) {
  const beat = book.beats[k - 1];
  const last = k === book.beats.length;
  const { story, formulas, pages, control = DEFAULT_CONTROL } = settingsFor(book);
  const words = pages ? chapterWords(pages) : 1200;
  // With feedback on, the target this chapter aims for corrects the error measured on the chapters before it.
  const steering = control.feedback ? steer(beat.target, done.filter(chapter => chapter.index < k)) : undefined;
  const aim = formulas.escalation.on ? steering?.aim ?? beat.target : undefined;
  const notes = (steering?.notes ?? []).filter(note => formulas.escalation.on || !/tense|calmer/.test(note));
  const memory = selectMemory(k, beat, done);
  const previous = done.find(chapter => chapter.index === k - 1);
  const directives = threadDirectives(k, book.threads, new Set(done.flatMap(chapter => chapter.closed)));
  const sections = [
    memory.length && `# Story so far\n${memory.map(({ chapter }) => `Chapter ${chapter.index}, ${chapter.title}: ${chapter.summary}`).join('\n')}`,
    ledger.length && `# Established facts\n${ledger.map(fact => `- ${fact.subject} | ${fact.predicate} | ${fact.object} (chapter ${fact.chapter})`).join('\n')}`,
    directives.length && `# Threads for this chapter\n${directives.map(line => `- ${line}`).join('\n')}`,
    notes.length && `# Course correction\n${notes.map(line => `- ${line}`).join('\n')}`,
    previous && `# How chapter ${k - 1} ended\n${tail(previous.text)}`,
    `# Now write chapter ${k} of ${book.beats.length}: "${beat.title}"
Summary: ${beat.summary}
Goal: ${beat.goal}
Conflict: ${beat.conflict}
Outcome: ${beat.outcome}
Location: ${beat.location}
Characters: ${beat.characters.join(', ')}${aim !== undefined ? `\nTarget tension: ${aim} on a 0 to 1 scale, ${tensionBand(aim)}.` : ''}

About ${words.toLocaleString('en')} words. ${previous ? 'Continue directly from where the previous chapter ended, without recapping it. ' : ''}Dramatize in scenes instead of summarizing. ${last ? `This is the final chapter: resolve the story and land ${story.ending ? ENDING_BRIEF[story.ending] : 'the ending'}.` : 'End on a turn that pulls the reader into the next chapter.'}`,
  ];
  return sections.filter(Boolean).join('\n\n');
}

function clean(text: string) {
  return text
    .replace(/^\s*(#+[^\n]*|chapter\s+\d+[^\n]*|\*\*[^\n]*\*\*)\n+/i, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export async function findContradictions(budget: Budget, bible: Bible, ledger: (Fact & { chapter: number })[], text: string) {
  const { contradictions } = await chatJson(budget, CheckSchema, {
    tier: 'writer',
    temperature: 0,
    maxTokens: 3000,
    system: 'You are a continuity editor for a novel. Reply with JSON only.',
    user: `World rules:
${bible.rules.map(rule => `- ${rule}`).join('\n') || '- none'}

Fixed character details:
${bible.characters.map(character => `- ${character.name}: ${character.look}`).join('\n')}

Established facts:
${ledger.map(fact => `- ${fact.subject} | ${fact.predicate} | ${fact.object} (chapter ${fact.chapter})`).join('\n') || '- none yet'}

New chapter:
<<<
${text}
>>>

List every statement in the new chapter that contradicts a world rule, a fixed character detail or an established fact. A change the chapter itself shows happening, such as someone moving, getting hurt or learning something, is not a contradiction.

Return JSON: { "contradictions": [{ "quote": the exact sentence from the chapter, copied verbatim, "fact": the fact it breaks, "fix": the sentence rewritten to agree with the facts }] }
Return an empty list if there are none.`,
  });
  return contradictions;
}

export function applyFixes(text: string, contradictions: Pick<Contradiction, 'quote' | 'fix'>[]) {
  return contradictions.reduce((current, { quote, fix }) => (quote && current.includes(quote) ? current.replace(quote, fix) : current), text);
}

export async function extract(budget: Budget, book: PlannedBook, k: number, text: string) {
  const open = book.threads.filter(thread => thread.opens <= k);
  return chatJson(budget, ExtractSchema, {
    tier: 'writer',
    temperature: 0,
    maxTokens: 2500,
    system: 'You track continuity for a novel. Reply with JSON only.',
    user: `Characters: ${book.bible.characters.map(character => character.name).join(', ')}
Threads so far:
${open.map(thread => `- ${thread.key}: ${thread.label}`).join('\n')}

Chapter ${k}:
<<<
${text}
>>>

Return JSON:
{
  "summary": at most 120 words in short, plain sentences with no dashes, concrete: who did what, what changed, what was revealed,
  "tension": number from 0 (calm) to 1 (peak crisis) for how tense this chapter is,
  "entities": names of the characters, places and objects that matter in this chapter,
  "facts": up to 15 durable facts this chapter establishes, as { "subject", "predicate", "object" }, for example { "subject": "Mara", "predicate": "eye colour", "object": "grey" }. Only facts that stay true later: traits, relationships, possessions, injuries, deaths, locations, dates and rules. Not passing actions.
  "closed": keys of threads this chapter fully pays off
}`,
  });
}

export type DraftReport = { energies: number[]; chosen: number };

// Several drafts of one chapter, each checked and measured, so the lowest-energy one can win.
async function bestDraft(budget: Budget, book: PlannedBook, k: number, done: readonly Chapter[], ledger: (Fact & { chapter: number })[], drafts: number, checking: boolean) {
  const beat = book.beats[k - 1];
  const { formulas } = settingsFor(book);
  const { weights, terms } = scoring(formulas);
  const system = writerSystem(book);
  const user = writerPrompt(book, k, done, ledger);
  const closedBefore = new Set(done.filter(chapter => chapter.index < k).flatMap(chapter => chapter.closed));
  const keys = new Set(book.threads.filter(thread => thread.opens <= k).map(thread => thread.key));
  const candidates = await Promise.all(Array.from({ length: drafts }, async () => {
    const text = clean(await chat(budget, { tier: 'writer', temperature: 1.1, maxTokens: 4000, system, user }));
    if (drafts === 1) return { text, found: undefined, energy: 0 };
    const [found, facts] = await Promise.all([
      checking ? findContradictions(budget, book.bible, ledger, text) : Promise.resolve([]),
      extract(budget, book, k, text),
    ]);
    const energy = draftEnergy(k, beat.target, { tension: facts.tension, claims: facts.facts.length, contradictions: found.length, closed: facts.closed.filter(key => keys.has(key)) }, book.threads, closedBefore, weights, terms);
    return { text, found, energy };
  }));
  const chosen = pickDraft(candidates.map(candidate => candidate.energy));
  return { ...candidates[chosen], report: { energies: candidates.map(candidate => candidate.energy), chosen } };
}

export async function writeChapter(budget: Budget, book: PlannedBook, k: number, done: readonly Chapter[], onDrafts?: (report: DraftReport) => void) {
  const beat = book.beats[k - 1];
  const ledger = factsAbout(book.id, [...beat.characters, beat.location]);
  const { formulas, control = DEFAULT_CONTROL } = settingsFor(book);
  const literature = formulas.literature;
  const checking = literature.on && (ledger.length > 0 || book.bible.rules.length > 0);

  const draft = await bestDraft(budget, book, k, done, ledger, Math.max(1, control.drafts), checking);
  if (control.drafts > 1) onDrafts?.(draft.report);
  let text = draft.text;

  // Check and repair up to the strictness's rounds; χ_k counts what the last check found.
  // A scored draft has already had its first check. With Literature off there is no continuity editor.
  let contradictions = 0;
  if (checking) {
    let found = draft.found;
    for (let round = 0; round < STRICT[literature.strictness].rounds; round++) {
      found ??= await findContradictions(budget, book.bible, ledger, text);
      contradictions = found.length;
      if (!found.length) break;
      text = applyFixes(text, found);
      found = undefined;
    }
  }

  text = await enforceSte(budget, text);
  const facts = await extract(budget, book, k, text);
  const keys = new Set(book.threads.filter(thread => thread.opens <= k).map(thread => thread.key));
  const chapter: Chapter = {
    bookId: book.id,
    index: k,
    title: beat.title,
    text,
    summary: facts.summary,
    entities: [...new Set([...facts.entities, ...focusOf(beat)])],
    target: beat.target,
    tension: facts.tension,
    claims: facts.facts.length,
    contradictions,
    closed: facts.closed.filter(key => keys.has(key)),
  };
  saveChapter(chapter, facts.facts);
  return chapter;
}
