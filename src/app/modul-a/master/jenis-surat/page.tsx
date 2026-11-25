import Link from 'next/link'
import { skMenu } from '@/lib/sk-types'
import { PageHeader } from '@/components/modul-a/PageHeader'
import { FolderArchive, FileText, PlusCircle } from 'lucide-react'

type Kartu = { code: string; judul: string; sub?: string }

// Ratakan menu: jenis tunggal -> 1 kartu, jenis bercabang -> 1 kartu per pilihan.
// Nama surat ditulis sekali; pilihan (mis. Laki-laki) jadi keterangan kecil.
const daftar: Kartu[] = skMenu.flatMap((item) =>
  item.kind === 'single'
    ? [{ code: item.code, judul: item.label }]
    : item.options.map((opt) => ({ code: opt.value, judul: item.label, sub: opt.label }))
)

export default function JenisSuratPage() {
  return (
    <div className="min-h-screen space-y-6 bg-slate-50 p-8">
      <PageHeader
        icon={FolderArchive}
        title="Jenis Surat"
        description={`${daftar.length} formulir aktif. Pilih salah satu untuk membuat registrasi baru.`}
      />

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
        {daftar.map((k) => (
          <div
            key={k.code}
            className="flex flex-col justify-between rounded-xl border border-brand-900/20 bg-gradient-to-br from-brand-800 via-brand-700 to-slate-500 p-5 text-white shadow-md shadow-brand-900/10 transition-transform hover:-translate-y-0.5"
          >
            <div className="mb-4 flex items-center gap-3.5">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-sky-200">
                <FileText className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h3 className="text-base font-bold leading-snug text-white">{k.judul}</h3>
                {k.sub && <p className="mt-0.5 text-xs text-white/70">{k.sub}</p>}
              </div>
            </div>

            <Link
              href={`/modul-a/registrasi/baru?type=${k.code}`}
              className="flex w-full items-center justify-center gap-2 rounded-lg border border-white/20 bg-white/10 py-2.5 text-sm font-medium text-white transition-colors hover:bg-white hover:text-brand-800"
            >
              <PlusCircle className="h-4 w-4" />
              Buat Registrasi
            </Link>
          </div>
        ))}
      </div>
    </div>
  )
}