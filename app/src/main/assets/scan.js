let scans=[],photoCanvas,crop,filterIndex
let filtered
const filters=['Original','Clean','Bold','B&W','Gray','Color+']
const scanAction=()=>doc?'Insert pages':'Create PDF'
function scanStart(){
 scans=[]
 scanMenu()
}
function scanMenu(){
 modal('Scan document',option('camera','Take photo','scanPick(true)')+option('images','Choose photo','scanPick(false)')+
 (scans.length?option('file-check',scanAction()+' · '+scans.length,'finishScan()')+option('undo-2','Remove last page','scans.pop();scanMenu()'):'')+
 '<p>Keep the page flat and fill the frame. You can crop and adjust contrast before saving.</p>')
}
function scanPick(camera){
 let input=document.createElement('input')
 input.type='file';input.accept=camera?'image/jpeg':'image/*'
 if(camera)input.setAttribute('capture','environment')
 input.onchange=async()=>{
  if(!input.files.length)return
  try{
   let im=await createImageBitmap(input.files[0])
   let scale=Math.min(1,2200/Math.max(im.width,im.height))
   photoCanvas=document.createElement('canvas')
   photoCanvas.width=im.width*scale;photoCanvas.height=im.height*scale
   photoCanvas.getContext('2d').drawImage(im,0,0,photoCanvas.width,photoCanvas.height)
   im.close()
   filterIndex=1
   review()
  }catch(e){alert('Unable to read this photo. Try another image.')}
  finally{if(camera)window.Device?.releasePhoto()}
 }
 input.click()
}
let detected
function review(previous){
 detected=detectPaper(photoCanvas)
 crop=previous||detected||wholePhoto()
 modal('Scan · Page '+(scans.length+1),`<div id="preview"><canvas id="scan"></canvas></div>
 <div class="cropTools"><button onclick="crop=detected||wholePhoto();showCrop()">Auto</button><small id="cropHint"></small><button onclick="crop=wholePhoto();showCrop()">Full photo</button></div>
 <div class="filters">${filters.map((name,i)=>'<button onclick="applyFilter('+i+')">'+name+'</button>').join('')}</div>
 <div class="row">
 ${btn('rotate-cw','Rotate photo','turnPhoto()')}
 <span class="space"></span>
 ${btn('refresh-cw','Retake','scanMenu()','','Replace')}</div>
 <div class="row"><button class="space" onclick="addScan(false)">+ Scan more</button>
 <button class="primary" onclick="addScan(true)">${scanAction()}</button></div>`)
 dlg.classList.add('fullscreen')
 let c=$('#scan'),corner
 c.width=photoCanvas.width;c.height=photoCanvas.height
 c.onpointerdown=e=>{
  c.setPointerCapture(e.pointerId)
  let [x,y]=pos(e,c)
  const distances=crop.map(([u,v])=>Math.hypot((x-u)*c.clientWidth,(y-v)*c.clientHeight))
  corner=distances.indexOf(Math.min(...distances))
 }
 c.onpointermove=e=>{
  if(!c.hasPointerCapture(e.pointerId)||corner==null)return
  const next=crop.slice()
  next[corner]=pos(e,c).map(v=>Math.min(1,Math.max(0,v)))
  if(validCorners(next)){crop=next;showCrop()}
 }
 const preview=$('#preview')
 function fit(){
  if(!preview.isConnected)return
  const scale=Math.min(preview.clientWidth/c.width,preview.clientHeight/c.height)
  c.style.width=c.width*scale+'px'
  c.style.height=c.height*scale+'px'
 }
 fit()
 const observer=new ResizeObserver(fit)
 observer.observe(preview)
 dlg.addEventListener('close',()=>observer.disconnect(),{once:true})
 applyFilter(filterIndex)
}
function turnPhoto(){
 let c=document.createElement('canvas')
 c.width=photoCanvas.height;c.height=photoCanvas.width
 let g=c.getContext('2d')
 g.translate(c.width,0);g.rotate(Math.PI/2);g.drawImage(photoCanvas,0,0)
 const turned=crop.map(([x,y])=>[1-y,x])
 turned.unshift(turned.pop())
 photoCanvas=c;review(turned)
}
function showCrop(){

 let c=$('#scan'),g=c.getContext('2d'),w=c.width,h=c.height
 $('#cropHint').textContent=crop===detected?'Paper detected':!detected&&crop.every(([x,y])=>Number.isInteger(x)&&Number.isInteger(y))?'Drag corners to crop':'Adjust corners'
 const points=crop.map(([x,y])=>[x*w,y*h])
 const path=new Path2D()
 points.forEach(([x,y],i)=>i?path.lineTo(x,y):path.moveTo(x,y))
 path.closePath()
 g.drawImage(filtered,0,0)
 const mask=new Path2D(path);mask.rect(0,0,w,h)
 g.fillStyle='#0008';g.fill(mask,'evenodd')
 const unit=w/Math.max(1,c.clientWidth)
 g.strokeStyle='#ff4438';g.lineWidth=2*unit;g.stroke(path)
 g.fillStyle='#ff4438'
 for(const [x,y] of points){g.beginPath();g.arc(x,y,10*unit,0,7);g.fill()}
}
async function addScan(done){
 const c=straighten(filtered,crop)
 scans.push(c.toDataURL('image/jpeg',.93));photoCanvas=filtered=null
 if(done)return finishScan()
 scanMenu()
}
async function finishScan(){
 modal(doc?'Inserting pages…':'Creating PDF…','')
 try{
  let pdf=await PDFDocument.create()
  for(let src of scans){
   let pic=await pdf.embedJpg(src),size=pic.scale(842/Math.max(pic.width,pic.height))
   const sheet=pdf.addPage([size.width,size.height])
   sheet.drawImage(pic,size)
  }
  if(doc){
   await insertSources([await pdf.save()])
   scans=[];dlg.close()
   return
  }
  let d=await make('Scan '+new Date().toISOString().slice(0,10)+'.pdf',[await pdf.save()])
  await edit(d);scans=[]
 }catch(e){scanMenu();alert('Unable to create PDF. Try fewer pages.')}
}

// Estimate paper brightness in a moving square with a summed-area table.
function cleanPhoto(source,index){
 if(!index)return source
 const c=document.createElement('canvas'),w=c.width=source.width,h=c.height=source.height
 const context=c.getContext('2d')
 context.fillStyle='white';context.fillRect(0,0,w,h);context.drawImage(source,0,0)
 const image=context.getImageData(0,0,w,h),pixels=image.data
 const stride=w+1,total=new Uint32Array(stride*(h+1)),gray=new Uint8Array(w*h)
 for(let y=0,i=0;y<h;y++){
  let sum=0
  for(let x=0;x<w;x++,i++){
   const k=4*i
   gray[i]=(77*pixels[k]+150*pixels[k+1]+29*pixels[k+2])>>8
   sum+=gray[i]
   total[(y+1)*stride+x+1]=total[y*stride+x+1]+sum
  }
 }
 const radius=Math.max(10,Math.round(Math.min(w,h)*.024))
 for(let y=0,i=0;y<h;y++){
  const a=Math.max(0,y-radius),b=Math.min(h,y+radius+1)
  for(let x=0;x<w;x++,i++){
   const left=Math.max(0,x-radius),right=Math.min(w,x+radius+1)
   const paper=(total[b*stride+right]-total[a*stride+right]-total[b*stride+left]+total[a*stride+left])/((b-a)*(right-left))
   const v=gray[i],delta=paper-v,k=4*i
   let ink=Math.min(v*1.7,255-(delta-4)*2.4)
   if(index===2)ink=Math.min(v*1.5,255-(delta-3)*4.6)
   if(index===3)ink=v<80||delta>Math.max(12,paper*.12)?0:255
   if(index===4)ink=v
   for(let j=0;j<3;j++)pixels[k+j]=index===5?(pixels[k+j]*255/Math.max(120,paper)-128)*1.2+128:ink
  }
 }
 context.putImageData(image,0,0)
 return c
}
function applyFilter(i){
 filterIndex=i
 filtered=cleanPhoto(photoCanvas,i)
 dlg.querySelectorAll('.filters button').forEach((button,n)=>button.setAttribute('aria-pressed',i===n))
 showCrop()
}
