import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'
import AppShell from '@/components/layout/AppShell'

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

  return (
    <AppShell
      userEmail={user.email ?? ''}
      accent="emerald"
      brandLabel="Pengarsipan Surat"
      brandSubtitle="Sistem Pengarsipan Surat"
      antreanCount={antreanCount ?? 0}
    >
      {children}
    </AppShell>
  )
}
