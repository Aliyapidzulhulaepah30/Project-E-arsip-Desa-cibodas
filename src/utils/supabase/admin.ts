import { createClient } from '@supabase/supabase-js'

/**
 * Klien Supabase dengan service role key. HANYA boleh dipakai di server
 * (server action / route handler) dan jangan pernah diimpor dari komponen client.
 */
export function buatAdminClient() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY

  if (!url || !serviceRoleKey) return null

  return createClient(url, serviceRoleKey, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
    },
  })
}

/** Apakah service role key sudah tersedia di server. */
export function layananAdminTersedia() {
  return Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && process.env.SUPABASE_SERVICE_ROLE_KEY)
}
