'use client'

import { useEffect, useRef, useState } from 'react'
import { getBrowserClient } from '@/lib/supabase/client'

export type Preference = 'saved' | 'going'
type Row = { event_id: string; kind: Preference }
const preferenceKey = (id: string, kind: Preference) => id + ':' + kind

export function useEventPreferences(eventIds: string[]) {
  const [user, setUser] = useState<string | null | undefined>(undefined)
  const [snapshot, setSnapshot] = useState<{ user: string; keys: Set<string> } | null>(null)
  const [error, setError] = useState('')
  const [pending, setPending] = useState('')
  const [retry, setRetry] = useState(0)
  const currentUser = useRef<string | null | undefined>(undefined)
  const idsKey = eventIds.join(',')
  useEffect(() => {
    const db = getBrowserClient()
    if (!db) { currentUser.current = null; setUser(null); return }
    const { data: { subscription } } = db.auth.onAuthStateChange((_event, session) => {
      const next = session?.user.id ?? null
      if (currentUser.current !== next) {
        currentUser.current = next
        setSnapshot(null); setError(''); setPending(''); setUser(next)
      }
    })
    return () => subscription.unsubscribe()
  }, [])
  useEffect(() => {
    if (!user) return
    let active = true
    const db = getBrowserClient()
    if (!db) return
    setError('')
    void (async () => {
      try {
        if (!idsKey) { if (active) setSnapshot({ user, keys: new Set() }); return }
        const { data, error } = await db.from('event_preferences').select('event_id,kind').eq('user_id', user).in('event_id', idsKey.split(','))
        if (error) throw error
        if (active && currentUser.current === user) setSnapshot({ user, keys: new Set((data as Row[]).map(row => preferenceKey(row.event_id, row.kind))) })
      } catch { if (active && currentUser.current === user) setError('Não foi possível carregar seus eventos. Tente novamente.') }
    })()
    return () => { active = false }
  }, [user, idsKey, retry])

  const ready = Boolean(user && snapshot?.user === user)
  const has = (id: string, kind: Preference) => ready && Boolean(snapshot?.keys.has(preferenceKey(id, kind)))
  async function toggle(id: string, kind: Preference) {
    const db = getBrowserClient()
    if (!db || !user || !ready || pending || currentUser.current !== user) return
    const key = preferenceKey(id, kind)
    const removing = has(id, kind)
    setPending(key); setError('')
    try {
      const result = removing
        ? await db.from('event_preferences').delete().eq('user_id', user).eq('event_id', id).eq('kind', kind)
        : await db.from('event_preferences').insert({ user_id: user, event_id: id, kind })
      if (result.error && (removing || result.error.code !== '23505')) throw result.error
      if (currentUser.current === user) setSnapshot(previous => {
        if (!previous || previous.user !== user) return previous
        const keys = new Set(previous.keys)
        if (removing) keys.delete(key); else keys.add(key)
        return { user, keys }
      })
    } catch { if (currentUser.current === user) setError('Não foi possível atualizar este evento. Tente novamente.') }
    finally { if (currentUser.current === user) setPending('') }
  }
  return { user, ready, has, toggle, pending, error, retry: () => setRetry(n => n + 1) }
}
