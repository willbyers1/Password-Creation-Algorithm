import { memo } from 'react';
import type { AlgorithmInfo } from '../../algorithms/registry';
import { paddingSegment, type PaddingLayout, type PaddingSegment } from '../../algorithms/trace';
import { BCRYPT_MAX_INPUT_BYTES } from '../../algorithms/params';
import { byteToHex } from '../illustrative';
import { clamp01 } from '../timeline';
import { ByteTape } from './Tape';

interface PreparePhaseProps {
  info: AlgorithmInfo;
  padding: PaddingLayout | null;
  salt: Uint8Array;
  iv: Uint8Array;
  byteLength: number;
  local: number;
}

/** Phase 2: padding and block split for MD5/SHA, or salt + cost settings for the slow algorithms. */
export const PreparePhase = memo(function PreparePhase(props: PreparePhaseProps) {
  return props.padding ? <PaddingView {...props} padding={props.padding} /> : <SaltView {...props} />;
});

/** Each padding segment differs by fill *and* text, not by hue alone. */
const SEGMENT: Record<PaddingSegment, string> = {
  message: 'bg-tape text-ink border-ink',
  one: 'bg-ink text-ground border-ink',
  zero: 'bg-transparent text-ink-2 border-rule',
  length: 'hatch bg-ground text-ink border-ink',
};

function PaddingView({ padding, local }: PreparePhaseProps & { padding: PaddingLayout }) {
  const shownBlocks = Math.min(2, padding.blocks);
  const blockIndexes = shownBlocks === 1 ? [0] : [0, padding.blocks - 1];
  const shownBytes = shownBlocks * padding.blockBytes;
  const visible = Math.floor(clamp01(local / 0.8) * shownBytes);
  const blockBits = padding.blockBytes * 8;
  const lengthBits = (padding.padded.length - padding.lengthStart) * 8;
  const zeroBits = (padding.lengthStart - padding.oneBitIndex - 1) * 8 + 7;

  return (
    <div className="flex flex-col gap-5">
      <p className="max-w-measure">
        The {padding.messageBytes * 8} message bits get a single 1-bit, {zeroBits} zero bits and a {lengthBits}-bit
        length field. That fills exactly {padding.blocks} {padding.blocks === 1 ? 'block' : 'blocks'} of {blockBits}{' '}
        bits.
      </p>
      <div className="flex flex-col gap-4" aria-hidden="true">
        {blockIndexes.map((block, k) => (
          <figure key={block} className="flex flex-col gap-1.5">
            <figcaption className="text-sm text-ink-2">
              Block {block + 1} of {padding.blocks}
              {k === 1 && padding.blocks > 2 && `. Blocks 2 to ${padding.blocks - 1} hold more message bytes.`}
            </figcaption>
            <div className="grid grid-cols-8 gap-[3px] font-mono text-cap sm:grid-cols-16">
              {Array.from({ length: padding.blockBytes }, (_, j) => {
                const index = block * padding.blockBytes + j;
                const order = k * padding.blockBytes + j;
                const seg = paddingSegment(padding, index);
                return (
                  <span
                    key={j}
                    className={`flex h-6 items-center justify-center border ${SEGMENT[seg]}`}
                    style={{ opacity: order < visible ? 1 : 0.12 }}
                  >
                    {byteToHex(padding.padded[index])}
                  </span>
                );
              })}
            </div>
          </figure>
        ))}
      </div>
      <ul className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
        <Legend className={SEGMENT.message} label="Message bytes" />
        <Legend className={SEGMENT.one} label="0x80: the single 1-bit" />
        <Legend className={SEGMENT.zero} label="Zero padding" />
        <Legend className={SEGMENT.length} label={`Length in bits (${lengthBits}-bit field)`} />
      </ul>
    </div>
  );
}

function Legend({ className, label }: { className: string; label: string }) {
  return (
    <li className="flex items-center gap-2">
      <span className={`inline-block h-4 w-4 border ${className}`} aria-hidden="true" />
      {label}
    </li>
  );
}

function SaltView({ info, salt, iv, byteLength, local }: PreparePhaseProps) {
  const paramsT = clamp01((local - 0.5) / 0.4);
  return (
    <div className="flex flex-col gap-5">
      <p className="max-w-measure">
        Fresh random bytes are mixed in, so the same password never gives the same output twice. Then the cost
        settings decide how much work each guess costs an attacker.
      </p>
      <div className="flex flex-wrap gap-x-10 gap-y-5">
        <ByteTape bytes={salt} progress={clamp01(local / 0.6)} label="Random salt" />
        {iv.length > 0 && <ByteTape bytes={iv} progress={clamp01((local - 0.25) / 0.5)} label="Random IV" />}
      </div>
      <dl className="grid max-w-xl grid-cols-[auto_1fr] border-t-hair border-ink text-base">
        {info.params.map((p, i) => {
          const t = clamp01(paramsT * info.params.length - i);
          return (
            <div
              key={p.label}
              className="col-span-2 grid grid-cols-subgrid border-b border-rule py-2"
              style={{ opacity: t, transform: `translate3d(0, ${(1 - t) * 6}px, 0)` }}
            >
              <dt className="pr-6 text-ink-2">{p.label}</dt>
              <dd className="tabular font-mono">{p.value}</dd>
            </div>
          );
        })}
      </dl>
      {info.id === 'bcrypt' && byteLength > BCRYPT_MAX_INPUT_BYTES && (
        <p className="max-w-measure border-l-5 border-ink pl-3">
          Your input is {byteLength} bytes. bcrypt silently ignores everything after byte {BCRYPT_MAX_INPUT_BYTES}.
        </p>
      )}
    </div>
  );
}
