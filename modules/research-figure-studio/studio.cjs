#!/usr/bin/env node
'use strict'
const fs=require('node:fs'), path=require('node:path')
const read=f=>fs.readFileSync(f,'utf8').replace(/^\uFEFF/,'')
const asset=f=>read(path.join(__dirname,'web31',f))
const demo={
version:1,name:'Kinetics-demo',source:'Analytic demo: A*(1-exp(-t/tau)), (A,tau)=(6.4,9),(5.6,19)',synthetic_data:true,seed:null,
type:'line',title:'',x:'Time (min)',y:'H_{2} uptake (wt%)',font:'Arial',size:17,width:3,grid:false,legend:true,points:true,
xmin:'0',xmax:'60',ymin:'0',ymax:'7',offset:{},series:[{label:'MgH_{2} + catalyst',color:'#087e83'},{label:'MgH_{2}',color:'#c65934'}],
rows:Array.from({length:13},(_,i)=>[i*5,...[[6.4,9],[5.6,19]].map(([a,t])=>+(a*(1-Math.exp(-i*5/t))).toFixed(3))])}
function write(files){
 for(const [f] of files)if(fs.existsSync(f))throw Error('保留现有文件，请改用新路径 '+f)
 for(const [f,content] of files){
  fs.mkdirSync(path.dirname(path.resolve(f)),{recursive:true})
  fs.writeFileSync(f,content,{flag:'wx'})
  console.log(path.resolve(f))
 }
}
function editor(){
 let html=asset('studio3.html').replace('</style>',()=>read(path.join(__dirname,'apple.css'))+'</style>')
 for(const [lib,file] of [['d3','d3.min.js'],['xlsx','xlsx.full.min.js']]){
  const dir=path.join(process.env.SCIFIG_LIBS||path.join(__dirname,'web31','vendor'),lib)
  const get=f=>read(path.join(dir,f))
  html=html.replace('/*'+lib+'*/',()=> '/*\n'+get('LICENSE')+'\n*/\n'+get('dist/'+file).replace(/<\/script/gi,'<\\/script'))
 }
 return html
}
function prepare(raw){
 if(!/<svg\b[^>]*\bviewBox\s*=/i.test(raw))throw Error('需要带 viewBox 的静态 SVG')
 const b64=value=>Buffer.from(value,'utf8').toString('base64')
 return (asset('first.html')+asset('last.html'))
 .replace('/*KIT*/',()=>asset('kit.js')).replace('/*EXTENSIONS*/',()=>asset('extras.js'))
 .replace('GRID64',b64(asset('grid.svg'))).replace('SVG64',b64(raw)).replace('APP64',b64(editor()))
}
function chart(p,dest){
 if(p.version!==1||!['line','scatter','bar'].includes(p.type)||typeof p.synthetic_data!=='boolean'||!p.offset||!Array.isArray(p.series)||!p.series.length||!Array.isArray(p.rows)||!p.rows.length||!p.rows.every(r=>Array.isArray(r)&&r.length===p.series.length+1))throw Error('请检查 .scifig 项目版本、来源、系列和数据列')
 const json=JSON.stringify(p,null,2)
 write([[path.join(dest,'Studio.html'),editor().replace('PROJECT_JSON',()=>json.replaceAll('<','\\u003c'))],[path.join(dest,'Studio.scifig'),json]])
}
function run([cmd,src,out]){
 if(cmd==='grid'&&src)return write([[src,prepare(asset('grid.svg'))]])
 if(cmd==='compose'&&src&&out)return write([[out,prepare(read(src))]])
 if(cmd==='data'&&src)return chart(out?JSON.parse(read(out)):demo,src)
 if(cmd==='upgrade'&&src&&out){
  const html=read(src)
  const svg=html.match(/<script\b[^>]*\bid=["']source["'][^>]*>([a-zA-Z0-9+/=\s]+)<\/script>/i)
  if(svg){
   const raw=Buffer.from(svg[1],'base64').toString('utf8')
   return write([[path.join(out,'Figure-Studio.html'),prepare(raw)],[path.join(out,'Figure-project.svg'),raw]])
  }
  const p=html.match(/<script\b[^>]*\bid=["']project["'][^>]*>([^]*?)<\/script>/i)
  if(p)return chart(JSON.parse(p[1]),out)
  throw Error('未找到 SciFig 工程数据')
 }
 const usage='SciFig Studio 3.2\nnode studio.cjs grid Grid.html\nnode studio.cjs compose figure.svg Figure-Studio.html\nnode studio.cjs data output-directory [project.scifig]\nnode studio.cjs upgrade saved.html new-directory'
 if(cmd&&cmd!=='--help')throw Error(usage)
 console.log(usage)
}
module.exports=run
if(require.main===module){try{run(process.argv.slice(2))}catch(e){console.error(e.message);process.exitCode=1}}
