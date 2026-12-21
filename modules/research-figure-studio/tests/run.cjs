const fs = require('node:fs')
const path = require('node:path')
const { execFileSync } = require('node:child_process')
const build = require('../studio.cjs')
const cwd = fs.mkdtempSync(path.join(require('node:os').tmpdir(), 'scifig-'))
const out = file => path.join(cwd, file)
build(['grid', out('Grid.html')])
build(['data', cwd])
build(['compose', path.join(__dirname, '../examples/MgH2-project.svg'), out('MgH2-Studio.html')])

// Synthetic Matplotlib-style axes. The final row contains two empty slots.
const axes = Array.from({length: 15}, (_, i) => {
  const x = 31 + i % 3 * 152
  const y = 19 + Math.floor(i / 3) * 110
  if (i >= 13) return `<g id="axes_${i+1}"/>`
  return `<g id="axes_${i+1}">
    <g id="patch_${i+1}"><path d="M${x} ${y}h118v67h-118Z" fill="white" stroke="black"/></g>
    <g id="xtick_${i+1}"><text x="${x}" y="${y+77}">0</text></g>
    <g id="ytick_${i+1}"><text x="${x-9}" y="${y+5}">1</text></g>
    <g id="PathCollection_${i+1}"><use href="#dot" x="${x+40}" y="${y+32}"/></g>
  </g>`
}).join('\n')
fs.writeFileSync(out('axes.svg'), `<svg xmlns="http://www.w3.org/2000/svg" width="464.4pt" height="572.4pt" viewBox="0 0 464.4 572.4">
<defs><circle id="dot" r="3"/></defs><g font-size="7">${axes}</g></svg>`)

for (const test of ['../check','resize-test','batch-test','tidy-test','aspect-test']) {
  execFileSync(process.execPath, [path.join(__dirname, test+'.cjs'), 'Studio.html'], {cwd, stdio:'inherit'})
}
console.log('Test outputs:', cwd)
