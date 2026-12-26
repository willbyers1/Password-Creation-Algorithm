import { memo } from 'react';
import { byteHex, type CharInfo } from '../../lib/password';
import { clamp01 } from '../timeline';
import { TapeFrame } from './Tape';

interface InputPhaseProps {
  chars: CharInfo[];
  byteLength: number;
  local: number;
}

/** Bytes shown as punched frames; longer inputs are summarized so the stage keeps its size. */
const MAX_FRAMES = 48;

/**
 * Phase 1, Reading: the password is punched into tape. Each character's UTF-8 bytes become
 * frames of eight hole positions. Frames punch left to right, holes top to bottom.
 */
export const InputPhase = memo(function InputPhase({ chars, byteLength, local }: InputPhaseProps) {
  const shownFrames = Math.min(byteLength, MAX_FRAMES);
  let frameIndex = 0;
  const groups: { char: CharInfo; frames: { byte: number; index: number }[] }[] = [];
  for (const char of chars) {
    if (frameIndex >= shownFrames) break;
    const frames = [];
    for (const byte of char.bytes) {
      if (frameIndex >= shownFrames) break;
      frames.push({ byte, index: frameIndex++ });
    }
    groups.push({ char, frames });
  }
  const punchOf = (index: number) => {
    const start = shownFrames <= 1 ? 0 : (index / shownFrames) * 0.7;
    return clamp01((local - start) / 0.3);
  };
  const hidden = byteLength - shownFrames;

  return (
    <div className="flex flex-col gap-5">
      <p className="max-w-measure">
        {chars.length} {chars.length === 1 ? 'character' : 'characters'} become {byteLength}{' '}
        {byteLength === 1 ? 'byte' : 'bytes'}, which is {byteLength * 8} bits. A punched hole is a 1, an empty position
        is a 0.
      </p>
      <div className="flex flex-wrap gap-y-4" aria-hidden="true">
        {groups.map(({ char, frames }, g) => {
          const first = punchOf(frames[0].index);
          return (
            <span key={g} className="flex flex-col">
              {/* The glyph is centred over its own frames without widening them, so the tape stays continuous. */}
              <span className="relative mb-1 h-8">
                <span
                  className="type-display-sm absolute left-1/2 top-0 -translate-x-1/2 whitespace-nowrap text-md [font-stretch:100%]"
                  style={{ opacity: first > 0 ? 1 : 0.15 }}
                >
                  {char.display}
                </span>
              </span>
              <span className="tape-strip flex">
                {frames.map((f) => (
                  <TapeFrame key={f.index} byte={f.byte} punch={punchOf(f.index)} />
                ))}
              </span>
              <span className="mt-1 flex">
                {frames.map((f) => (
                  <span
                    key={f.index}
                    className="w-[18px] text-center font-mono text-cap text-ink-2 sm:w-[22px]"
                    style={{ opacity: punchOf(f.index) >= 1 ? 1 : 0 }}
                  >
                    {byteHex(f.byte)}
                  </span>
                ))}
              </span>
            </span>
          );
        })}
      </div>
      {hidden > 0 && (
        <p className="text-sm text-ink-2">
          The first {shownFrames} bytes are shown. The other {hidden} are read the same way.
        </p>
      )}
    </div>
  );
});
