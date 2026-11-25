'use client'

import { useRouter } from 'next/navigation'
import DaftarBerkas, { type ItemBerkasDokumen } from '@/components/modul-b/DaftarBerkas'
import UploadBerkas, { type BerkasSiapDicatat } from '@/components/modul-b/UploadBerkas'
import { catatBerkas } from '@/app/modul-b/arsip/actions'

export default function KelolaBerkasArsip({
  documentId,
  berkas,
  isAdmin = false,
}: {
  documentId: string
  berkas: ItemBerkasDokumen[]
  isAdmin?: boolean
}) {
  const router = useRouter()

  async function tanganiTercatat(data: BerkasSiapDicatat) {
    const hasil = await catatBerkas(data)
    if (hasil?.ok) {
      router.refresh()
    }
    return hasil
  }

  function tanganiDihapus() {
    router.refresh()
  }

  return (
    <div className="space-y-6">
      <DaftarBerkas items={berkas} isAdmin={isAdmin} onDihapus={tanganiDihapus} />

      <div className="border-t border-slate-100 pt-5">
        <h3 className="text-xs font-semibold text-slate-800 mb-0.5">
          Unggah berkas baru
        </h3>
        <p className="text-[11px] text-slate-500 mb-3">
          Tambahkan berkas hasil scan surat (PDF, JPG, atau PNG, maks. 10 MB per berkas).
          Berkas pertama otomatis menjadi berkas utama.
        </p>
        <UploadBerkas documentId={documentId} onTercatat={tanganiTercatat} />
      </div>
    </div>
  )
}
