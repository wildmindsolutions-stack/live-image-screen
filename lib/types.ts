import type { Mode } from './workflow';

/** How much of the guest the photo shows. */
export const BODIES = ['face', 'half', 'full'] as const;
export type Body = (typeof BODIES)[number];
export type Status = 'queued' | 'running' | 'done' | 'error';
/** One picture. Creations made from the same photo share a `session`. */
export type Creation = {
  id: string;
  /** The visitor it belongs to, or `local` for this PC. Never sent to the page. */
  owner?: string;
  session: string;
  /** A ready character, `custom` for a typed idea, or `ar` for a live AR photo. */
  characterId: string;
  /** What the guest typed, or the name of the AR scene. */
  idea?: string;
  /** Secret part of the link that opens this one picture on another phone. Never sent to the page's list. */
  share?: string;
  body?: Body;
  mode: Mode;
  status: Status;
  createdAt: number;
  startedAt?: number;
  finishedAt?: number;
  step: number;
  steps: number;
  width: number;
  height: number;
  error?: string;
  /** How often the AI computer started on it. Saved, so a picture that keeps failing is not tried forever. */
  tries?: number;
  /** How many pictures are ahead in the queue (only while queued). */
  ahead?: number;
};
