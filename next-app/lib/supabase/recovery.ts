'use client'

import {createClient} from '@supabase/supabase-js'
import {supabaseConfig} from './config'

export function createRecoveryClient() {
 const config=supabaseConfig()
 if(!config)return null
 // A dedicated in-memory session lets a recovery link work across browsers
 // without signing the visitor into the rest of the app.
 return createClient(config.url,config.key,{auth:{
  flowType:'implicit',detectSessionInUrl:false,persistSession:false,
  autoRefreshToken:false,storageKey:'coollects-password-recovery'
 }})
}

export function takeRecoveryLink() {
 const params=new URLSearchParams(location.hash.slice(1))
 const access_token=params.get('access_token')
 const refresh_token=params.get('refresh_token')
 if(location.hash)history.replaceState(history.state,'',location.pathname+location.search)
 return params.get('type')==='recovery'&&access_token&&refresh_token?{access_token,refresh_token}:null
}
