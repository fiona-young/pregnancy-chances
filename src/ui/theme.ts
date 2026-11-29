import { useColorScheme } from 'react-native';
import type { SourceStatus } from '../model/types.ts';

export interface Theme {
  bg: string;
  card: string;
  text: string;
  muted: string;
  primary: string;
  /** The second colour, for a second series in a plot. */
  accent: string;
  /** The third colour, for your own figure beside the standard for now and the standard for an age compared with. */
  own: string;
  onPrimary: string;
  border: string;
  track: string;
  error: string;
  status: Record<SourceStatus, string>;
  /** Backgrounds for the stages of a current pregnancy: done (green), could be done but not recorded (yellow), still to come (grey). */
  stage: Record<'done' | 'notRecorded' | 'upcoming', { bg: string; border: string }>;
  /** The empty part of a bar drawn on one of those backgrounds. */
  stageTrack: string;
}

const light: Theme = {
  bg: '#faf8f5',
  card: '#ffffff',
  text: '#1f2430',
  muted: '#566070',
  primary: '#34568b',
  accent: '#b8621b',
  own: '#2b7a78',
  onPrimary: '#ffffff',
  border: '#ddd7cd',
  track: '#ebe6dd',
  error: '#a12b2b',
  status: { published: '#23704a', derived: '#34568b', extrapolated: '#8f5608', assumption: '#a12b2b' },
  stage: {
    done: { bg: '#ddf0e2', border: '#7ab592' },
    notRecorded: { bg: '#fcf0bd', border: '#d6b542' },
    upcoming: { bg: '#ecebe8', border: '#d3d0c9' },
  },
  stageTrack: 'rgba(31, 36, 48, 0.14)',
};

const dark: Theme = {
  bg: '#14171d',
  card: '#1d222b',
  text: '#eef0f4',
  muted: '#a9b2c0',
  primary: '#8fb0e8',
  accent: '#f0b866',
  own: '#6fcfc7',
  onPrimary: '#10151d',
  border: '#343b48',
  track: '#2a303b',
  error: '#ff9b9b',
  status: { published: '#7bd3a0', derived: '#8fb0e8', extrapolated: '#f0b866', assumption: '#ff9b9b' },
  stage: {
    done: { bg: '#1d3a2a', border: '#438a62' },
    notRecorded: { bg: '#40371a', border: '#98802a' },
    upcoming: { bg: '#2a2f38', border: '#3f4652' },
  },
  stageTrack: 'rgba(238, 240, 244, 0.18)',
};

export function useTheme(): Theme {
  return useColorScheme() === 'dark' ? dark : light;
}

export const space = { xs: 4, sm: 8, md: 16, lg: 24, xl: 32 } as const;
