/**
 * One requestAnimationFrame clock that drives every phase, so pause, skip and replay stay in sync.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  advanceClock,
  IDLE_CLOCK,
  pauseClock,
  resumeClock,
  skipClock,
  startClock,
  type ClockState,
} from './clock';

export interface ClockSnapshot extends ClockState {
  /** rAF timestamp of the last frame; used for idle "still working" scrambles while holding. */
  now: number;
}

export interface AnimationClock extends ClockSnapshot {
  start: () => void;
  pause: () => void;
  resume: () => void;
  skip: () => void;
  reset: () => void;
  /** Set the progress the clock may not pass until the result exists; null releases it. */
  setGate: (gate: number | null) => void;
}

/** Clamp very long frames (tab switches) so the animation does not leap forward. */
const MAX_FRAME_MS = 100;

export function useAnimationClock(durationMs: number): AnimationClock {
  const [snapshot, setSnapshot] = useState<ClockSnapshot>({ ...IDLE_CLOCK, now: 0 });
  const stateRef = useRef<ClockState>(IDLE_CLOCK);
  const gateRef = useRef<number | null>(null);
  const durationRef = useRef(durationMs);
  const rafRef = useRef<number | null>(null);
  const lastTsRef = useRef<number | null>(null);

  durationRef.current = durationMs;

  const publish = useCallback((now: number) => {
    setSnapshot({ ...stateRef.current, now });
  }, []);

  const frame = useCallback(
    (ts: number) => {
      const last = lastTsRef.current ?? ts;
      const dt = Math.min(MAX_FRAME_MS, Math.max(0, ts - last));
      lastTsRef.current = ts;
      stateRef.current = advanceClock(stateRef.current, dt, durationRef.current, gateRef.current);
      publish(ts);
      const { status } = stateRef.current;
      if (status === 'running' || status === 'holding') {
        rafRef.current = requestAnimationFrame(frame);
      } else {
        rafRef.current = null;
        lastTsRef.current = null;
      }
    },
    [publish],
  );

  const ensureLoop = useCallback(() => {
    if (rafRef.current === null) {
      lastTsRef.current = null;
      rafRef.current = requestAnimationFrame(frame);
    }
  }, [frame]);

  const stopLoop = useCallback(() => {
    if (rafRef.current !== null) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    lastTsRef.current = null;
  }, []);

  const apply = useCallback(
    (next: ClockState) => {
      stateRef.current = next;
      publish(performance.now());
      if (next.status === 'running' || next.status === 'holding') ensureLoop();
      else stopLoop();
    },
    [ensureLoop, publish, stopLoop],
  );

  const start = useCallback(() => apply(startClock()), [apply]);
  const pause = useCallback(() => apply(pauseClock(stateRef.current)), [apply]);
  const resume = useCallback(() => apply(resumeClock(stateRef.current)), [apply]);
  const skip = useCallback(() => apply(skipClock(stateRef.current, gateRef.current)), [apply]);
  const reset = useCallback(() => {
    gateRef.current = null;
    apply(IDLE_CLOCK);
  }, [apply]);
  const setGate = useCallback((gate: number | null) => {
    gateRef.current = gate;
  }, []);

  useEffect(() => stopLoop, [stopLoop]);

  return { ...snapshot, start, pause, resume, skip, reset, setGate };
}
