# CipherReveal design: Teleprinter tape

## Concept

Cryptography grew up on paper tape: Vernam's 1917 cipher added key tape to message tape on a teleprinter, and Colossus
read the Lorenz traffic off punched tape. CipherReveal treats your password the same way, punching it into tape where
**every hole is a 1-bit**. You then watch the machine pad, mix and print it, so the visual *is* the data and not
decoration around it.

Explorations are in `design/explorations/`, one HTML file plus a screenshot each: A teleprinter tape (chosen), B blueprint and
C cipher machine. B relied on a navy ground with a decorative grid, the exact look the brief bans. C's brass rotors are
skeuomorphic and misleading, because SHA has no rotors, and its cream-and-slab-serif palette is the most common generated
look. A was the only one where the main visual teaches the algorithm.

## Color

Two neutrals and one accent. All values are defined once as CSS variables in `src/index.css` and mapped into
`tailwind.config.js`; components use only the token names.

| Token | Hex | Role | Contrast |
| --- | --- | --- | --- |
| `--color-ground` | `#E2E5E0` | Page: the grey-green enamel of a teleprinter | – |
| `--color-ink` | `#16181B` | Text, rules, holes, primary keys | 13.99:1 on ground |
| `--color-tape` | `#F2C230` | Accent: tape stock, the selected row, "fresh" values | Ink on tape 10.62:1 |

Derived tints of ink on ground. They are not new hues, but mixes of the two neutrals:

| Token | Hex | Use | Contrast |
| --- | --- | --- | --- |
| `--color-ink-2` | `#4F5152` (ink at 72 %) | Secondary text, captions | 6.28:1 on ground, 4.76:1 on tape |
| `--color-rule` | `#A5A7A5` (ink at 30 %) | Decorative hairlines and empty hole rings only, never text | 1.91:1 |

### Dark theme (default)

The same concept at night: a graphite machine casing, light ink, and the same yellow tape. The tape becomes
the brightest thing on screen, which suits it as the focal point.

| Token | Dark | Light | Contrast (dark) |
| --- | --- | --- | --- |
| `--color-ground` | `#22271F` | `#E2E5E0` | – |
| `--color-ink` | `#E4E7E2` | `#16181B` | 12.21:1 on ground |
| `--color-ink-2` | `#AEB1AB` | `#4F5152` | 7.02:1 on ground |
| `--color-rule` | `#5C615A` | `#A5A7A5` | 2.40:1 (hairlines only) |
| `--color-tape` | `#F2C230` | `#F2C230` | 9.1:1 on ground |

- **Ink on tape is always dark.** Tape is pale paper in both themes. The light-theme tokens are scoped to every tape
  surface (`.bg-tape`, `.tape-strip`, a hovered secondary key) in `src/index.css`, so holes, digits and labels printed on
  tape stay `#16181B` (10.62:1) without any theme logic in components.
- Written memory cells use `ink-2` rather than full `ink`, so a filled memory grid is not a glaring white wall in dark mode.
- Dark is the default (`<html data-theme="dark">`). A header button switches to light. The choice lives in memory only,
  because the app stores nothing, so a reload returns to dark. `color-scheme` and the browser `theme-color` follow the theme.

Rules:
- Tape on the light ground is only 1.32:1, so **tape never carries meaning alone**. Every tape fill has an ink border or ink text, and
  every state also changes shape or text (WCAG 1.4.1 "use of color").
- There is no red, no green and no extra status hue. Errors use an inverted ink block, and security levels use four
  distinct tag shapes, so meaning is not tied to hue.
- Light theme only (see Assumptions).

## Type

| Role | Face | Why |
| --- | --- | --- |
| Display | **Archivo** variable, width 112 to 125 % (expanded), weight 650 to 800 | Industrial grotesque. The expanded width recalls the stamped nameplates on machine housings. |
| Text | **Atkinson Hyperlegible Next** variable | Designed by the Braille Institute for low-vision readers. It suits a teaching tool, and its letterforms are deliberately unambiguous. |
| Mono | **Atkinson Hyperlegible Mono** variable | Same family, and it clearly separates 0/O and 1/l/I. That matters when people read hex and Base64. |

All three are self-hosted through `@fontsource-variable` and are OFL-1.1. Latin subset only, `font-display: swap`.

Scale (ratio 1.25, base 16 px). Tailwind's `fontSize` is replaced with exactly these steps:

| Token | px | Use |
| --- | --- | --- |
| `cap` | 13 | Hex under tape frames, footnotes (mono only) |
| `sm` | 14 | Captions, secondary text |
| `base` | 16 | Body, labels, inputs (never smaller for body on mobile) |
| `md` | 20 | Printed output, section heads |
| `lg` | 25 | Character glyphs on the tape |
| `xl` | 31 | Wordmark on mobile |
| `2xl` | 39 | Wordmark on desktop, round counter on mobile |
| `3xl` | 49 | Round counter on desktop |

Line height is 1.5 for text and 1.1 for display. Labels are sentence case, never all caps, with no letter-spaced eyebrow labels.
Counters use `tabular-nums` so they do not jitter.

## Space

4 px base. Use only Tailwind steps 1, 2, 3, 4, 6, 8, 10, 12 and 16 (4 to 64 px). The page gutter is 16 px on phones, 32 px from 640 px up.

## Borders, radius, shape

- **No shadows. No blur.** Structure comes from rules.
- Rules: 1 px `rule` for dividers inside a group, 1.5 px `ink` for meaningful boundaries (a selected row, a tape edge, a
  field), and 5 px `ink` for the active phase in the rail.
- Shape encodes role:
  - **Square corners (0)** for paper and tape: panels, the tape strip, byte cells, tags.
  - **6 px radius** only for things you press: buttons and the text field. Buttons have a 4 px ink bottom edge as
    "key travel", which shortens to 2 px when pressed (`translateY(2px)`). That's the only depth effect in the UI.
  - **Circles** only for punched holes.

## Icons

Drawn inline SVG on a 20 px grid: 1.5 px stroke, square caps, mitred joins, no fills except the punched-hole dot.
There are only nine: cross (broken), double chevron (fast), dot (recommended), swap (reversible), check, copy, eye, eye-off and info.
No icon library, and never an emoji as an icon. Every icon is next to a text label or has `aria-hidden` plus a text alternative.

## Motion

Motion only shows the machine working. Every animation maps to a step of the algorithm.

| Token | Value | Used for |
| --- | --- | --- |
| `--ease-settle` | `cubic-bezier(0.2, 0, 0, 1)` | Things arriving: phase panels, table rows (decelerate) |
| `--ease-exit` | `cubic-bezier(0.4, 0, 1, 1)` | Things leaving (accelerate) |
| `--ease-strike` | `cubic-bezier(0.3, 0, 0, 1.35)` | A typebar striking: a character locking in, the final seal |
| `--dur-strike` | 140 ms | Each locked output character |
| `--dur-enter` | 240 ms | Phase panel entering |
| `--dur-exit` | 160 ms | Phase panel leaving (about 2/3 of enter) |
| `--dur-seal` | 480 ms | The final "complete" mark and cut line |

- **One focal point at a time.** Each phase owns the stage alone and the previous one is gone. Inside a phase, only
  the current item moves: the hole being punched, the round being mixed, the character being printed.
- **Stagger follows data order** (left to right, most-significant bit first), never random. Holes in a frame punch top to
  bottom, about 6 % of a frame's window apart. Frames follow each other across the first 70 % of the phase, which works out to
  about 35 to 60 ms per item at the default speed. Progress-driven motion uses the shared animation clock, not CSS timers.
- Counters are linear, because they show a constant-rate process. Everything spatial decelerates.
- **Final lock:** each output character "strikes" (drops 4 px with a slight overshoot) as it locks. When the last one lands,
  a perforation line draws across under the tape (`scaleX`) and a "Complete" tag stamps in once. Nothing loops.
- Only `transform` and `opacity` animate.
- **Reduced motion:** the calm 1.5 s version shows the four phases ticking off as plain text and fades the printed output in.
  No punching, striking or scrolling motion. All CSS keyframes are disabled under `prefers-reduced-motion`.

## Layout

```
┌───────────────────────────────────────────────────────────────────────────┐
│ CipherReveal   one-line purpose                     Hashing or encryption? │
├──────────────────┬────────────────────────────────────────────────────────┤
│ Password         │ 1 Reading  2 Preparing  3 Mixing ........  4 Revealing  │
│ [__________|Show]│ ├────┼────┼────┼────┼────┼────┼────┼────┼────┤ ruler   │
│                  │                                                        │
│ Algorithm        │        THE STAGE: punched tape / blocks / registers /  │
│  Hash functions  │        memory / printed tape (the hero)                │
│  MD5    ✕ Broken │                                                        │
│  SHA-256 » Fast ▓│                                                        │
│  ...             ├────────────────────────────────────────────────────────┤
│ [Generate] Speed │ Output (record): value, copy, length, encoding, timing │
├──────────────────┴────────────────────────────────────────────────────────┤
│ footer disclaimer                                                         │
└───────────────────────────────────────────────────────────────────────────┘
```

- From 1024 px up: a 22 rem control column on the left with a hairline divider, and the stage taking all remaining width. It is asymmetric and
  left-aligned, not a centered column.
- Below 1024 px everything stacks. The controls come first because you have to set them before running, and the stage scrolls into view
  when you press Generate.
- All text is left-aligned. Line length stays at 60 to 75 characters or fewer.
- Touch targets are at least 44 × 44 px (rows, keys, show/hide, copy, the slider thumb area).

## States

- **Empty:** a blank length of tape (sprocket holes only) with one instruction sentence.
- **Running:** the rail shows the phase and the ruler head moves.
- **Waiting / finalizing:** when the worker is slower than the animation, the rail reads "Waiting for the real computation"
  and the stage explains which algorithm is still running. The illustrative grids keep cycling, so it is visibly alive.
- **Error:** an inverted ink block saying what failed and what to do. It doesn't apologize and isn't vague.
- **Done:** the printed tape is sealed and the output record fills in. Copy is enabled.

## Assumptions

- **Dark by default, light on request.** Both themes pass axe (WCAG 2.2 AA) with zero violations and score 100 on
  Lighthouse accessibility.
- **Number markers:** the four phases carry the numbers 1 to 4 because they really are a sequence. Nothing else is numbered.
- **Monospace** is used only for real data (bytes, hex, digests), never for decorative labels.
- **Long inputs:** the tape shows the first 48 bytes as punched frames. Longer inputs show a count of the remaining bytes so the
  stage keeps a fixed, readable size.
