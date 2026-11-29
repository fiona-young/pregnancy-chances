/**
 * The web address of each page. A page is a question, one of the two results screens, or the sources screen.
 *
 * The address is only the name of the page, such as "#/age". It never holds an answer: ages, pregnancy and tests
 * are health information under GDPR, and an address is copied into browser history, bookmarks and messages. The
 * answers stay in memory, so a link opened where they are not (a new tab, another device) cannot show a page that
 * needs them and starts at the first question instead. The part after "#" is not sent to any server, and it works
 * on any static host without server settings.
 *
 * Plain data and functions, so it is tested without a browser.
 */
import type { StepId } from './machine.ts';

export type Page = StepId | 'sources';

export interface PageInfo {
  /** The text after "#/". Lower-case letters and hyphens only. */
  slug: string;
  /** A short name for the breadcrumb and the browser tab. */
  label: string;
}

export const PAGES: Record<Page, PageInfo> = {
  mode: { slug: 'who', label: 'Who it is for' },
  sex: { slug: 'female-or-male', label: 'Female or male' },
  age: { slug: 'age', label: 'Age' },
  hasPartner: { slug: 'single', label: 'Currently single' },
  partnerAge: { slug: 'her-age', label: 'Her age' },
  birthShares: { slug: 'birth-records', label: 'Birth records' },
  pregnant: { slug: 'pregnant', label: 'Currently pregnant' },
  gestation: { slug: 'how-far-along', label: 'How far along' },
  tests: { slug: 'tests', label: 'Tests had' },
  chances: { slug: 'chances', label: 'Past and future chances' },
  resultsTrying: { slug: 'chances-to-conceive', label: 'Chances to conceive' },
  explore: { slug: 'explore', label: 'Explore the data' },
  sources: { slug: 'sources', label: 'Sources' },
};

// A Map, so an address such as "#/constructor" is looked up as plain text and never reaches an object's own members.
const BY_SLUG: ReadonlyMap<string, Page> = new Map((Object.keys(PAGES) as Page[]).map((p) => [PAGES[p].slug, p]));

/** The address of a page, such as "#/age". */
export const hashFor = (page: Page): string => `#/${PAGES[page].slug}`;

/** The page an address names, or null for an empty or unknown address. Anything but a known page name is refused. */
export function parseHash(hash: string): Page | null {
  const m = /^#\/?([a-z-]{1,40})\/?$/.exec(hash);
  return m ? (BY_SLUG.get(m[1]) ?? null) : null;
}

/** The title of the browser tab for a page. */
export const APP_NAME = 'Pregnancy Chances';

export const pageTitle = (page: Page): string => `${PAGES[page].label} – ${APP_NAME}`;
