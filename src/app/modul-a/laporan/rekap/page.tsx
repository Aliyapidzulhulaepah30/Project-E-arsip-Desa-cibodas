import { createClient } from '@/utils/supabase/server'
import { getSkType, registrationStatusLabel } from '@/lib/sk-types'
import { PageHeader } from '@/components/modul-a/PageHeader'

export default async function RekapRegistrasiPage() {
  const supabase = await createClient()
  const { data: docTypes } = await supabase.from('document_types').select('id, code, name')
  const { data: rows } = await supabase
    .from('documents')
    .select('document_type_id, registration_status')

  const total = rows?.length ?? 0

  const perJenis: Record<number, number> = {}
  const perStatus: Record<string, number> = {}
  for (const r of rows ?? []) {
    perJenis[r.document_type_id] = (perJenis[r.document_type_id] ?? 0) + 1
    perStatus[r.registration_status] = (perStatus[r.registration_status] ?? 0) + 1
  }

  const maxJenis = Math.max(1, ...Object.values(perJenis))
  const maxStatus = Math.max(1, ...Object.values(perStatus))

  return (
    <div className="p-8">
      <PageHeader
        title="Rekap Registrasi"
        description={`Total ${total} surat teregistrasi di seluruh jenis`}
      />

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Rekap per Jenis Surat
            </h2>
          </div>
          <div className="space-y-3 p-5">
            {(docTypes ?? []).map((dt) => {
              const jumlah = perJenis[dt.id] ?? 0
              const label = getSkType(dt.code)?.label ?? dt.name
              return (
                <div key={dt.id}>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <span className="text-slate-600 dark:text-slate-300">{label}</span>
                    <span className="font-semibold text-slate-800 dark:text-white">{jumlah}</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-brand-700 to-brand-400"
                      style={{ width: `${(jumlah / maxJenis) * 100}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="border-b border-slate-100 px-5 py-4 dark:border-slate-800">
            <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
              Rekap per Status Registrasi
            </h2>
          </div>
          <div className="space-y-3 p-5">
            {Object.entries(registrationStatusLabel).map(([value, label]) => {
              const jumlah = perStatus[value] ?? 0
              return (
                <div key={value}>
                  <div className="mb-1 flex items-center justify-between text-sm">
                    <span className="text-slate-600 dark:text-slate-300">{label}</span>
                    <span className="font-semibold text-slate-800 dark:text-white">{jumlah}</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full bg-gradient-to-r from-modulA-600 to-modulA-400"
                      style={{ width: `${(jumlah / maxStatus) * 100}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </div>
  )
}