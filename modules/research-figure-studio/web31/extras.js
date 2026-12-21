
let chosen=[],editingPath=null,workingPath=null;
const dock=$('dock');
function tool(name,id,icon,fn){
 let b=el('button','');b.id=id;b.title=name;b.innerHTML='<svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="'+icon+'"/></svg>';b.append(name);b.onclick=fn;dock.append(b)
}
let picking=false,eachSize=false
function setPicking(value){
 picking=value;board.classList.toggle('picking',value)
 $('boxPick').setAttribute('aria-pressed',String(value))
 $('pickArea')?.remove()
}
function outerPanels(){
 return panels().filter(n=>!n.parentElement.closest(panel)&&n.getClientRects().length&&(n.getBoundingClientRect().width||n.getBoundingClientRect().height))
}
function pickMany(nodes){
 recent=null;chosen=nodes;select(chosen.at(-1)||null,true)
}
$('pickAll').onclick=()=>pickMany(outerPanels())
$('boxPick').onclick=()=>setPicking(!picking)
function beginPick(e){
 e.preventDefault()
 const box=el('div','');box.id='pickArea';document.body.append(box)
 const x=e.clientX,y=e.clientY
 function draw(ev){
 Object.assign(box.style,{left:Math.min(ev.clientX,x)+'px',top:Math.min(ev.clientY,y)+'px',width:Math.abs(ev.clientX-x)+'px',height:Math.abs(ev.clientY-y)+'px'})
 }
 function finish(ev){
 window.removeEventListener('pointermove',draw);window.removeEventListener('pointerup',finish);window.removeEventListener('pointercancel',finish)
 if(!picking)return
 draw(ev);const r=box.getBoundingClientRect();setPicking(false)
 if(ev.type!=='pointerup')return
 const hits=outerPanels().filter(n=>{
 const b=n.getBoundingClientRect(),cx=b.x+b.width/2,cy=b.y+b.height/2
 return cx>=r.left&&cx<=r.right&&cy>=r.top&&cy<=r.bottom
 })
 pickMany(hits)
 }
 draw(e);window.addEventListener('pointermove',draw);window.addEventListener('pointerup',finish);window.addEventListener('pointercancel',finish)
}
function medianValue(values){
 const a=values.slice().sort((a,b)=>a-b),i=Math.floor(a.length/2)
 return (a[i]+a[a.length-1-i])/2
}
// Cluster by chart centres, ignoring detached panel letters and empty cells.
function gridAxis(items,key,dim,start,length){
 const typical=medianValue(items.map(t=>t[dim])),groups=[]
 const centre=t=>t[key]+t[dim]/2
 for(const item of items.slice().sort((a,b)=>centre(a)-centre(b))){
 let group=groups.at(-1)
 if(!group||centre(item)-medianValue(group.map(centre))>typical*.46)groups.push(group=[])
 group.push(item)
 }
 const mids=groups.map(g=>medianValue(g.map(centre))),count=groups.length
 const pitch=count>1?Math.min(length/count,(mids.at(-1)-mids[0])/(count-1)):length
 const size=Math.min(typical,pitch*(count>1 ? .97 : 1),length)
 const span=(count-1)*pitch+size
 const origin=Math.max(start,Math.min(start+length-span,(mids[0]+mids.at(-1)-span)/2))
 groups.forEach((group,i)=>group.forEach(t=>t[key]=origin+i*pitch))
 return size
}
// Locate editable vector axes without inferring a numeric data table.
function vectorAxes(g){
 if(g.querySelector(chart)||g.dataset.kind==='示意图'||g.dataset.kind==='空白')return null
 const mpl=g.matches('[id^="axes_"]')&&g.querySelector('[id^="xtick_"],[id^="ytick_"]')
 const nested=g.querySelector(':scope > svg:not([data-scifig])')
 const box=mpl?g.querySelector(':scope > g[id^="patch_"] > path'):null
 const tick=g.querySelector('.tick text,[id^="xtick_"] text,[id^="ytick_"] text')
 if(!box&&!tick&&!(g.dataset.kind==='数据图'&&g.querySelector('text')&&g.querySelector('path,line,rect')))return null
 const frame=box||nested||g,b=frame.getBBox()
 if(!(b.width>0&&b.height>0))return null
 const parent=root.getScreenCTM().inverse().multiply(g.parentNode.getScreenCTM())
 const actual=root.getScreenCTM().inverse().multiply(g.getScreenCTM())
 if(Math.abs(actual.b)+Math.abs(actual.c)>.0001||actual.a<=0||actual.d<=0)return null
 const r=frame.getBoundingClientRect(),inv=root.getScreenCTM().inverse(),pt=new DOMPoint(r.x,r.y).matrixTransform(inv)
 const local=box?b:{x:(pt.x-actual.e)/actual.a,y:(pt.y-actual.f)/actual.d,width:r.width*inv.a/actual.a,height:r.height*inv.d/actual.d}
 return {g,parent,actual,local,box,x:pt.x,y:pt.y,w:r.width*inv.a,h:r.height*inv.d}
}
function tidyVectorAxes(all,picked){
 const axes=all.map(vectorAxes).filter(Boolean)
 const items=axes.filter(t=>!picked||chosen.some(n=>n===t.g||t.g.contains(n)))
 if(items.length<2)return alert('请至少选择两张可识别坐标轴的矢量图。位图、纯路径文字和未分组的图形可能需要先手动分组。')
 // Matplotlib writes the original absolute axis rectangles inside axes_N.
 // Prefer these coordinates when the source has distinct, non-overlapping slots.
 const resized=items.some(t=>t.g.dataset.userSize)
 const original=!resized&&axes.every(t=>t.box&&t.g.parentNode===axes[0].g.parentNode)&&axes.every((a,i)=>axes.slice(i+1).every(b=>{
 const p=a.local,q=b.local
 return p.x+p.width<=q.x+.01||q.x+q.width<=p.x+.01||p.y+p.height<=q.y+.01||q.y+q.height<=p.y+.01
 }))
 const [x,y,w,h]=baseView()
 if(original)for(const t of items){
 const b=t.local,m=t.parent
 t.x=m.a*b.x+m.e;t.y=m.d*b.y+m.f;t.w=b.width*m.a;t.h=b.height*m.d
 }
 const regular=!original||items.every(t=>Math.abs(t.w/items[0].w-1)<.04&&Math.abs(t.h/items[0].h-1)<.04)
 const W=regular?gridAxis(items,'x','w',x,w):0,H=regular?gridAxis(items,'y','h',y,h):0
 if(new Set(items.map(t=>[t.x,t.y].join(','))).size!==items.length)return alert('有子图重叠，请分开后再优化。')
 const labels=[...root.querySelectorAll('text')].filter(n=>/^[a-z]$/i.test(n.textContent.trim())&&!n.closest('defs')&&!axes.some(t=>t.g.contains(n))&&parseInt(getComputedStyle(n).fontWeight)>=600)
 const matrix=m=>'matrix('+[m.a,m.b,m.c,m.d,m.e,m.f].join(' ')+')'
 const sizes=[]
 for(const t of items){
 const b=t.local,s=Math.min((W||t.w)/b.width,(H||t.h)/b.height)
 const preserve=resized||Math.abs(t.parent.a-t.parent.d)>.0001
 const sx=preserve?(W||t.w)/b.width:s,sy=preserve?(H||t.h)/b.height:s
 if(resized)t.adjust=[sx/t.actual.a,sy/t.actual.d]
 t.target=root.createSVGMatrix().translate(t.x,t.y+(H||t.h)-sy*b.height).scaleNonUniform(sx,sy).translate(-b.x,-b.y)
 t.transform=matrix(t.parent.inverse().multiply(t.target))
 t.ticks=[...t.g.querySelectorAll('[id^="xtick_"] text,[id^="ytick_"] text,.tick text')].filter(n=>!n.children.length&&n.textContent.trim().length)
 for(const n of t.ticks){
 const m=t.g.getScreenCTM().inverse().multiply(n.getScreenCTM())
 sizes.push(parseFloat(getComputedStyle(n).fontSize)*Math.hypot(m.a,m.b)*s)
 }
 if(!original)continue
 let best=Infinity
 for(const n of labels){
 const wrap=n.parentNode.matches('g[id^="text_"]')&&n.parentNode.childElementCount===1?n.parentNode:n
 if(!n.getNumberOfChars())continue
 const anchor=n.getStartPositionOfChar(0).matrixTransform(t.g.parentNode.getScreenCTM().inverse().multiply(n.getScreenCTM()))
 const dx=(anchor.x-b.x)/b.width,dy=(anchor.y-b.y)/b.height
 if(dx<-.4||dx>.08||dy<-.2||dy>.08||Math.hypot(dx,dy)>=best)continue
 best=Math.hypot(dx,dy);t.label={wrap,n,transform:matrix(t.g.parentNode.getScreenCTM().inverse().multiply(wrap.getScreenCTM()))}
 }
 }
 const tickSize=sizes.length?medianValue(sizes):0
 change(()=>{
 for(const t of items){
 if(t.adjust)keepGlyphs(t.g,...t.adjust)
 t.g.setAttribute('transform',t.transform)
 if(t.label){
 const {wrap,n,transform}=t.label
 wrap.setAttribute('transform',transform);t.g.append(wrap);t.g.dataset.panel=n.textContent.trim()
 }
 if(tickSize&&regular&&!resized&&Math.abs(t.parent.a-t.parent.d)<.0001)for(const n of t.ticks){
 const m=root.getScreenCTM().inverse().multiply(n.getScreenCTM())
 const value=tickSize/Math.hypot(m.a,m.b)
 if(Math.abs(value-parseFloat(getComputedStyle(n).fontSize))>.05)n.style.fontSize=value.toFixed(3)+'px'
 }
 }
 chosen=picked?items.map(t=>t.g):[];sel=chosen.at(-1)||null
 })
 $('msg').textContent='已对齐 '+items.length+' 张矢量图 · Ctrl + Z 撤销'
}
function tidyCharts(){
 const picked=chosen.length>1,all=outerPanels()
 const items=[],inv=root.getScreenCTM().inverse()
 for(const g of all){
 const charts=g.querySelectorAll(':scope > svg[data-scifig]')
 if(charts.length!==1)continue
 const c=charts[0]
 if(picked&&!chosen.includes(g)&&!chosen.includes(c))continue
 const r=c.getBoundingClientRect(),pt=new DOMPoint(r.x,r.y).matrixTransform(inv)
 const data=JSON.parse(c.dataset.scifig)
 const w=r.width*inv.a,h=r.height*inv.d
 if(!(w>0&&h>0))continue
 const letter=[...g.querySelectorAll(':scope > text')].find(t=>/^\(?[a-z]\)?[.:]?$/.test(t.textContent.trim().toLowerCase()))
 items.push({g,c,letter,data,x:pt.x,y:pt.y,w,h,unit:Math.min(w/(data.plotW||800),h/(data.plotH||500))})
 }
 if(items.length<2)return tidyVectorAxes(all,picked)
 const [x,y,w,h]=baseView(),W=gridAxis(items,'x','w',x,w),H=gridAxis(items,'y','h',y,h)
 if(new Set(items.map(t=>[t.x,t.y].join(','))).size!==items.length)return alert('两张图占用了同一个位置，请稍微分开后再优化。')
 const unit=Math.min(medianValue(items.map(t=>t.unit)),W/440,H/340)
 const size=Math.min(27,Math.max(12,Math.round(medianValue(items.map(t=>t.data.size*t.unit))/unit)))
 const fonts=items.map(t=>t.data.font||'Arial')
 const font=fonts.slice().sort((a,b)=>fonts.filter(f=>f===b).length-fonts.filter(f=>f===a).length)[0]
 const matrix=m=>'matrix('+[m.a,m.b,m.c,m.d,m.e,m.f].join(' ')+')'
 // Prepare all rendered charts before committing a single undo step.
 for(const item of items){
 const {g,c,data}=item,n=c.cloneNode(true)
 Object.assign(data,{font,size,plotW:W/unit,plotH:H/unit,offset:{...data.offset,x:[0,1],y:[0,0]}})
 n.dataset.scifig=JSON.stringify(data)
 n.setAttribute('font-size',size);n.setAttribute('font-family',font+', sans-serif')
 n.setAttribute('x',0);n.setAttribute('y',0)
 n.setAttribute('width',W);n.setAttribute('height',H)
 if(!reflow(n,1,1))throw Error('数据图渲染器尚未准备好')
 const m=g.getScreenCTM().inverse().multiply(root.getScreenCTM()).translate(item.x,item.y)
 n.setAttribute('transform',matrix(m));item.next=n;item.m=m
 }
 change(()=>{
 for(const {c,next,letter,m} of items){
 c.replaceWith(next)
 if(letter){
 letter.setAttribute('transform',matrix(m.scale(unit)))
 letter.setAttribute('x',4);letter.setAttribute('y',Math.round(size*1.22))
 letter.setAttribute('text-anchor','start');letter.setAttribute('font-family',font)
 letter.setAttribute('font-size',Math.round(size*1.4));letter.setAttribute('font-weight','bold')
 }
 }
 chosen=picked?items.map(t=>t.g):[];sel=chosen.at(-1)||null
 })
 $('msg').textContent='已对齐 '+items.length+' 张数据图 · Ctrl + Z 撤销'
}
$('tidyCharts').onclick=()=>{
 try{tidyCharts()}catch(err){alert('无法优化，请检查数据图：'+err.message)}
}
function selectionRect(){
 if(chosen.length<2)return (mplFrame(sel)||sel).getBoundingClientRect()
 const boxes=chosen.map(n=>(mplFrame(n)||n).getBoundingClientRect())
 const edge=(k,f)=>f(...boxes.map(r=>r[k]))
 const x=edge('left',Math.min),y=edge('top',Math.min)
 return new DOMRect(x,y,edge('right',Math.max)-x,edge('bottom',Math.max)-y)
}
function resizeSelection(sx,sy,preview=false){
 const group=selectionRect(),items=chosen.map(n=>[n,(mplFrame(n)||n).getBoundingClientRect()])
 for(const [n,r] of items){
 resizeObject(n,sx,sy,preview)
 if(items.length>1&&!eachSize)moveBy(n,(sx-1)*(r.left-group.left),(sy-1)*(r.top-group.top))
 }
}
function overlayUI(){
 let host=$('overlays');host.replaceChildren()
 const bounds=$('scroll').getBoundingClientRect()
 host.style.clipPath='inset('+bounds.top+'px '+Math.max(0,innerWidth-bounds.right)+'px '+Math.max(0,innerHeight-bounds.bottom)+'px '+bounds.left+'px)'
 $('grip').hidden=!!editingPath;
 for(const n of chosen)if(chosen.length>1&&n.isConnected){
 const r=n.getBoundingClientRect(),h=el('div','');h.className='halo';
 Object.assign(h.style,{left:r.x+'px',top:r.y+'px',width:r.width+'px',height:r.height+'px'});host.append(h)
 }
 if(editingPath===sel&&sel&&workingPath)knots(host)
}
function toggle(n){
 if(!n||n===root||n===active)return;
 if(chosen.includes(n))chosen=chosen.filter(x=>x!==n)
 else{chosen=chosen.filter(x=>!n.contains(x)&&!x.contains(n));chosen.push(n)}
 select(chosen.at(-1)||null,true)
}
function moveBy(n,dx,dy){
 const inv=n.parentNode.getScreenCTM().inverse();
 transform(n,'translate('+(inv.a*dx+inv.c*dy)+' '+(inv.b*dx+inv.d*dy)+')')
}
function align(which){
 const items=chosen.map(n=>({n,r:n.getBoundingClientRect()}))
 if(items.length<2)return
 let a=items[0].r
 if(which==='x'||which==='y'){
 let key=which==='x'?'width':'height'
 items.sort((a,b)=>a.r[which]-b.r[which])
 let pos=items[0].r[which],end=items.at(-1).r,
 gap=(end[which]+end[key]-pos-items.reduce((sum,i)=>sum+i.r[key],0))/(items.length-1)
 for(let item of items){item.shift=pos-item.r[which];pos+=item.r[key]+gap}
 }
 change(()=>{for(let {n,r,shift} of items){
 let dx=which==='x'?shift:which==='left'?a.left-r.left:which==='cx'?a.left+a.width/2-r.left-r.width/2:0
 let dy=which==='y'?shift:which==='top'?a.top-r.top:which==='cy'?a.top+a.height/2-r.top-r.height/2:0
 if(Math.abs(dx)+Math.abs(dy)>.001)moveBy(n,dx,dy)
 }})
}
function selectionUI(box){
 box.append(el('b','已选 '+chosen.length+' 个对象'),el('small','按住 Shift 加选或取消。对齐以第一个对象为准。'),el('br',''))
 for(let [k,t] of [['left','左对齐'],['top','顶对齐'],['cx','水平居中'],['cy','垂直居中'],['x','横向等距'],['y','纵向等距']]){
 if(chosen.length>=3||!['x','y'].includes(k))action(t,()=>align(k))
 }
 action('取消多选',()=>select(null))
}
function drawNew(type){
 change(()=>{
 const v=root.viewBox.baseVal,w=v.width*.16,h=w*.56,x=v.x+v.width/2-w/2,y=v.y+v.height/2-h/2,stroke=w/52;
 const parent=active||root,draw=Kit.SVG(parent);
 let n;
 if(type==='arrow')n=draw.path('M'+x+' '+(y+h/2)+'h'+w+'m'+(-w*.2)+' '+(-h*.3)+'l'+(w*.2)+' '+h*.3+'l'+(-w*.2)+' '+h*.3)
 else if(type==='ellipse')n=draw.ellipse(w,h).move(x,y)
 else n=draw.rect(w,h).move(x,y).radius(stroke*1.6)
 n.fill('none').stroke({color:'#176ca4',width:stroke,linecap:'round',linejoin:'round'})
 if(active){let t=active.getScreenCTM().inverse().multiply(root.getScreenCTM());n.node.setAttribute('transform','matrix('+[t.a,t.b,t.c,t.d,t.e,t.f].join(' ')+')')}
 sel=n.node
 })
}
function copySelected(){
 if(!sel)return
 const source=chosen.slice()
 change(()=>{
 const copies=[]
 for(const n of source){
 let cp=n.cloneNode(true),ids=new Map();
 for(let e of [cp,...cp.querySelectorAll('[id]')])if(e.id){
 let id=(e.matches(panel)?'panel-':'item-')+crypto.randomUUID();ids.set(e.id,id);e.id=id
 }
 for(let e of [cp,...cp.querySelectorAll('*')])for(let a of [...e.attributes]){
 if(a.value.startsWith('data:'))continue;
 if(a.localName==='href'&&ids.has(a.value.slice(1)))a.value='#'+ids.get(a.value.slice(1))
 else if(a.value.includes('url(#'))a.value=a.value.replace(/url\(#([^)]+)\)/g,(z,k)=>ids.has(k)?'url(#'+ids.get(k)+')':z)
 }
 if(n.matches(panel))cp.dataset.panel=titleOf(n)+' 副本'
 n.after(cp);moveBy(cp,18,18);copies.push(cp)
 }
 chosen=copies;sel=copies.at(-1)
 })
}
function nodeMode(){
 if(editingPath){editingPath=null;workingPath=null;select(sel);return}
 if(!sel?.matches('path'))return
 const path=Kit.parsePath(sel.getAttribute('d')||'').abs().unshort().unarc()
 if(path.err||path.segments.length>240)return alert('路径无效或超过 240 段。请先拆分复杂路径。')
 let x=0,y=0
 path.segments=path.segments.map(s=>{
 if(s[0]==='H')s=['L',s[1],y]
 if(s[0]==='V')s=['L',x,s[1]]
 if(s.length>=3){x=s.at(-2);y=s.at(-1)}
 return s
 })
 editingPath=sel;workingPath=path;select(sel,true)
}
function knots(host){
 const n=editingPath,mat=n.getScreenCTM(),inv=mat.inverse();
 for(let s of workingPath.segments)for(let j=1;j+1<s.length;j+=2){
 let p=new DOMPoint(s[j],s[j+1]).matrixTransform(mat)
 let b=el('button','');b.className='knot'+(j<s.length-2?' handle':'');b.style.left=p.x+'px';b.style.top=p.y+'px';host.append(b)
 b.onpointerdown=e=>{
 e.preventDefault();let prev=clean(),moved=false
 function dragNode(ev){
 const v=new DOMPoint(ev.clientX,ev.clientY).matrixTransform(inv)
 if(!moved){remember(prev);moved=true}
 s[j]=+v.x.toFixed(4);s[j+1]=+v.y.toFixed(4);n.setAttribute('d',workingPath.toString());outline()
 }
 function up(){window.removeEventListener('pointermove',dragNode);window.removeEventListener('pointerup',up);select(n,true)}
 window.addEventListener('pointermove',dragNode);window.addEventListener('pointerup',up)
 }
 }
}
tool('文字','typeTool','M4 6V3H16V6M10 3V17M7 17H13',()=>$('add').click())
tool('箭头','arrow','M3 16L16 3M6 3H16V13',()=>drawNew('arrow'))
tool('矩形','rectTool','M2 4H18V16H2Z',()=>drawNew('rect'))
tool('椭圆','ellipse','M2 10A8 6 0 1 0 18 10A8 6 0 1 0 2 10',()=>drawNew('ellipse'))
dock.append(el('i',''))
tool('复制','duplicate','M7 7H17V17H7ZM4 13H3V3H13V4',copySelected)
tool('数据图','dataTool','M3 3V17H17M6 12L10 7L13 10L17 4',()=>$('newchart').click())
tool('图片取点','sampleTool','M3 10H17M10 3V17M4 10A6 6 0 1 0 16 10A6 6 0 1 0 4 10',()=>{const g=active||sel?.closest(panel)||panels().find(g=>g.querySelector('image'));if(g)trace(g);else alert('请先打开一张图片或选择子图。')})
function rasterExport(){
 const r=parse(published()),v=r.viewBox.baseVal;
 const c=el('canvas',''),ratio=Math.min(5000/v.width,5000/v.height);
 c.width=Math.round(v.width*ratio);c.height=Math.round(v.height*ratio);
 r.setAttribute('width',c.width);r.setAttribute('height',c.height)
 const u=URL.createObjectURL(new Blob([xml(r)],{type:'image/svg+xml'})),im=new Image()
 im.onload=()=>{const ctx=c.getContext('2d');ctx.fillStyle='white';ctx.fillRect(0,0,c.width,c.height);ctx.drawImage(im,0,0);URL.revokeObjectURL(u);c.toBlob(b=>download('Figure.png',b,'image/png'))}
 im.onerror=()=>{URL.revokeObjectURL(u);alert('图片导出失败，请检查 SVG 资源。')};im.src=u
}
$('raster').onclick=rasterExport

function published(){
 const result=parse(clean())
 for(const g of result.querySelectorAll('g[data-kind="空白"]'))g.remove()
 for(const n of result.querySelectorAll('[data-guide]'))n.remove()
 for(const n of result.querySelectorAll('[data-scifig]'))n.removeAttribute('data-scifig')
 return xml(result)
}
$('blank').onclick=()=>{const prev=clean();load(decode($('blankGrid').textContent));remember(prev);select(panels()[0])}
let slot=null
function slotActions(g){
 const host=$('tools');host.replaceChildren()
 host.append(el('b','添加到子图 '+titleOf(g)),el('small','保留编号和位置。空白框不会导出。'))
 function cmd(t,fn){const b=el('button',t);b.onclick=fn;host.append(b);return b}
 cmd('插入数据图',()=>{slot=g;openChart(null)}).className='main'
 cmd('插入 SVG / PNG / JPG',()=>{slot=g;$('insert').click()})
}
$('insert').onchange=async e=>{
 const f=e.target.files[0],g=slot;slot=null;e.target.value=''
 if(!g||!f)return
 try{
 let n
 if(/\.svg$/i.test(f.name)){
 n=parse(await f.text())
 const ids=new Map()
 for(const q of n.querySelectorAll('[id]')){const id='embedded-'+crypto.randomUUID();ids.set(q.id,id);q.id=id}
 for(const q of [n,...n.querySelectorAll('*')]){
 q.removeAttribute('data-panel')
 for(const a of [...q.attributes]){
 if(a.localName==='href'&&ids.has(a.value.slice(1)))a.value='#'+ids.get(a.value.slice(1))
 if(a.value.includes('url(#'))a.value=a.value.replace(/url\(#([^)]+)\)/g,(z,k)=>ids.has(k)?'url(#'+ids.get(k)+')':z)
 }}
 }else{
 if(!/^image\/(png|jpeg)$/.test(f.type))throw Error('仅支持 PNG、JPG 和 SVG')
 const u=await new Promise((ok,err)=>{const r=new FileReader();r.onload=()=>ok(r.result);r.onerror=err;r.readAsDataURL(f)})
 n=document.createElementNS(ns,'image');n.setAttribute('href',u)
 }
 change(()=>fillSlot(g,n,n.localName==='image'?'图片':null))
 }catch(e){alert(e.message)}
}
function fillSlot(g,n,type){
 g.querySelector('[data-guide]')?.remove()
 for(const [k,v] of Object.entries({x:12,y:48,width:548,height:362}))n.setAttribute(k,v)
 g.append(n);delete g.dataset.kind;g.dataset.kind=type||describe(g)[0];sel=active?null:g;slot=null
}

// Locate a connected colour component around user guides, then take transverse
// slices. A diagonal coordinate is well conditioned for a steep sigmoid.
function followInk({rgba,width,height,rect,target,threshold},anchors,method,step){
 const {left:L,right:R,top:T,bottom:B}=rect,w=R-L+1,h=B-T+1;
 if(w<8||h<8)return null
 const {r,g,b}=target, chroma=Math.max(r,g,b)-Math.min(r,g,b);
 const limit=Math.min(chroma<28?29:72,Math.max(19,threshold*1.28)),mask=new Uint8Array(w*h)
 for(let j=0;j<h;j++)for(let i=0,k=((j+T)*width+L)*4;i<w;i++,k+=4){
 const dr=rgba[k]-r,dg=rgba[k+1]-g,db=rgba[k+2]-b
 const ar=255-r,ag=255-g,ab=255-b
 if(chroma<28&&Math.max(dr,dg,db)-Math.min(dr,dg,db)>16)continue
 const t=Math.min(chroma<28?.38:.69,Math.max(0,(dr*ar+dg*ag+db*ab)/(ar*ar+ag*ag+ab*ab||1)))
 if((dr-t*ar)**2+(dg-t*ag)**2+(db-t*ab)**2<=limit*limit)mask[j*w+i]=1
 }
 const queue=new Int32Array(w*h);let count=0,head=0
 for(let a of anchors){
 const u=Math.round(a.x)-L,v=Math.round(a.y)-T
 let best=145,seed=-1
 for(let y=Math.max(0,v-12);y<=Math.min(h-1,v+12);y++)for(let x=Math.max(0,u-12);x<=Math.min(w-1,u+12);x++){
 const d=(x-u)**2+(y-v)**2
 if(d<best&&mask[y*w+x]){best=d;seed=y*w+x}
 }
 if(seed<0)continue
 if(mask[seed]===1){queue[count++]=seed;mask[seed]=2}
 }
 const bridge=chroma>38?Math.min(14,Math.max(4,Math.round(w*.011))):4;
 while(head<count){
 const pos=queue[head++],x=pos%w,y=Math.floor(pos/w)
 for(let j=Math.max(0,y-bridge);j<=Math.min(h-1,y+bridge);j++)for(let i=Math.max(0,x-bridge);i<=Math.min(w-1,x+bridge);i++){
 const p=j*w+i
 if(mask[p]===1){mask[p]=2;queue[count++]=p}
 }
 }
 if(count<24)return null
 let xmin=w,xmax=0,ymin=h,ymax=0,sx=0,sy=0,sxy=0
 for(let k=0;k<count;k++){
 const x=queue[k]%w,y=Math.floor(queue[k]/w)
 xmin=Math.min(x,xmin);xmax=Math.max(x,xmax);ymin=Math.min(y,ymin);ymax=Math.max(y,ymax)
 sx+=x;sy+=y;sxy+=x*y
 }
 if(xmax-xmin<8)return null
 const dir=method==='rise'?-1:method==='fall'?1:(sxy*count<sx*sy?-1:1)
 function slice(diag){
 const span=diag?w+h:w,low=new Int32Array(span).fill(1e6),hi=new Int32Array(span).fill(-1)
 for(let k=0;k<count;k++){
 const x=queue[k]%w,y=Math.floor(queue[k]/w),t=diag?x+(dir===1?y:h-1-y):x
 low[t]=Math.min(low[t],y);hi[t]=Math.max(hi[t],y)
 }
 let coords=[],wide=0
 for(let t=0;t<span;t++)if(hi[t]>=0){
 const y=(low[t]+hi[t])/2,x=diag?t-(dir===1?y:h-1-y):t
 if(hi[t]-low[t]>Math.max(24,h*.048))wide++
 coords.push({x:x+L+.5,y:y+T+.5,width:hi[t]-low[t]+1})
 }
 return {coords,wide}
 }
 let {coords,wide}=slice(true),regularMode=false
 const median=arr=>arr.sort((a,b)=>a-b)[Math.floor(arr.length/2)]
 const thick=median(coords.map(p=>p.width))
 let reversed=0
 for(let i=16;i<coords.length;i+=8)if(coords[i].x<coords[i-16].x-3||dir*(coords[i].y-coords[i-16].y)<-4)reversed++
 if(method==='smart'&&(reversed>coords.length*.007||wide>coords.length*.02||ymax-ymin<.075*h)){
 const regular=slice(false);if(regular.wide>regular.coords.length*.2)return null
 coords=regular.coords;wide=regular.wide;regularMode=true
 }
 const radius=regularMode?Math.min(6,Math.max(2,Math.round(thick*.4))):Math.min(26,Math.max(2,Math.round(thick*1.05)))
 const smooth=coords.map((q,i)=>{
 let x=0,y=0,n=0
 for(let j=Math.max(0,i-radius);j<=Math.min(coords.length-1,i+radius);j++){
 const z=coords[j],weight=radius+1-Math.abs(i-j)
 if(Math.hypot(z.x-q.x,z.y-q.y)>radius*2+4)continue
 x+=z.x*weight;y+=z.y*weight;n+=weight
 }
 return {x:x/n,y:y/n}
 })
 const out=[];let prev=null,back=0
 for(let i=0;i<smooth.length;i++){
 let q=smooth[i]
 if(prev&&q.x<=prev.x+.09){if(q.x<prev.x-3)back++;continue}
 if(prev&&Math.hypot(q.x-prev.x,q.y-prev.y)<step&&i<smooth.length-1)continue
 out.push(q);prev=q
 }
 if(out.length<4||method==='smart'&&back>coords.length*.07)return null
 return {out,wide,back,thick,tall:(ymax-ymin)>.4*h,coverage:(xmax-xmin)/w}
}




let lockSize=false
const helper=document.createElement('iframe')
helper.id='sizingFrame';helper.hidden=true;document.body.append(helper)
helper.srcdoc=decode($('app').textContent).replace('PROJECT_JSON',JSON.stringify({version:1,series:[{label:"Y",color:"#111111"}],rows:[[0,0]],offset:{},name:"render",type:"line",x:"X",y:"Y",font:"Arial",size:17,width:3,xmin:"",xmax:"",ymin:"",ymax:""}))+'<script>window.renderSized=data=>{p=data;draw();return $("plot").cloneNode(true)}<\/script>'
function baseView(){return active?originalView.trim().split(/[\s,]+/).map(Number):[root.viewBox.baseVal.x,root.viewBox.baseVal.y,root.viewBox.baseVal.width,root.viewBox.baseVal.height]}
function mmPerUnit(){
 const m=(root.getAttribute('width')||'').match(/^([\d.]+)(mm|cm|in|px|pt)?$/)
 return m&&+m[1]?+m[1]*({mm:1,cm:10,in:25.4,pt:25.4/72}[m[2]]||25.4/96)/baseView()[2]:25.4/96
}
function sizeOf(n){
 const area=mplFrame(n)||(n.matches(panel)?n.querySelector(':scope > svg[data-scifig]')||n:n)
 const r=area.getBoundingClientRect(),m=root.getScreenCTM(),factor=mmPerUnit()/Math.hypot(m.a,m.b)
 return [r.width*factor,r.height*factor]
}
function reflow(n,sx,sy){
 const c=n.matches(chart)?n:n.matches(panel)?n.querySelector(':scope > svg[data-scifig]'):null
 if(!c||!helper.contentWindow.renderSized)return false
 const data=JSON.parse(c.dataset.scifig)
 const w=c.width.baseVal.value,h=c.height.baseVal.value
 const ow=data.plotW||800,oh=data.plotH||500
 const ratio=Math.min(w/ow,h/oh, w*sx/400,h*sy/280)
 if(!(ratio>0))return false
 data.plotW=+(w*sx/ratio).toFixed(4);data.plotH=+(h*sy/ratio).toFixed(4)
 const plot=helper.contentWindow.renderSized(data)
 const clip='bounds'+crypto.randomUUID()
 plot.querySelector('clipPath').id=clip
 plot.querySelectorAll('[clip-path]').forEach(t=>t.setAttribute('clip-path','url(#'+clip+')'))
 plot.querySelectorAll('[data-move]').forEach(t=>{t.removeAttribute('data-move');t.removeAttribute('style')})
 const bg=document.createElementNS(ns,'rect')
 bg.setAttribute('width','100%');bg.setAttribute('height','100%');bg.setAttribute('fill','white')
 c.replaceChildren(bg,...[...plot.children].map(a=>document.importNode(a,true)))
 c.setAttribute('viewBox',plot.getAttribute('viewBox'))
 c.setAttribute('width',w*sx);c.setAttribute('height',h*sy);c.dataset.scifig=JSON.stringify(data)
 return true
}
function mplFrame(n){
 return n?.matches('g[id^="axes_"]')&&n.querySelector('[id^="xtick_"],[id^="ytick_"]')?n.querySelector(':scope > g[id^="patch_"] > path'):null
}
// Compensate glyph and marker shapes at their local anchors. Data positions
// remain in the same coordinate system as the resized paths and clip regions.
function keepGlyphs(n,sx,sy){
 if(Math.abs(sx-sy)<1e-7)return
 const m=n.getScreenCTM(),a=Math.abs(m.a),b=Math.abs(m.d)
 if(!a||!b||Math.abs(m.b)+Math.abs(m.c)>.0001)return
 const k=Math.min(a*sx,b*sy)/Math.min(a,b)
 for(const node of n.querySelectorAll('text,use')){
 if(node.closest('defs,clipPath,mask')||!node.hasAttribute('x')||!node.hasAttribute('y'))continue
 const x=parseFloat(node.getAttribute('x')),y=parseFloat(node.getAttribute('y'))
 if(!Number.isFinite(x+y))continue
 const t=node.getScreenCTM(),vertical=Math.abs(t.b)>Math.abs(t.a)
 if(Math.min(Math.abs(t.a),Math.abs(t.b))>.0001)continue
 const rx=k/(vertical?sy:sx),ry=k/(vertical?sx:sy)
 node.setAttribute('transform',(node.getAttribute('transform')||'')+' translate('+x+' '+y+') scale('+rx+' '+ry+') translate('+(-x)+' '+(-y)+')')
 }
}
function resizeObject(n,sx,sy,preview=false){
 if(!preview&&Math.abs(sx-sy)>1e-6&&reflow(n,sx,sy))return
 const frame=mplFrame(n)
 if(frame&&!preview){keepGlyphs(n,sx,sy);n.dataset.userSize='1'}
 const r=(frame||n).getBoundingClientRect(),m=n.parentNode.getScreenCTM()
 const t=m.inverse().translate(r.left,r.top).scaleNonUniform(sx,sy).translate(-r.left,-r.top).multiply(m)
 transform(n,'matrix('+[t.a,t.b,t.c,t.d,t.e,t.f].join(' ')+')')
}
function dims(n){
 const area=$('sizes');area.replaceChildren()
 for(const id of ['gripX','gripY'])$(id).hidden=!n||!!editingPath
 if(!root||(!n&&active)||editingPath)return
 const multi=chosen.length>1
 const [x,y,vw,vh]=baseView(),f=mmPerUnit()
 const [w,h]=multi?[100,100]:n?sizeOf(n):[vw*f,vh*f]
 if(w<.00001||h<.00001)return
 const row=el('div',''),W=el('input',''),H=el('input','')
 const label=el('div',''),apply=el('button','应用')
 const free=el('button','自由调整'),fixed=el('button','锁定比例')
 label.id='ratioMode';free.id='freeSize';fixed.id='fixedSize'
 label.append(free,fixed)
 const manual=new Map()
 let last=null
 function sync(){
 for(const field of [W,H]){
 const raw=manual.get(field)
 if(raw!==undefined){field.value=raw;field.dataset.touched='1'}
 else{field.value=+(field===W?w:h).toFixed(3);delete field.dataset.touched}
 }
 if(lockSize&&last){
 const other=last===W?H:W
 other.value=+(last.value*(last===W?h/w:w/h)).toFixed(3)
 other.dataset.touched='1'
 }
 free.setAttribute('aria-pressed',String(!lockSize))
 fixed.setAttribute('aria-pressed',String(lockSize))
 }
 free.onclick=()=>{lockSize=false;sync()}
 fixed.onclick=()=>{lockSize=true;sync()}
  area.append(el('b',multi?'批量缩放 · '+chosen.length+' 个对象 · %':mplFrame(n)?'坐标轴框 · mm':n?'选中对象 · mm':'整张画布 · mm'),row)
 if(multi){
 const mode=el('select','');mode.id='batchMode';mode.style.cssText='width:100%;margin-top:8px'
 mode.append(new Option('整体缩放 · 间距同步变化','group'),new Option('逐个缩放 · 保持各自左上角','each'))
 mode.value=eachSize?'each':'group';mode.onchange=()=>{eachSize=mode.value==='each'}
 area.append(mode)
 }
 for(let [node,id,title,val,other,ratio] of [[W,'objW','宽',w,H,h/w],[H,'objH','高',h,W,w/h]]){
 node.id=id;node.type='number';node.min=.01;node.step='any';node.value=+val.toFixed(3)
 node.oninput=()=>{manual.set(node,node.value);last=node;node.dataset.touched='1';if(lockSize){other.value=+(node.value*ratio).toFixed(3);other.dataset.touched='1'}}
 node.onkeydown=e=>{if(e.key==='Enter'){e.stopPropagation();apply.click()}}
 row.append(title,node)
 }
 row.append(apply);apply.id='setSize';area.append(label);sync()
 let scalePage
 if(!n&&root.querySelector('g[id^="axes_"]')){
 scalePage=el('select','');scalePage.id='pageMode';scalePage.style.cssText='width:100%;margin-top:8px'
 scalePage.append(new Option('整图同步缩放 · 包含图例和标题','scale'),new Option('只改画布边界 · 可能裁切','bounds'))
 area.append(scalePage)
 }else if(!n)area.append(el('small','以左上角为原点调整画布。缩小画布可能裁切内容。'))
 apply.onclick=()=>{
 const width=W.dataset.touched?+W.value:w,height=H.dataset.touched?+H.value:h
 if(!(width>=.01&&height>=.01&&width<=5000&&height<=5000))return alert('请输入 0.01 到 5000 mm 的有效尺寸。')
 change(()=>{
 if(n)resizeSelection(width/w,height/h)
 else{
 if(scalePage?.value==='scale'){
 const sx=width/w,sy=height/h
 for(const child of root.children)if(child.matches('g,path,rect,line,polyline,polygon,ellipse,circle,image,text,use,svg')){
 if(child.querySelector('g[id^="axes_"]')||mplFrame(child))keepGlyphs(child,sx,sy)
 transform(child,'translate('+x+' '+y+') scale('+sx+' '+sy+') translate('+(-x)+' '+(-y)+')')
 }
 }
 root.setAttribute('width',width+'mm');root.setAttribute('height',height+'mm');root.setAttribute('viewBox',[x,y,width/f,height/f].join(' '))
 }
 })
 }
}
function gripDown(e){
 if(!sel)return;e.preventDefault();e.stopPropagation()
 const n=sel,r=selectionRect(),original=chosen.map(t=>[t,t.getAttribute('transform')]),prev=clean(),id=e.currentTarget.id
 if(!r.width||!r.height)return
 let sx=1,sy=1,moved=false
 function restore(){for(const [t,old] of original)if(old===null)t.removeAttribute('transform');else t.setAttribute('transform',old)}
 function resize(ev){
 if(!moved&&Math.hypot(ev.clientX-e.clientX,ev.clientY-e.clientY)<2)return
 moved=true
 sx=id==='gripY'?1:Math.max(.04,1+(ev.clientX-e.clientX)/r.width)
 sy=id==='gripX'?1:Math.max(.04,1+(ev.clientY-e.clientY)/r.height)
 if(lockSize||ev.shiftKey){sx=sy=Math.abs(sx-1)>Math.abs(sy-1)?sx:sy}
 restore();resizeSelection(sx,sy,true);outline()
 const [a,b]=chosen.length>1?[sx*100,sy*100]:sizeOf(n);if($('objW')){$('objW').value=a.toFixed(2);$('objH').value=b.toFixed(2)}
 }
 function done(ev){
 window.removeEventListener('pointermove',resize);window.removeEventListener('pointerup',done);window.removeEventListener('pointercancel',done)
 restore()
 if(moved&&ev.type==='pointerup'){remember(prev);resizeSelection(sx,sy)}
 select(n,true)
 }
 window.addEventListener('pointermove',resize);window.addEventListener('pointerup',done);window.addEventListener('pointercancel',done)
}
for(let id of ['grip','gripX','gripY'])$(id).onpointerdown=gripDown
$('pageSize').onclick=()=>{if(active)back();select(null);$('objW')?.focus()}
