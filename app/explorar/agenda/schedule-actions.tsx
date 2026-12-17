'use client'

import {useEffect,useState} from 'react'
import {Bell,BellRing,CalendarPlus,Check,Download, ExternalLink, Trash2, X} from 'lucide-react'
import {eventHref,type AgendaEvent} from '@/lib/event-agenda'
import {calendarFileHref,curitibaInput,firstVisitDate,googleCalendarUrl,reminderLabel,reminderOptions,reminderTimestamp,validVisit,visitTimes} from '@/lib/event-calendar'
import {signInHref} from '@/lib/social'
import {isIos,isInstalledPwa,registerCurrentPushDevice} from '@/components/push-controls'

type Reminder = {id:string;visit_date:string;remind_at:string;status:'pending'|'processing'|'sent'|'failed'|'cancelled';last_error:string|null}
type ReminderState = {user:string;reminder:Reminder|null;hasDevice:boolean;pushConfigured:boolean}
const activeReminder=(r:Reminder|null|undefined)=>r && ['pending','processing'].includes(r.status)
const displayStatus=(r:Reminder)=>r.status==='sent'?'Notificação enviada':r.status==='failed'?'Não foi possível enviar o aviso':r.status==='cancelled'?'Evento alterado ou cancelado':'Lembrete agendado'

export function EventScheduleActions({event,today,user,onChange}:{event:AgendaEvent;today:string;user:string|null|undefined;onChange?:()=>void}) {
  const [panel,setPanel]=useState<'reminder'|'calendar'|null>(null)
  const [visit,setVisit]=useState(firstVisitDate(event,today))
  const [reminderTime,setReminderTime]=useState('')
  const [state,setState]=useState<ReminderState|null>(null)
  const [busy,setBusy]=useState(false)
  const [notice,setNotice]=useState('')
  const [error,setError]=useState('')
  const [reload,setReload]=useState(0)
  const reminder=state?.user===user?state?.reminder:null
  const hasDevice=state?.user===user && state?.hasDevice
  const ready=state?.user===user
  const visitValid=validVisit(event,visit,today)
  const times=visitTimes(event,visit)
  const choices=reminderOptions(event,visit)
  const dateUrl=calendarFileHref(event.id,visit)
  const canSave=Boolean(visitValid && reminderTimestamp(reminderTime) && Date.parse(reminderTimestamp(reminderTime)!)>Date.now() && reminderTime.slice(0,10)<=visit)

  useEffect(()=>{
    if (!user) {setState(null);return}
    let active=true
    setError('')
    void (async()=>{
      try{
        const res=await fetch('/api/events/reminders?eventId='+encodeURIComponent(event.id),{cache:'no-store'})
        const data=await res.json()
        if(!res.ok||!data.ok)throw new Error(data.message||'Não foi possível consultar o lembrete.')
        if(active)setState({user,reminder:data.reminder,hasDevice:data.hasDevice,pushConfigured:data.pushConfigured})
      }catch(e){if(active)setError(e instanceof Error?e.message:'Não foi possível consultar o lembrete.')}
    })()
    return ()=>{active=false}
  },[user,event.id,reload])

  function chooseVisit(next:string) {
    setVisit(next)
    setReminderTime(reminderOptions(event,next)[0]?.value||'')
  }
  function open(next:'reminder'|'calendar') {
    if(panel===next){setPanel(null);return}
    setError('');setNotice('')
    const day=next==='reminder' && reminder && validVisit(event,reminder.visit_date,today)?reminder.visit_date:firstVisitDate(event,today)
    setVisit(day)
    setReminderTime(next==='reminder'&&reminder&&Date.parse(reminder.remind_at)>Date.now()?curitibaInput(new Date(reminder.remind_at)):reminderOptions(event,day)[0]?.value||'')
    setPanel(next)
    if(next==='reminder'&&user&&!ready) setReload(n=>n+1)
  }
  async function save(){
    if(!user||!canSave||busy)return
    setBusy(true);setError('');setNotice('')
    try{
      const res=await fetch('/api/events/reminders',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({eventId:event.id,visitDate:visit,reminderTime})})
      const data=await res.json()
      if(!res.ok||!data.ok)throw new Error(data.message||'Não foi possível salvar.')
      setState(previous=>previous?.user===user?{...previous,reminder:data.reminder}:previous)
      setNotice('Lembrete criado para '+reminderLabel(data.reminder.remind_at)+'.');setPanel(null);onChange?.()
    }catch(e){setError(e instanceof Error?e.message:'Não foi possível salvar.')}
    finally{setBusy(false)}
  }
  async function remove(){
    if(!user||busy)return
    setBusy(true);setError('');setNotice('')
    try{
      const res=await fetch('/api/events/reminders?eventId='+encodeURIComponent(event.id),{method:'DELETE'})
      const data=await res.json()
      if(!res.ok||!data.ok)throw new Error(data.message||'Não foi possível remover.')
      setState(previous=>previous?.user===user?{...previous,reminder:null}:previous)
      setNotice('Lembrete removido.');setPanel(null);onChange?.()
    }catch(e){setError(e instanceof Error?e.message:'Não foi possível remover.')}
    finally{setBusy(false)}
  }
  async function enable(){
    if(busy)return
    setBusy(true);setError('');setNotice('')
    try{await registerCurrentPushDevice();setReload(n=>n+1);setNotice('Notificações ativadas neste aparelho.')}
    catch(e){setError(e instanceof Error?e.message:'Não foi possível ativar as notificações.')}
    finally{setBusy(false)}
  }
  return <section className="event-schedule" aria-label="Planejar visita">
    <div className="event-schedule-actions">
      <button type="button" aria-expanded={panel==='reminder'} aria-controls="event-schedule-panel" className={activeReminder(reminder)?'event-schedule-active':''} onClick={()=>open('reminder')}>
        {activeReminder(reminder)?<BellRing size={20}/>:<Bell size={20}/>}<span>{activeReminder(reminder)?'Lembrete criado':'Criar lembrete'}</span>{activeReminder(reminder)&&<Check size={15}/>}
      </button>
      <button type="button" aria-expanded={panel==='calendar'} aria-controls="event-schedule-panel" onClick={()=>open('calendar')}><CalendarPlus size={20}/><span>Adicionar à agenda</span></button>
    </div>
    {reminder && <p className="event-schedule-status">{displayStatus(reminder)} · {reminderLabel(reminder.remind_at)}</p>}
    {panel && <div className="event-schedule-panel" id="event-schedule-panel">
      <div className="event-schedule-head"><h2>{panel==='reminder'?'Lembrete do evento':'Adicionar ao calendário'}</h2><button type="button" aria-label="Fechar" onClick={()=>setPanel(null)}><X size={18}/></button></div>
      {panel==='reminder' && !user ? <div><p>Entre para receber o aviso no horário escolhido, mesmo com o Coollects fechado.</p><a className="event-primary" href={signInHref(eventHref(event.id))}>Entrar na minha conta</a><button type="button" className="event-text-link" onClick={()=>open('calendar')}>Usar a agenda do celular</button></div> :
        panel==='reminder' && !ready ? <p role="status">{error?'Não foi possível carregar seu lembrete.':'Consultando suas notificações…'} {error&&<button className="event-text-link" type="button" onClick={()=>setReload(n=>n+1)}>Tentar novamente</button>}</p> : <>
        {event.end!==event.start && <label className="event-schedule-field">Dia da visita<input type="date" min={firstVisitDate(event,today)} max={event.end} value={visit} onChange={e=>{if(e.target.value)chooseVisit(e.target.value)}} /></label>}
        {panel==='calendar' ? <>
          <p>{times.start?'Horário de início informado pelo evento.':'O registro será de dia inteiro, porque não há horário confirmado para essa data.'}{times.start&&!times.end?' Ajuste a duração no calendário, se desejar.':''}</p>
          <div className="event-calendar-exports">
            {visitValid?<><a href={dateUrl} className="event-primary"><Download size={17}/> Calendário do celular (.ics)</a><a href={googleCalendarUrl(event,visit)} target="_blank" rel="noopener noreferrer" className="event-outline">Google Agenda <ExternalLink size={15}/></a></>:<p>Escolha uma data válida.</p>}
          </div><p className="event-muted">Abra o arquivo .ics com seu calendário ou use o Google Agenda. Confirme o evento no aplicativo; o Coollects não altera sua agenda diretamente.</p>
        </> : <>
          {!state?.pushConfigured?<p>O envio de notificações está temporariamente indisponível. Você pode adicionar o evento ao calendário do celular.</p>:!hasDevice?<div>
            <p>{isIos()&&!isInstalledPwa()?'No iPhone, adicione o Coollects à Tela de Início pelo menu Compartilhar do Safari. Abra pelo novo ícone e ative as notificações.':'Ative as notificações neste aparelho para receber lembretes com o app fechado.'}</p>
            {!(isIos()&&!isInstalledPwa())&&<button className="event-primary" disabled={busy} type="button" onClick={()=>void enable()}><Bell size={17}/>{busy?'Ativando…':'Ativar notificações'}</button>}
            <button type="button" className="event-text-link" onClick={()=>open('calendar')}>Usar a agenda do celular</button>
          </div>:<>
            {choices.length>0&&<div className="event-reminder-options" role="group" aria-label="Horários sugeridos">{choices.map(option=><button type="button" key={option.value} aria-pressed={reminderTime===option.value} onClick={()=>setReminderTime(option.value)}>{option.label}</button>)}</div>}
            <label className="event-schedule-field">Quando avisar (horário de Curitiba)<input type="datetime-local" value={reminderTime} min={curitibaInput(new Date(Date.now()+60000))} max={visit+'T23:59'} onChange={e=>setReminderTime(e.target.value)}/></label>
            <button type="button" className="event-primary" disabled={busy||!canSave} onClick={()=>void save()}><Bell size={17}/>{busy?'Salvando…':activeReminder(reminder)?'Atualizar lembrete':'Agendar lembrete'}</button>
            <p className="event-muted">O aviso é enviado por notificação push aos seus aparelhos com notificações ativas.</p>
          </>}
          {reminder&&<button className="event-remove-reminder" type="button" disabled={busy} onClick={()=>void remove()}><Trash2 size={16}/> Remover lembrete</button>}
        </>}
      </>}
    </div>}
    {notice&&<p role="status" className="event-notice event-notice-success">{notice}</p>}
    {error&&panel==='reminder'&&<p role="alert" className="event-notice">{error}</p>}
  </section>
}
