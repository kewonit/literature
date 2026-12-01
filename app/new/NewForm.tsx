'use client';

import Link from 'next/link';
import { useActionState, useState, useSyncExternalStore } from 'react';

import { estimateBook } from '@/lib/book/estimate';
import { AUDIENCES, chapterCount, DEFAULT_CONTROL, DEFAULT_FORMULAS, ENDINGS, GENRES, PAGES, POVS, settingsOf, TENSES, type BookSettings, type Story } from '@/lib/book/settings';
import { bookCredits } from '@/lib/price';
import { generate, type GenerateState } from './actions';
import { ANY, Field, Segmented } from '@/app/components/controls';
import FormulaControls from './Formulas';

type Draft = { book: BookSettings };

const DEFAULTS: Draft = {
  book: { pages: 60, cover: 'type', story: {}, formulas: DEFAULT_FORMULAS, control: DEFAULT_CONTROL },
};

// The last choices are remembered in this browser. The server render and the
// hydration pass use the defaults, then the stored draft takes over.
const KEY = 'literature:new';
const subscribe = () => () => {};
const stored = () => {
  try {
    return localStorage.getItem(KEY);
  } catch {
    return null;
  }
};

// Keep a remembered choice only while the form still offers it.
const OFFERED: { [K in keyof Story]-?: readonly string[] } = { genre: GENRES, ending: ENDINGS, audience: AUDIENCES, pov: POVS, tense: TENSES };

function restore(raw: string | null): Draft {
  if (!raw) return DEFAULTS;
  try {
    const saved = JSON.parse(raw) as Partial<Draft>;
    const book = settingsOf({ ...DEFAULTS.book, ...saved.book });
    const pages = Math.min(PAGES.max, Math.max(PAGES.min, book.pages));
    const story = Object.fromEntries(Object.entries(book.story).filter(([key, value]) => OFFERED[key as keyof Story]?.includes(value as string))) as Story;
    return { book: { ...book, pages, story } };
  } catch {
    return DEFAULTS;
  }
}

const credits = (count: number) => `${count} ${count === 1 ? 'credit' : 'credits'}`;

function Problem({ state }: { state: GenerateState }) {
  if (!state) return null;
  if (state.error === 'credits') {
    return (
      <p className="error">
        This book costs {credits(state.cost)} and you have {credits(state.balance)}. <Link href="/credits">Buy credits</Link>
      </p>
    );
  }
  return <p className="error">{state.error === 'prompt' ? 'Write a little more' : 'Something went wrong. Try again.'}</p>;
}

// Story choices with "Any" first, which leaves the choice to the planner.
function Choice<K extends keyof Story>({ label, field, options, story, onChange, wrap }: {
  label: string;
  field: K;
  options: readonly NonNullable<Story[K]>[];
  story: Story;
  onChange: (story: Story) => void;
  wrap?: boolean;
}) {
  return (
    <Field label={label}>
      <Segmented
        label={label}
        wrap={wrap}
        value={(story[field] ?? ANY) as string}
        options={[ANY, ...options]}
        onChange={choice => onChange({ ...story, [field]: choice === ANY ? undefined : choice })}
      />
    </Field>
  );
}

export default function NewForm() {
  const [state, action, pending] = useActionState(generate, null);
  const raw = useSyncExternalStore(subscribe, stored, () => null);
  const [draft, setDraft] = useState<Draft | null>(null);
  const { book } = draft ?? restore(raw);

  const setBook = (patch: Partial<BookSettings>) => {
    const next = { book: { ...book, ...patch } };
    setDraft(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {}
  };
  const setStory = (story: Story) => setBook({ story });

  const chapters = chapterCount(book.pages);
  const estimate = estimateBook(book);

  return (
    <form action={action} className="stack new-form wide">
      <textarea className="field" name="prompt" rows={5} aria-label="Idea" required autoFocus />
      <input type="hidden" name="settings" value={JSON.stringify(book)} />
      <Field label="Pages" value={book.pages}>
        <input className="experiment-range" type="range" aria-label="Pages" min={PAGES.min} max={PAGES.max} step={PAGES.step} value={book.pages} onChange={event => setBook({ pages: Number(event.target.value) })} />
      </Field>
      <Choice label="Genre" field="genre" options={GENRES} story={book.story} onChange={setStory} wrap />
      <Choice label="Ending" field="ending" options={ENDINGS} story={book.story} onChange={setStory} />
      <Choice label="Audience" field="audience" options={AUDIENCES} story={book.story} onChange={setStory} />
      <div className="field-pair">
        <Choice label="Person" field="pov" options={POVS} story={book.story} onChange={setStory} />
        <Choice label="Tense" field="tense" options={TENSES} story={book.story} onChange={setStory} />
      </div>
      <Field label="Cover">
        <Segmented label="Cover" value={book.cover} onChange={cover => setBook({ cover })} options={[{ value: 'type', label: 'Typeset' }, { value: 'image', label: 'Image' }]} />
      </Field>
      <FormulaControls value={book.formulas} onChange={formulas => setBook({ formulas })} control={book.control} onControl={control => setBook({ control })} chapters={chapters} />
      <Problem state={state} />
      <div className="new-footer">
        <button className="btn" disabled={pending}>Generate</button>
        <span className="estimate" suppressHydrationWarning>
          {chapters} chapters · {credits(bookCredits(book.pages))} · ≈ {estimate.minutes} min
        </span>
      </div>
    </form>
  );
}
