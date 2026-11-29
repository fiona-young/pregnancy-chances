/**
 * The breadcrumb trail: the pages passed through on the way to the current one, each with its own web address.
 * Plain data, so it is tested without a screen.
 */
import type { FlowState, StepId } from './machine.ts';
import { PAGES, hashFor } from './route.ts';
import type { Page } from './route.ts';

export interface Crumb {
  page: Page;
  label: string;
  /** The address of the page, such as "#/age". */
  href: string;
  /** The page being shown now. It is plain text rather than a link. */
  current: boolean;
}

/**
 * The questions passed through, in order, ending at the current one. A loop is collapsed: changing the ages goes
 * "ages, birth records, ages, birth records", and that reads as "ages, birth records" (and as "ages" while the ages
 * are being asked again), so the same page never appears twice in the trail.
 */
export function pathTo(state: FlowState): StepId[] {
  const out: StepId[] = [];
  const visit = (step: StepId) => {
    const at = out.indexOf(step);
    if (at >= 0) out.length = at;
    out.push(step);
  };
  for (const s of state.history) visit(s.step);
  visit(state.step);
  return out;
}

/**
 * The trail for the current screen. On the sources screen every question passed through becomes a link back, and
 * "Sources" is the page shown. Each crumb opens its page with the answers kept, as the panel of choices does.
 */
export function crumbs(state: FlowState, onSources = false): Crumb[] {
  const pages: Page[] = pathTo(state);
  if (onSources) pages.push('sources');
  const last = pages.length - 1;
  return pages.map((page, i) => ({ page, label: PAGES[page].label, href: hashFor(page), current: i === last }));
}
