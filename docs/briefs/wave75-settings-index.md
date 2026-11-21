# Wave 75 — a Settings page you can navigate, not one long scroll

**Load `crust` and `modern-web-guidance` first.** HEAD `c35c187`. One lane. No app launch, no network.
200-line cap per file, tests included.

Frame: `docs/design/preview/settings-real.png`. The rebuild fixed the cramped drawer; the remaining weakness
is structure — Provider, Model, Enabled models, Appearance, Timeline, Notifications, Shell, Font, Worktrees,
Skills, Keybinds and About are one uninterrupted column with no index.

## Job

- Build a sticky section index inside `#settings` from the sections that actually exist:
  `section-<id>` with an `h3.label` heading, in DOM order. No hardcoded list, no invented entries.
- Desktop: 180px index column at the inline start of the content, page content keeps its current max width;
  the index sticks under the settings header and scrolls its own overflow when needed at 20+ entries.
- Active section tracks scroll (the heading nearest the top under the header), marked with
  `aria-current="true"` and a filled 2px inline-start bar; click scrolls with smooth behaviour only when
  `prefers-reduced-motion` is not reduce, and moves focus to the section heading (`tabIndex = -1`).
- Below 720px the index becomes a horizontal, scrollable strip of 11px uppercase chips above the content.
- Keyboard: a plain list of buttons, Tab-reachable, Enter/Space activates. No custom key handling.
- Hidden with the rest of settings; built once per open (sections are rebuilt), no duplicate ids on reopen.

## Ownership

Own new `public/ui/settings-index.js` / `.css` and their tests, plus the one mount line in
`public/ui/settings.js`. Do not edit the individual section modules, `settings-pane.css` beyond a new import
line if that is where styles are loaded, `app.js`, or any transcript/session file.

## Tests

Index entries equal the real sections' headings in order; clicking calls `scrollIntoView` and focuses the
heading with `preventScroll`; reduced motion omits `behavior: "smooth"`; reopening settings leaves exactly one
index; the CSS declares the 180px column, the 720px breakpoint and the aria-current bar.

## Rules

`rg`, never `grep` · no new dependencies · every file ≤ 200 lines · four gates in the foreground with exit
codes · report files, quoted assertions, exit codes.
