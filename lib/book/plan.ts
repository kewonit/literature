import { chatJson, type Budget } from '@/lib/llm';
import { chapterTargets, climaxChapter } from '@/lib/math/escalation';
import { normalize } from '@/lib/math/coherence';
import { BibleSchema, OutlineSchema, type Bible, type Beat, type Outline } from './schema';
import { DEFAULT_FORMULAS, ENDING_BRIEF, escalationOf, storyBrief, threadsWanted, type BookSettings, type Story } from './settings';

const PLANNER = 'You are a novelist and story architect who plans books that stay coherent from 5 to 200 pages. Write every text field in plain ASD-STE100 Simplified Technical English: short sentences, active voice, no contractions and no dashes. Reply with JSON only.';

type Plan = Pick<BookSettings, 'story' | 'formulas'>;

export async function planBible(budget: Budget, idea: string, chapters: number, story: Story = {}, words = 1200) {
  const brief = storyBrief(story);
  const bible = await chatJson(budget, BibleSchema, {
    tier: 'planner',
    system: PLANNER,
    maxTokens: 6000,
    validate: value => (story.pov && !value.pov.toLowerCase().includes(story.pov.toLowerCase()) ? [`The author asked for ${story.pov.toLowerCase()} person; "pov" is "${value.pov}".`] : []),
    user: `Idea: ${idea}
Length: ${chapters} chapters of about ${words.toLocaleString('en')} words each.
${brief.length ? `\nThe author asks for:\n${brief.map(line => `- ${line}`).join('\n')}\n` : ''}
Create the story bible as JSON:
{
  "title": string,
  "logline": one sentence,
  "genre": string,
  "pov": for example "third person limited, following Mara",
  "tense": "past" or "present",
  "setting": 2-3 sentences on place, era and texture,
  "style": 2-3 sentences describing the prose voice,
  "rules": up to 8 hard facts about the world that must never be contradicted,
  "cover": one striking, concrete image for the cover art, described in a sentence, with no text in it,
  "characters": 2 to 8 of { "name", "role", "want", "flaw", "voice": how they speak, "look": fixed physical details }
}

Keep the cast small enough to track and specific enough to be vivid. Avoid overused names such as Elara, Kael, Lyra, Seraphina or Thorne.`,
  });
  return story.tense ? { ...bible, tense: story.tense === 'Past' ? 'past' as const : 'present' as const } : bible;
}

// The outline brief follows the formulas: tension targets from the escalation
// curve, a thread schedule, and the chosen ending. Each part drops out when off.
export function outlineBrief(bible: Bible, chapters: number, { story, formulas }: Plan) {
  const params = escalationOf(formulas);
  const targets = chapterTargets(chapters, params);
  const climax = climaxChapter(chapters, params);
  const wanted = threadsWanted(formulas, chapters);
  const arc = formulas.escalation.on
    ? `Each chapter has a target tension from the story arc, where 0 is calm and 1 is the peak crisis. Design every chapter so its stakes match its target:
${targets.map((target, i) => `${i + 1}: ${target}`).join(', ')}`
    : 'Shape the rise and fall of tension as the story needs.';
  const threads = wanted
    ? `\n\nAlso plan ${wanted} narrative threads: mysteries, promises, debts, relationships or objects the reader waits on. Each thread opens in one chapter and pays off in a later chapter, no later than ${chapters}. Open most threads in the first half and pay most off in the second half.${formulas.escalation.on ? ` The central thread pays off in chapter ${climax}, the climax.` : ''}`
    : '';
  const ending = story.ending ? `\n\nThe book needs ${ENDING_BRIEF[story.ending]}.` : '';
  return `Story bible:
${JSON.stringify(bible)}

Plan exactly ${chapters} chapters. ${arc}${threads}${ending}

Return JSON:
{
  "threads": ${wanted ? '[{ "key": "kebab-case-id", "label": what the reader is waiting to learn or see, "opens": chapter number, "closes": chapter number }]' : '[] (this book has no planned threads)'},
  "beats": [{
    "index": chapter number from 1,
    "title": short chapter title,
    "summary": 2-3 sentences of what happens,
    "goal": what the point-of-view character wants in this chapter,
    "conflict": what stands in the way,
    "outcome": how the situation changes, preferably "yes, but" or "no, and",
    "location": where it happens,
    "characters": names from the bible who appear,
    "threads": ${wanted ? 'keys of threads this chapter opens, advances or pays off' : '[]'}
  }]
}
${wanted ? '\nEvery thread key must appear in the beats of the chapter where it opens and the chapter where it closes.' : ''}`;
}

export async function planOutline(budget: Budget, bible: Bible, chapters: number, plan: Plan = { story: {}, formulas: DEFAULT_FORMULAS }) {
  // Targets are stored even when the curve is off; they only steer the prompts when it is on.
  const targets = chapterTargets(chapters, escalationOf(plan.formulas));
  const outline = await chatJson(budget, OutlineSchema, {
    tier: 'planner',
    system: PLANNER,
    maxTokens: 16000,
    validate: value => validateOutline(value, bible, chapters, threadsWanted(plan.formulas, chapters)),
    user: outlineBrief(bible, chapters, plan),
  });
  const beats: Beat[] = outline.beats.map((beat, i) => ({ ...beat, target: targets[i] }));
  return { beats, threads: outline.threads };
}

export function validateOutline(outline: Outline, bible: Bible, chapters: number, threads?: number) {
  const problems: string[] = [];
  if (outline.beats.length !== chapters) problems.push(`Expected exactly ${chapters} beats, got ${outline.beats.length}.`);
  if (threads !== undefined && outline.threads.length !== threads) problems.push(`Expected exactly ${threads} threads, got ${outline.threads.length}.`);
  outline.beats.forEach((beat, i) => {
    if (beat.index !== i + 1) problems.push(`Beat ${i + 1} has index ${beat.index}; indexes must run 1 to ${chapters} in order.`);
  });

  const names = bible.characters.map(character => normalize(character.name));
  const knownName = (name: string) => names.some(full => full === normalize(name) || full.split(' ').includes(normalize(name)));
  const unknown = new Set(outline.beats.flatMap(beat => beat.characters.filter(name => !knownName(name))));
  if (unknown.size) problems.push(`Unknown characters ${[...unknown].join(', ')}; use only bible names: ${bible.characters.map(c => c.name).join(', ')}.`);

  const keys = new Set<string>();
  for (const thread of outline.threads) {
    if (keys.has(thread.key)) problems.push(`Thread key "${thread.key}" is duplicated.`);
    keys.add(thread.key);
    if (!(thread.opens >= 1 && thread.opens < thread.closes && thread.closes <= chapters)) {
      problems.push(`Thread "${thread.key}" opens ${thread.opens} and closes ${thread.closes}; it needs 1 ≤ opens < closes ≤ ${chapters}.`);
      continue;
    }
    for (const at of [thread.opens, thread.closes]) {
      if (!outline.beats[at - 1]?.threads.includes(thread.key)) problems.push(`Thread "${thread.key}" must be listed in chapter ${at}'s threads.`);
    }
  }
  const stray = new Set(outline.beats.flatMap(beat => beat.threads.filter(key => !keys.has(key))));
  if (stray.size) problems.push(`Beats reference undefined threads: ${[...stray].join(', ')}.`);
  return problems;
}
