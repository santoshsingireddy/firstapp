export const QUOTES: { text: string; author: string }[] = [
  { text: 'You are allowed to be both a masterpiece and a work in progress simultaneously.', author: 'Sophia Bush' },
  { text: 'Almost everything will work again if you unplug it for a few minutes, including you.', author: 'Anne Lamott' },
  { text: 'The quieter you become, the more you can hear.', author: 'Ram Dass' },
  { text: 'You do not have to be good. You only have to let the soft animal of your body love what it loves.', author: 'Mary Oliver' },
  { text: 'Rest when you\'re weary. Refresh and renew yourself. You have work to do.', author: 'Ralph Marston' },
  { text: 'Nothing can dim the light that shines from within.', author: 'Maya Angelou' },
  { text: 'Little by little, one travels far.', author: 'J.R.R. Tolkien' },
  { text: 'Be gentle with yourself, you\'re doing the best you can.', author: 'Unknown' },
  { text: 'Your calm mind is the ultimate weapon against your challenges.', author: 'Bryant McGill' },
  { text: 'Almost everything will fall into place when you fall into place with yourself.', author: 'Unknown' },
  { text: 'The present moment is the only moment available to us.', author: 'Thich Nhat Hanh' },
  { text: 'She remembered who she was and the game changed.', author: 'Lalah Delia' },
  { text: 'You are the sky. Everything else — it\'s just the weather.', author: 'Pema Chödrön' },
  { text: 'Slow living is not about doing less, it\'s about doing enough.', author: 'Unknown' },
  { text: 'Bloom where you are planted.', author: 'Saint Francis de Sales' },
];

export const AFFIRMATIONS: string[] = [
  'I am safe. I am loved. I am enough.',
  'I trust the timing of my life.',
  'My mind is calm and my heart is open.',
  'I release what I cannot control.',
  'I am gentle with myself today.',
  'I am worthy of rest and joy.',
  'My feelings are valid and I honor them.',
  'I am becoming the person I want to be.',
  'I choose peace over perfection.',
  'Softness is a strength.',
];

export const REFLECTION_PROMPTS: string[] = [
  'What made you smile today?',
  'What is one thing you are grateful for right now?',
  'How did you take care of yourself today?',
  'What is something you can let go of?',
  'What feeling do you want to sit with today?',
  'Who is someone you appreciate and why?',
  'What is a small win from this week?',
  'What does your body need right now?',
];

export const SELF_CARE_ACTIVITIES = [
  'Warm shower', 'Walk outside', 'Deep breathing', 'Tea + book',
  'Yoga', 'Face mask', 'Call a friend', 'Cook something cozy',
  'Journal', 'Dance', 'Nap', 'Stretch', 'Meditate',
];

export const MIGRAINE_TRIGGERS = [
  'Sleep', 'Stress', 'Weather', 'Screens', 'Skipped meal', 'Caffeine',
  'Hormonal', 'Dehydration', 'Loud noise', 'Bright light', 'Alcohol',
];

export const RELAXATION_CHECKLIST = [
  'Dim the lights',
  'Put phone on Do Not Disturb',
  'Take 5 deep breaths',
  'Sip warm water or tea',
  'Stretch neck and shoulders',
  'Notice 3 things you can hear',
  'Send yourself a kind thought',
];

export const DEFAULT_HABITS = [
  { name: 'Read', icon: 'book-outline', color: '#D0CEE3' },
  { name: 'Meditate', icon: 'flower-outline', color: '#E8D7DE' },
  { name: 'Walk', icon: 'walk-outline', color: '#A8BFA9' },
  { name: 'Water', icon: 'water-outline', color: '#B8C5D6' },
  { name: 'Stretch', icon: 'body-outline', color: '#E3CDA4' },
  { name: 'Sleep', icon: 'moon-outline', color: '#B5B3D4' },
];

export function quoteOfTheDay(): { text: string; author: string } {
  const dayOfYear = Math.floor(
    (Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000
  );
  return QUOTES[dayOfYear % QUOTES.length];
}

export function affirmationOfTheDay(): string {
  const dayOfYear = Math.floor(
    (Date.now() - new Date(new Date().getFullYear(), 0, 0).getTime()) / 86400000
  );
  return AFFIRMATIONS[dayOfYear % AFFIRMATIONS.length];
}
