import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'
import { layananAdminTersedia } from '@/utils/supabase/admin'
import AksesAdminDitolak from '@/components/modul-b/AksesAdminDitolak'
import KelolaAkun, { type ProfilAkun } from '@/components/modul-b/KelolaAkun'

export const dynamic = 'force-dynamic'

export default async function KelolaAkunPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  const { data: profilSaya, error: galatProfilSaya } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle()

  if (galatProfilSaya) {
    console.error('Gagal memeriksa peran admin:', galatProfilSaya.message)
  }

  if (profilSaya?.role !== 'admin') {
    return <AksesAdminDitolak pesan="Halaman kelola akun hanya dapat diakses oleh admin." />
  }

  const { data: daftarProfil, error: galatDaftar } = await supabase
    .from('profiles')
    .select('id, email, full_name, role, created_at')
    .order('created_at', { ascending: false })

  if (galatDaftar) {
    console.error('Gagal memuat daftar profil:', galatDaftar.message)
  }

  return (
    <KelolaAkun
      daftarProfil={(daftarProfil ?? []) as unknown as ProfilAkun[]}
      currentUserId={user.id}
      serviceRoleTersedia={layananAdminTersedia()}
    />
  )
}
