# Wave 23 — density and the rail, from the second frame

Second capture: `docs/design/preview/desktop.png` and `narrow.png`. Five things still read wrong.

**Load `crust` and `modern-web-guidance` first.** Files: `public/ui/sidebar.css`, `public/ui/sidebar.js`,
`public/ui/transcript.css`, `public/ui/transcript-items.js`, `public/style.css`. No other file.

| # | what the frame shows | fix |
| --- | --- | --- |
| 1 | titles cut at ~130px: "Fix poll cursor after …", "Wire background jo…" | `.session-actions` is opacity 0 but still reserves ~90px. Take it out of flow: `position: absolute; right: 6px; top: 4px` inside a `position: relative` row, and give the row `padding-right: 6px`. The title keeps `flex: 1; min-width: 0` and gets the width back |
| 2 | 40–50px between a label and its text, and between turns | markdown `<p>` keeps its browser margin. Set `.tr-body > :first-child { margin-top: 0 }`, `.tr-body > :last-child { margin-bottom: 0 }`, `.tr-body p { margin: 0 0 8px }`. Turn gap stays 18px |
| 3 | tool head reads `·    read        public/ui/app.js ok` — name floating in the middle | `justify-content: space-between` with three children centres the middle one. Use `justify-content: flex-start` and `.tr-tool-meta { margin-left: auto }` so the name sits next to the triangle and the target+status hug the right |
| 4 | at 900px the rail still claims 248px and the transcript is cramped | `@media (max-width: 980px) { .app { grid-template-columns: 208px minmax(0, 1fr) } }` and `@media (max-width: 780px) { .app { grid-template-columns: 176px minmax(0, 1fr) } }`; the rail's own font sizes already scale |
| 5 | row height drifts between rows with and without an unread count | fix the row's content line to `min-height: 22px; align-items: center`; the count and actions must not change the title's baseline |

## Rules

No new colour. Do not change the composer, the header controls or the dock. A title must be readable to at
least 160px at 1440 — after the change, measure it in the preview harness (`bun scripts/preview.ts`,
then `agent-browser … eval "document.querySelector('.session-title').clientWidth"` if you want to prove it)
and report the number.

200-line cap · four gates in the foreground with exit codes · no network · never launch the app ·
report each item, the measured title width, and the four codes.
