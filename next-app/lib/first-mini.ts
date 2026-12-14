const KEY='coollects:first-mini'
export const firstMiniPath='/cadastrar?primeira=1'
type Draft={name:string;brand:string;story?:string;photo:string;created:number;owner?:string;id:string}

export function stageMini(name:string,brand:string,photo:string,story=''){
 const draft:Draft={name,brand,photo,story,id:crypto.randomUUID(),created:Date.now()}
 sessionStorage.setItem(KEY,JSON.stringify(draft))
}

export function pendingMini():Draft|null{
 try{
  const raw=sessionStorage.getItem(KEY)
  if(!raw)return null
  const d:Draft=JSON.parse(raw)
  if(Date.now()-d.created<30*60_000 && typeof d.name==='string' && d.name.trim() && d.name.length<=90 &&
    (d.story===undefined||typeof d.story==='string'&&d.story.length<=300) && typeof d.brand==='string' && d.brand.length<=70 && /^data:image\/(jpeg|webp);base64,/.test(d.photo))return d
  sessionStorage.removeItem(KEY)
 }catch{return null}
 return null
}

export function bindMini(owner:string){
 const d=pendingMini()
 if(d&&!d.owner)sessionStorage.setItem(KEY,JSON.stringify({...d,owner}))
}

export function consumeMini(owner:string){
 const d=pendingMini()
 if(!d||d.owner!==owner)return null
 const [header,encoded]=d.photo.split(',')
 const type=header.split(';')[0].slice(5)
 const file=new File([Uint8Array.from(atob(encoded),c=>c.charCodeAt(0))],'mini.'+(type==='image/jpeg'?'jpg':'webp'),{type})
 sessionStorage.removeItem(KEY)
 return {...d,file}
}
