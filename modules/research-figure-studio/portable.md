# SciFig Studio — portable data figures · Studio 3.2

For a single wide-table numeric line/scatter plot or grouped bar chart, deliver a self-contained Studio.html and matching Studio.scifig alongside the requested exports by default. Keep the original source table and processing script separately. Do not approximate plots needing error bars, log X axes, individual X arrays, insets, multiple panels or other unsupported features. Use the existing scientific plotting workflow for those. A previous PDF/PNG alone cannot recover the data.

## Generate

Use Node with studio.cjs. Run `node "<module>/studio.cjs" data "<new output directory>" "<project.scifig>"`. Outputs are exclusive-create. Without the last argument the builder creates the deterministic watermarked kinetics demo. For an example schema inspect studio.cjs or generate the demo in a temporary directory. The builder uses bundled D3 7.9.0 and SheetJS 0.18.5 from web31/vendor (override SCIFIG_LIBS). No network or server is needed to open the resulting HTML. web31/studio3.html is the unbundled template, never the deliverable. check.cjs is a local Chrome smoke test for the default demo only, run in a fresh temporary folder.

## Project

UTF-8 JSON version 1. rows contain [x,y1,y2,...] in input order, one column per series. Use null for missing Y. Axis bounds are numeric strings or empty for automatic. Use line, scatter or bar. Set source, synthetic_data, seed and provenance accurately. Mark digitized data estimated=true, preserve calibration and flag review_before in the CSV. For a positive log Y plot set logY=true. Use _{2} and ^{-1} for editable script runs. The drawing uses an configurable viewBox (800 by 500 by default) and 180 mm SVG width. Legend, title, x and y offsets are relative translations in viewBox units. Keep series colors, manual text, offsets and bounds on revisions unless specifically changed. If the latest user-edited copy is an HTML file, read the JSON from script#project (type application/json) as data without executing scripts. Preserve the old file, rebuild in a new directory, inspect the render, bounds, overlap and scripts, then verify reopened values and matching exports. Save downloads as versioned copies. Undo history is in memory only.

The UI reads the first sheet only. For full control use the JSON route. Apply all parent SciFig provenance, validation and formatting requirements. Print to PDF is via the browser. For TIFF or other publication formats use the existing export workflow.

Studio 3.2 supports independent plotW and plotH in SVG units. Preserve the dimensions on revision and size the nested SVG to the matching aspect ratio. Use the parent editor for millimetre dimensions. For Matplotlib compositions, canvas controls default to scaling the full figure. Bounds-only resizing can crop artwork. Keep calibrated microscopy, measured images and scale bars proportional. Check the render after resizing.
