'use server'

import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'

export async function logout() {
  const supabase = await createClient()
  await supabase.auth.signOut()
  redirect('/login')
}

export type HasilUbahSandi = {
  ok: boolean
  pesan: string
}

/** Pengguna yang sedang login mengganti kata sandinya sendiri. */
export async function ubahKataSandi(data: {
  sandiSaatIni: string
  sandiBaru: string
  konfirmasi: string
}): Promise<HasilUbahSandi> {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user || !user.email) {
    return { ok: false, pesan: 'Anda harus login untuk mengubah kata sandi.' }
  }

  const sandiSaatIni = data.sandiSaatIni ?? ''
  const sandiBaru = data.sandiBaru ?? ''
  const konfirmasi = data.konfirmasi ?? ''

  if (!sandiSaatIni) {
    return { ok: false, pesan: 'Masukkan kata sandi saat ini.' }
  }
  if (sandiBaru.length < 8) {
    return { ok: false, pesan: 'Kata sandi baru minimal 8 karakter.' }
  }
  if (sandiBaru.length > 72) {
    return { ok: false, pesan: 'Kata sandi baru maksimal 72 karakter.' }
  }
  if (sandiBaru !== konfirmasi) {
    return { ok: false, pesan: 'Konfirmasi kata sandi tidak sama.' }
  }
  if (sandiBaru === sandiSaatIni) {
    return { ok: false, pesan: 'Kata sandi baru harus berbeda dari kata sandi saat ini.' }
  }

  // Pastikan kata sandi saat ini benar sebelum mengganti.
  const { error: galatVerifikasi } = await supabase.auth.signInWithPassword({
    email: user.email,
    password: sandiSaatIni,
  })

  if (galatVerifikasi) {
    return { ok: false, pesan: 'Kata sandi saat ini salah.' }
  }

  const { error: galatUbah } = await supabase.auth.updateUser({ password: sandiBaru })

  if (galatUbah) {
    console.error('Gagal mengubah kata sandi:', galatUbah.message)
    return { ok: false, pesan: `Gagal mengubah kata sandi: ${galatUbah.message}` }
  }

  return {
    ok: true,
    pesan: 'Kata sandi berhasil diubah. Gunakan kata sandi baru saat login berikutnya.',
  }
}
