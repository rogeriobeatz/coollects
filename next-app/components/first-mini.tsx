'use client'
import {useEffect,useRef,useState} from 'react'
import {useRouter} from 'next/navigation'
import {Camera} from 'lucide-react'
import {stageMini,firstMiniPath} from '@/lib/first-mini'
import {preparePhoto} from '@/lib/photo-preparation'

export function FirstMini(){
 const router=useRouter()
 const run=useRef(0)
 const [photo,setPhoto]=useState('')
 const [name,setName]=useState('')
 const [brand,setBrand]=useState('')
 const [story,setStory]=useState('')
 const [status,setStatus]=useState('')
 const [reading,setReading]=useState(false)
 useEffect(()=>()=>{run.current++},[])
 async function read(file:File){
  const id=++run.current
  setStatus('Preparando a foto…')
  setReading(true)
  try{
   const prepared=await preparePhoto(file)
   const src=await new Promise<string>((resolve,reject)=>{
    const reader=new FileReader()
    reader.onload=()=>resolve(String(reader.result))
    reader.onerror=()=>reject(reader.error)
    reader.readAsDataURL(prepared.file)
   })
   if(id!==run.current)return
   setPhoto(src)
   setStatus('Lendo a cartela neste dispositivo…')
   const {recognizeLocal}=await import('@/lib/ocr')
   if(id!==run.current)return
   const result=await recognizeLocal(prepared.file)
   if(id!==run.current)return
   setName(result.name.slice(0,90))
   setBrand(result.brand.slice(0,70))
   setStatus(result.name?'Confira a leitura antes de continuar.':'Digite o nome da miniatura.')
  }catch{
   if(id===run.current)setStatus('Não consegui ler a foto. Tente outra ou preencha os dados disponíveis.')
  }finally{if(id===run.current)setReading(false)}
 }
 return <div className="first-mini">
  {!photo?<label className="mini-action"><Camera size={20}/> Ler minha primeira miniatura
   <input type="file" accept="image/*" className="visually-hidden" disabled={reading} onChange={e=>{
    const file=e.target.files?.[0]
    e.target.value=''
    if(file)void read(file)
   }}/>
  </label>:<img src={photo} alt="Prévia da miniatura"/>}
  <small role="status">{status||'Escolha uma foto da cartela. A leitura é local.'}</small>
  {photo&&reading&&<button type="button" onClick={()=>{run.current++;setReading(false);setStatus('Confira os dados.')}}>Preencher manualmente</button>}
  {photo&&!reading&&<form onSubmit={e=>{
   e.preventDefault()
   if(!name.trim())return
   try{
    stageMini(name.trim(),brand.trim(),photo,story.trim())
    router.push('/registrar?next='+encodeURIComponent(firstMiniPath))
   }catch{setStatus('Sem espaço nesta aba. Você pode criar uma conta e adicionar a foto depois.')}
  }}>
   <label>Miniatura<input required maxLength={90} value={name} onChange={e=>setName(e.target.value)}/></label>
   <label>Marca<input maxLength={70} value={brand} onChange={e=>setBrand(e.target.value)}/></label>
   <label>Como ela chegou até você? (opcional)<textarea rows={2} maxLength={300} value={story} onChange={e=>setStory(e.target.value)}/></label>
   <small>Se publicar a peça, a história também ficará visível. Ao criar a conta, a foto e os dados serão salvos no seu acervo privado. Continue nesta aba em até 30 minutos.</small>
   <button className="mini-action" disabled={!name.trim()}>Continuar para o cadastro</button>
   <button type="button" onClick={()=>{setPhoto('');setStory('');setName('');setBrand('');setStatus('')}}>Trocar foto</button>
  </form>}
 </div>
}
