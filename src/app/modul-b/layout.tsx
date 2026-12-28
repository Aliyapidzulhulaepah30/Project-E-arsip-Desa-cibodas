import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'
import AppShell from '@/components/layout/AppShell'
import { FeedbackProvider } from '@/components/ui/Feedback'

export default async function ModulBLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/login')
  }

  // Badge antrean: surat terverifikasi yang belum ditempatkan di sekat.
  const { count: antreanCount, error: galatAntrean } = await supabase
    .from('documents')
    .select('*', { count: 'exact', head: true })
    .eq('registration_status', 'terverifikasi')
    .is('lokasi_id', null)

  if (galatAntrean) {
    console.error('Gagal menghitung antrean arsip:', galatAntrean.message)
  }

  // Menu khusus admin: kelola akun & backup data.
  const { data: profil, error: galatProfil } = await supabase
    .from('profiles')
    .select('role')
    .eq('id', user.id)
    .maybeSingle()

  if (galatProfil) {
    console.error('Gagal memeriksa peran pengguna:', galatProfil.message)
  }

  const isAdmin = profil?.role === 'admin'

  return (
    <AppShell
      userEmail={user.email ?? ''}
      accent="emerald"
      brandLabel="Pengarsipan Surat"
      brandSubtitle="Sistem Pengarsipan Surat"
      antreanCount={antreanCount ?? 0}
      isAdmin={isAdmin}
    >
      <FeedbackProvider>{children}</FeedbackProvider>
    </AppShell>
  )
}
