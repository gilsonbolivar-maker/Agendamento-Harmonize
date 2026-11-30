import { createClient } from '@supabase/supabase-js'
import { CLINICA } from './config'

export const banco = createClient(CLINICA.supabaseUrl, CLINICA.supabaseChave, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
})
