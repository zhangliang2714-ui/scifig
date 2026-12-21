const {chromium}=require('playwright')
const {pathToFileURL}=require('url'),path=require('path'),assert=require('assert/strict'),fs=require('fs')
;(async()=>{const b=await chromium.launch({channel:process.env.SCIFIG_BROWSER || 'chrome'});try{
const p=await b.newPage({viewport:{width:1480,height:970}});p.setDefaultTimeout(4500);await p.context().setOffline(true)
p.on('pageerror',e=>{console.error(e);process.exitCode=1})
const go=f=>p.goto(pathToFileURL(path.resolve(f)).href)
const drag=async(id,dx,dy)=>{let q=await p.locator('#'+id).boundingBox();assert(q);let x=q.x+q.width/2,y=q.y+q.height/2;await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+dx,y+dy,{steps:4});await p.mouse.up()}
const save=async(id,file)=>{const [d]=await Promise.all([p.waitForEvent('download'),p.click('#'+id)]);await d.saveAs(file)}
const size=async()=>await p.evaluate(()=>sizeOf(document.querySelector('#panel-a svg')).map(x=>+x.toFixed(2)))
await go('Grid.html')
await p.setInputFiles('#file','axes.svg');await p.waitForSelector('#axes_1')
const dims=()=>p.evaluate(()=>panels().filter(mplFrame).map(g=>{
const box=mplFrame(g).getBoundingClientRect(),cir=g.querySelector('[id^=PathCollection] use')?.getBoundingClientRect()
return [box.width,box.height,cir?cir.width/cir.height:null]}))
const orig=await dims();assert.equal(orig.length,13);assert(orig.every(d=>d[2]>0));const near=(a,b)=>assert(Math.abs(a-b)<.03,a+' vs '+b)
await p.click('#layers button');const H=+await p.inputValue('#objH')
await p.fill('#objH',String(H*.75));await p.click('#setSize')
near((await dims())[0][1],orig[0][1]*.75);near((await dims())[0][0],orig[0][0])
await drag('gripX',-20,0);near((await dims())[0][1],orig[0][1]*.75);assert((await dims())[0][0]<orig[0][0]-18)
await p.click('#undo');await p.click('#undo')
await p.click('#pickAll');assert.equal(await p.evaluate(()=>chosen.length),13)
await p.fill('#objH','75');await p.click('#setSize')
async function verify(){
const after=await dims()
for(let i=0;i<13;i++){near(after[i][0],orig[i][0]);near(after[i][1],orig[i][1]*.75);near(after[i][2],orig[i][2])}
}
await verify();await p.click('#tidyCharts');await verify()
await save('save','Batch-S2.html');await go('Batch-S2.html');await verify()
await go('Grid.html');await p.setInputFiles('#file','axes.svg');await p.waitForSelector('#axes_1')
await save('save','Figure-S2-Studio.html')
await p.click('#pageSize');await p.fill('#objH','160');await p.click('#setSize')
const checkPage=async()=>{const after=await dims();near(after[0][0]/after[0][1],orig[0][0]/orig[0][1]*572.4*25.4/72/160);near(after[0][2],orig[0][2])}
await checkPage()
await p.locator('#board').screenshot({path:'S2.png'})
await save('save','Figure-S2-160mm.html');await save('export','Figure-S2-160mm.svg')
await go('Figure-S2-160mm.html');await checkPage()
await p.click('#tidyCharts');await checkPage()
console.log('PASS: single, drag, all 13, optimize, page, reload')
}finally{await b.close()}})()
