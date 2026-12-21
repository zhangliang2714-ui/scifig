const {chromium}=require('playwright')
const {pathToFileURL}=require('url'),path=require('path'),assert=require('assert/strict'),fs=require('fs')
;(async()=>{const b=await chromium.launch({channel:process.env.SCIFIG_BROWSER || 'chrome'});try{
const p=await b.newPage({viewport:{width:1480,height:970}});p.setDefaultTimeout(4500);await p.context().setOffline(true)
p.on('pageerror',e=>{console.error(e);process.exitCode=1})
const go=f=>p.goto(pathToFileURL(path.resolve(f)).href)
const drag=async(id,dx,dy)=>{let q=await p.locator('#'+id).boundingBox();assert(q);let x=q.x+q.width/2,y=q.y+q.height/2;await p.mouse.move(x,y);await p.mouse.down();await p.mouse.move(x+dx,y+dy,{steps:4});await p.mouse.up()}
const save=async(id,file)=>{const [d]=await Promise.all([p.waitForEvent('download'),p.click('#'+id)]);await d.saveAs(file)}
const size=async()=>await p.evaluate(()=>sizeOf(document.querySelector('#panel-a svg')).map(x=>+x.toFixed(2)))
await go('MgH2-Studio.html')
p.on('dialog',async d=>{console.log(d.message());await d.accept()})
await p.evaluate(()=>{
root.setAttribute('viewBox','0 0 1900 1650');root.setAttribute('height','156.32mm')
panels().forEach((g,i)=>{
 const c=g.querySelector('svg'),d=JSON.parse(c.dataset.scifig)
 d.size=26+i; c.dataset.scifig=JSON.stringify(d)
 c.setAttribute('transform','translate('+(-i%3*205+i*2)+' '+(i%3*4)+')')
 reflow(c,.75+i*.003,1)
});fit()
})
const raw=()=>p.evaluate(()=>clean())
const orig=await raw()
await p.click('#tidyCharts')
console.log(await p.innerText('#msg'))
await p.screenshot({path:'Tidy.png'})
const check=async()=>{const a=await p.evaluate(()=>panels().map(g=>{
 const b=g.querySelector('clipPath rect'),c=g.querySelector('svg'),m=c.getScreenCTM(),d=JSON.parse(c.dataset.scifig)
 const l=g.querySelector(':scope>text'),t=l.getStartPositionOfChar(0).matrixTransform(l.getScreenCTM())
 return [m.e+95*m.a,m.f+48*m.d,t.x,t.y,d.size*m.a,d.rows]
}))
for(let i=0;i<9;i++){
 for(let k=0;k<5;k++)assert(Math.abs(a[i][k]-a[k===4?0:k%2===0?i%3:i-i%3][k])<.05)
}
return a.map(t=>t[5])}
const rows=await check()
await save('save','Tidy.html')
await p.click('#undo');assert.equal(await raw(),orig)
assert.deepEqual(await p.evaluate(()=>panels().map(g=>JSON.parse(g.querySelector('svg').dataset.scifig).rows)),rows)
await p.click('#redo');await check()
await go('Tidy.html');await check()
const tail=()=>p.evaluate(()=>panels().slice(3).map(g=>g.outerHTML))
const before=await tail()
for(let i=1;i<=3;i++)await p.click('#layers button:nth-child('+i+')',{modifiers:['Shift']})
await p.click('#tidyCharts');assert.deepEqual(before,await tail())
await p.locator('#panel-a svg').dblclick()
await p.frameLocator('#frame').locator('#plotW').waitFor()
await p.click('#apply');await check()
console.log('TIDY PASS')
}finally{await b.close()}})()
