import { memo } from 'react';
import type { OutputEncoding } from '../../algorithms/registry';
import { BASE64_ALPHABET, BCRYPT_ALPHABET, HEX_ALPHABET, scrambleGlyph } from '../illustrative';
import { lockedCount } from '../timeline';

interface RevealPhaseProps {
  output: string | null;
  expectedLength: number;
  encoding: OutputEncoding;
  algorithmName: string;
  local: number;
  done: boolean;
  /** Tick (~60 ms) for glyph cycling. */
  tick: number;
  seed: number;
}

const ALPHABETS: Record<OutputEncoding, string> = {
  hex: HEX_ALPHABET,
  base64: BASE64_ALPHABET,
  phc: BASE64_ALPHABET,
  bcrypt: BCRYPT_ALPHABET,
};

/**
 * Phase 4, Revealing: the output is printed onto tape. Characters lock left to right; each
 * one "strikes" as it lands. When the last one lands, the tape is cut and stamped complete.
 */
export const RevealPhase = memo(function RevealPhase({
  output,
  expectedLength,
  encoding,
  algorithmName,
  local,
  done,
  tick,
  seed,
}: RevealPhaseProps) {
  const length = output?.length ?? expectedLength;
  const locked = output ? lockedCount(length, local) : 0;
  const alphabet = ALPHABETS[encoding];
  const size = length > 200 ? 'text-sm' : length > 64 ? 'text-base sm:text-md' : 'text-md sm:text-lg';

  return (
    <div className="flex flex-col gap-4">
      <p className="tabular">
        {done ? (
          <>
            All {length} characters printed. This is the real {algorithmName} output.
          </>
        ) : (
          <>
            Printing character {Math.min(locked + 1, length)} of {length}. Characters lock in from left to right.
          </>
        )}
      </p>
      <div className="relative">
        <p
          className={`tape-strip break-all px-4 py-4 font-mono leading-relaxed tracking-[0.02em] ${size}`}
          aria-hidden="true"
        >
          {Array.from({ length }, (_, i) => {
            if (output && i < locked) {
              return (
                <span key={`l${i}`} className="strike text-ink">
                  {output[i]}
                </span>
              );
            }
            // Structural characters ($ , =) of encoded formats stay put once the result exists.
            const fixed = output && /[$,=]/.test(output[i]) ? output[i] : null;
            return (
              <span key={`u${i}`} className="text-ink-2 opacity-60">
                {fixed ?? scrambleGlyph(alphabet, i, tick, seed)}
              </span>
            );
          })}
        </p>
        {done && (
          <>
            <span className="cut-line absolute -bottom-3 left-0 right-0 block border-t-2 border-dashed border-ink" aria-hidden="true" />
            <span
              className="stamp type-display-sm absolute -top-4 right-3 border-2 border-ink bg-ground px-2 py-0.5 text-base"
              aria-hidden="true"
            >
              Complete
            </span>
          </>
        )}
      </div>
    </div>
  );
});
