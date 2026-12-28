'use server'

import { revalidatePath } from 'next/cache'
import { createClient } from '@/utils/supabase/server'
import { buatAdminClient } from '@/utils/supabase/admin'

export type PeranAkun = 'staf' | 'admin'

export type HasilAksiAkun = {
  ok: boolean
  pesan: string
}

const PESAN_SERVICE_ROLE =
  'Pembuatan akun dan reset kata sandi memerlukan SUPABASE_SERVICE_ROLE_KEY di pengaturan server (file .env.local). Hubungi pengelola server.'

function periksaPeran(nilai: string): nilai is PeranAkun {
  return nilai === 'staf' || nilai === 'admin'
}

function pesanGalatAuth(pesan: string, kode?: string) {
  const teks = pesan.toLowerCase()
  if (
    kode === 'email_exists' ||
    teks.includes('already') ||
    teks.includes('registered') ||
    teks.includes('exists')
  ) {
    return 'Email tersebut sudah terdaftar. Gunakan email lain atau atur ulang kata sandi akun yang ada.'
  }
  if (teks.includes('password')) {
    return `Kata sandi ditolak oleh server autentikasi: ${pesan}`
  }
  if (teks.includes('email')) {
    return `Email ditolak oleh server autentikasi: ${pesan}`
  }
  return `Gagal memproses akun: ${pesan}`
}

async function pastikanAdmin() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    return { ok: false as const, pesan: 'Anda harus login untuk mengelola akun.' }
  }

  const { data: profil, error } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle()

  if (error) {
    console.error('Gagal memeriksa peran pengguna:', error.message)
    return { ok: false as const, pesan: 'Gagal memeriksa hak akses.' }
  }

  if (!profil || profil.role !== 'admin') {
    return { ok: false as const, pesan: 'Hanya admin yang boleh mengelola akun.' }
  }

  return { ok: true as const, supabase, user }
}

/**
 * Admin menambahkan akun staf/admin baru:
 * 1. Buat user di Supabase Auth (email langsung terkonfirmasi).
 * 2. Simpan profil di tabel `profiles` dengan peran yang dipilih.
 * 3. Bila penyimpanan profil gagal, user Auth yang telanjur dibuat dihapus.
 */
export async function tambahStaf(data: {
  nama: string
  email: string
  kataSandi: string
  peran: PeranAkun
}): Promise<HasilAksiAkun> {
  const akses = await pastikanAdmin()
  if (!akses.ok) return { ok: false, pesan: akses.pesan }

  const nama = (data.nama ?? '').trim()
  const email = (data.email ?? '').trim().toLowerCase()
  const kataSandi = data.kataSandi ?? ''
  const peran = data.peran

  if (nama.length < 2) {
    return { ok: false, pesan: 'Nama lengkap minimal 2 karakter.' }
  }
  if (nama.length > 100) {
    return { ok: false, pesan: 'Nama lengkap maksimal 100 karakter.' }
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return { ok: false, pesan: 'Format email tidak valid.' }
  }
  if (kataSandi.length < 8) {
    return { ok: false, pesan: 'Kata sandi minimal 8 karakter.' }
  }
  if (kataSandi.length > 72) {
    return { ok: false, pesan: 'Kata sandi maksimal 72 karakter.' }
  }
  if (!periksaPeran(peran)) {
    return { ok: false, pesan: 'Peran akun harus staf atau admin.' }
  }

  const admin = buatAdminClient()
  if (!admin) {
    return { ok: false, pesan: PESAN_SERVICE_ROLE }
  }

  const { data: dibuat, error: galatAuth } = await admin.auth.admin.createUser({
    email,
    password: kataSandi,
    email_confirm: true,
    user_metadata: { full_name: nama },
  })

  if (galatAuth || !dibuat.user) {
    console.error('Gagal membuat user Auth:', galatAuth?.message ?? 'user kosong')
    const kode = (galatAuth as { code?: string } | null)?.code
    return {
      ok: false,
      pesan: pesanGalatAuth(galatAuth?.message ?? 'User tidak terbentuk.', kode),
    }
  }

  // Pakai sesi admin (bukan service role) agar trigger anti-eskalasi role
  // mengenali pemanggil sebagai admin dan policy profiles_admin_all berlaku.
  const { error: galatProfil } = await akses.supabase.from('profiles').upsert(
    {
      id: dibuat.user.id,
      email,
      full_name: nama,
      role: peran,
    },
    { onConflict: 'id' }
  )

  if (galatProfil) {
    console.error('Gagal menyimpan profil staf baru:', galatProfil.message)

    const { error: galatHapus } = await admin.auth.admin.deleteUser(dibuat.user.id)
    if (galatHapus) {
      console.error('Gagal membersihkan user Auth yatim:', galatHapus.message)
    }

    return {
      ok: false,
      pesan: `Akun Auth dibuat, tetapi profil gagal disimpan: ${galatProfil.message}`,
    }
  }

  revalidatePath('/modul-b/kelola-akun')

  return {
    ok: true,
    pesan: `Akun ${peran === 'admin' ? 'admin' : 'staf'} ${email} berhasil dibuat.`,
  }
}

/** Ubah peran akun lain. Admin tidak bisa mengubah perannya sendiri dan admin terakhir dilindungi. */
export async function ubahPeran(targetId: string, peran: PeranAkun): Promise<HasilAksiAkun> {
  const akses = await pastikanAdmin()
  if (!akses.ok) return { ok: false, pesan: akses.pesan }

  const id = (targetId ?? '').trim()
  if (!id) {
    return { ok: false, pesan: 'Akun yang ingin diubah tidak dikenal.' }
  }
  if (!periksaPeran(peran)) {
    return { ok: false, pesan: 'Peran akun harus staf atau admin.' }
  }
  if (id === akses.user.id) {
    return { ok: false, pesan: 'Anda tidak dapat mengubah peran akun sendiri.' }
  }

  const { data: target, error: galatTarget } = await akses.supabase
    .from('profiles')
    .select('id, role, email')
    .eq('id', id)
    .maybeSingle()

  if (galatTarget) {
    console.error('Gagal mengambil profil target:', galatTarget.message)
    return { ok: false, pesan: 'Gagal mengambil data akun.' }
  }
  if (!target) {
    return { ok: false, pesan: 'Akun tidak ditemukan.' }
  }
  if (target.role === peran) {
    return { ok: true, pesan: 'Peran akun tidak berubah.' }
  }

  if (target.role === 'admin' && peran === 'staf') {
    const { count, error: galatHitung } = await akses.supabase
      .from('profiles')
      .select('*', { count: 'exact', head: true })
      .eq('role', 'admin')

    if (galatHitung) {
      console.error('Gagal menghitung admin:', galatHitung.message)
      return { ok: false, pesan: 'Gagal memeriksa jumlah admin.' }
    }
    if ((count ?? 0) <= 1) {
      return { ok: false, pesan: 'Minimal harus ada satu akun admin. Promosikan staf lain dulu.' }
    }
  }

  const { data: hasil, error: galatUpdate } = await akses.supabase
    .from('profiles')
    .update({ role: peran })
    .eq('id', id)
    .select('id')
    .maybeSingle()

  if (galatUpdate) {
    console.error('Gagal mengubah peran akun:', galatUpdate.message)
    return { ok: false, pesan: `Gagal mengubah peran: ${galatUpdate.message}` }
  }
  if (!hasil) {
    return { ok: false, pesan: 'Akun tidak ditemukan. Mungkin sudah dihapus.' }
  }

  revalidatePath('/modul-b/kelola-akun')

  return {
    ok: true,
    pesan: `Peran ${target.email || 'akun'} diubah menjadi ${peran === 'admin' ? 'admin' : 'staf'}.`,
  }
}

/** Admin mengubah nama lengkap akun mana pun, termasuk akunnya sendiri. */
export async function ubahNama(targetId: string, namaBaru: string): Promise<HasilAksiAkun> {
  const akses = await pastikanAdmin()
  if (!akses.ok) return { ok: false, pesan: akses.pesan }

  const id = (targetId ?? '').trim()
  if (!id) {
    return { ok: false, pesan: 'Akun yang ingin diubah tidak dikenal.' }
  }

  const nama = (namaBaru ?? '').trim().replace(/\s+/g, ' ')
  if (nama.length < 2) {
    return { ok: false, pesan: 'Nama lengkap minimal 2 karakter.' }
  }
  if (nama.length > 100) {
    return { ok: false, pesan: 'Nama lengkap maksimal 100 karakter.' }
  }

  const { data: target, error: galatTarget } = await akses.supabase
    .from('profiles')
    .select('id, email, full_name')
    .eq('id', id)
    .maybeSingle()

  if (galatTarget) {
    console.error('Gagal mengambil profil target:', galatTarget.message)
    return { ok: false, pesan: 'Gagal mengambil data akun.' }
  }
  if (!target) {
    return { ok: false, pesan: 'Akun tidak ditemukan.' }
  }
  if ((target.full_name ?? '') === nama) {
    return { ok: true, pesan: 'Nama akun tidak berubah.' }
  }

  const { data: hasil, error: galatUpdate } = await akses.supabase
    .from('profiles')
    .update({ full_name: nama })
    .eq('id', id)
    .select('id')
    .maybeSingle()

  if (galatUpdate) {
    console.error('Gagal mengubah nama akun:', galatUpdate.message)
    return { ok: false, pesan: `Gagal mengubah nama: ${galatUpdate.message}` }
  }
  if (!hasil) {
    return { ok: false, pesan: 'Akun tidak ditemukan. Mungkin sudah dihapus.' }
  }

  revalidatePath('/modul-b/kelola-akun')

  return {
    ok: true,
    pesan: `Nama ${target.email || 'akun'} diubah menjadi ${nama}.`,
  }
}

/** Admin mengatur ulang kata sandi akun staf/admin. */
export async function resetKataSandi(targetId: string, kataSandi: string): Promise<HasilAksiAkun> {
  const akses = await pastikanAdmin()
  if (!akses.ok) return { ok: false, pesan: akses.pesan }

  const id = (targetId ?? '').trim()
  if (!id) {
    return { ok: false, pesan: 'Akun yang ingin diatur ulang tidak dikenal.' }
  }
  if (!kataSandi || kataSandi.length < 8) {
    return { ok: false, pesan: 'Kata sandi baru minimal 8 karakter.' }
  }
  if (kataSandi.length > 72) {
    return { ok: false, pesan: 'Kata sandi baru maksimal 72 karakter.' }
  }

  const { data: target, error: galatTarget } = await akses.supabase
    .from('profiles')
    .select('id, email')
    .eq('id', id)
    .maybeSingle()

  if (galatTarget) {
    console.error('Gagal mengambil profil target:', galatTarget.message)
    return { ok: false, pesan: 'Gagal mengambil data akun.' }
  }
  if (!target) {
    return { ok: false, pesan: 'Akun tidak ditemukan.' }
  }

  const admin = buatAdminClient()
  if (!admin) {
    return { ok: false, pesan: PESAN_SERVICE_ROLE }
  }

  const { error: galatReset } = await admin.auth.admin.updateUserById(id, {
    password: kataSandi,
  })

  if (galatReset) {
    console.error('Gagal mengatur ulang kata sandi:', galatReset.message)
    return {
      ok: false,
      pesan: `Gagal mengatur ulang kata sandi: ${galatReset.message}`,
    }
  }

  return {
    ok: true,
    pesan: `Kata sandi ${target.email || 'akun'} berhasil diatur ulang.`,
  }
}
