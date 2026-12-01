import type { Bible, Beat, Thread } from '@/lib/book/schema';

// A small hand-written sample in the shape the planner produces.

export const prompt = 'A retired museum night guard in Ghent has kept a stolen painting in his wardrobe for forty years. His granddaughter, a stagehand, helps him put it back on Museum Night.';

export const bible: Bible = {
  title: 'Girl with a Lantern',
  logline: 'Lotte Maes clears her grandfather\'s flat and finds a painting that has been missing from the Verhaegen House since 1979. He was the night guard. They have four days to put it back on its hook.',
  genre: 'quiet caper',
  pov: 'third person limited, following Lotte Maes',
  tense: 'past',
  setting: 'Ghent, Belgium, from 10 to 18 November 2019, with a coda in December. A small museum in a merchant\'s house on the Kraanlei, a flat above a bakery in the Patershol, the opera house and a care home.',
  style: 'Plain, warm prose with dry humour. Short scenes. Times, doors and stairs carry the tension.',
  rules: [
    'Girl with a Lantern is an oil on oak panel by Adriaen Coppens, about 1650, 31 by 24 centimetres. It hung in Room 7 of the Verhaegen House.',
    'It was taken in a storm on the night of 13 November 1979, when the power failed at ten past one and the alarm had no battery.',
    'Museum Night is on Saturday 16 November 2019, from 19:00 to 01:00, with singers from the opera in the courtyard.',
    'Jef Maes moves into the Sint-Jozef care home on Monday 18 November.',
    'Crew may not enter the rooms of the museum. Every crew case is checked at the service gate.',
    'Room 7 has a camera above the door that sees the whole long wall. There is no sensor on the empty hook.',
  ],
  cover: 'A small lantern glowing on a dark oak wall beside an empty brass hook.',
  characters: [
    { name: 'Lotte Maes', role: 'A stagehand at the opera in Ghent', want: 'To help her grandfather and then end the secret', flaw: 'She cannot lie or keep a secret', voice: 'Direct and quick, with stage words like cue and blackout', look: '27, short and strong, black work clothes, a roll of tape on her belt' },
    { name: 'Jef Maes', role: 'Her grandfather, night guard at the Verhaegen House from 1968 to 2008', want: 'To put the painting back before he goes into care', flaw: 'Forty years of fear that looks like care', voice: 'Gentle and exact. He talks in rounds, keys and stairs.', look: '76, small and neat, white hair cut short, a cardigan buttoned to the top, a walking stick' },
    { name: 'Wim De Smet', role: 'Retired police inspector who led the 1979 case', want: 'To see the painting come home', flaw: 'He waits too long', voice: 'Slow and dry, with old police patience', look: '80, tall, a grey moustache, a grey raincoat, a hat in his hands' },
    { name: 'Annick Peeters', role: 'New head of security at the Verhaegen House', want: 'A museum where nothing is lost', flaw: 'Rules first, people second', voice: 'Clear and firm. She reads rules from a tablet.', look: '45, short grey hair, a black suit, a radio on her belt' },
    { name: 'Koen Maes', role: 'Lotte\'s father, Jef\'s son', want: 'To understand his mother\'s last days', flaw: 'He is away when it matters', voice: 'Tired and kind', look: '52, his mother\'s wide mouth and his father\'s careful hands' },
  ],
};

export const threads: Thread[] = [
  { key: 'painting', label: 'Will the painting go back on its hook?', opens: 1, closes: 7 },
  { key: 'why', label: 'Why did a careful night guard take the painting?', opens: 1, closes: 3 },
  { key: 'wim', label: 'What does Inspector Wim De Smet know?', opens: 2, closes: 6 },
  { key: 'camera', label: 'Can they get past Annick Peeters and her cameras?', opens: 2, closes: 7 },
  { key: 'koen', label: 'Will Jef tell his son the truth?', opens: 3, closes: 7 },
];

type SampleBeat = Omit<Beat, 'target'>;

const beat = (index: number, title: string, summary: string, location: string, characters: string[], beatThreads: string[], goal: string, conflict: string, outcome: string): SampleBeat => ({
  index, title, summary, goal, conflict, outcome, location, characters, threads: beatThreads,
});

export const beats: SampleBeat[] = [
  beat(1, 'The Wardrobe', 'Lotte clears her grandfather\'s flat before he moves into care. At the back of his wardrobe she finds the painting that was taken from Room 7 in 1979. Jef asks her to help him put it back before Monday.', 'The Patershol', ['Lotte Maes', 'Jef Maes'], ['painting', 'why'], 'Clear the flat', 'A secret in the wardrobe', 'Yes, and now she has a bigger job'),
  beat(2, 'Room Seven', 'Lotte visits the museum on the anniversary of the theft. She meets Wim De Smet, who led the case, and Annick Peeters, who shows her the new cameras. Wim sends Jef his regards.', 'The Verhaegen House', ['Lotte Maes', 'Wim De Smet', 'Annick Peeters', 'Jef Maes'], ['wim', 'camera'], 'See the wall', 'An inspector who never stopped looking', 'No, and now they are watched'),
  beat(3, 'Mieke', 'Jef tells the story of the storm night. His wife Mieke was dying and afraid of the dark, so he took the painting home for one night. Lotte agrees to help on one condition: on Monday he tells her father.', 'The Patershol', ['Lotte Maes', 'Jef Maes'], ['why', 'koen'], 'Learn the truth', 'Anger at forty years of silence', 'Yes, with a deal'),
  beat(4, 'The Cue Sheet', 'Lotte joins the opera crew for Museum Night. Jef shows her a forgotten servants\' door into Room 7. They plan the return like a scene change, but Annick will open every case and Wim has the crew list.', 'The opera, the museum and the Patershol', ['Lotte Maes', 'Jef Maes', 'Annick Peeters'], ['camera', 'painting'], 'Make a plan', 'New rules at the gate', 'Yes, but the risk is bigger'),
  beat(5, 'Museum Night', 'Lotte tells Annick the truth at the gate, and Annick laughs. At the last song Lotte reaches Room 7, but Jef has an attack of angina on the bench. She chooses him, and Wim appears in the door.', 'The Verhaegen House', ['Lotte Maes', 'Jef Maes', 'Annick Peeters', 'Wim De Smet'], ['painting', 'camera'], 'Hang the painting', 'Jef\'s heart', 'No, and they are seen'),
  beat(6, 'The Inspector', 'In the old kitchen Wim tells them that he saw the painting at Mieke\'s bedside in 1979 and said nothing. The law forgot the theft long ago. Lotte and Jef choose to stop hiding and fetch Annick.', 'The old kitchen', ['Lotte Maes', 'Jef Maes', 'Wim De Smet', 'Annick Peeters'], ['wim', 'koen'], 'Rest and decide', 'Forty years of fear', 'Yes, no more secrets'),
  beat(7, 'The Hook', 'Annick bends a rule. Lotte hangs the painting in front of the camera on the anniversary of Mieke\'s death. On Monday Jef tells Koen, who finally learns why his mother laughed at three in the morning.', 'Room 7 and Sint-Jozef', ['Lotte Maes', 'Jef Maes', 'Annick Peeters', 'Wim De Smet', 'Koen Maes'], ['painting', 'camera', 'koen'], 'Put her back', 'Rules and the last minutes before closing', 'Yes'),
];
