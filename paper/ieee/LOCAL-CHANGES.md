# Local template adaptations

Source: `charged-ieee` 0.1.4 from Typst Universe, downloaded 8 September 2026. License: MIT-0, retained in `LICENSE`. This is a community IEEE-style template, not a declaration of venue approval.

Changes in `lib.typ`:

- Times New Roman replaces TeX Gyre Termes; Courier New replaces TeX Gyre Cursor. Both fonts are installed in the authoring environment.
- The incomplete second author row is centered at the same block width as the first row.
- Author affiliation lines use 5.4-point leading, giving approximately 12-point baselines with this font.
- An optional `author-note` displays the explicit placeholder notice below the five author blocks.

`main.typ` supplies explicit text edges for a 12-point body baseline, equal paragraph leading, regular centered section headings, italic subsection headings, 8-point references, and 8-point captions. It retains the template's US Letter margins, 12-point gutter, 24-point title, and IEEE citation style. A final two-column region places the remaining discussion and conclusion beside the bibliography; its column endings differ by less than one body line in this draft. Revisit the final region after changing content.
