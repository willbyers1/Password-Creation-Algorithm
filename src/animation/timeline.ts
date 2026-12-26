/** The four-phase animation timeline, expressed as fractions of total progress (0..1). */

export const ANIMATION_MS = 6500;
export const MIN_ANIMATION_MS = 4000;
export const MAX_ANIMATION_MS = 30000;
export const REDUCED_MOTION_MS = 1500;

export type PhaseId = 'input' | 'prepare' | 'mixing' | 'reveal';

export interface Phase {
  id: PhaseId;
  label: string;
  start: number;
  end: number;
}

export interface Timeline {
  phases: Phase[];
  /**
   * Progress at which the animation must wait until the real result exists.
   * Algorithms with a real round trace need it before "Mixing"; the others only before "Revealing".
   */
  gate: number;
}

/** Share of the timeline used by the reveal: 15 % for short outputs, up to 25 % for long ones. */
export function revealShare(outputLength: number): number {
  const extra = Math.max(0, outputLength - 64) / 64;
  return Math.min(0.25, 0.15 + extra * 0.1);
}

export function buildTimeline(outputLength: number, needsResultFor: 'mixing' | 'reveal'): Timeline {
  const mixEnd = 1 - revealShare(outputLength);
  const phases: Phase[] = [
    { id: 'input', label: 'Reading input', start: 0, end: 0.15 },
    { id: 'prepare', label: 'Preparing', start: 0.15, end: 0.35 },
    { id: 'mixing', label: 'Mixing', start: 0.35, end: mixEnd },
    { id: 'reveal', label: 'Revealing', start: mixEnd, end: 1 },
  ];
  return { phases, gate: needsResultFor === 'mixing' ? 0.35 : mixEnd };
}

export function phaseAt(timeline: Timeline, progress: number): Phase {
  const { phases } = timeline;
  for (const phase of phases) if (progress < phase.end) return phase;
  return phases[phases.length - 1];
}

export function phaseIndex(timeline: Timeline, phase: Phase): number {
  return timeline.phases.findIndex((p) => p.id === phase.id);
}

/** 0..1 progress within a phase. */
export function localProgress(phase: Phase, progress: number): number {
  return clamp01((progress - phase.start) / (phase.end - phase.start));
}

export const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
export const easeOutCubic = (t: number) => 1 - (1 - clamp01(t)) ** 3;
export const easeInOutCubic = (t: number) => {
  const x = clamp01(t);
  return x < 0.5 ? 4 * x * x * x : 1 - (-2 * x + 2) ** 3 / 2;
};

/**
 * Number of output characters locked so far in the reveal. Characters lock left to right on
 * an ease-out curve, so the last one locks exactly when the reveal phase ends.
 */
export function lockedCount(length: number, local: number): number {
  if (local >= 1) return length;
  return Math.min(length, Math.floor(length * easeOutCubic(local)));
}
