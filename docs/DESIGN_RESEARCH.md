# Design research: CipherReveal redesign

Date: 2026-11-08. Every number in the candidate table was read from primary sources on that date: the GitHub REST API
(`/repos/{owner}/{repo}`, last push and stars) plus each project's own files and docs. See Sources at the end.

## Phase 0: audit of the previous UI

Screenshots: `design/before/` (1440 px and 390 px; idle, mid-animation, finished).

Generic AI-UI tells found:

1. Dark navy ground (`#0B1020`) with a cyan-to-violet gradient on the wordmark, the primary button and the progress bar.
2. Glow everywhere: button glow, glow on the selected card, a glow pulse on the result, radial colour washes in the page background.
3. Glassmorphism: `backdrop-blur` on translucent panels.
4. Inter for all UI text, JetBrains Mono for every data string: the default pairing.
5. Nine identical `rounded-xl` cards in a two-column grid, inside identical `rounded-2xl` panels stacked down a centred
   900 px column: a SaaS-landing layout.
6. A gradient pill button ("stock gradient button").
7. A falling-hex "matrix" background. Decoration that explains nothing.
8. Emoji used as an icon (the salt note).
9. Coloured pill badges as the only signal of security level (red, amber, green and blue tints, so the meaning rode on hue alone).
10. Tracked uppercase eyebrow labels ("HASH FUNCTIONS · FAST, ONE-WAY") and middle-dot meta strings everywhere.
11. No point of view: nothing in the visual language came from cryptography.

## Phase 1: candidates

| # | Name | What it provides | License | Last push | Popularity (GitHub stars) | Install | Fit for this project |
|---|---|---|---|---|---|---|---|
| 1 | **anthropics/skills: `frontend-design`** | Official Claude skill: process and anti-default rules for distinctive visual design | Apache-2.0 (skill's `LICENSE.txt`) | 2026-11-06 | 189,043 (repo) | Copy `SKILL.md` and `LICENSE.txt` into `.claude/skills/frontend-design/` | **Selected.** Directly targets "doesn't look generated". Markdown only, no code. |
| 2 | **nextlevelbuilder/ui-ux-pro-max-skill** | Community skill: 120 UX rules, a pre-delivery checklist, and a local BM25 search over style, palette and font CSVs | MIT | 2026-11-07 | 146,672 | Copy `.claude/skills/ui-ux-pro-max/` from a pinned commit | **Selected, rule references only.** Its generated design system was generic and rejected (see below). |
| 3 | Radix UI primitives | Unstyled accessible primitives (popover, radio group, slider) | MIT | 2026-10-14 | 19,478 | npm | Rejected. Native `<input type=radio>`, `<input type=range>` and a small dialog already pass axe with 0 violations. It would add runtime KBs for nothing. |
| 4 | React Aria Components (adobe/react-spectrum) | Unstyled accessible components and hooks | Apache-2.0 | 2026-11-07 | 16,018 | npm | Rejected for the same reason, and it is heavy for three widgets. |
| 5 | shadcn/ui | Copy-paste Radix + Tailwind component collection | MIT | 2026-11-08 | 127,602 | CLI copies code | Rejected. Its default look is the rounded-card SaaS kit this brief bans, and it pulls in Radix. |
| 6 | Motion (formerly framer-motion) | React animation library | MIT | 2026-11-08 | 34,997 | npm | **Removed** (it was a dependency before). Every animation here is driven by the app's own rAF clock or by CSS keyframes, so Motion only did a cross-fade. Dropping it cut the main bundle from 306 kB to 193 kB (99 kB to 62 kB gzip). |
| 7 | GSAP | Timeline animation library | Custom GreenSock license (GitHub reports no SPDX license, so not OSI) | 2026-11-04 | 30,300 | npm | Rejected. It isn't permissively licensed in the OSI sense, and it duplicates our clock. |
| 8 | anime.js | Lightweight timeline animation | MIT | 2026-11-02 | 74,413 | npm | Rejected. Not needed, for the same reason as Motion. |
| 9 | **Fontsource** | Self-hosted font packages (npm), so no CDN is needed | MIT (packages); fonts OFL-1.1 | 2026-11-03 | 6,270 | npm, pinned exact | **Selected.** The only way to get the chosen variable fonts while keeping `font-src 'self'`. |
| 10 | Style Dictionary | Design-token build tool | Apache-2.0 | 2026-11-03 | 4,879 | npm (dev) | Rejected. A dozen tokens don't need a build pipeline. CSS variables mapped in `tailwind.config.js` are the single source. |
| 11 | Open Props | Ready-made CSS custom-property tokens | MIT | 2026-10-11 | 5,569 | npm | Rejected. Generic tokens are the opposite of a concept-specific palette. |
| 12 | Lucide / Phosphor icons | Icon sets | Lucide: ISC (GitHub: NOASSERTION); Phosphor: MIT | 2026-11-06 / 2026-01-06 | 25,632 / 396 | npm | Rejected. Only nine icons were needed, so they are drawn to the design's own stroke rules (`src/components/icons.tsx`). |
| 13 | Lighthouse | Performance and a11y auditing | Apache-2.0 | 2026-11-06 | 31,028 | npx, outside the repo | Used as a **dev tool only** in a scratch directory. Not a project dependency. |

Also consulted: Claude Code's official skills documentation (where project skills live, precedence, format) and the
Atkinson Hyperlegible family (Braille Institute) as the text and mono faces.

**Selected (3 of at most 4):** the `frontend-design` skill, the `ui-ux-pro-max` skill (rules only) and Fontsource.

## Security vetting

All installs are project-level only, at `.claude/skills/`, pinned by commit in `.claude/skills/SOURCES.txt`. Nothing was installed globally.

| Candidate | What was read | Findings | Verdict |
|---|---|---|---|
| `frontend-design` @ `2c5958ec` | `SKILL.md` (71 lines, read in full), `LICENSE.txt` | Pure Markdown instructions. No scripts, no network, no credentials, no telemetry. | Installed. The installed copy is byte-identical to the vetted one (`diff`). |
| `ui-ux-pro-max` @ `4f2dbb67` | `SKILL.md` (217 lines, read in full), `references/*.md`, and all four scripts (`search.py`, `core.py`, `design_system.py`, `reasoning_contract.py`, 3,045 lines) | Imports are the Python standard library only (`csv, difflib, re, pathlib, math, collections, json, os, sys, io, tempfile, datetime, argparse`). No `subprocess`, `os.system`, `eval/exec`, sockets, `urllib`/`requests` or environment-variable reads. The only file writes are behind an explicit `--persist` flag, with no-overwrite by default. No telemetry. No credential prompts. The skill text says it never installs packages. One scan hit (`_stack_query_requests_legacy`) was checked and is a function name, not the `requests` library. The install path documented upstream is `npx uipro-cli install --global` (remote code, global). That path was **not used**: files were fetched read-only from a pinned commit instead. | Installed. Scripts are byte-identical to the vetted copies (`cmp`). Test fixtures were excluded. |
| Fontsource packages | `package.json`, CSS | Static CSS and font files. No install scripts. | Installed, exact versions pinned. |

Rejected on security or licensing grounds: the `uipro-cli` global installer (remote code run globally) and GSAP (non-OSI license).

## Phase 2: what was applied from each source

### `frontend-design` (Anthropic)

- **"Ground your designs in the subject matter"**: the direction comes from cryptography's own material history
  (Vernam teleprinter tape, Colossus reading punched tape), not from a generic tech palette.
- **The skill's list of current generated defaults was used as a filter.** It names a cream ground with serif and
  terracotta, near-black with vermilion, broadsheet hairlines with zero radius, and SaaS cards. That ruled out exploration C (cream,
  serif, brass) and steered A away from cream: the ground is a cool grey-green and the accent is tape yellow.
- **"Visual structure is information"**: phase numbers 1 to 4 are used *because* the phases are a real sequence. Nothing else is
  numbered. Borders mean something: ink for meaningful edges, rule for dividers.
- **"Avoid all-caps labels / eyebrow labels / middle-dot meta strings / → on buttons / monospace for small labels"**:
  every label is sentence case, every `·` meta string was removed, and monospace appears only on real data.
- **"Spend your boldness in one place"**: the punched tape is the one memorable element. The surrounding UI is quiet text and rules.
- **"A single orchestrated moment … motion that answers a person's action"**: the only non-user-triggered motion is the
  run itself. There are no hover animations on cards and no entrance animations on sections.
- **"Work in two passes … review the plan against the brief"**: three mockups were built and compared before any code
  (`design/explorations/`).
- **"Errors don't apologize … empty screen is an invitation to act"**: the error block states what failed and what to do,
  and the empty stage shows blank tape plus one instruction.
- **"Critique your own work … taking screenshots"**: there were three screenshot and critique passes (see below).

### `ui-ux-pro-max` (rules from `references/quick-reference.md` and `pro-rules.md`)

- `color-contrast` / `contrast-feedback`: every text pair was measured (DESIGN.md tables). axe reports 0 contrast violations.
- `color-not-only`: security levels and padding segments differ by shape, fill and text, never by hue alone.
- `focus-states` / `focus-appearance`: a 3 px ink outline with a ground-coloured gap is visible on ground, tape and ink.
- `focus-not-obscured` (WCAG 2.4.11): the sticky control bar on desktop is offset with `scroll-padding-bottom`.
- `touch-target-size`: everything interactive is at least 44 × 44 px. A script measures this, with 0 failures at 360, 768 and 1440.
- `number-tabular`: counters and timings use `tabular-nums`.
- `easing` / `exit-faster-than-enter` / `motion-consistency`: shared easing and duration tokens (`--ease-settle`,
  `--ease-exit`, `--ease-strike`). Exit is 160 ms against a 240 ms enter.
- `stagger-sequence`: staggers follow data order, at about 35 to 60 ms per item at default speed.
- `transform-performance` / `reduced-motion` / `motion-meaning`: only `transform` and `opacity` animate. Keyframes are
  disabled under reduced motion. The decorative hex rain was deleted.
- `readable-font-size` / `line-length-control`: body text is 16 px, with `max-w-measure` (68ch) on prose.
- `empty-states` / `error-clarity` / `loading-states`: there are designed empty, waiting, error and complete states.
- Its "emoji as icons" anti-pattern: the emoji was replaced with drawn SVG icons.

**Rejected skill output:** `search.py --design-system` on this brief recommended "Navy professional + paid green",
Outfit / Work Sans loaded **from fonts.googleapis.com**, and a Hero + Features + CTA landing pattern. That is generic,
would violate the CSP, and fits a marketing page rather than a tool. It is recorded here and was not used.

### Fontsource

- Variable fonts (`@fontsource-variable/archivo` with the `wdth` axis, plus `atkinson-hyperlegible-next` and `-mono`), latin
  subset, emitted as files so the CSP keeps `font-src 'self'`.

## Phase 5: verification log

| Pass | Tooling | Found | Fixed |
|---|---|---|---|
| 1 | Screenshots at 1440 and 390 | Active phase label shifted by its thicker bar. Register table stretched like a spreadsheet. Sticky control bar could hide focused rows. Empty tape too short. Big empty gap under the stage on mobile. | Bars drawn absolutely. Fixed-width register cells. `scroll-padding-bottom`. 64-frame blank tape. Responsive min-height. |
| 2 | axe-core (WCAG 2.0/2.1/2.2 A and AA plus best practice), a 44 px target script, overflow checks at 360, 768 and 1440 during runs | Horizontal overflow during every run at every width (the ruler's moving read head counted as scrollable overflow). Read-phase glyphs pushed frames apart. 16-column padding grid cramped at 360 px. | `overflow-x-clip` on the ruler. Glyphs absolutely centred over their frames. 8 columns below 640 px. |
| 3 | Same as pass 2 | **No problems**: 0 axe violations, 0 small targets, 0 overflow, 0 console errors. | n/a |
| 4 | Final screenshot review and a computed-style probe | Register table still stretched to full width: a flex column stretches its children even when the table is `w-auto`. | `self-start` on the table. Re-audit: no problems. Screenshots re-captured. |
| Lighthouse 12.3 | Mobile and desktop presets | Performance 97 / 100, Accessibility 100 / 100, Best practices 100 / 100 | Reports in `design/after/lh-*.json`. |

`npm test`: 64 of 64 pass. `npm run build`: no warnings. The algorithms, the worker, the clock and timeline modules and the
tests were not modified.

## Sources

- Anthropic skills repository, `skills/frontend-design/SKILL.md`: https://github.com/anthropics/skills/tree/main/skills/frontend-design
- Claude Code docs, Skills: https://code.claude.com/docs/en/skills
- ui-ux-pro-max-skill: https://github.com/nextlevelbuilder/ui-ux-pro-max-skill
- Radix Primitives: https://github.com/radix-ui/primitives
- React Spectrum / React Aria: https://github.com/adobe/react-spectrum
- shadcn/ui: https://github.com/shadcn-ui/ui
- Motion: https://github.com/motiondivision/motion
- GSAP: https://github.com/greensock/GSAP
- anime.js: https://github.com/juliangarnier/anime
- Fontsource: https://github.com/fontsource/fontsource
- Style Dictionary: https://github.com/style-dictionary/style-dictionary
- Open Props: https://github.com/argyleink/open-props
- Lucide: https://github.com/lucide-icons/lucide
- Phosphor: https://github.com/phosphor-icons/core
- Lighthouse: https://github.com/GoogleChrome/lighthouse
