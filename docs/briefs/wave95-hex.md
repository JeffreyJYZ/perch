# Wave 95 — no literal colour outside the token layer

The light theme exposed it: `shortcuts-dialog.css:43` paints `#0e1115` regardless of theme, and
`digest-dialog.css` holds the same kind of unconditional dark values. Tokens cannot fix a sheet that ignores them.

## Job

1. Sweep every stylesheet under `public/` for literal colours: `#rgb`, `#rrggbb`, `rgb()`, `rgba()`, `hsl()`,
   named colours used as backgrounds/borders/text.
2. Replace each with a `--p-` token that matches its current dark appearance exactly, adding a token when none
   fits. Where a value is genuinely theme-independent (a pure white on an accent-filled control), use the token
   that already expresses it (`--p-on-accent`), not a literal.
3. Keep one intentional exception file if a value cannot be expressed as a token, and say which and why in a
   comment right above it.
4. Land a test that fails on any literal colour in `public/**/*.css` outside `tokens.css` and the declared
   exception, so this cannot creep back.

## Verify

Both themes: re-capture `shortcuts`, `palette` and any dialog surface the sweep touched, in `dark` and `light`,
and confirm no element keeps a dark slab in light mode.

## Rules

Tokens only, no new dependency. Every file ≤ 200 lines. Do not edit the transcript, composer, header or palette
JS — only stylesheets and `tokens.css`. Four gates in the foreground with exit codes.
