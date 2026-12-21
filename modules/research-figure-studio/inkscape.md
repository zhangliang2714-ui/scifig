# Native data format editing
These optional SVG conventions apply to native editing. The web editor does not require an Inkscape extension.
- One g per data panel, id panel-a etc., data-scifig-chart="1". Never put this on a schematic or a shared page wrapper.
- Tag individual elements with data-role. Use text roles label for axis titles, tick for tick numbers, legend for legend labels, text for other chart annotations, ignore for panel letters, watermarks and unrelated objects. Keep real editable tspan baseline shifts, using relative sizes.
- Use axis for stroked axes/ticks, line for stroked curves, point for true SVG circles in user units and bar for rect bars. Put data-series="1" etc. on the elements or a series ancestor, and use the identical series number and roles on each legend sample. Keep unique IDs. Do not mark rasterized curves or their legend samples as independently editable data curves.
- Keep positions and values unchanged when formatting. Test on a copy with Inkscape's bundled Python and inkex. Check that legend samples track the series and panel-specific edits leave neighbors alone. Inspect the native Inkscape render.
