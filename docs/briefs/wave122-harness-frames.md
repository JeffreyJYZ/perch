# Wave 122 — the three things only a frame can settle

Frames on disk are from `977cafe`; three items landed after them and are closed only arithmetically
(`docs/design/claims-audit.md`):

1. Provider's first nav item actually clearing the sticky header band.
2. The palette's head gap (12px) and tail fade (48px pad, 24px fade, 40% alpha) as painted.
3. The recomposed zoom row (value right, Reset at its own width) and the rewritten step copy
   (`Choose a directory for the new session` / `Choose a model in Settings` / `Type a prompt and press Enter`),
   plus the humanised project labels.

## Job — no app launch

Take the frame-camera problem out of the loop: build the appearance of these three states in a **standalone
HTML harness** that imports the app's real CSS sheets and real modules, renders them at the same window size
(1440×900 at 2× via device scale), and capture **that page** with `agent-browser` (headless, own private session,
never `close --all`). No WKWebView, no occlusion, no focus.

Deliver three images into `docs/design/preview/`:

```
settings-provider-frame.png   settings at scroll 0, Provider nav vs sticky head
palette-frame.png             palette with 20 commands so the list overflows (head gap + tail fade visible)
appearance-zoom-frame.png     appearance panel: zoom row + the three step lines
```

Then answer, in one paragraph each, with the image as evidence:

- does Provider's label sit fully below the sticky band?
- is the first group head clear of the filter underline, and does the last row fade rather than clip?
- is the zoom value right-aligned next to Reset with one gap, and does each step line read as one instruction?

If the harness cannot reproduce a state faithfully (because the module needs bridge state), say so for that item
and say what a real frame would be needed for — do not fake fidelity.

## Rules

No app launch, no `probe-run`, no OS screenshot, no activation. `agent-browser` only, headless, its own session
id, closed at the end. Every file ≤ 200 lines. Four gates in the foreground with exit codes.
