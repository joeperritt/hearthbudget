import { toast } from 'sonner';

/**
 * "View as" preview: the admin sees the app as another household member, view only.
 * Kept in memory only, so closing or reloading the app always returns to the real login.
 */
let active: string | null = null;
const previewedIds = new Set<string>();
let lastBlock = 0;
let lastGesture = 0;

export const isPreviewing = () => active !== null;
/** True for a user id that is, or was, previewed in this session: its snapshots are never read or written. */
export const isPreviewId = (id: string | null | undefined) => Boolean(id && previewedIds.has(id));

/** True only while this person is the one being previewed right now. */
export const isActivePreviewId = (id: string | null | undefined) => Boolean(id && active === id);

export function setPreviewUser(id: string | null) {
  active = id;
  lastGesture = 0; // loads started by entering or leaving the preview are not "taps"
  if (id) previewedIds.add(id);
}

export const markGesture = () => { lastGesture = Date.now(); };
export const recentGesture = () => Date.now() - lastGesture < 2000;
export const recentlyBlocked = () => Date.now() - lastBlock < 3000;

/** Records a blocked save; shows the small note only when the person just tapped something. */
export function noteBlocked(show: boolean) {
  lastBlock = Date.now();
  if (show) toast('Preview only', { id: 'preview-only', duration: 1800 });
}

/** Call first in anything that saves: returns true (and shows "Preview only") while previewing. */
export function blockIfPreview(): boolean {
  if (!isPreviewing()) return false;
  noteBlocked(true);
  return true;
}

/** For tests. */
export function resetPreviewForTests() { active = null; previewedIds.clear(); lastBlock = 0; lastGesture = 0; }
