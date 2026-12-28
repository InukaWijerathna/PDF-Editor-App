const $=q=>document.querySelector(q), main=$('main'), dlg=$('dialog'), picker=$('input'),
 {PDFDocument,rgb,degrees}=PDFLib
let db,items=[],doc,page=0,mode='Move',zoom=1,undo=[],redo=[],renders=[],frame=0,sort=false,query='',timer
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const icons=()=>lucide.createIcons()
const btn=(icon,title,action,cls='round',label='')=>`<button aria-label="${title}" title="${title}" class="${cls}" onclick="${action}">${icon?'<i data-lucide="'+icon+'"></i>':''}${label}</button>`
const option=(i,t,a)=>btn(i,t,a,'option',t)
function toast(s){clearTimeout(timer);$('output').textContent=s;$('output').style.display='block';timer=setTimeout(()=>$('output').style.display='none',2300)}
function modal(title,body){
 dlg.classList.remove('fullscreen','reader')
 dlg.innerHTML='<header><h2>'+esc(title)+'</h2>'+btn('x','Close','dlg.close()')+'</header>'+body
 icons();if(!dlg.open)dlg.showModal()
}
dlg.onclick=e=>{if(!dlg.oncancel&&e.target===dlg && e.clientY<dlg.getBoundingClientRect().top)dlg.close()}
function back(){if(dlg.oncancel)return true;if(dlg.open)dlg.close();else if(doc)home();else if(query){query='';home()}else return false;return true}
const pref=k=>localStorage.getItem(k)
document.body.classList.toggle('dark',pref('dark')==='yes')
function settings(){
 modal('Settings',option('moon','Toggle dark mode',"document.body.classList.toggle('dark');localStorage.dark=document.body.classList.contains('dark')?'yes':'no'")+option('trash-2','Clear library','clearAll()')+'<p>PDF Editor 1.7.1 · Offline PDF editor</p><p>Imported files and edits are stored locally in this app. Save a copy to keep your changes outside PDF Editor. Clearing the library removes all drafts.</p>')
}
function request(r){return new Promise((ok,no)=>{r.onsuccess=()=>ok(r.result);r.onerror=()=>no(r.error)})}
const library=()=>db.transaction('docs','readwrite').objectStore('docs')
async function persist(d){d.time=Date.now();await request(library().put(d))}
async function clearAll(){if(confirm('Remove all local documents and unsaved drafts?')){await request(library().clear());home()}}
async function start(){
 let r=indexedDB.open('folio',1)
 r.onupgradeneeded=()=>r.result.createObjectStore('docs',{keyPath:'id'})
 db=await request(r)
 if(!pref('seed')){
 for(let [name,color,title,n] of [['Studio Notes','#d9d8cc','STUDIO',2],['Design Brief','#191919','FORM',4],['Field Guide','#ed382c','FIELD',3]]){
 let pdf=await PDFDocument.create()
 for(let j=0;j<n;j++){
 let p=pdf.addPage([540,720]),ink=j||title==='STUDIO'?rgb(.08,.08,.08):rgb(1,1,1)
 if(!j)p.drawRectangle({width:540,height:720,color:PDFLib.hexToRgb?PDFLib.hexToRgb(color):rgb(...color.slice(1).match(/../g).map(x=>parseInt(x,16)/255))})
 p.drawText(title,{x:32,y:600,size:92,color:ink})
 p.drawText('PDF EDITOR  /    '+name.toUpperCase()+'                                      0'+(j+1),{x:36,y:40,size:16,color:ink})
 if(!j)for(let k=0;k<15;k++)p.drawEllipse({x:180+k*12,y:300,xScale:120,yScale:190,borderWidth:4,borderColor:ink,rotate:degrees(k*9)})
 else for(let k=0;k<13;k++)p.drawLine({start:{x:36,y:540-k*36},end:{x:504,y:540-k*36},color:rgb(.8,.8,.8)})
 }
 let d=await make(name+'.pdf',[await pdf.save()]);d.sample=true;await persist(d)
 }
 localStorage.seed='1'
 }
 home()
}
const tools=[["scan-line","Scan"],['combine','Merge'],['scissors','Split'],['pen-line','Sign'],['images','To PDF'],['plus','Blank'],['rotate-cw','Rotate'],['highlighter','Highlight'],['type','Text'],['pencil','Draw'],['image','Image'],['files','Pages'],['minimize-2','Compress']]
const grid=(all=false)=>'<div class="grid">'+tools.slice(0,all?13:4).map(([i,t])=>btn(i,t,"pick('"+t+"')",'',t)).join('')+'</div>'
async function home(){
 dlg.close();frame++;doc=null;renders.forEach(r=>r.destroy());renders=[]
 items=await request(library().getAll())
 main.innerHTML=`<div class="home"><header><h1>PDF Editor</h1>${btn('search','Search','search()')}${btn('settings-2','Settings','settings()')}</header>
 <button class="hero" onclick="pick()"><span><i data-lucide="plus"></i></span><strong>Open PDF</strong><div class="paper back"></div><div class="paper"></div><b>PDF</b></button>
 <div class="section"><h2>Quick tools</h2>${btn('arrow-up-right','All tools',"modal('All tools',grid(true))",'','All tools')}</div>${grid()}
 <div class="section"><h2>Recent files</h2>${btn('arrow-down-up','Sort','sort=!sort;list()','','<span id="order"></span>')}</div><div id="list"></div><footer>@InukaWijerathna</footer></div>`
 list()
}
function search(){modal('Search files','<input placeholder="File name" oninput="list(this.value)" autofocus><div id="results"></div>');list('')}
function list(q){
 items.sort((a,b)=>sort?a.name.localeCompare(b.name):b.time-a.time)
 $('#order').textContent=sort?'Name':'Latest'
 $(q==null?'#list':'#results').innerHTML='<div class="list">'+(items.map((d,i)=>q&&!d.name.toLowerCase().includes(q.toLowerCase())?'':`<div class="item"><button onclick="edit(items[${i}])"><img src="${d.thumb}" alt=""><span class="info">${esc(d.name)}<small>${d.pages.length} page${d.pages.length===1?'':'s'} &nbsp;·&nbsp; ${Math.ceil(d.sources.reduce((a,b)=>a+b.length,0)/1024)} KB &nbsp;·&nbsp; ${d.sample?'Sample':new Date(d.time).toLocaleDateString()}</small></span></button>${btn('ellipsis-vertical','Options','options('+i+')')}</div>`).join('')||'<p>No files found</p>')+'</div>'
 icons()
}
function options(i){
 let d=items[i]
 modal(d.name,option('pencil','Rename','rename('+i+')')+option('copy','Duplicate','duplicate('+i+')')+option('trash','Remove from library','removeFile('+i+')'))
}
async function rename(i){let d=items[i],s=prompt('File name',d.name);if(s?.trim()){d.name=s.trim().replace(/\.pdf$/i,'')+'.pdf';await persist(d);home()}}
async function duplicate(i){let d=items[i];await persist({...d,id:crypto.getRandomValues(new Uint32Array(4)).join("-"),name:'Copy of '+d.name});home()}
async function removeFile(i){if(confirm('Remove this draft from PDF Editor?')){await request(library().delete(items[i].id));home()}}
function choose(images,multi,fn){
 dlg.close();picker.accept=images?'image/jpeg,image/png,image/webp':'application/pdf';picker.multiple=multi;picker.value=''
 picker.onchange=async()=>{if(picker.files.length)try{await fn([...picker.files])}catch(e){console.error(e);alert('Could not process the file. Check that it is valid, unlocked and fits in memory.')}}
 picker.click()
}
async function imagesPDF(files){
 let pdf=await PDFDocument.create()
 for(let f of files){
 let im=await createImageBitmap(f),c=document.createElement('canvas')
 c.width=im.width;c.height=im.height;c.getContext('2d').drawImage(im,0,0)
 let pic=await pdf.embedPng(c.toDataURL()),p=pdf.addPage([c.width,c.height]);p.drawImage(pic)
 }
 return pdf.save()
}
async function pick(t='Move'){
 if(t==="Scan")return scanStart()
 if(t==='Blank'){let p=await PDFDocument.create();p.addPage();return edit(await make('Untitled.pdf',[await p.save()]))}
 choose(t==='To PDF',['Merge','To PDF'].includes(t),async files=>{
 let data=t==='To PDF'?[await imagesPDF(files)]:await Promise.all(files.map(async f=>new Uint8Array(await f.arrayBuffer())))
 let d=await make(t==='To PDF'?'Photos.pdf':t==='Merge'?'Merged.pdf':files[0].name,data)
 await edit(d)
 if(t==='Merge'&&data.length===1)append()
 else if(t==='Split')split()
 else if(t==='Compress')exportPDF(doc.pages,true)
 else if(t==='Pages')manage()
 else if(t==='Rotate')rotate()
 else if(['Sign','Text','Highlight','Image','Draw'].includes(t))tool(t)
 })
}
const reader=b=>pdfjsLib.getDocument({data:b.slice(),isEvalSupported:false,useSystemFonts:true}).promise
async function make(name,sources){
 let pages=[]
 for(let [s,b] of sources.entries()){
 let pdf=await PDFDocument.load(b)
 pdf.getPages().forEach((_,i)=>pages.push({s,i,r:0,m:[]}))
 }
 let pdf=await reader(sources[0]),p=await pdf.getPage(1),c=await raster(p,100/p.getViewport({scale:1}).width,0)
 await pdf.destroy()
 return {id:crypto.getRandomValues(new Uint32Array(4)).join("-"),name,sources,pages,thumb:c.toDataURL('image/jpeg',.85)}
}
async function raster(p,scale,r){
 let v=p.getViewport({scale,rotation:(p.rotate+r)%360}),c=document.createElement('canvas')
 c.width=v.width;c.height=v.height
 await p.render({canvasContext:c.getContext('2d'),viewport:v}).promise
 return c
}
const cur=()=>doc.pages[page]
let surface,ctx,draw,stamp,color='#ed392e',size=3
async function edit(d){
 dlg.close();doc=d;items=[];page=d.lastPage||0;zoom=1;undo=[];redo=[];mode='Move'
 await persist(d)
 renders=await Promise.all(d.sources.map(reader))
 main.innerHTML=`<div class="editor"><header>${btn('arrow-left','Library','home()')}<span class="info">${esc(d.name)}</span>${btn('undo-2','Undo','historyStep(undo,redo)')}${btn('redo-2','Redo','historyStep(redo,undo)')}${btn('download','Export','saveMenu()','primary')}</header>
 <div class="stage"></div><div class="nav">${btn('minus','Zoom out','resize(-.25)')}${btn('plus','Zoom in','resize(.25)')}<span class="space"></span>${btn('chevron-left','Previous','go(page-1)')}<button id="count" onclick="manage()"></button>${btn('chevron-right','Next','go(page+1)')}<span class="space"></span>${btn('file-plus-2','Add page','addPageMenu()','insert','Add page')}</div>
 <div class="bar">${[['hand','Move'],['pencil','Draw'],['highlighter','Highlight'],['type','Text'],['pen-line','Sign'],['image','Image'],['eraser','Erase'],['square','Box'],['circle','Oval'],['palette','Style'],['search','Find'],['files','Pages']].map(([i,t])=>btn(i,t,"tool('"+t+"')",'',t)).join('')}</div></div>`
 icons();bindZoom($('.stage'));await render()
}

function go(n){if(n>=0&&n<doc.pages.length){dlg.close();page=n;render()}}
function snapshot(){return {page,pages:JSON.stringify(doc.pages)}}
function change(fn,refresh=true){
 undo.push(snapshot());if(undo.length>35)undo.shift();redo=[]
 fn();updated(refresh)
}
function updated(refresh){
 doc.lastPage=page;doc.sample=false;persist(doc)
 if(refresh)render();else{paint();controls()}
}
function historyStep(from,to){
 if(!from.length)return
 to.push(snapshot());let s=from.pop();page=s.page;doc.pages=JSON.parse(s.pages);updated(true)
}
function controls(){
 $('#count').textContent=(page+1)+' / '+doc.pages.length
 for(let [t,v] of [['Undo',!undo.length],['Redo',!redo.length],['Next',page===doc.pages.length-1],['Previous',!page]]) $('[title="'+t+'"]').disabled=v
 document.querySelectorAll('.bar button').forEach(b=>b.classList.toggle('active',b.title===mode))
 if(surface)surface.style.pointerEvents=mode==='Move'?'none':'auto'
}
async function render(){
 let id=++frame,g=cur(),area=$('.stage');draw=null;controls()
 let p=await renders[g.s].getPage(g.i+1),v=p.getViewport({scale:1,rotation:p.rotate+g.r})
 const requestedZoom=zoom
 let w=Math.min(area.clientWidth-24,(area.clientHeight-24)*v.width/v.height)*zoom
 let c=await raster(p,Math.min(3000/Math.max(v.width,v.height),Math.max(1200,w*2)/v.width),g.r)
 if(id!==frame||requestedZoom!==zoom)return
 area.innerHTML='<div class="sheet"></div>';let sheet=$('.sheet');sheet.dataset.fit=w/requestedZoom;sheet.style.width=w+'px'
 surface=document.createElement('canvas');surface.id='marks';surface.width=c.width;surface.height=c.height
 sheet.append(c,surface);ctx=surface.getContext('2d');controls();paint()
 surface.onpointerdown=begin;surface.onpointermove=drag;surface.onpointerup=end;surface.onpointercancel=()=>{draw=null;paint()}
}
window.onresize=()=>{if(doc&&$('.stage')&&!dlg.open)render()}
function pos(e,c=surface){let b=c.getBoundingClientRect();return [(e.clientX-b.left)/b.width,(e.clientY-b.top)/b.height]}
function begin(e){
 if(draw||!e.isPrimary)return
 let [x,y]=pos(e)
 if(mode==='Erase'){
 let i=cur().m.findLastIndex(a=>a.points.some(([u,v])=>Math.hypot(u-x,v-y)<.04)||inside(a,x,y))
 if(i>=0)change(()=>cur().m.splice(i,1),false)
 return
 }
 if(stamp&&mode===stamp.type){
 let a={...stamp,points:[[x,y]],rotation:0}
 change(()=>cur().m.push(a),false);mode="Move";$("output").style.display="none";controls();return
 }
 surface.setPointerCapture(e.pointerId)
 draw={type:mode,color,size,points:[[x,y]]}
}
function inside(a,x,y){
 let [u,v]=a.points[0],[s,t]=a.points.at(-1)
 if(a.src){s=u+a.w;t=v+a.h}
 return x>=Math.min(u,s)&&x<=Math.max(u,s)&&y>=Math.min(v,t)&&y<=Math.max(v,t)
}
function drag(e){if(draw){draw.points.push(pos(e));paint()}}
function end(e){if(draw){let a=draw;draw=null;a.points.push(pos(e));change(()=>cur().m.push(a),false)}}
const cache=new Map()
function imageFor(src){
 if(!cache.has(src)){let im=new Image();im.src=src;cache.set(src,im);im.onload=()=>{if(doc&&surface)paint()}}
 return cache.get(src)
}
function paint(target=ctx,marks=cur().m){
 let {width:w,height:h}=target.canvas
 target.clearRect(0,0,w,h)
 for(let a of target===ctx&&draw?[...marks,draw]:marks){
 let pts=a.points.map(([x,y])=>[x*w,y*h]),[x,y]=pts[0],[u,v]=pts.at(-1)
 target.save();target.lineJoin=target.lineCap='round';target.strokeStyle=a.color;target.lineWidth=a.size*w/600
 if(a.src){
 let im=imageFor(a.src)
 if(im.complete){target.translate(x,y);target.rotate(a.rotation*Math.PI/180);target.drawImage(im,0,0,a.w*(a.rotation%180?h:w),a.h*(a.rotation%180?w:h))}
 }else if(a.type==='Box')target.strokeRect(x,y,u-x,v-y)
 else{
 target.beginPath()
 if(a.type==='Oval')target.ellipse((u+x)/2,(v+y)/2,Math.abs(u-x)/2,Math.abs(v-y)/2,0,0,7)
 else{
 if(a.type==='Highlight'){target.globalAlpha=.38;target.lineWidth*=6;target.strokeStyle=a.color==='#ed392e'?'#ffcc00':a.color}
 target.moveTo(x,y);for(let p of pts)target.lineTo(...p)
 }
 target.stroke()
 }
 target.restore()
 }
}
function tool(t){
 if(t==='Pages')return manage()
 if(t==='Find')return find()
 if(t==='Style'||t===mode&&['Draw','Highlight','Oval','Box'].includes(t))return modal('Stroke style','<input type="color" style="height:60px" value="'+color+'" oninput="color=this.value">Thickness<input type="range" min="1" max="12" value="'+size+'" oninput="size=+this.value">'+option('check','Done','dlg.close()'))
 if(t==='Text')return modal('Add text','<textarea placeholder="Your text" autofocus></textarea>Size<input id="font" type="range" min="9" max="60" value="20"><input type="color" style="height:55px" value="#151515" id="ink">'+option('check','Place text','makeText()'))
 if(t==='Sign')return signature()
 if(t==='Image')return choose(true,false,async ([f])=>{
 let im=await createImageBitmap(f),c=document.createElement('canvas'),s=Math.min(1,1800/im.width)
 c.width=im.width*s;c.height=im.height*s;c.getContext('2d').drawImage(im,0,0,c.width,c.height)
 place(c,'Image',.35)
 })
 mode=t;controls()
}
function makeText(){
 let lines=$('textarea').value.split('\n'),c=document.createElement('canvas'),g=c.getContext('2d'),n=+$('#font').value*3
 g.font=n+'px Arial';c.width=Math.ceil(Math.max(...lines.map(l=>g.measureText(l).width)))+6;c.height=n*1.35*lines.length
 g.font=n+'px Arial';g.fillStyle=$('#ink').value;lines.forEach((l,i)=>g.fillText(l,2,n*(1+i*1.35)))
 place(c,'Text',Math.min(.95,c.width/1800))
}
function place(c,type,w){
 dlg.close();mode=type
 stamp={src:c.toDataURL(),type,w,h:w*c.height/c.width*surface.width/surface.height}
 controls();toast('Tap the page to place')
}
function signature(){
 modal('Draw signature','<canvas id="pad" width="900" height="420"></canvas><div class="row">'+btn('eraser','Clear','signature()')+btn('check','Use signature',"place($('#pad'),'Sign',.32)",'primary','Use signature')+'</div>')
 let c=$('#pad'),g=c.getContext('2d')
 g.lineWidth=6;g.lineCap='round'
 c.onpointerdown=e=>{c.setPointerCapture(e.pointerId);g.beginPath();g.moveTo(e.offsetX*900/c.clientWidth,e.offsetY*420/c.clientHeight)}
 c.onpointermove=e=>{if(e.buttons){g.lineTo(e.offsetX*900/c.clientWidth,e.offsetY*420/c.clientHeight);g.stroke()}}
}
function manage(){
 modal('Pages · '+(page+1)+' of '+doc.pages.length,'<div class="grid">'+[['arrow-left','Earlier','move(-1)'],['arrow-right','Later','move(1)'],['rotate-cw','Rotate','rotate()'],['copy','Copy','copyPage()'],['file-plus-2','Add page','addPageMenu()'],['combine','Merge','append()'],['scissors','Split','split()'],['trash','Delete','deletePage()']].map(([i,t,a])=>btn(i,t,a,'',t)).join('')+'</div><p>Jump to page</p><div class="grid">'+doc.pages.map((_,i)=>btn('',i+1,'go('+i+')',i===page?'red':'',String(i+1))).join('')+'</div>')
}
function move(n){if(doc.pages[page+n])change(()=>{let g=cur();doc.pages.splice(page,1);page+=n;doc.pages.splice(page,0,g)});manage()}
function copyPage(){change(()=>{let g=JSON.parse(JSON.stringify(cur()));doc.pages.splice(++page,0,g)});manage()}
function deletePage(){if(doc.pages.length===1)return;change(()=>{doc.pages.splice(page,1);page=Math.min(page,doc.pages.length-1)});manage()}
function rotate(){
 dlg.close()
 change(()=>{
 let g=cur();g.r=(g.r+90)%360
 for(let a of g.m){
 a.points=a.points.map(([x,y])=>[1-y,x])
 if(a.src)a.rotation=(a.rotation+90)%360
 }
 })
}
function addPageMenu(){
 modal('Add page','<p>Insert after page '+(page+1)+'</p>'+
  option('scan-line','Scan document','scanStart()')+
  option('images','Choose images','insertImages()')+
  option('file-text','Import PDF files','append(true)')+
  option('file-plus-2','Blank page','blankPage()')+
  option('copy','Duplicate current page','copyPage();dlg.close()'))
}
async function insertSources(bytes,at=page+1){
 const owner=doc
 const other=await make('',bytes)
 const readers=await Promise.all(bytes.map(reader))
 if(doc!==owner){readers.forEach(r=>r.destroy());return}
 const offset=doc.sources.length
 renders.push(...readers)
 doc.sources.push(...bytes)
 mode='Move';zoom=1
 change(()=>{
  page=at
  doc.pages.splice(at,0,...other.pages.map(g=>({...g,s:g.s+offset})))
 })
}
function append(after=false){
 const at=after?page+1:doc.pages.length
 choose(false,true,async fs=>insertSources(await Promise.all(fs.map(async f=>new Uint8Array(await f.arrayBuffer()))),at))
}
function insertImages(){
 choose(true,true,async files=>insertSources([await imagesPDF(files)]))
}
async function blankPage(){
 dlg.close()
 const pdf=await PDFDocument.create()
 pdf.addPage()
 await insertSources([await pdf.save()])
}
function find(){modal('Find text','<input autofocus placeholder="Search this PDF">'+option('search','Search','runFind()')+'<div id="hits"></div>')}
async function runFind(){
 let q=$('dialog input').value.trim().toLowerCase(),out=$('#hits')
 if(!q)return
 out.textContent='Searching…';let html=''
 for(let [i,g] of doc.pages.entries()){
 if(!out.isConnected)return
 let p=await renders[g.s].getPage(g.i+1),s=(await p.getTextContent()).items.map(t=>t.str).join(' ')
 if(s.toLowerCase().replace(/\s+/g,' ').includes(q))html+=option('file','Page '+(i+1),'go('+i+')')
 }
 out.innerHTML=html||'<p>No matches in selectable text</p>';icons()
}
function saveMenu(){
 modal('Export PDF',option('download','Save a copy','exportPDF(doc.pages)')+option('scissors','Extract pages','split()')+option('minimize-2','Compress as images','exportPDF(doc.pages,true)')+'<p>Compression converts pages to JPEG. Text selection and links will be lost. Small files may grow.</p>')
}
function split(){modal('Extract pages','<p>Enter pages or ranges, such as 1, 3-5</p><input value="'+(page+1)+'">'+option('download','Save selected pages','extract()'))}
function extract(){
 let pages=[]
 for(let s of $('dialog input').value.split(',')){
 let m=s.trim().match(/^(\d+)(?:\s*-\s*(\d+))?$/)
 if(!m||+m[1]<1||+(m[2]||m[1])>doc.pages.length||+m[1]>+(m[2]||m[1]))return alert('Invalid page range')
 for(let i=+m[1];i<=+(m[2]||m[1]);i++)pages.push(doc.pages[i-1])
 }
 exportPDF(pages)
}
async function build(pages,compress){
 let pdf=await PDFDocument.create(),sources=[]
 for(let g of pages){
 let p=await renders[g.s].getPage(g.i+1),r=(p.rotate+g.r)%360,v=p.getViewport({scale:1,rotation:r})
 let c=document.createElement('canvas')
 if(g.m.length){
 c.width=1800;c.height=Math.round(1800*v.height/v.width)
 await Promise.all(g.m.filter(a=>a.src).map(a=>imageFor(a.src).decode()))
 paint(c.getContext('2d'),g.m)
 }
 if(compress){
 let img=await raster(p,1350/Math.max(v.width,v.height),g.r)
 if(g.m.length)img.getContext('2d').drawImage(c,0,0,img.width,img.height)
 let sheet=pdf.addPage([v.width,v.height])
 sheet.drawImage(await pdf.embedJpg(img.toDataURL('image/jpeg',.66)),{width:v.width,height:v.height})
 }else{
 sources[g.s]??=await PDFDocument.load(doc.sources[g.s])
 let [sheet]=await pdf.copyPages(sources[g.s],[g.i]);pdf.addPage(sheet);sheet.setRotation(degrees(r))
 if(g.m.length){
 let {x,y,width:w,height:h}=sheet.getCropBox(),odd=r%180!==0
 sheet.drawImage(await pdf.embedPng(c.toDataURL()),{x:x+([90,180].includes(r)?w:0),y:y+(r>=180?h:0),width:odd?h:w,height:odd?w:h,rotate:degrees(r)})
 }
 }
 }
 return pdf.save()
}
async function exportPDF(pages,compress=false){
 modal('Preparing PDF…','<p>Please keep PDF Editor open.</p>')
 try{
 let bytes=await build(pages,compress),name=doc.name.replace(/\.pdf$/i,'')+(compress?' compressed':pages===doc.pages?' edited':' extract')+'.pdf'
 if(window.Device){
 let parts=[];for(let i=0;i<bytes.length;i+=24576)parts.push(btoa(String.fromCharCode(...bytes.subarray(i,i+24576))))
 Device.save(name,parts.join(''))
 }else{
 let link=document.createElement('a');link.href=URL.createObjectURL(new Blob([bytes],{type:'application/pdf'}));link.download=name;link.click();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
 }
 }catch(e){console.error(e);alert('Export failed. Try a smaller page range.')}
 finally{dlg.close()}
}
window.onunhandledrejection=e=>{console.error(e.reason);toast('Operation failed. Check available storage.')}
start()

// Keep the point beneath the fingers fixed while resizing both page layers.
function zoomAt(value,x,y,anchor){
 const area=$('.stage'),sheet=$('.sheet')
 if(!sheet)return
 const before=sheet.getBoundingClientRect()
 const [u,v]=anchor||[(x-before.left)/before.width,(y-before.top)/before.height]
 zoom=Math.max(1,Math.min(6,value))
 sheet.style.width=Number(sheet.dataset.fit)*zoom+'px'
 const after=sheet.getBoundingClientRect()
 area.scrollBy(after.left+u*after.width-x,after.top+v*after.height-y)
 let label=$('.zoomLabel')
 if(!label){
  label=document.createElement('div');label.className='zoomLabel'
  area.after(label)
 }
 label.textContent=Math.round(zoom*100)+'%'
 clearTimeout(label.hide);label.hide=setTimeout(()=>label.remove(),850)
}
function resize(n){
 const r=$('.stage').getBoundingClientRect()
 zoomAt(zoom+n,r.left+r.width/2,r.top+r.height/2)
 render()
}
function bindZoom(area){
 const pointers=new Map()
 let pinch=null,press=null,tap=null
 function gesture(){
  const [a,b]=pointers.values()
  return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y))}
 }
 area.addEventListener('pointerdown',e=>{
  if(!area.firstElementChild||e.button!==0||pointers.size>=2)return
  const point={x:e.clientX,y:e.clientY,time:performance.now()}
  pointers.set(e.pointerId,point)
  if(mode==='Move')area.setPointerCapture(e.pointerId)
  if(pointers.size===1){press=point;return}
  press=tap=null
  if(draw){draw=null;paint()}
  const {x,y,d}=gesture(),r=area.firstElementChild.getBoundingClientRect()
  pinch={scale:zoom/d,anchor:[(x-r.left)/r.width,(y-r.top)/r.height]}
  area.setPointerCapture(e.pointerId)
  e.stopPropagation()
 },true)
 area.addEventListener('pointermove',e=>{
  const prev=pointers.get(e.pointerId)
  if(!prev)return
  const x=e.clientX,y=e.clientY
  pointers.set(e.pointerId,{x,y})
  if(pinch){
   const mid=gesture()
   zoomAt(mid.d*pinch.scale,mid.x,mid.y,pinch.anchor)
   e.stopPropagation()
  }else if(mode==='Move'){
   if(press&&Math.hypot(x-press.x,y-press.y)>8)press=null
   area.scrollBy(prev.x-x,prev.y-y)
  }
 },true)
 function finish(e){
  if(!pointers.delete(e.pointerId))return
  if(pinch){
   pinch=null;press=null
   e.stopPropagation()
   render()
  }else if(mode==='Move'&&press&&e.type==='pointerup'&&performance.now()-press.time<300){
   if(tap&&press.time-tap.time<350&&Math.hypot(press.x-tap.x,press.y-tap.y)<32){
    zoomAt(zoom>1.01?1:2.5,press.x,press.y)
    render();tap=null
   }else tap=press
  }
  press=null
 }
 area.addEventListener('pointerup',finish,true)
 area.addEventListener('pointercancel',finish,true)
}
