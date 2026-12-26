import { describe, expect, it } from 'vitest';
import { advanceClock, pauseClock, resumeClock, skipClock, startClock } from '../src/animation/clock';
import { buildTimeline, localProgress, lockedCount, phaseAt, revealShare } from '../src/animation/timeline';
import { convergeBytes, illustrativeBytes, seedFrom } from '../src/animation/illustrative';

describe('timeline', () => {
  it('has the four phases at 0-15-35-85-100 % for short outputs', () => {
    const t = buildTimeline(64, 'mixing');
    expect(t.phases.map((p) => [p.id, p.start, p.end])).toEqual([
      ['input', 0, 0.15],
      ['prepare', 0.15, 0.35],
      ['mixing', 0.35, 0.85],
      ['reveal', 0.85, 1],
    ]);
    expect(t.gate).toBe(0.35);
    expect(buildTimeline(64, 'reveal').gate).toBe(0.85);
  });

  it('gives long outputs a longer reveal, capped at 25 %', () => {
    expect(revealShare(32)).toBe(0.15);
    expect(revealShare(97)).toBeGreaterThan(0.15);
    expect(revealShare(97)).toBeLessThan(0.25);
    expect(revealShare(700)).toBe(0.25);
  });

  it('finds the current phase and local progress', () => {
    const t = buildTimeline(32, 'reveal');
    expect(phaseAt(t, 0).id).toBe('input');
    expect(phaseAt(t, 0.2).id).toBe('prepare');
    expect(phaseAt(t, 0.5).id).toBe('mixing');
    expect(phaseAt(t, 1).id).toBe('reveal');
    expect(localProgress(t.phases[2], 0.6)).toBeCloseTo(0.5);
  });

  it('locks characters left to right and the last exactly at the end', () => {
    expect(lockedCount(60, 0)).toBe(0);
    expect(lockedCount(60, 0.5)).toBeGreaterThan(30); // ease-out: fast start
    expect(lockedCount(60, 0.999)).toBeLessThan(60);
    expect(lockedCount(60, 1)).toBe(60);
  });
});

describe('animation clock', () => {
  it('runs to completion in exactly the configured duration', () => {
    let s = startClock();
    for (let i = 0; i < 65; i++) s = advanceClock(s, 100, 6500, null);
    expect(s.status).toBe('done');
    expect(s.progress).toBe(1);
    expect(s.activeMs).toBe(6500);
  });

  it('holds at the gate until the result exists, and never finishes before it', () => {
    let s = startClock();
    for (let i = 0; i < 200; i++) s = advanceClock(s, 100, 1000, 0.85);
    expect(s.status).toBe('holding');
    expect(s.progress).toBe(0.85);
    expect(s.heldMs).toBeGreaterThan(0);
    s = advanceClock(s, 16, 1000, null); // result arrived
    expect(s.status).toBe('running');
    for (let i = 0; i < 20; i++) s = advanceClock(s, 16, 1000, null);
    expect(s.status).toBe('done');
  });

  it('skip jumps to the end, or waits at the gate when the result is pending', () => {
    expect(skipClock(startClock(), null)).toMatchObject({ status: 'done', progress: 1 });
    let s = skipClock(startClock(), 0.85);
    expect(s).toMatchObject({ status: 'holding', progress: 0.85, skipPending: true });
    s = advanceClock(s, 16, 6500, 0.85);
    expect(s.status).toBe('holding');
    s = advanceClock(s, 16, 6500, null);
    expect(s).toMatchObject({ status: 'done', progress: 1 });
  });

  it('pauses and resumes without losing progress', () => {
    let s = advanceClock(startClock(), 1000, 4000, null);
    s = pauseClock(s);
    const before = s.progress;
    s = advanceClock(s, 5000, 4000, null);
    expect(s.progress).toBe(before);
    s = resumeClock(s);
    expect(s.status).toBe('running');
  });
});

describe('illustrative frames', () => {
  it('are deterministic and converge to the target', () => {
    const seed = seedFrom([1, 2, 3]);
    expect(illustrativeBytes(seed, 5, 8)).toEqual(illustrativeBytes(seed, 5, 8));
    expect(illustrativeBytes(seed, 5, 8)).not.toEqual(illustrativeBytes(seed, 6, 8));
    expect(convergeBytes([0, 0, 0, 0], [9, 8, 7, 6], 1)).toEqual([9, 8, 7, 6]);
    expect(convergeBytes([0, 0, 0, 0], [9, 8, 7, 6], 0.5)).toEqual([9, 8, 0, 0]);
  });
});
