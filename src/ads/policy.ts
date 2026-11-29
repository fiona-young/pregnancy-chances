import type { Page } from '../flow/route.ts';

/**
 * The only pages an advert may appear on: the start, the explorer and the sources. None of them holds anything about
 * the person. Every page after a personal answer (an age, being pregnant, tests had) is left out on purpose: an advert
 * reads the page it is on and its address, and the address names the page ("#/chances-to-conceive"). Add a page here
 * only if it is reached without a personal answer.
 */
export const AD_PAGES: readonly Page[] = ['mode', 'explore', 'sources'];

export const adAllowedOn = (page: Page): boolean => AD_PAGES.includes(page);
