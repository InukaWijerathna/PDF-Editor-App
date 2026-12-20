let scans=[],photoCanvas,crop,filterIndex
const filters=['none','grayscale(1) contrast(1.4) brightness(1.1)','grayscale(1) contrast(5) brightness(1.2)']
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
   filterIndex=0
   review()
  }catch(e){alert('Unable to read this photo. Try another image.')}
  finally{if(camera)window.Device?.releasePhoto()}
 }
 input.click()
}
function review(){
 crop=[0,0,1,1]
 modal('Scan · Page '+(scans.length+1),`<div id="preview"><canvas id="scan"></canvas></div>
 <p>Drag the corners to crop.</p><div class="row">
 ${btn('rotate-cw','Rotate photo','turnPhoto()')}
 <button id="filter" class="space" onclick="filterIndex=(filterIndex+1)%3;showCrop()"></button>
 ${btn('refresh-cw','Retake','scanMenu()','','Replace')}</div>
 <div class="row"><button class="space" onclick="addScan(false)">+ Scan more</button>
 <button class="primary" onclick="addScan(true)">${scanAction()}</button></div>`)
 dlg.classList.add('fullscreen')
 let c=$('#scan'),corner
 c.width=photoCanvas.width;c.height=photoCanvas.height
 c.onpointerdown=e=>{
  c.setPointerCapture(e.pointerId)
  let [x,y]=pos(e,c)
  corner=[x<(crop[0]+crop[2])/2?0:2,y<(crop[1]+crop[3])/2?1:3]
 }
 c.onpointermove=e=>{
  if(!c.hasPointerCapture(e.pointerId)||!corner)return
  pos(e,c).forEach((v,k)=>{
   let i=corner[k]
   crop[i]=i<2?Math.max(0,Math.min(crop[i+2]-.08,v)):Math.min(1,Math.max(crop[i-2]+.08,v))
  })
  showCrop()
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
 showCrop()
}
function turnPhoto(){
 let c=document.createElement('canvas')
 c.width=photoCanvas.height;c.height=photoCanvas.width
 let g=c.getContext('2d')
 g.translate(c.width,0);g.rotate(Math.PI/2);g.drawImage(photoCanvas,0,0)
 photoCanvas=c;review()
}
function showCrop(){
 $('#filter').textContent=['Color','Grayscale','High contrast'][filterIndex]+' ↻'
 let c=$('#scan'),g=c.getContext('2d'),w=c.width,h=c.height
 let [x,y,r,b]=crop.map((n,i)=>n*(i%2?h:w))
 g.filter=filters[filterIndex];g.drawImage(photoCanvas,0,0);g.filter='none'
 g.fillStyle='#0008';g.beginPath();g.rect(0,0,w,h);g.rect(x,y,r-x,b-y);g.fill('evenodd')
 g.strokeStyle='#ff4438';g.lineWidth=w/150;g.strokeRect(x,y,r-x,b-y)
 g.fillStyle='#ff4438'
 for(let u of [x,r])for(let v of [y,b]){g.beginPath();g.arc(u,v,w/26,0,7);g.fill()}
}
function addScan(done){
 let c=document.createElement('canvas'),g=c.getContext('2d')
 let [x,y,r,b]=crop.map((n,i)=>n*(i%2?photoCanvas.height:photoCanvas.width))
 c.width=Math.max(1,r-x);c.height=Math.max(1,b-y)
 g.filter=filters[filterIndex];g.drawImage(photoCanvas,-x,-y)
 scans.push(c.toDataURL('image/jpeg',.9));photoCanvas=null
 if(done)return finishScan()
 scanMenu()
}
async function finishScan(){
 modal(doc?'Inserting pages…':'Creating PDF…','')
 try{
  let pdf=await PDFDocument.create()
  for(let src of scans){
   let pic=await pdf.embedJpg(src),size=pic.scale(842/Math.max(pic.width,pic.height))
   pdf.addPage([size.width,size.height]).drawImage(pic,size)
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
