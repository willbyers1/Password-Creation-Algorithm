import { memo } from 'react';
import { byteToHex } from '../illustrative';

interface HexGridProps {
  bytes: number[];
  /** Bytes of the previous frame; cells that differ are marked as just changed. */
  previous?: number[];
  columns: number;
  label?: string;
  /** Number of leading cells that already hold the real final value. */
  lockedCells?: number;
  className?: string;
}

/**
 * A grid of byte cells. Changed cells take the tape fill; cells holding the real final value
 * are printed solid ink. Every state differs in fill and border, never by hue alone.
 */
export const HexGrid = memo(function HexGrid({ bytes, previous, columns, label, lockedCells = 0, className }: HexGridProps) {
  return (
    <figure className={className}>
      {label && <figcaption className="mb-1.5 text-sm text-ink-2">{label}</figcaption>}
      <div
        className="grid gap-[3px] font-mono text-cap"
        style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
        aria-hidden="true"
      >
        {bytes.map((b, i) => {
          const locked = i < lockedCells;
          const changed = !locked && previous !== undefined && previous[i] !== b;
          const style = locked
            ? 'bg-ink text-ground border-ink'
            : changed
              ? 'bg-tape text-ink border-ink'
              : 'bg-transparent text-ink border-rule';
          return (
            <span key={i} className={`flex h-7 items-center justify-center border ${style}`}>
              {byteToHex(b)}
            </span>
          );
        })}
      </div>
    </figure>
  );
});
