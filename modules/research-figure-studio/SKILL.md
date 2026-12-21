---
name: research-figure-studio
description: SciFig Studio 3.2 offline editor for scientific SVG compositions, editable diagrams, Excel or CSV data plots, calibrated curve digitization and revisions of saved Studio projects.
---

# SciFig Studio 3.2

Use this module through the [SciFig entry point](../../SKILL.md). Apply the parent rules for data provenance, editable typography, layout and visual QA. The default editor is a local HTML file with embedded dependencies. Opening it requires no server, account or API. Inkscape is optional.

## Choose the input

- Reconstructed, schematic or hybrid figure: preserve the agreed layout, construct grouped editable SVG and follow [composition handoff](reconstruction.md). Provide the ready-to-open HTML and matching editable SVG together with requested exports.
- Measurements: prefer source data to extraction. Follow [data projects](portable.md) for compatible plots. Preserve specialist plotting workflows for unsupported figures and embed their vector artwork where possible.
- New blank layout: use the grid command only when requested or starting a fresh grid. Never rearrange an accepted composition to fit it.
- Revision: use the latest saved copy, including the user's manual edits. Use upgrade on a trusted Studio HTML to extract its current SVG or JSON and rebuild an independent current-version copy. Edit that extracted source, then package again in a fresh destination.
- Picture only: identify the panel, verify axes, linear/log scale and legend. Digitized values remain estimates. Do not invent invisible traces, missing data or an exact editable source.

## Single build entry

Run Node on studio.cjs in this directory. Use absolute paths for inputs and new output files. Commands can run from any working directory.

```
node studio.cjs compose Figure.svg Figure-Studio.html
node studio.cjs grid Grid.html
node studio.cjs data new-folder Figure.scifig
node studio.cjs upgrade saved.html new-folder
```

Omitting the project in data mode generates a watermarked synthetic demo only. Outputs never overwrite existing files. The builders use bundled D3, SheetJS and kit.js. The optional SCIFIG_LIBS environment variable overrides D3 and SheetJS. Keep web31, apple.css and studio.cjs together. Legacy root build.cjs and compose.cjs are compatibility wrappers.

## Release

Verify the editor opens, existing order and user edits survive, and a saved copy reopens. Check focus, text, series bindings, legends, actual subscripts/superscripts and publication exports. Use project SVG or HTML for future editing. Publication SVG omits blank grid slots and linked chart JSON. Review other metadata before sharing. Explain raster-only elements, unresolved calibration or missing source data in the handoff.
