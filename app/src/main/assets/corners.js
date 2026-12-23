const wholePhoto=()=>[[0,0],[1,0],[1,1],[0,1]]
const cross=([x,y],[u,v],[a,b])=>(u-x)*(b-y)-(v-y)*(a-x)
const lengthOf=([x,y],[u,v])=>Math.hypot(u-x,v-y)
function validCorners(q){
 return q.every((p,i)=>cross(p,q[(i+1)%4],q[(i+2)%4])>.003&&lengthOf(p,q[(i+1)%4])>.045)
}

// Collapse the convex outline into its four most significant turns.
function outline(points){
 points.sort((a,b)=>a[0]-b[0]||a[1]-b[1])
 function chain(list){
  const result=[]
  for(const p of list){
   while(result.length>1&&cross(result.at(-2),result.at(-1),p)<=0)result.pop()
   result.push(p)
  }
  result.pop()
  return result
 }
 const hull=chain(points).concat(chain(points.reverse()))
 while(hull.length>4){
  let smallest=Infinity,drop=0
  hull.forEach((p,i)=>{
   const area=cross(hull.at(i-1),p,hull[(i+1)%hull.length])
   if(area<smallest){smallest=area;drop=i}
  })
  hull.splice(drop,1)
 }
 return hull
}
function detectPaper(source){
 const c=document.createElement('canvas'),scale=Math.min(1,420/Math.max(source.width,source.height))
 const w=c.width=Math.max(1,Math.round(source.width*scale)),h=c.height=Math.max(1,Math.round(source.height*scale))
 const ctx=c.getContext('2d')
 ctx.imageSmoothingQuality='high';ctx.drawImage(source,0,0,w,h)
 const data=ctx.getImageData(0,0,w,h).data,n=w*h
 const gray=new Uint8Array(n),queue=new Int32Array(n),visited=new Uint8Array(n)
 for(let i=0;i<n;i++)gray[i]=(data[i*4]+2*data[i*4+1]+data[i*4+2])/4
 let best=null,score=0
 // Try several brightness levels so a shaded sheet can still form one region.
 for(const level of [235,210,185,155,125,95,65]){
  visited.fill(0)
  for(let i=0;i<n;i++){
   if(visited[i]||gray[i]<level)continue
   let count=1,border=0
   queue[0]=i;visited[i]=1
   for(let j=0;j<count;j++){
    const p=queue[j],x=p%w
    if(!x||x===w-1||p<w||p>=n-w)border++
    for(const k of [p-w,p+w,p-1,p+1]){
     if(k<0||k>=n||visited[k]||gray[k]<level||(!x&&k===p-1)||(x===w-1&&k===p+1))continue
     visited[k]=1;queue[count++]=k
    }
   }
   if(count<n*.045||border>(w+h)*.15)continue
   const left=new Int32Array(h).fill(w),right=new Int32Array(h).fill(-1)
   for(let j=0;j<count;j++){
    const x=queue[j]%w,y=Math.floor(queue[j]/w)
    left[y]=Math.min(left[y],x);right[y]=Math.max(right[y],x)
   }
   const points=[]
   for(let y=0;y<h;y++)if(right[y]>=0)points.push([left[y],y],[right[y],y])
   const q=outline(points)
   if(q.length!==4)continue
   const area=(cross(q[0],q[1],q[2])+cross(q[0],q[2],q[3]))/2
   if(area<n*.06||count/area<.53||count/area>1.13)continue
   // Require a visible brightness step along every side, away from corners.
   const sample=(x,y)=>gray[Math.round(y)*w+Math.round(x)]
   let matches=0,weakest=18
   for(let j=0;j<4;j++){
    const [x,y]=q[j],[a,b]=q[(j+1)%4],dx=a-x,dy=b-y,len=Math.hypot(dx,dy)
    const nx=-4*dy/len,ny=4*dx/len
    let hits=0
    for(let k=1;k<=18;k++){
     const u=x+dx*k/19,v=y+dy*k/19
     if(u<5||u>w-6||v<5||v>h-6)continue
     if(sample(u+nx,v+ny)-sample(u-nx,v-ny)>16)hits++
    }
    matches+=hits;weakest=Math.min(weakest,hits)
   }
   const rank=area*matches*matches
   if(weakest<8||matches<49||rank<=score)continue
   let start=0
   for(let j=1;j<4;j++)if(q[j][0]+q[j][1]<q[start][0]+q[start][1])start=j
   const normalized=q.slice(start).concat(q.slice(0,start)).map(([x,y])=>[x/(w-1),y/(h-1)])
   if(validCorners(normalized)){score=rank;best=normalized}
  }
 }
 return best
}

// Inverse projective map from the output rectangle onto the selected paper.
function straighten(source,quad){
 const sw=source.width,sh=source.height
 if(sw<2||sh<2)return source
 const [a,b,c,d]=quad.map(([x,y])=>[x*(sw-1),y*(sh-1)])
 const out=document.createElement('canvas')
 const w=out.width=Math.min(2200,1+Math.round(Math.max(lengthOf(a,b),lengthOf(d,c))))
 const h=out.height=Math.min(2200,1+Math.round(Math.max(lengthOf(a,d),lengthOf(b,c))))
 const ctx=out.getContext('2d'),image=ctx.createImageData(w,h)
 const pixels=source.getContext('2d').getImageData(0,0,sw,sh).data
 const den=cross(c,b,d)
 const rx=a[0]-b[0]+c[0]-d[0],ry=a[1]-b[1]+c[1]-d[1]
 const k=(rx*(d[1]-c[1])-ry*(d[0]-c[0]))/den
 const l=((b[0]-c[0])*ry-(b[1]-c[1])*rx)/den
 for(let j=0,t=0;j<h;j++){
  const v=j/Math.max(1,h-1)
  for(let i=0;i<w;i++,t+=4){
   const u=i/Math.max(1,w-1),z=1+k*u+l*v
   const x=Math.max(0,Math.min(sw-1,(a[0]*(1-u-v)+b[0]*(1+k)*u+d[0]*(1+l)*v)/z))
   const y=Math.max(0,Math.min(sh-1,(a[1]*(1-u-v)+b[1]*(1+k)*u+d[1]*(1+l)*v)/z))
   const ix=Math.floor(x),iy=Math.floor(y),fx=x-ix,fy=y-iy
   const p=(iy*sw+ix)*4,r=ix<sw-1?4:0,s=iy<sh-1?sw*4:0
   for(let m=0;m<3;m++)image.data[t+m]=(1-fy)*((1-fx)*pixels[p+m]+fx*pixels[p+r+m])+fy*((1-fx)*pixels[p+s+m]+fx*pixels[p+s+r+m])
   image.data[t+3]=255
  }
 }
 ctx.putImageData(image,0,0)
 return out
}
