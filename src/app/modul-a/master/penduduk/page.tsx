'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import { createClient } from '@/utils/supabase/client'
import { PageHeader } from '@/components/modul-a/PageHeader'
import { useFeedback } from '@/components/ui/Feedback'
import type { Penduduk } from '@/types/database'
import { alamatLengkap } from '@/lib/surat-format'
import { hapusPenduduk } from './actions'
import {
  bacaFilePenduduk,
  matriksKePenduduk,
  templateCsv,
  type PendudukInput,
} from '@/lib/import-penduduk'
import {
  Download,
  Edit,
  FileSpreadsheet,
  PlusCircle,
  RefreshCw,
  Save,
  Search,
  Trash2,
  Upload,
  Users,
  X,
} from 'lucide-react'

const PER_HALAMAN = 20

const KOSONG: PendudukInput = {
  nik: '',
  nama: '',
  no_kk: '',
  tempat_lahir: '',
  tanggal_lahir: '',
  jenis_kelamin: '',
  agama: '',
  status_perkawinan: '',
  pekerjaan: '',
  kewarganegaraan: 'Indonesia',
  alamat: '',
  rt: '',
  rw: '',
  hubungan_keluarga: '',
}

type FormState = Record<keyof PendudukInput, string>

const inputClass =
  '[color-scheme:light] w-full h-10 px-3 bg-white border border-slate-200 rounded-lg text-sm text-slate-800 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/20'
const labelClass = 'mb-1 block text-xs font-semibold text-slate-600'

function Field({
  label,
  children,
  span = false,
}: {
  label: string
  children: React.ReactNode
  span?: boolean
}) {
  return (
    <label className={span ? 'sm:col-span-2' : ''}>
      <span className={labelClass}>{label}</span>
      {children}
    </label>
  )
}

export default function MasterPendudukPage() {
  const { toast, confirm } = useFeedback()
  const fileRef = useRef<HTMLInputElement>(null)

  const [data, setData] = useState<Penduduk[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [cari, setCari] = useState('')
  const [cariAktif, setCariAktif] = useState('')
  const [halaman, setHalaman] = useState(1)
  const [reloadKey, setReloadKey] = useState(0)
  const [mengimpor, setMengimpor] = useState(false)

  const [modalBuka, setModalBuka] = useState(false)
  const [editing, setEditing] = useState<Penduduk | null>(null)
  const [form, setForm] = useState<FormState>({ ...KOSONG } as FormState)
  const [menyimpan, setMenyimpan] = useState(false)

  const reqId = useRef(0)

  useEffect(() => {
    const t = setTimeout(() => {
      setCariAktif(cari.trim())
      setHalaman(1)
    }, 350)
    return () => clearTimeout(t)
  }, [cari])

  const muat = useCallback(async () => {
    const id = ++reqId.current
    setLoading(true)
    try {
      const supabase = createClient()
      let query = supabase
        .from('penduduk')
        .select('*', { count: 'exact' })
        .order('nama', { ascending: true })

      if (cariAktif) {
        const q = cariAktif.replace(/[,()%*\\]/g, ' ').trim()
        query = query.or(`nama.ilike.%${q}%,nik.ilike.%${q}%,no_kk.ilike.%${q}%`)
      }

      const mulai = (halaman - 1) * PER_HALAMAN
      const { data: rows, error, count } = await query.range(mulai, mulai + PER_HALAMAN - 1)
      if (id !== reqId.current) return
      if (error) {
        toast('error', 'Gagal memuat data penduduk', error.message)
        return
      }
      setData((rows ?? []) as Penduduk[])
      setTotal(count ?? 0)
    } catch (err) {
      if (id === reqId.current) {
        toast('error', 'Gagal memuat data penduduk', err instanceof Error ? err.message : 'Coba lagi.')
      }
    } finally {
      if (id === reqId.current) setLoading(false)
    }
  }, [cariAktif, halaman, toast])

  useEffect(() => {
    const t = setTimeout(muat, 0)
    return () => clearTimeout(t)
  }, [muat, reloadKey])

  const bukaTambah = () => {
    setEditing(null)
    setForm({ ...KOSONG } as FormState)
    setModalBuka(true)
  }

  const bukaEdit = (row: Penduduk) => {
    setEditing(row)
    setForm({
      nik: row.nik ?? '',
      nama: row.nama ?? '',
      no_kk: row.no_kk ?? '',
      tempat_lahir: row.tempat_lahir ?? '',
      tanggal_lahir: row.tanggal_lahir ? row.tanggal_lahir.slice(0, 10) : '',
      jenis_kelamin: row.jenis_kelamin ?? '',
      agama: row.agama ?? '',
      status_perkawinan: row.status_perkawinan ?? '',
      pekerjaan: row.pekerjaan ?? '',
      kewarganegaraan: row.kewarganegaraan ?? '',
      alamat: row.alamat ?? '',
      rt: row.rt ?? '',
      rw: row.rw ?? '',
      hubungan_keluarga: row.hubungan_keluarga ?? '',
    })
    setModalBuka(true)
  }

  const ubah = (nama: keyof PendudukInput, nilai: string) =>
    setForm((prev) => ({ ...prev, [nama]: nilai }))

  const simpan = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!form.nik.trim() || !form.nama.trim()) {
      toast('error', 'Data belum lengkap', 'NIK dan Nama wajib diisi.')
      return
    }
    setMenyimpan(true)
    try {
      const supabase = createClient()
      const payload = {
        nik: form.nik.trim(),
        nama: form.nama.trim(),
        no_kk: form.no_kk.trim() || null,
        tempat_lahir: form.tempat_lahir.trim() || null,
        tanggal_lahir: form.tanggal_lahir || null,
        jenis_kelamin: form.jenis_kelamin || null,
        agama: form.agama || null,
        status_perkawinan: form.status_perkawinan || null,
        pekerjaan: form.pekerjaan.trim() || null,
        kewarganegaraan: form.kewarganegaraan.trim() || null,
        alamat: form.alamat.trim() || null,
        rt: form.rt.trim() || null,
        rw: form.rw.trim() || null,
        hubungan_keluarga: form.hubungan_keluarga.trim() || null,
      }

      const { error } = editing
        ? await supabase.from('penduduk').update(payload).eq('id', editing.id)
        : await supabase.from('penduduk').insert(payload)

      if (error) {
        if (error.code === '23505') {
          toast('error', 'NIK sudah terdaftar', 'Gunakan NIK lain atau edit data yang sudah ada.')
        } else {
          toast('error', 'Gagal menyimpan data', error.message)
        }
        return
      }
      toast('success', editing ? 'Data penduduk diperbarui' : 'Penduduk ditambahkan')
      setModalBuka(false)
      setReloadKey((k) => k + 1)
    } finally {
      setMenyimpan(false)
    }
  }

  const hapus = (row: Penduduk) => {
    confirm({
      title: 'Hapus data penduduk?',
      tone: 'danger',
      confirmLabel: 'Ya, hapus permanen',
      needReason: true,
      message: (
        <>
          Data <strong className="text-slate-700">{row.nama}</strong> (NIK{' '}
          <span className="font-mono">{row.nik}</span>) akan dihapus permanen. Nama akun Anda,
          alasan, dan waktu penghapusan akan tercatat di log hapus.
        </>
      ),
      onConfirm: async (alasan) => {
        const hasil = await hapusPenduduk(row.id, alasan)
        if (!hasil.ok) {
          toast('error', 'Gagal menghapus', hasil.pesan)
          return
        }
        toast('success', 'Data penduduk dihapus', hasil.pesan)
        setReloadKey((k) => k + 1)
      },
    })
  }

  const unduhTemplate = () => {
    const blob = new Blob([templateCsv()], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'template-import-penduduk.csv'
    a.click()
    URL.revokeObjectURL(url)
  }

  const imporFile = async (file: File) => {
    setMengimpor(true)
    try {
      const matriks = await bacaFilePenduduk(file)
      const { data: siap, dilewati } = matriksKePenduduk(matriks)
      if (siap.length === 0) {
        toast(
          'error',
          'Tidak ada data yang bisa diimpor',
          'Pastikan baris pertama berisi judul kolom (NIK, Nama, dan seterusnya).'
        )
        return
      }

      confirm({
        title: `Impor ${siap.length} data penduduk?`,
        confirmLabel: 'Ya, impor sekarang',
        message: (
          <>
            Data dengan NIK yang sudah ada akan diperbarui. Baris tanpa NIK/Nama dilewati
            ({dilewati} baris).
          </>
        ),
        onConfirm: async () => {
          try {
            const supabase = createClient()
            const ukuranBatch = 200
            let berhasil = 0
            for (let i = 0; i < siap.length; i += ukuranBatch) {
              const batch = siap.slice(i, i + ukuranBatch)
              const { error } = await supabase
                .from('penduduk')
                .upsert(batch, { onConflict: 'nik' })
              if (error) {
                toast('error', 'Import gagal', error.message)
                return
              }
              berhasil += batch.length
            }
            toast(
              'success',
              'Import selesai',
              `${berhasil} data diproses${dilewati ? `, ${dilewati} baris dilewati` : ''}.`
            )
            setHalaman(1)
            setReloadKey((k) => k + 1)
          } finally {
            setMengimpor(false)
          }
        },
      })
    } catch (err) {
      setMengimpor(false)
      toast('error', 'Gagal membaca file', err instanceof Error ? err.message : 'Format tidak dikenali.')
    }
  }

  const totalHalaman = Math.max(1, Math.ceil(total / PER_HALAMAN))

  return (
    <div className="space-y-6 p-6 sm:p-8 bg-slate-50 min-h-screen">
      <PageHeader
        icon={Users}
        title="Data Penduduk"
        description={`Master data warga Desa Cibodas. Total ${total} penduduk.`}
        action={
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={unduhTemplate}
              className="inline-flex items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-3 py-2.5 text-xs font-semibold text-white hover:bg-white/20"
            >
              <Download className="h-4 w-4" /> Unduh
            </button>
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              disabled={mengimpor}
              className="inline-flex items-center gap-2 rounded-lg border border-white/25 bg-white/10 px-3 py-2.5 text-xs font-semibold text-white hover:bg-white/20 disabled:opacity-50"
            >
              {mengimpor ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Upload className="h-4 w-4" />}
              Import Excel/CSV
            </button>
            <input
              ref={fileRef}
              type="file"
              accept=".xlsx,.csv,.txt"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0]
                if (f) imporFile(f)
                e.target.value = ''
              }}
            />
            <button
              type="button"
              onClick={bukaTambah}
              className="inline-flex items-center gap-2 rounded-lg bg-white px-4 py-2.5 text-xs font-semibold text-brand-800 shadow-sm hover:bg-brand-50"
            >
              <PlusCircle className="h-4 w-4" /> Tambah Penduduk
            </button>
          </div>
        }
      />

      <div className="bg-white border border-slate-200 rounded-xl shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="relative w-full sm:w-96">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              placeholder="Cari Nama, NIK, atau No. KK..."
              value={cari}
              onChange={(e) => setCari(e.target.value)}
              className="[color-scheme:light] w-full pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-lg text-xs text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
          </div>
          <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Import mendukung kolom: NIK, Nama, No KK, Tempat/Tanggal Lahir, Jenis Kelamin, Agama, Status Perkawinan, Pekerjaan, Kewarganegaraan, Alamat, RT, RW, Hubungan Keluarga.
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3.5 w-12">No</th>
                <th className="px-4 py-3.5">NIK</th>
                <th className="px-4 py-3.5">Nama</th>
                <th className="px-4 py-3.5">Tempat / Tgl Lahir</th>
                <th className="px-4 py-3.5">JK</th>
                <th className="px-4 py-3.5">Pekerjaan</th>
                <th className="px-4 py-3.5">Alamat Lengkap</th>
                <th className="px-4 py-3.5 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-slate-700">
              {loading ? (
                <tr>
                  <td colSpan={8} className="px-5 py-12 text-center text-slate-400">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-blue-600" />
                    Memuat data penduduk...
                  </td>
                </tr>
              ) : data.length > 0 ? (
                data.map((row, i) => (
                  <tr key={row.id} className="hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3 font-semibold text-slate-500 tabular-nums">
                      {(halaman - 1) * PER_HALAMAN + i + 1}
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold text-blue-900">{row.nik}</td>
                    <td className="px-4 py-3 font-semibold text-slate-900">{row.nama}</td>
                    <td className="px-4 py-3 text-slate-500">
                      {[row.tempat_lahir, row.tanggal_lahir].filter(Boolean).join(', ') || '-'}
                    </td>
                    <td className="px-4 py-3">{row.jenis_kelamin || '-'}</td>
                    <td className="px-4 py-3">{row.pekerjaan || '-'}</td>
                    <td
                      className="px-4 py-3 max-w-[360px] truncate"
                      title={alamatLengkap(row.alamat, row.rt, row.rw) || ''}
                    >
                      {alamatLengkap(row.alamat, row.rt, row.rw) || '-'}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => bukaEdit(row)}
                          className="p-1 text-slate-500 hover:text-amber-600 hover:bg-slate-100 rounded transition-colors"
                          title="Edit data penduduk"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => hapus(row)}
                          className="p-1 text-slate-500 hover:text-red-600 hover:bg-red-50 rounded transition-colors"
                          title="Hapus data penduduk"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="px-5 py-10 text-center text-slate-400">
                    {cariAktif
                      ? 'Tidak ada penduduk yang cocok dengan pencarian.'
                      : 'Belum ada data penduduk. Tambah manual atau import Excel/CSV.'}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>

        {total > 0 && (
          <div className="flex items-center justify-between gap-3 border-t border-slate-100 bg-slate-50/50 px-4 py-3">
            <p className="text-xs text-slate-500">
              Halaman <strong className="text-slate-800">{halaman}</strong> dari{' '}
              <strong className="text-slate-800">{totalHalaman}</strong> ({total} data)
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setHalaman((h) => Math.max(1, h - 1))}
                disabled={halaman <= 1 || loading}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40"
              >
                Sebelumnya
              </button>
              <button
                type="button"
                onClick={() => setHalaman((h) => Math.min(totalHalaman, h + 1))}
                disabled={halaman >= totalHalaman || loading}
                className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40"
              >
                Berikutnya
              </button>
            </div>
          </div>
        )}
      </div>

      {modalBuka && (
        <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4">
          <form
            onSubmit={simpan}
            className="my-8 w-full max-w-2xl rounded-2xl border border-slate-200 bg-white shadow-xl"
          >
            <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
              <h2 className="text-base font-bold text-slate-900">
                {editing ? 'Edit Data Penduduk' : 'Tambah Penduduk'}
              </h2>
              <button
                type="button"
                onClick={() => setModalBuka(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                aria-label="Tutup"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2">
              <Field label="NIK *">
                <input required value={form.nik} onChange={(e) => ubah('nik', e.target.value)} className={inputClass} />
              </Field>
              <Field label="Nama *">
                <input required value={form.nama} onChange={(e) => ubah('nama', e.target.value)} className={inputClass} />
              </Field>
              <Field label="No. KK">
                <input value={form.no_kk} onChange={(e) => ubah('no_kk', e.target.value)} className={inputClass} />
              </Field>
              <Field label="Hubungan Keluarga">
                <input value={form.hubungan_keluarga} onChange={(e) => ubah('hubungan_keluarga', e.target.value)} className={inputClass} placeholder="cth: Kepala Keluarga" />
              </Field>
              <Field label="Tempat Lahir">
                <input value={form.tempat_lahir} onChange={(e) => ubah('tempat_lahir', e.target.value)} className={inputClass} />
              </Field>
              <Field label="Tanggal Lahir">
                <input type="date" value={form.tanggal_lahir} onChange={(e) => ubah('tanggal_lahir', e.target.value)} className={inputClass} />
              </Field>
              <Field label="Jenis Kelamin">
                <select value={form.jenis_kelamin} onChange={(e) => ubah('jenis_kelamin', e.target.value)} className={inputClass}>
                  <option value="">-- Pilih --</option>
                  <option value="Laki-laki">Laki-laki</option>
                  <option value="Perempuan">Perempuan</option>
                </select>
              </Field>
              <Field label="Agama">
                <select value={form.agama} onChange={(e) => ubah('agama', e.target.value)} className={inputClass}>
                  <option value="">-- Pilih --</option>
                  {['Islam', 'Kristen', 'Katolik', 'Hindu', 'Buddha', 'Konghucu', 'Kepercayaan'].map((a) => (
                    <option key={a} value={a}>{a}</option>
                  ))}
                </select>
              </Field>
              <Field label="Status Perkawinan">
                <select value={form.status_perkawinan} onChange={(e) => ubah('status_perkawinan', e.target.value)} className={inputClass}>
                  <option value="">-- Pilih --</option>
                  {['Belum Kawin', 'Kawin', 'Cerai Hidup', 'Cerai Mati'].map((a) => (
                    <option key={a} value={a}>{a}</option>
                  ))}
                </select>
              </Field>
              <Field label="Pekerjaan">
                <input value={form.pekerjaan} onChange={(e) => ubah('pekerjaan', e.target.value)} className={inputClass} />
              </Field>
              <Field label="Kewarganegaraan">
                <input value={form.kewarganegaraan} onChange={(e) => ubah('kewarganegaraan', e.target.value)} className={inputClass} />
              </Field>
              <Field label="Alamat" span>
                <textarea
                  rows={2}
                  value={form.alamat}
                  onChange={(e) => ubah('alamat', e.target.value)}
                  className={`${inputClass} h-auto py-2`}
                />
              </Field>
              <Field label="RT">
                <input value={form.rt} onChange={(e) => ubah('rt', e.target.value)} className={inputClass} />
              </Field>
              <Field label="RW">
                <input value={form.rw} onChange={(e) => ubah('rw', e.target.value)} className={inputClass} />
              </Field>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 px-5 py-4">
              <button
                type="button"
                onClick={() => setModalBuka(false)}
                className="rounded-lg border border-slate-200 px-4 py-2.5 text-sm font-semibold text-slate-600 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={menyimpan}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {menyimpan ? <RefreshCw className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
                {menyimpan ? 'Menyimpan...' : 'Simpan'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}
