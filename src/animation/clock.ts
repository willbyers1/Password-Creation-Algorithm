/**
 * Pure state machine behind useAnimationClock. Progress is stored as a 0..1 fraction so the
 * speed (duration) can change mid-run without a jump.
 */

export type ClockStatus = 'idle' | 'running' | 'paused' | 'holding' | 'done';

export interface ClockState {
  status: ClockStatus;
  progress: number;
  /** Time spent animating (excludes pauses and holds), ms. */
  activeMs: number;
  /** Time spent holding at the gate waiting for the real result, ms. */
  heldMs: number;
  /** Status to return to when resuming from pause. */
  resumeTo: 'running' | 'holding';
  /** Skip was requested while the result was not ready yet. */
  skipPending: boolean;
}

export const IDLE_CLOCK: ClockState = {
  status: 'idle',
  progress: 0,
  activeMs: 0,
  heldMs: 0,
  resumeTo: 'running',
  skipPending: false,
};

export function startClock(): ClockState {
  return { ...IDLE_CLOCK, status: 'running' };
}

/**
 * Advance the clock by `dt` ms. `gate` is the progress at which the clock must hold until the
 * real result exists (null once the result has arrived).
 */
export function advanceClock(state: ClockState, dt: number, durationMs: number, gate: number | null): ClockState {
  if (state.status === 'running') {
    let progress = state.progress + dt / durationMs;
    let status: ClockStatus = 'running';
    if (gate !== null && progress >= gate) {
      progress = gate;
      status = 'holding';
    } else if (progress >= 1 - 1e-9) {
      // tolerance: summing many dt/duration fractions can land a hair below 1
      progress = 1;
      status = 'done';
    }
    return { ...state, progress, status, activeMs: state.activeMs + dt };
  }
  if (state.status === 'holding') {
    if (gate === null) {
      if (state.skipPending) return { ...state, status: 'done', progress: 1, skipPending: false };
      return { ...state, status: state.progress >= 1 ? 'done' : 'running' };
    }
    return { ...state, heldMs: state.heldMs + dt };
  }
  return state;
}

export function skipClock(state: ClockState, gate: number | null): ClockState {
  if (state.status === 'idle' || state.status === 'done') return state;
  if (gate === null) return { ...state, status: 'done', progress: 1, skipPending: false };
  return { ...state, status: 'holding', progress: Math.max(state.progress, gate), skipPending: true };
}

export function pauseClock(state: ClockState): ClockState {
  if (state.status !== 'running' && state.status !== 'holding') return state;
  return { ...state, status: 'paused', resumeTo: state.status };
}

export function resumeClock(state: ClockState): ClockState {
  if (state.status !== 'paused') return state;
  return { ...state, status: state.resumeTo };
}
