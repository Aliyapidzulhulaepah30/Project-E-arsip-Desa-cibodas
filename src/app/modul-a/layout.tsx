import { redirect } from 'next/navigation'
import { createClient } from '@/utils/supabase/server'
import AppShell from '@/components/layout/AppShell'
import { FeedbackProvider } from '@/components/ui/Feedback'

export default async function ModulALayout({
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

  return (
    <AppShell userEmail={user.email ?? ''}>
      <FeedbackProvider>
        <div className="print:p-0">{children}</div>
      </FeedbackProvider>
    </AppShell>
  )
}