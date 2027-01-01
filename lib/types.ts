import type { Mode } from './workflow';

export type Status = 'queued' | 'running' | 'done' | 'error';
/** One picture. Creations made from the same photo share a `session`. */
export type Creation = {
  id: string;
  /** The visitor it belongs to, or `local` for this PC. Never sent to the page. */
  owner?: string;
  session: string;
  characterId: string;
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
  /** How many pictures are ahead in the queue (only while queued). */
  ahead?: number;
};
