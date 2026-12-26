import { memo } from 'react';
import { clamp01 } from '../timeline';

/**
 * A length of 8-track paper tape. Each frame is one byte: a punched (ink) hole is a 1-bit,
 * an empty guide ring is a 0-bit. The small sprocket hole sits between tracks 3 and 4, as on
 * real 8-level teleprinter tape. Bits run top (most significant) to bottom.
 */

interface FrameProps {
  byte: number | null;
  /** 0..1: how far this frame has been punched (holes punch top to bottom). */
  punch: number;
}

export const TapeFrame = memo(function TapeFrame({ byte, punch }: FrameProps) {
  const holes = [];
  for (let row = 0; row < 8; row++) {
    const bit = 7 - row;
    const on = byte !== null && ((byte >> bit) & 1) === 1;
    const t = clamp01(punch * 8 - row);
    holes.push(
      <span key={row} className="relative block h-2 w-2 rounded-full border border-rule sm:h-2.5 sm:w-2.5">
        {on && (
          <span
            className="absolute -inset-px rounded-full bg-ink"
            style={{ transform: `scale(${t})`, opacity: t > 0 ? 1 : 0 }}
          />
        )}
      </span>,
    );
    if (row === 2) {
      holes.push(<span key="sprocket" className="block h-1 w-1 rounded-full bg-ink-2" />);
    }
  }
  return <span className="flex w-[18px] flex-col items-center gap-[3px] py-2 sm:w-[22px]">{holes}</span>;
});

interface BlankTapeProps {
  frames: number;
}

/** Unpunched tape: guide rings and sprocket holes only (empty state). */
export function BlankTape({ frames }: BlankTapeProps) {
  return (
    <div className="tape-strip flex overflow-hidden" aria-hidden="true">
      {Array.from({ length: frames }, (_, i) => (
        <TapeFrame key={i} byte={null} punch={0} />
      ))}
    </div>
  );
}

interface ByteTapeProps {
  bytes: ArrayLike<number>;
  /** 0..1 overall progress; frames punch left to right across it. */
  progress: number;
  label: string;
}

/** A labelled tape of raw bytes (salt, IV), punched left to right with hex underneath. */
export function ByteTape({ bytes, progress, label }: ByteTapeProps) {
  const n = bytes.length;
  return (
    <figure className="flex flex-col gap-2">
      <figcaption className="text-sm">
        <span className="font-semibold">{label}</span>
        <span className="text-ink-2"> ({n} bytes)</span>
      </figcaption>
      <div className="flex flex-wrap gap-y-3" aria-hidden="true">
        {Array.from(bytes, (b, i) => {
          const start = n <= 1 ? 0 : (i / n) * 0.75;
          const t = clamp01((progress - start) / 0.25);
          return (
            <span key={i} className="flex flex-col items-center">
              <span className="tape-strip block">
                <TapeFrame byte={b} punch={t} />
              </span>
              <span className="mt-1 font-mono text-cap text-ink-2" style={{ opacity: t > 0.99 ? 1 : 0 }}>
                {b.toString(16).padStart(2, '0')}
              </span>
            </span>
          );
        })}
      </div>
    </figure>
  );
}
