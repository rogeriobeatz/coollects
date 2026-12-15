import type {ItemRow} from './catalog'
import {itemCardPalette} from './item-card-theme'

export const MIN_FOCUS_ZOOM=1.14

function loadImage(src:string){
 return new Promise<HTMLImageElement>((resolve,reject)=>{
  const img=new Image()
  img.crossOrigin='anonymous'
  img.onload=()=>resolve(img)
  img.onerror=reject
  img.src=src
 })
}

export async function hyperfocusStory(item:ItemRow,photo:string,zoom:number,fx:boolean){
 const [image,logo]=await Promise.all([loadImage(photo),loadImage('/brand/coollects.png')])
 const canvas=document.createElement('canvas')
 canvas.width=1080;canvas.height=1920
 const ctx=canvas.getContext('2d')
 if(!ctx)throw new Error('Canvas indisponível')
 const {frame,ink}=itemCardPalette(item)
 const gradient=ctx.createRadialGradient(540,840,80,540,840,1110)
 gradient.addColorStop(0,frame)
 gradient.addColorStop(1,'#10091d')
 ctx.fillStyle=gradient
 ctx.fillRect(0,0,1080,1920)
 if(fx){
  ctx.fillStyle='#ffffff'
  for(let i=1;i<68;i++){
   ctx.globalAlpha=.1+(i%5)*.05
   ctx.beginPath()
   ctx.arc(i*137%1080,i*241%1920,1+i%3,0,Math.PI*2)
   ctx.fill()
  }
  ctx.globalAlpha=1
 }
 ctx.fillStyle='white';ctx.textAlign='center';ctx.font='bold 52px sans-serif'
 ctx.fillText('HiperFoco View',540,232)
 ctx.fillStyle=frame
 ctx.beginPath();ctx.roundRect(154,390,772,990,49);ctx.fill()
 ctx.save()
 ctx.beginPath();ctx.roundRect(172,408,736,736,34);ctx.clip()
 const scale=736/Math.min(image.naturalHeight,image.naturalWidth)*zoom
 const w=image.naturalWidth*scale,h=image.naturalHeight*scale
 ctx.drawImage(image,540-w/2,776-h/2,w,h)
 ctx.restore()
 ctx.fillStyle=ink;ctx.textAlign='left';ctx.font='bold 32px sans-serif'
 ctx.fillText(item.brand||item.category,188,1211,700)
 ctx.font='bold 52px sans-serif'
 ctx.fillText(item.name,188,1296,700)
 ctx.drawImage(logo,364,1490,352,352*logo.naturalHeight/logo.naturalWidth)
 ctx.fillStyle='white';ctx.textAlign='center';ctx.font='bold 34px sans-serif'
 ctx.fillText('Você coleciona. O Coollects organiza.',540,1656)
 ctx.font='28px sans-serif';ctx.fillText('coollects.com.br',540,1710)
 const blob=await new Promise<Blob>((resolve,reject)=>canvas.toBlob(value=>value?resolve(value):reject(new Error('Imagem indisponível')),'image/jpeg',.94))
 return new File([blob],'coollects-hiperfoco.jpg',{type:'image/jpeg'})
}
