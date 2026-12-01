import type { Bible, Beat, Thread } from '@/lib/book/schema';

// A hand-written sample of about 200 pages, in the shape the planner produces.

export const prompt = 'A hospital pharmacist from Mumbai trains to swim the English Channel. Her father stopped three kilometres from France in 1989 and never said why.';

export const bible: Bible = {
  title: 'Three Kilometres from France',
  logline: 'Meera Joshi trains to swim the English Channel. Her father stopped three kilometres from France in 1989. She learns why only when the same pilot takes her out into the dark.',
  genre: 'sports drama',
  pov: 'third person limited, following Meera Joshi',
  tense: 'past',
  setting: 'Dover, Folkestone and the English Channel from June to September 2019. Some scenes are in Leicester and in Mumbai, at Juhu beach and in a flat in Dadar.',
  style: 'Plain, exact prose with dry humour. Cold water, tides and the body carry the feeling. Short scenes and short sentences.',
  rules: [
    'A solo swimmer may wear one standard costume, one cap and goggles. A wetsuit is not permitted.',
    'The swimmer must not touch the boat or any person during the swim. If she does, the swim ends.',
    'Each swimmer must complete a six-hour qualifying swim in water of 16 degrees or less.',
    'The pilot decides when the swim starts inside the booked tide slot.',
    'Feeds come from the boat on a rope every thirty minutes.',
    'Meera has the neap tide slot of 26 August to 2 September 2019 with pilot Ray Coates on the boat Lady Grace.',
  ],
  cover: 'One yellow swim cap on a dark sea at dawn, with the small light of a pilot boat behind it.',
  characters: [
    { name: 'Meera Joshi', role: 'Hospital pharmacist in Leicester, born in Mumbai', want: 'To swim from England to France', flaw: 'She does everything alone and does not ask for help', voice: 'Dry and exact. She counts things.', look: '44, short and strong in the shoulders, hair cut very short, a silver toe ring' },
    { name: 'Vasant Joshi', role: 'Her father, a retired school teacher in Mumbai', want: 'To keep his story to himself', flaw: 'Pride that looks like modesty', voice: 'Proverbs and cricket. Few words on the telephone.', look: '77, thin, heavy black spectacles, a right hand that shakes from Parkinson disease' },
    { name: 'Arun Mehta', role: 'Her husband, a mathematics teacher in Leicester', want: 'A normal life with his wife in it', flaw: 'He hides worry inside jokes', voice: 'Gentle jokes and numbers', look: '46, tall, a grey beard, always in a cardigan' },
    { name: 'Ray Coates', role: 'Channel pilot from Folkestone, skipper of the Lady Grace', want: 'One more good season before he stops', flaw: 'He holds a grudge for decades', voice: 'Short and nautical. He calls everybody love.', look: '71, big, a red face, the top of his left index finger missing' },
    { name: 'Kasia Nowak', role: 'Nurse in Folkestone who trains at Dover harbour', want: 'To swim the Channel for her brother Tomasz', flaw: 'She will not admit pain', voice: 'Fast, warm, a little Polish grammar', look: '31, tall, a long blond plait, a small swallow tattoo on her left ankle' },
    { name: 'Bill Hartley', role: 'Observer for the Channel Swimming and Piloting Federation', want: 'A correct record', flaw: 'Rules before feelings', voice: 'Formal and precise', look: '66, small, a flat cap, a clipboard in a plastic bag' },
    { name: 'Jo Pearce', role: 'Leader of the Saturday beach crew at Dover harbour', want: 'To get every swimmer across safe', flaw: 'Too loud for some people', voice: 'Loud and kind', look: '58, a wide sun hat, a red fleece, a whistle on a cord' },
  ],
};

export const threads: Thread[] = [
  { key: 'father', label: 'Why did Vasant stop three kilometres from France, and why did he never speak of it?', opens: 1, closes: 15 },
  { key: 'marriage', label: 'Can Meera and Arun stay close through the cost and the absence?', opens: 1, closes: 19 },
  { key: 'qualifier', label: 'Can Meera finish six hours in water of 15 degrees?', opens: 3, closes: 7 },
  { key: 'pilot', label: 'Will Ray Coates agree to pilot the daughter of Vasant Joshi?', opens: 4, closes: 9 },
  { key: 'kasia', label: 'Will Kasia reach France for her brother?', opens: 5, closes: 12 },
  { key: 'pebble', label: 'Will Meera bring her father a pebble from France?', opens: 6, closes: 20 },
  { key: 'window', label: 'Will the weather open a window inside the slot?', opens: 13, closes: 16 },
  { key: 'landing', label: 'Will Meera land in France?', opens: 16, closes: 18 },
];

type SampleBeat = Omit<Beat, 'target'>;

const beat = (index: number, title: string, summary: string, location: string, characters: string[], beatThreads: string[], goal: string, conflict: string, outcome: string): SampleBeat => ({
  index, title, summary, goal, conflict, outcome, location, characters, threads: beatThreads,
});

export const beats: SampleBeat[] = [
  beat(1, 'Juhu', 'Meera tells Arun that she has a slot to swim the Channel. She remembers how her father taught her to swim at Juhu. On the telephone, her father says only that she must swim close to the boat.', 'Leicester', ['Meera Joshi', 'Arun Mehta', 'Vasant Joshi'], ['father', 'marriage'], 'Tell her family', 'Arun is afraid and her father is silent', 'Yes, but nobody is happy'),
  beat(2, 'The Cost', 'Meera and Arun count the cost of the swim. Her booked pilot retires and she loses her slot. A pilot in Folkestone has a cancellation.', 'Leicester', ['Meera Joshi', 'Arun Mehta'], ['marriage'], 'Keep the plan alive', 'Money and a lost pilot', 'Yes, but the only pilot is a stranger'),
  beat(3, 'Dover Harbour', 'Meera swims for the first time in Dover harbour at 13 degrees. Jo Pearce explains the six-hour qualifying swim. Meera meets Kasia.', 'Dover harbour', ['Meera Joshi', 'Jo Pearce', 'Kasia Nowak'], ['qualifier'], 'Survive the cold', 'Her body does not know cold water', 'No, and the qualifier looks impossible'),
  beat(4, 'Lady Grace', 'Meera meets Ray Coates in Folkestone. He sees her surname and remembers her father. He refuses to take her.', 'Folkestone harbour', ['Meera Joshi', 'Ray Coates'], ['pilot', 'father'], 'Get a pilot', 'Ray has an old grudge', 'No, and she does not know why'),
  beat(5, 'Kasia', 'Meera and Kasia train together. Kasia swims for her brother, who drowned in the Baltic. Kasia has a slot in July.', 'Dover harbour', ['Meera Joshi', 'Kasia Nowak', 'Jo Pearce'], ['kasia'], 'Find a training partner', 'Kasia hides her pain', 'Yes, a friend'),
  beat(6, 'The Call', 'Meera tells her father that Ray Coates may be her pilot. He goes silent. He asks her to bring him a pebble from France.', 'Leicester and Dadar', ['Meera Joshi', 'Vasant Joshi'], ['pebble', 'father', 'pilot'], 'Learn about 1989', 'Her father will not talk', 'No, but he asks for a pebble'),
  beat(7, 'Six Hours', 'Meera swims her qualifying six hours in 15 degree water. At hour five she shakes and nearly stops. Kasia swims the last half hour beside her.', 'Dover harbour', ['Meera Joshi', 'Kasia Nowak', 'Jo Pearce'], ['qualifier'], 'Finish six hours', 'The cold takes her hands and her mind', 'Yes, with help that she did not ask for'),
  beat(8, 'Arun Comes to Dover', 'Arun spends a weekend at Dover and watches the beach crew. He offers to crew on the boat. They talk about money and time.', 'Dover', ['Meera Joshi', 'Arun Mehta', 'Jo Pearce'], ['marriage'], 'Bring Arun into the plan', 'He feels outside her life', 'Yes, but a doubt stays'),
  beat(9, 'Terms', 'Ray agrees to pilot Meera after her qualifier, on one condition. She must do exactly what he says, because her father did not.', 'Folkestone harbour', ['Meera Joshi', 'Ray Coates'], ['pilot', 'father'], 'Win Ray over', 'His terms point at her father', 'Yes, but with a warning'),
  beat(10, 'Feeds', 'Meera trains through the night and learns to take feeds every thirty minutes. Bill Hartley explains the rules. Meera swims seven hours.', 'Dover harbour at night', ['Meera Joshi', 'Bill Hartley', 'Kasia Nowak', 'Jo Pearce'], ['window'], 'Learn the night', 'Dark water and fear', 'Yes, she can swim in the dark'),
  beat(11, 'Kasia Goes', 'Meera crews for Kasia on her July swim. Kasia swims strongly for eleven hours.', 'The Channel', ['Meera Joshi', 'Kasia Nowak'], ['kasia'], 'Help Kasia cross', 'The tide and the cold', 'Yes, at first'),
  beat(12, 'Cold', 'Kasia becomes confused and stops eight kilometres from France. The crew pull her out with hypothermia. She survives, and she offers to crew for Meera.', 'The Channel and Dover', ['Meera Joshi', 'Kasia Nowak'], ['kasia'], 'Keep Kasia safe', 'Kasia will not stop', 'No, and Meera is afraid'),
  beat(13, 'The Slot', 'Meera and Arun wait in Dover through the first days of the slot. The wind stays strong. Ray says not today, every day.', 'Dover', ['Meera Joshi', 'Arun Mehta', 'Ray Coates'], ['window', 'marriage'], 'Get a start', 'Weather and nerves', 'No, and time runs out'),
  beat(14, 'The Record', 'Bill helps Meera find the observer record of her father\'s swim. One line says that the swimmer left the water to assist. Ray will not explain.', 'Folkestone', ['Meera Joshi', 'Bill Hartley', 'Ray Coates'], ['father'], 'Read the record', 'A line that makes no sense', 'Yes, but it raises a new question'),
  beat(15, 'What Happened in 1989', 'Ray tells the story. Near France, two boys fell from a capsized dinghy. Vasant swam to one boy and held him until the boat came, and that ended his swim.', 'Folkestone harbour', ['Meera Joshi', 'Ray Coates', 'Arun Mehta'], ['father'], 'Learn the truth', 'Ray promised to keep it secret', 'Yes, and it changes her'),
  beat(16, 'The Window', 'Ray calls at ten at night. They start from Shakespeare Beach at ten past one. Meera swims into the dark.', 'Shakespeare Beach and the Channel', ['Meera Joshi', 'Ray Coates', 'Arun Mehta', 'Kasia Nowak', 'Bill Hartley'], ['window', 'landing'], 'Start the swim', 'Fear and the dark', 'Yes, she is in the water'),
  beat(17, 'The Separation Zone', 'In the middle of the Channel, jellyfish sting her and her shoulder fails. At hour nine she wants to stop. A message from her father comes to the boat.', 'The middle of the Channel', ['Meera Joshi', 'Arun Mehta', 'Kasia Nowak', 'Ray Coates', 'Vasant Joshi'], ['landing', 'marriage'], 'Keep swimming', 'Pain and doubt', 'Yes, but barely'),
  beat(18, 'Three Kilometres', 'The tide turns near France. Ray tells her that this is where her father stopped. She swims past the place and lands on the rocks of Cap Gris-Nez.', 'Cap Gris-Nez', ['Meera Joshi', 'Ray Coates', 'Bill Hartley', 'Arun Mehta', 'Kasia Nowak'], ['landing'], 'Reach France', 'The tide pushes her away', 'Yes'),
  beat(19, 'The Way Back', 'On the boat back to Dover, Bill signs the record. Meera and Arun talk about what comes next.', 'The Lady Grace', ['Meera Joshi', 'Arun Mehta', 'Bill Hartley', 'Ray Coates', 'Kasia Nowak'], ['marriage'], 'Come home', 'Exhaustion and what the swim cost', 'Yes, together'),
  beat(20, 'The Pebble', 'Meera flies to Mumbai and gives her father the pebble. They go to Juhu beach at sunset.', 'Dadar and Juhu', ['Meera Joshi', 'Vasant Joshi', 'Arun Mehta'], ['pebble'], 'Give the pebble', 'An old silence', 'Yes'),
];
