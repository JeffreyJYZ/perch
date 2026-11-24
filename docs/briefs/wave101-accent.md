# Wave 101 — an accent you can choose, and one that does not read cheap

Reference the user gave: T3 Code and ChatGPT desktop — dark, calm, one hue used sparingly, nothing at full
saturation on black.

## Job

1. **Accent presets** in the token layer: `indigo`, `teal`, `amber`, `green`, `violet`. Each defines
   `--p-accent`, `--p-accent-soft`, `--p-on-accent`, and a `--p-accent-line` for underlines, in both themes, with
   their contrast ratios recorded.
2. **Default** = `green` (a ChatGPT-ish deep green, roughly `#2f8f6b` on dark, `#0f7a58` on light): it stops the
   candy-blue read and keeps the accent restrained.
3. **Setting**: Appearance gains an accent picker (five swatches plus "system default"), persisted, applied by
   setting `data-accent` on the root, and reflected in the capture seam as `PERCH_ACCENT` (dev-only,
   bundle-refused, tested like `PERCH_THEME`).
4. **Restraint pass**: check every current use of the accent and demote anything that is decoration. Selection,
   focus, the single primary action and live state keep it; secondary chrome does not.
5. Contrast: every preset's `on-accent` on `accent` and `accent` on canvas ≥ AA, asserted per preset per theme.

## Tests

Preset table complete for both themes; picker persists and re-applies after reload; `PERCH_ACCENT` applies and
refuses in a bundle; contrast assertions for all five presets in both themes.

## Rules

Tokens plus the appearance pane only. Do not edit the composer chip row (sibling lane), the rail tabs, the
transcript or the capture script's structure — you may add the accent column to it. Every file ≤ 200 lines. Four
gates in the foreground with exit codes, then shoot transcript and settings in both themes with the default
accent.
