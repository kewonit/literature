import type { Bible, Beat, Thread } from '@/lib/book/schema';

// A hand-written sample in the exact shape the planner produces, so the
// reader, covers and formula have a finished book to show without an API key.

export const prompt = 'An archivist hired to inventory a Baltic lighthouse before its sale finds love letters addressed to a woman with her exact name, written seventy years ago.';

export const bible: Bible = {
  title: "The Keeper's Ledger",
  logline: 'An archivist makes a list of the objects in a Baltic lighthouse before its sale. She finds love letters to a woman with her exact name. She also finds a logbook page that her family hid for sixty-six years.',
  genre: 'literary mystery',
  pov: 'third person limited, following Maren Lind',
  tense: 'past',
  setting: 'Skarvö is a fictional outer island of the Stockholm archipelago. The time is late October and early November 2019. The island has granite, juniper, a closed lighthouse and a few winter residents. A ferry from Dalarö comes twice a day when the weather permits.',
  style: 'Plain, exact prose with dry humour. Weather and objects carry the feeling. Short scenes; dialogue that leaves things unsaid.',
  rules: [
    'Skarvö Light was automated in 1968 and switched off for good in 2009.',
    'The ferry leaves Dalarö at 08:10 and 15:40 and does not run in winds above 18 metres per second.',
    'The supply boat Svala sank on Kalvskär shoal on the night of 14 November 1953 with skipper Holger Ek and Aksel Nyqvist aboard.',
    'The keeper\'s logbooks for 1948 to 1968 are municipal property and must be catalogued, not removed.',
    'There is no mobile signal inside the lighthouse tower or the keeper\'s house.',
    'The inventory is due to the municipality on 8 November 2019.',
  ],
  cover: 'A white lighthouse on bare granite at dusk, its lamp dark, with a single lit window in a red house below.',
  characters: [
    { name: 'Maren Lind', role: 'Contract archivist doing the inventory', want: 'To finish the job cleanly and prove she can still work after being laid off', flaw: 'Avoids questions whose answers might hurt', voice: 'Precise, self-deprecating, practical questions', look: '34, short dark-blond hair, white scar on her left thumb, her grandfather\'s navy wool sweater' },
    { name: 'Tor Lind', role: 'Her father, retired ferry engineer in Nynäshamn', want: 'To keep the past where it is', flaw: 'Uses silence as protection', voice: 'Few words, practical advice instead of answers', look: '68, tall and stooped, hearing aid in his right ear' },
    { name: 'Elsa Berg', role: 'Oldest resident, ran the island shop for forty years', want: 'To see the truth asked for before she dies', flaw: 'Enjoys withholding', voice: 'Sharp, teasing, answers questions with questions', look: '84, long white braid, walks with a ski pole' },
    { name: 'Jonas Ek', role: 'Municipal property officer handling the sale', want: 'To clear his grandfather\'s name', flaw: 'Conflict-averse, hides his motive', voice: 'Polite, bureaucratic phrases that crack under pressure', look: '41, red rain jacket, reading glasses on a cord' },
    { name: 'Maren Sofia Lind', role: 'The keeper\'s daughter, recipient of the letters (1931 to 1998)', want: 'To protect her father', flaw: 'Loves people more than being right', voice: 'Quick, slanting, educated hand', look: 'Dark hair pinned up, a man\'s watch on her left wrist' },
    { name: 'Edvin Lind', role: 'Keeper of Skarvö Light, Maren\'s great-grandfather', want: 'To keep his light', flaw: 'Pride in the office', voice: 'Square, deliberate logbook hand', look: 'Known only from his handwriting' },
    { name: 'Aksel Nyqvist', role: 'Radio operator on Utö who wrote the letters', want: 'To marry Maren Sofia properly', flaw: 'Insists on doing things in person', voice: 'Careful, funny letters signed "A."', look: 'Young man in shirtsleeves in the midsummer photograph' },
  ],
};

export const threads: Thread[] = [
  { key: 'letters', label: 'Who wrote the letters to Maren Lind, and who was she?', opens: 1, closes: 6 },
  { key: 'sale', label: 'Will the lighthouse be sold before anything is saved?', opens: 1, closes: 11 },
  { key: 'father', label: 'What does Tor keep secret about the family?', opens: 3, closes: 10 },
  { key: 'storm', label: 'What happened on the night the Svala sank?', opens: 4, closes: 9 },
  { key: 'page', label: 'Who tore out the page for 14 November 1953, and where is it?', opens: 5, closes: 9 },
  { key: 'ek', label: 'Why does Jonas care so much about the 1953 logbook?', opens: 4, closes: 7 },
];

type SampleBeat = Omit<Beat, 'target'>;

export const beats: SampleBeat[] = [
  { index: 1, title: 'Inventory', summary: 'Maren arrives on Skarvö, gets the keys from Jonas Ek and starts the inventory. Behind a loose pantry board she finds a biscuit tin of letters addressed to Maren Lind, the first dated May 1951.', goal: 'Start the inventory cleanly', conflict: 'A ten-day deadline and an empty house', outcome: 'Yes, but the tin holds letters to her own name', location: "Keeper's house", characters: ['Maren Lind', 'Jonas Ek'], threads: ['letters', 'sale'] },
  { index: 2, title: 'Postmarks', summary: 'Maren reads forty-one letters from "A.", a radio operator on Utö. The last letter, from 12 November 1953, promises that he will come on the Svala on the fourteenth. Tor avoids her question. Elsa says that "they sent a Maren".', goal: 'Find out who the letters belong to', conflict: 'Her father deflects and Elsa teases', outcome: 'No, and the letters stop on the eve of a storm', location: 'Skarvö', characters: ['Maren Lind', 'Tor Lind', 'Elsa Berg', 'Aksel Nyqvist'], threads: ['letters'] },
  { index: 3, title: 'The Other Maren', summary: 'Elsa tells of the keeper\'s daughter who left in 1954. A parish copy reveals the keeper Edvin was Maren\'s great-grandfather and Maren Sofia her great-aunt. Tor tells her to count the logbooks and not read them.', goal: 'Learn who the first Maren was', conflict: 'Elsa withholds and Tor forbids', outcome: 'Yes, but her father keeps a secret', location: "Elsa's kitchen and the office", characters: ['Maren Lind', 'Elsa Berg', 'Tor Lind', 'Maren Sofia Lind', 'Edvin Lind'], threads: ['letters', 'father'] },
  { index: 4, title: 'Logbooks', summary: 'Jonas checks the 1953 logbook as if he knows it. He tells how the Svala sank and how the inquiry blamed the skipper. In the fog signal house the backup lamp has no mantle. Maren opens 1953, and the page for the fourteenth is gone.', goal: 'Put the logbooks in boxes and not read them', conflict: 'Jonas\'s odd interest and her own curiosity', outcome: 'No, and a day has been torn out', location: 'Office and fog signal house', characters: ['Maren Lind', 'Jonas Ek', 'Edvin Lind'], threads: ['storm', 'ek'] },
  { index: 5, title: 'Stub', summary: 'Maren documents the torn stub. A storm strands her on the island. Under the letters she finds a midsummer photograph of "M. & A.", and the 1954 inquiry states the light functioned normally all night.', goal: 'Write "page gone" and go on', conflict: 'The storm, the photograph and the words of the inquiry', outcome: 'No, and she no longer wants to move on', location: "Keeper's house in a storm", characters: ['Maren Lind', 'Maren Sofia Lind', 'Aksel Nyqvist', 'Edvin Lind'], threads: ['page', 'storm'] },
  { index: 6, title: 'A.', summary: 'Elsa names Aksel Nyqvist. She tells how Maren Sofia waited on the jetty all night. Maren Sofia then lived alone in Gothenburg until 1998, and the boy Tor visited her every summer. Jonas writes that the logbooks go on Tuesday.', goal: 'Name the letter writer', conflict: 'Elsa will not speak about the light', outcome: 'Yes, but the deadline moves closer', location: "Elsa's kitchen", characters: ['Maren Lind', 'Elsa Berg', 'Aksel Nyqvist', 'Maren Sofia Lind', 'Jonas Ek'], threads: ['letters', 'storm', 'sale'] },
  { index: 7, title: 'Grandson', summary: 'The surveyor measures the house. Jonas confesses that he is Holger Ek\'s grandson and took the sale to find the lost page. Maren admits that it is her family. She asks Tor if the light was out. He says that he will come.', goal: 'Put the office into boxes', conflict: 'Their families are on opposite sides of the same page', outcome: 'Yes, and her father finally moves', location: 'Office', characters: ['Maren Lind', 'Jonas Ek', 'Tor Lind'], threads: ['ek', 'storm', 'father', 'sale'] },
  { index: 8, title: 'Low Water', summary: 'A storm cancels the archive boat. Elsa admits she has kept the page since 1954 but will only give it to Tor. In the lamp room the spare mantle box is empty; a delivery note shows six mantles were on the Svala. Tor arrives with Jonas.', goal: 'Get the page before Tor arrives', conflict: 'Elsa refuses and the evidence is only circumstantial', outcome: 'No, but Tor steps onto the jetty', location: "Elsa's kitchen and the lamp room", characters: ['Maren Lind', 'Elsa Berg', 'Tor Lind', 'Jonas Ek'], threads: ['page', 'storm', 'father'] },
  { index: 9, title: 'The Fourteenth', summary: 'Tor asks Elsa for the envelope. The page shows that the lamp was out from 21:40 to 23:15 because there was no spare mantle. In a letter, Maren Sofia confesses that she tore it out to protect her father. Jonas confronts Tor. Maren decides that the page goes back in the book.', goal: 'Read the page', conflict: 'Sixty-six years of blame against a family\'s silence', outcome: 'Yes, and everyone in the room is changed', location: "Elsa's kitchen", characters: ['Maren Lind', 'Tor Lind', 'Elsa Berg', 'Jonas Ek', 'Edvin Lind', 'Maren Sofia Lind'], threads: ['page', 'storm'] },
  { index: 10, title: 'What Tor Knew', summary: 'On the gallery at dawn Tor tells how his aunt confided in him at fifteen and why the silence grew. He explains why he named Maren after her. Jonas secures a heritage condition and Tor writes his statement.', goal: 'Understand her father', conflict: 'Shame and a promise kept too long', outcome: 'Yes, and he writes it down', location: 'Lamp room gallery and the bench outside', characters: ['Maren Lind', 'Tor Lind', 'Jonas Ek'], threads: ['father', 'sale'] },
  { index: 11, title: 'Inventory, Final', summary: 'Maren completes the inventory with the page restored to the logbook, delivers it to the archive, and visits the Svala plaque. The board approves the sale with the heritage condition. She leaves on the 15:40 as Elsa\'s window lights up.', goal: 'Deliver the inventory', conflict: 'She must leave the island', outcome: 'Yes, with a reason to return', location: 'Dalarö and the jetty', characters: ['Maren Lind', 'Jonas Ek', 'Tor Lind', 'Elsa Berg'], threads: ['sale'] },
];
