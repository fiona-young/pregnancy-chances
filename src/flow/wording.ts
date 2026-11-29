import type { StepId, Voice } from './machine.ts';

export interface Prompt {
  title: string;
  hint?: string;
}

const pick = (voice: Voice, you: string, subject: string, partner: string): string =>
  voice === 'you' ? you : voice === 'subject' ? subject : partner;

const SMALL_NUMBERS = [
  'zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen',
  'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen',
];
const TENS = ['', '', 'twenty', 'thirty', 'forty'];

/** A whole number from 1 to 49 in words ("five", "twenty-one"), so a gap of years reads "Five years older". */
function numberWord(n: number): string {
  if (n < 20) return SMALL_NUMBERS[n];
  const ones = n % 10;
  return ones === 0 ? TENS[n / 10] : `${TENS[Math.floor(n / 10)]}-${SMALL_NUMBERS[ones]}`;
}

/**
 * An age as a gap from hers, in words: "Five years older", "One year younger" or "Same age". This is the one wording
 * for an age compared with, in the dropdown, the plots and the list of starting ages.
 */
export function gapText(gap: number): string {
  if (gap === 0) return 'Same age';
  const words = numberWord(Math.abs(gap));
  return `${words[0].toUpperCase()}${words.slice(1)} ${Math.abs(gap) === 1 ? 'year' : 'years'} ${gap > 0 ? 'older' : 'younger'}`;
}

/**
 * One choice of the "Age to compare with" dropdown, as a gap from her age: "Five years older (age 42)",
 * "One year older (age 38)", "Three years younger (age 30)" or "Same age (age 37)".
 */
export function compareLabel(age: number, other: number): string {
  return `${gapText(other - age)} (age ${other})`;
}

/** The age being compared with, as a series label: "Now (age 33)" for her own age, else "Five years older (age 38)". */
export function comparedSeriesLabel(age: number, other: number): string {
  const d = other - age;
  return d === 0 ? `Now (age ${other})` : `${gapText(d)} (age ${other})`;
}

/** The question for a step, in the voice the user is speaking in: you, the subject, or she. */
export function promptFor(step: StepId, voice: Voice, sex?: 'female' | 'male'): Prompt {
  switch (step) {
    case 'mode':
      return {
        title: 'Is this for you, or is it theoretical?',
        hint: 'Theoretical means exploring numbers for a hypothetical person. Or explore the data: look at the first birth and conception figures for any ages, with no questions.',
      };
    case 'age':
      return {
        title: pick(voice, 'How old are you?', 'How old is the subject?', 'How old is she?'),
        hint:
          sex === 'female'
            ? 'The model covers ages 18 to 50 for the person who would carry the pregnancy.'
            : sex === 'male'
              ? 'The birth records cover men aged 18 to 86.'
              : undefined,
      };
    case 'sex':
      return {
        title: pick(voice, 'Are you female or male?', 'Is the subject female or male?', 'Is she female or male?'),
        hint: 'This chooses whose age drives the model, and sets the ages offered next: up to 50 for a woman, up to 86 for a man.',
      };
    case 'hasPartner':
      // Asked as "single", so "Yes" means there is no partner (the stored answer is hasPartner: false).
      return {
        title: pick(voice, 'Are you currently single?', 'Is the subject currently single?', 'Are they currently single?'),
        hint: 'If not, the next question is the age of his female partner, who would carry the pregnancy.',
      };
    case 'partnerAge':
      return { title: 'How old is she?' };
    case 'birthShares':
      return {
        title: 'Who has a first birth at these ages',
        hint: "Shares of US first births in 2025 (NCHS). A first birth is the mother's first child; the father may already have children. These are not the chance for one person.",
      };
    case 'pregnant':
      return { title: pick(voice, 'Are you currently pregnant?', 'Is the subject currently pregnant?', 'Is she currently pregnant?') };
    case 'gestation':
      return {
        title: pick(voice, 'How far along are you?', 'How far along is the mother?', 'How far along is she?'),
        hint: 'Weeks and days, counted from the first day of the last period.',
      };
    case 'tests':
      return {
        title: pick(voice, 'Which tests have you had?', 'Which tests has the mother had?', 'Which tests has she had?'),
        hint: 'Tick only tests with a normal result. A test that has not happened yet cannot be ticked.',
      };
    case 'chances':
      return { title: pick(voice, 'Your chances, past and future', "The subject's chances, past and future", 'Her chances, past and future') };
    case 'resultsTrying':
      return { title: 'Chances to conceive' };
    case 'explore':
      return { title: 'Explore the data', hint: 'Choose which data to look at, and change the ages on the page.' };
  }
}
