import { memo, type ReactNode } from 'react';
import type { AlgorithmInfo } from '../../algorithms/registry';
import { freshWords, type CompressionTrace } from '../../algorithms/trace';
import {
  AES_KDF_ITERATIONS,
  ARGON2_PARAMS,
  BCRYPT_COST,
  PBKDF2_ITERATIONS,
  SCRYPT_PARAMS,
  scryptMemoryBytes,
} from '../../algorithms/params';
import { convergeBytes, illustrativeBytes, mulberry32 } from '../illustrative';
import { clamp01 } from '../timeline';
import { HexGrid } from './HexGrid';

export interface MixingPhaseProps {
  info: AlgorithmInfo;
  trace: CompressionTrace | null;
  /** Seed for illustrative frames (from the real output when available, else the salt). */
  seed: number;
  /** Real output bytes the illustrative frames converge onto (empty until the result exists). */
  target: Uint8Array;
  byteLength: number;
  local: number;
  /** True while waiting at the gate for the real computation. */
  holding: boolean;
  /** Frame counter that keeps advancing while holding. */
  tick: number;
}

const fmt = (n: number) => Math.floor(n).toLocaleString('en-US');

/** Phase 3: the working state is scrambled round after round. */
export const MixingPhase = memo(function MixingPhase(props: MixingPhaseProps) {
  const { info, trace, holding } = props;
  if (info.mixing === 'compression') {
    if (!trace) return <Waiting name={info.name} />;
    return <CompressionView trace={trace} local={props.local} info={info} />;
  }
  return (
    <div className="flex flex-col gap-6">
      {holding && <Waiting name={info.name} />}
      {info.mixing === 'pbkdf2' && <Pbkdf2View {...props} />}
      {info.mixing === 'bcrypt' && <BcryptView {...props} />}
      {info.mixing === 'scrypt' && <MemoryView {...props} variant="scrypt" />}
      {info.mixing === 'argon2' && <MemoryView {...props} variant="argon2" />}
      {info.mixing === 'aes' && <AesView {...props} />}
      <Footnote title="Illustrative">
        The counters use the real settings. The byte values are generated from the real output to show the shape of the
        work, because the library does not expose its internal state.
      </Footnote>
    </div>
  );
});

function Waiting({ name }: { name: string }) {
  return (
    <p className="max-w-measure border-l-5 border-ink pl-3" role="status">
      <span className="font-semibold">Waiting for the real computation.</span> {name} is still running in the background
      worker. The animation continues as soon as the result exists.
    </p>
  );
}

function Footnote({ title, children }: { title: string; children: ReactNode }) {
  return (
    <p className="max-w-measure border-t border-rule pt-3 text-sm text-ink-2">
      <span className="font-semibold text-ink">{title}.</span> {children}
    </p>
  );
}

/** Big counter: the label in text size, the number in the display face. */
function Counter({ label, value, of, sub }: { label: string; value: string; of?: string; sub?: ReactNode }) {
  return (
    <div className="flex flex-col">
      <span className="text-sm text-ink-2">{label}</span>
      <span className="tabular flex items-baseline gap-2">
        <span className="type-display text-2xl sm:text-3xl">{value}</span>
        {of && <span className="type-display-sm text-md text-ink-2">of {of}</span>}
      </span>
      {sub && <span className="mt-1 max-w-measure text-sm text-ink-2">{sub}</span>}
    </div>
  );
}

// ---------------------------------------------------------------------------
// MD5 / SHA: real per-round working variables, drawn as a register table.
// ---------------------------------------------------------------------------

function CompressionView({ trace, local, info }: { trace: CompressionTrace; local: number; info: AlgorithmInfo }) {
  const total = trace.steps.length;
  const step = Math.min(total - 1, Math.floor(local * total));
  const block = Math.floor(step / trace.roundsPerBlock);
  const round = (step % trace.roundsPerBlock) + 1;
  const words = trace.steps[step];
  const previous = step % trace.roundsPerBlock === 0 ? trace.initial[block] : trace.steps[step - 1];
  const fresh = freshWords(previous, words);
  const finished = local >= 1;
  const libraryName = info.id === 'md5' ? 'an independent MD5 (hash-wasm)' : 'the Web Crypto API';
  const unit = info.id === 'md5' ? 'Step' : 'Round';

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-end gap-x-12 gap-y-4">
        <Counter label={unit} value={String(round)} of={String(trace.roundsPerBlock)} />
        <Counter label="Block" value={String(block + 1)} of={String(trace.blocks)} />
        <div className="flex flex-col">
          <span className="text-sm text-ink-2">Round function</span>
          <span className="type-display-sm text-md">{trace.roundFunctions[step % trace.roundsPerBlock]}</span>
        </div>
      </div>
      <table className="w-auto self-start border-collapse font-mono text-cap sm:text-sm" aria-hidden="true">
        <tbody>
          {words.map((word, w) => (
            <tr key={w}>
              <th
                scope="row"
                className={`w-8 border-y pr-2 text-left font-normal ${fresh[w] ? 'bg-tape border-ink' : 'border-rule text-ink-2'}`}
              >
                <span className="pl-1">{trace.wordNames[w]}</span>
              </th>
              {Array.from(word, (ch, c) => (
                <td
                  key={c}
                  className={`h-7 border text-center ${trace.wordHexLength > 8 ? 'w-[1.1rem] sm:w-7' : 'w-7 sm:w-9'} ${
                    fresh[w] ? 'bg-tape border-ink font-semibold' : 'border-rule'
                  }`}
                >
                  {ch}
                </td>
              ))}
              <td className="hidden w-12 pl-2 font-sans text-cap text-ink sm:table-cell">{fresh[w] ? 'new' : ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="max-w-measure">
        {finished ? (
          <>
            Each block is added to the running value. Final value:{' '}
            <span className="break-all font-mono">{trace.final.join(' ')}</span>
          </>
        ) : (
          'Highlighted rows were just computed from the message and the state. The other rows only moved down one slot.'
        )}
      </p>
      <Footnote title="Real values">
        Recorded round by round by a teaching implementation, checked against {libraryName}, which gives the same
        digest.
      </Footnote>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Illustrative views
// ---------------------------------------------------------------------------

/** Frame index: follows progress normally, keeps ticking while holding. */
function frameIndex(local: number, count: number, holding: boolean, tick: number): number {
  return holding ? count + tick : Math.floor(local * count);
}

function frames(seed: number, step: number, count: number, target: Uint8Array, convergeT: number) {
  const current = convergeBytes(illustrativeBytes(seed, step, count), target, convergeT);
  const previous = convergeBytes(illustrativeBytes(seed, step - 1, count), target, convergeT);
  const locked = target.length ? Math.round(clamp01(convergeT) * count) : 0;
  return { current, previous, locked };
}

function Pbkdf2View({ seed, target, local, holding, tick }: MixingPhaseProps) {
  const step = frameIndex(local, 140, holding, tick);
  const converge = holding ? 0 : clamp01((local - 0.85) / 0.15);
  const t = frames(seed, step, 32, target, converge);
  return (
    <>
      <Counter
        label="HMAC-SHA256 iteration"
        value={fmt(local * PBKDF2_ITERATIONS)}
        of={fmt(PBKDF2_ITERATIONS)}
        sub="Sped up for display. The real loop runs inside Web Crypto."
      />
      <div className="grid max-w-2xl gap-4">
        <HexGrid
          label="This iteration's output, U"
          bytes={illustrativeBytes(seed ^ 0x55, step, 32)}
          previous={illustrativeBytes(seed ^ 0x55, step - 1, 32)}
          columns={16}
        />
        <HexGrid
          label="Running XOR of every U so far. This becomes the key."
          bytes={t.current}
          previous={t.previous}
          lockedCells={t.locked}
          columns={16}
        />
      </div>
    </>
  );
}

function BcryptView({ seed, target, local, holding, tick }: MixingPhaseProps) {
  const rounds = 2 ** BCRYPT_COST;
  const scheduleEnd = 0.8;
  const inSchedule = local < scheduleEnd && !holding;
  const step = frameIndex(local, 150, holding, tick);
  const converge = holding ? 0 : clamp01((local - 0.88) / 0.12);
  const ctext = frames(seed ^ 0xbc, step, 24, target, converge);
  return (
    <>
      {inSchedule ? (
        <Counter
          label={`Key setup round (cost ${BCRYPT_COST} means 2^${BCRYPT_COST})`}
          value={fmt((local / scheduleEnd) * rounds)}
          of={fmt(rounds)}
          sub="Each round re-keys Blowfish with the password, then with the salt."
        />
      ) : (
        <Counter
          label="Encrypting OrpheanBeholderScryDoubt"
          value={String(Math.max(1, Math.ceil(((local - scheduleEnd) / (1 - scheduleEnd)) * 64)))}
          of="64"
          sub="The 24-byte magic text is encrypted 64 times with the finished key."
        />
      )}
      <div className="grid max-w-2xl gap-4">
        <HexGrid
          label="Blowfish S-box state, first 32 bytes"
          bytes={illustrativeBytes(seed, step, 32)}
          previous={illustrativeBytes(seed, step - 1, 32)}
          columns={16}
        />
        <HexGrid
          label="Ciphertext. The first 23 bytes become the hash."
          bytes={ctext.current}
          previous={ctext.previous}
          lockedCells={ctext.locked}
          columns={12}
        />
      </div>
    </>
  );
}

const MEMORY_COLUMNS = 16;
const MEMORY_ROWS = 8;
const MEMORY_CELLS = MEMORY_COLUMNS * MEMORY_ROWS;

function MemoryView({ seed, target, local, holding, tick, variant }: MixingPhaseProps & { variant: 'scrypt' | 'argon2' }) {
  const half = clamp01(local / 0.5);
  const second = clamp01((local - 0.5) / 0.5);
  const firstPass = local < 0.5 && !holding;
  const filled = holding ? MEMORY_CELLS : Math.floor(half * MEMORY_CELLS);
  const remixed = holding ? MEMORY_CELLS : Math.floor(second * MEMORY_CELLS);

  const totalBlocks = variant === 'scrypt' ? SCRYPT_PARAMS.N : ARGON2_PARAMS.memoryKiB;
  const memoryMiB = variant === 'scrypt' ? scryptMemoryBytes() / 1024 / 1024 : ARGON2_PARAMS.memoryKiB / 1024;
  const cellKiB = Math.round((memoryMiB * 1024) / MEMORY_CELLS);

  // Reads change about 12 times per second so each one can be seen.
  const step = frameIndex(local, 160, holding, tick);
  const readStep = holding ? Math.floor(tick / 2) : Math.floor(local * 40);
  const rand = mulberry32(seed ^ Math.imul(readStep + 7, 0x27d4eb2d));
  const reads = new Set<number>(firstPass ? [] : [0, 1, 2].map(() => Math.floor(rand() * MEMORY_CELLS)));

  let label: string;
  let sub: string;
  if (variant === 'scrypt') {
    label = firstPass ? 'Step 1: writing memory blocks' : 'Step 2: reading blocks in a data-dependent order';
    sub = firstPass
      ? `${fmt(totalBlocks)} blocks of ${128 * SCRYPT_PARAMS.r} bytes, ${memoryMiB} MiB in total.`
      : 'Each read jumps to a block chosen by the current state, so all of memory has to stay available.';
  } else {
    label = `Pass ${firstPass ? 1 : 2} of ${ARGON2_PARAMS.iterations}: memory block`;
    sub = firstPass
      ? `Filling ${memoryMiB} MiB of 1 KiB blocks, each mixed with earlier ones.`
      : 'The second pass overwrites every block using references into the whole memory.';
  }

  const converge = holding ? 0 : clamp01((local - 0.88) / 0.12);
  const state = frames(seed, step, 16, target, converge);

  return (
    <>
      <Counter label={label} value={fmt((firstPass ? half : second) * totalBlocks)} of={fmt(totalBlocks)} sub={sub} />
      <figure className="max-w-xl">
        <figcaption className="mb-1.5 flex justify-between gap-4 text-sm text-ink-2">
          <span>{memoryMiB} MiB of memory</span>
          <span>One cell is about {cellKiB} KiB</span>
        </figcaption>
        <div className="grid grid-cols-16 gap-[3px]" aria-hidden="true">
          {Array.from({ length: MEMORY_CELLS }, (_, i) => {
            const isRead = reads.has(i);
            const isRemixed = variant === 'argon2' && !firstPass && i < remixed;
            const isFilled = i < filled;
            const fill = isRemixed ? 'bg-tape border-ink' : isFilled ? 'bg-ink-2 border-ink-2' : 'bg-transparent border-rule';
            return (
              <span key={i} className={`relative block aspect-square border ${fill}`}>
                <span
                  className="absolute -inset-[3px] border-[3px] border-tape outline outline-2 outline-ink"
                  style={{ opacity: isRead ? 1 : 0 }}
                />
              </span>
            );
          })}
        </div>
        <ul className="mt-2 flex flex-wrap gap-x-5 gap-y-1 text-sm">
          <li className="flex items-center gap-2">
            <span className="inline-block h-3.5 w-3.5 border border-ink-2 bg-ink-2" aria-hidden="true" /> Written
          </li>
          {variant === 'argon2' && (
            <li className="flex items-center gap-2">
              <span className="inline-block h-3.5 w-3.5 border border-ink bg-tape" aria-hidden="true" /> Rewritten in
              pass 2
            </li>
          )}
          <li className="flex items-center gap-2">
            <span className="inline-block h-3.5 w-3.5 border-2 border-tape outline outline-1 outline-ink" aria-hidden="true" />{' '}
            Being read
          </li>
        </ul>
      </figure>
      <HexGrid
        className="max-w-2xl"
        label="Working block, first 16 bytes"
        bytes={state.current}
        previous={state.previous}
        lockedCells={state.locked}
        columns={16}
      />
    </>
  );
}

const AES_STEPS = ['SubBytes', 'ShiftRows', 'MixColumns', 'AddRoundKey'];

function AesView({ seed, target, local, holding, tick, byteLength }: MixingPhaseProps) {
  const kdfEnd = 0.5;
  const step = frameIndex(local, 160, holding, tick);
  if (local < kdfEnd && !holding) {
    return (
      <>
        <Counter
          label="Deriving the key with PBKDF2"
          value={fmt((local / kdfEnd) * AES_KDF_ITERATIONS)}
          of={fmt(AES_KDF_ITERATIONS)}
          sub="Sped up for display. The 256-bit key never leaves Web Crypto."
        />
        <HexGrid
          className="max-w-2xl"
          label="256-bit key"
          bytes={illustrativeBytes(seed ^ 0xae5, step, 32)}
          previous={illustrativeBytes(seed ^ 0xae5, step - 1, 32)}
          columns={16}
        />
      </>
    );
  }
  const t = holding ? 1 : clamp01((local - kdfEnd) / (1 - kdfEnd));
  const blocks = Math.max(1, Math.ceil(byteLength / 16));
  const roundPos = (t * blocks * 14) % 14;
  const block = Math.min(blocks, Math.floor(t * blocks) + 1);
  const round = Math.min(14, Math.floor(roundPos) + 1);
  const op = AES_STEPS[Math.floor((roundPos % 1) * 4)];
  const converge = holding ? 0 : clamp01((t - 0.85) / 0.15);
  const state = frames(seed, step, 16, target, converge);
  // The AES state is a 4 x 4 column-major matrix.
  const asMatrix = (bytes: number[]) => Array.from({ length: 16 }, (_, i) => bytes[(i % 4) * 4 + Math.floor(i / 4)]);
  return (
    <>
      <div className="flex flex-wrap items-end gap-x-12 gap-y-4">
        <Counter label="AES-256 round" value={String(round)} of="14" sub={round === 14 ? 'Last round, no MixColumns' : op} />
        <Counter
          label="Counter block"
          value={String(block)}
          of={String(blocks)}
          sub={t > 0.92 ? 'GHASH computes the 128-bit tag' : 'CTR mode keystream'}
        />
      </div>
      <HexGrid
        className="w-52 sm:w-60"
        label="State, 4 by 4 bytes"
        bytes={asMatrix(state.current)}
        previous={asMatrix(state.previous)}
        columns={4}
      />
    </>
  );
}
