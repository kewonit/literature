// Checks for the measurable writing rules of ASD-STE100 Simplified Technical
// English: short sentences, short paragraphs, no contractions, simple verb
// forms, active voice, and no dashes as punctuation. The approved dictionary
// itself is not checked here; prompts ask the model to keep to common words.

export const STE = { sentenceWords: 25, paragraphSentences: 6 };

export type SteRule = 'length' | 'dash' | 'contraction' | 'paragraph' | 'ing' | 'passive';
export type SteIssue = { rule: SteRule; text: string };

// Words in -ing that are nouns, prepositions or names, not verb forms.
const ING_NOUNS = new Set([
  'anything', 'building', 'ceiling', 'clothing', 'during', 'evening', 'everything', 'king', 'landing', 'lightning',
  'morning', 'nothing', 'painting', 'railing', 'ring', 'ruling', 'something', 'spring', 'string', 'thing', 'things',
  'wing', 'wedding', 'meeting', 'feeling', 'beginning', 'opening', 'warning', 'darling', 'sibling', 'herring', 'shilling', 'spelling',
]);

const DASH = /\s*[—–]\s*|\s+-\s+/;
const CONTRACTION = /\b[A-Za-z]+(?:n['’]t|['’](?:m|re|ll|ve|d))\b|\b(?:it|that|there|he|she|what|who|here|where|let)['’]s\b/i;
const PASSIVE = /\b(?:am|is|are|was|were|be|been|being)\s+(?:\w+ly\s+)?\w+(?:ed|en)\b/i;

export function paragraphs(text: string) {
  return text.split(/\n{2,}/).map(paragraph => paragraph.trim()).filter(Boolean);
}

// Initials and short abbreviations such as "E.", "b." or "Nov." do not end a sentence.
const ABBREVIATION = /(?:^|[\s*(])(?:[A-Za-z]|Mr|Mrs|Dr|St|No|Nov|Oct|Dec|Jan|vol|kr|M\/S)\.['"”’*)]?$/;

// Split after . ! ? (and any closing quote) when the next sentence starts.
export function sentences(paragraph: string) {
  const parts = paragraph.split(/(?<=[.!?]['"”’*)]?)\s+(?=['"“‘*(]?[A-Z0-9])/).map(sentence => sentence.trim()).filter(Boolean);
  const merged: string[] = [];
  for (const part of parts) {
    if (merged.length && ABBREVIATION.test(merged[merged.length - 1])) merged[merged.length - 1] += ` ${part}`;
    else merged.push(part);
  }
  return merged;
}

export function wordCount(sentence: string) {
  return sentence.split(/\s+/).filter(word => /[\p{L}\p{N}]/u.test(word)).length;
}

function ingWords(sentence: string) {
  return (sentence.match(/\b[a-z]+ing\b/gi) ?? []).filter(word => !ING_NOUNS.has(word.toLowerCase()) && word.length > 4);
}

export function steCheck(text: string) {
  const issues: SteIssue[] = [];
  let count = 0;
  for (const paragraph of paragraphs(text)) {
    const list = sentences(paragraph);
    count += list.length;
    if (list.length > STE.paragraphSentences) issues.push({ rule: 'paragraph', text: list[0] });
    for (const sentence of list) {
      if (wordCount(sentence) > STE.sentenceWords) issues.push({ rule: 'length', text: sentence });
      if (DASH.test(sentence)) issues.push({ rule: 'dash', text: sentence });
      if (CONTRACTION.test(sentence)) issues.push({ rule: 'contraction', text: sentence });
      if (ingWords(sentence).length) issues.push({ rule: 'ing', text: sentence });
      if (PASSIVE.test(sentence)) issues.push({ rule: 'passive', text: sentence });
    }
  }
  return { issues, sentences: count };
}

const EXPANSIONS: [RegExp, string][] = [
  [/\bcan['’]t\b/gi, 'cannot'],
  [/\bwon['’]t\b/gi, 'will not'],
  [/\bshan['’]t\b/gi, 'shall not'],
  [/\b([A-Za-z]+)n['’]t\b/g, '$1 not'],
  [/\bI['’]m\b/g, 'I am'],
  [/\b([A-Za-z]+)['’]re\b/g, '$1 are'],
  [/\b([A-Za-z]+)['’]ll\b/g, '$1 will'],
  [/\b([A-Za-z]+)['’]ve\b/g, '$1 have'],
  [/\b(it|that|there|he|she|what|who|here|where)['’]s\b/gi, '$1 is'],
  [/\blet['’]s\b/gi, 'let us'],
];

// Whether a run of text leaves a quotation or *italics* open.
function openMarks(text: string) {
  const curly = (text.match(/“/g)?.length ?? 0) - (text.match(/”/g)?.length ?? 0);
  return { quote: (text.match(/"/g)?.length ?? 0) % 2 === 1 || curly > 0, italic: (text.match(/\*/g)?.length ?? 0) % 2 === 1 };
}

// Split a long paragraph into near-equal parts of at most six sentences. Breaks
// fall between speeches where possible; a break inside a speech or a quoted
// letter closes the marks and opens them again in the next paragraph.
export function splitParagraph(paragraph: string) {
  const list = sentences(paragraph);
  const max = STE.paragraphSentences;
  if (list.length <= max) return [paragraph];
  const parts: string[] = [];
  let start = 0;
  let carry = { quote: false, italic: false };
  while (start < list.length) {
    const left = list.length - start;
    let end = list.length;
    if (left > max) {
      const ideal = start + Math.ceil(left / Math.ceil(left / max));
      const candidates = [ideal, ideal - 1, ideal + 1, ideal - 2].filter(n => n - start >= 2 && n - start <= max && list.length - n >= 1);
      const closed = candidates.find(n => {
        const marks = openMarks(list.slice(0, n).join(' '));
        return !marks.quote && !marks.italic;
      });
      end = closed ?? candidates[0] ?? start + max;
    }
    let part = list.slice(start, end).join(' ');
    part = `${carry.quote ? '"' : ''}${carry.italic ? '*' : ''}${part}`;
    const marks = openMarks(part);
    if (end < list.length) part += `${marks.italic ? '*' : ''}${marks.quote ? '"' : ''}`;
    carry = marks;
    parts.push(part);
    start = end;
  }
  return parts;
}

// Fixes that need no judgement: dashes become commas, contractions expand,
// and long paragraphs split into parts of six sentences or fewer.
export function normalizeSte(text: string) {
  return paragraphs(text)
    .map(paragraph => {
      let fixed = paragraph.replace(/(\d)\s*[–—]\s*(\d)/g, '$1-$2').replace(/\s*[—–]\s*/g, ', ').replace(/\s+-\s+/g, ', ');
      for (const [pattern, replacement] of EXPANSIONS) fixed = fixed.replace(pattern, replacement);
      fixed = fixed.replace(/, ([.!?,;:])/g, '$1').replace(/,\s*,/g, ',');
      return splitParagraph(fixed).join('\n\n');
    })
    .join('\n\n');
}

// The rules the writer and the repair pass must satisfy; -ing and passive are advisory.
export const STE_BLOCKING: SteRule[] = ['length', 'dash', 'contraction', 'paragraph'];

export const STE_RULES = `Write in ASD-STE100 Simplified Technical English:
- Keep sentences to 20 words or fewer, never more than 25.
- Put one idea in each sentence and no more than six sentences in a paragraph.
- Use the active voice and simple tenses: simple present, simple past, simple future. Avoid -ing verb forms.
- Use common words with one meaning each. Use the same word for the same thing every time.
- Do not use contractions. Write "do not", "I am", "it is".
- Do not use em dashes or en dashes. Use a full stop or a comma.`;
