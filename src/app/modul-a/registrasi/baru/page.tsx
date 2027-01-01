'use client'

import { useState, useEffect, useRef } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { skMenu, skTypes, isKodeSuratAktif, kodeSuratAktif, SkTypeConfig } from '@/lib/sk-types'
import { pratinjauNomorSurat, simpanRegistrasiSurat } from '../actions'
import { namaHari, jamSekarang } from '@/lib/tanggal-hari'
import { cariPendudukByNama, isFieldNama, isianDariPenduduk, type PendudukCocok } from '@/lib/cari-penduduk'
import { PETA_KOLOM_PENDUDUK } from '@/lib/penduduk-kolom'
import { alamatLengkap } from '@/lib/surat-format'
import { periksaKelengkapan } from '@/lib/kelengkapan-surat'
import { ArrowLeft, FileText, Save, RotateCcw } from 'lucide-react'
import { useFeedback } from '@/components/ui/Feedback'

export default function RegistrasiBaruPage() {
  const router = useRouter()
  const { toast } = useFeedback()
  const searchParams = useSearchParams()
  // Jenis aktif pertama (SK Kematian) dipakai bila URL tidak menyebut jenis,
  // atau bila URL menyebut jenis yang sudah disembunyikan (mis. reg_keterangan).
  const jenisBawaan = kodeSuratAktif[0]
  const rawTypeParam = searchParams.get('type') || ''
  const activeTypeQuery = isKodeSuratAktif(rawTypeParam) ? rawTypeParam : jenisBawaan

  const [selectedType, setSelectedType] = useState(activeTypeQuery)
  const [dynamicFormData, setDynamicFormData] = useState<Record<string, string>>({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorNomor, setErrorNomor] = useState('')
  // Dinaikkan agar pratinjau nomor surat dimuat ulang (mis. setelah Reset)
  const [previewNonce, setPreviewNonce] = useState(0)
  // Daftar kandidat bila ada nama penduduk yang sama (NIK berbeda)
  const [pilihanPenduduk, setPilihanPenduduk] = useState<{
    field: string
    daftar: PendudukCocok[]
  } | null>(null)
  const timerCariPenduduk = useRef<ReturnType<typeof setTimeout> | null>(null)
  // Nomor urut pencarian: hasil yang sudah usang (dari ketikan lama) dibuang.
  const urutanCariPenduduk = useRef(0)

  useEffect(() => {
    return () => {
      if (timerCariPenduduk.current) clearTimeout(timerCariPenduduk.current)
      urutanCariPenduduk.current++
    }
  }, [])

  // Konfigurasi field dinamis dari skTypes; jenis yang disembunyikan dulu
  // (di luar 7 jenis aktif) dianggap tidak tersedia.
  const currentConfig: SkTypeConfig | undefined = skTypes.find(
    (item) =>
      item.code.toLowerCase() === activeTypeQuery.toLowerCase() &&
      isKodeSuratAktif(item.code)
  )

  // Bersihkan URL dari jenis lama supaya alamat & pilihan dropdown sinkron.
  useEffect(() => {
    if (rawTypeParam !== activeTypeQuery) {
      router.replace(`/modul-a/registrasi/baru?type=${activeTypeQuery}`)
    }
  }, [rawTypeParam, activeTypeQuery, router])

  const handleDynamicChange = (fieldName: string, value: string) => {
    if (fieldName === 'nomor') setErrorNomor('')

    // Isi otomatis NIK & No. KK dari Data Penduduk saat nama warga diketik.
    if (isFieldNama(fieldName)) {
      if (timerCariPenduduk.current) clearTimeout(timerCariPenduduk.current)
      setPilihanPenduduk(null)
      const fields = currentConfig?.fields ?? []
      const urutan = ++urutanCariPenduduk.current
      const teksDicari = value
      timerCariPenduduk.current = setTimeout(async () => {
        const daftar = await cariPendudukByNama(teksDicari)
        // Abaikan hasil lama bila nama sudah berubah lagi.
        if (urutan !== urutanCariPenduduk.current) return
        if (daftar.length === 0) return
        if (daftar.length === 1) {
          const isian = isianDariPenduduk(fields, daftar[0])
          setDynamicFormData((prev) => ({ ...prev, ...isian }))
          return
        }
        // Nama kembar: jangan pakai NIK warga pertama. Kosongkan isian
        // penduduk yang mungkin sudah terisi, lalu minta pilih yang sesuai.
        setDynamicFormData((prev) => {
          const next = { ...prev }
          for (const f of fields) {
            if (f.name === fieldName) continue
            if (f.name in PETA_KOLOM_PENDUDUK) next[f.name] = ''
          }
          return next
        })
        setPilihanPenduduk({ field: fieldName, daftar })
      }, 450)
    }

    setDynamicFormData((prev) => {
      const next = { ...prev, [fieldName]: value }
      // Isian otomatis: hari lahir / hari kematian dihitung dari tanggalnya,
      // pukul lahir diisi jam sekarang bila kosong.
      const petaHari: [string, string][] = [
        ['tanggal_lahir', 'hari_lahir'],
        ['tanggal_kematian', 'hari_kematian'],
      ]
      for (const [sumber, tujuan] of petaHari) {
        if (
          fieldName === sumber &&
          currentConfig?.fields.some((f) => f.name === tujuan && f.auto === 'hari')
        ) {
          next[tujuan] = namaHari(value)
        }
      }
      if (
        fieldName === 'tanggal_lahir' &&
        currentConfig?.fields.some((f) => f.auto === 'pukul') &&
        !next.pukul_lahir
      ) {
        next.pukul_lahir = jamSekarang()
      }
      return next
    })
  }

  // Pukul default = jam sekarang saat jenis surat dibuka (bisa diubah)
  useEffect(() => {
    const fieldPukul = currentConfig?.fields.find((f) => f.auto === 'pukul')
    if (!fieldPukul) return
    setDynamicFormData((prev) =>
      prev[fieldPukul.name] ? prev : { ...prev, [fieldPukul.name]: jamSekarang() }
    )
  }, [activeTypeQuery])

  // Pratinjau nomor surat otomatis (readonly). Nomor final tetap dibuat
  // ulang oleh database saat simpan, jadi pratinjau ini hanya tampilan.
  useEffect(() => {
    let aktif = true
    pratinjauNomorSurat(activeTypeQuery, dynamicFormData.tanggal).then((hasil) => {
      if (!aktif) return
      if (hasil.ok && hasil.nomor) {
        setErrorNomor('')
        setDynamicFormData((prev) => ({ ...prev, nomor: hasil.nomor ?? '' }))
      } else {
        setErrorNomor(hasil.error ?? 'Gagal membuat pratinjau nomor surat.')
      }
    })
    return () => {
      aktif = false
    }
  }, [activeTypeQuery, dynamicFormData.tanggal, previewNonce])

  const handleReset = () => {
    if (timerCariPenduduk.current) clearTimeout(timerCariPenduduk.current)
    urutanCariPenduduk.current++
    setDynamicFormData({})
    setErrorNomor('')
    setPilihanPenduduk(null)
    setPreviewNonce((n) => n + 1)
  }

  const pilihPenduduk = (warga: PendudukCocok) => {
    const fields = currentConfig?.fields ?? []
    setDynamicFormData((prev) => ({ ...prev, ...isianDariPenduduk(fields, warga) }))
    setPilihanPenduduk(null)
  }

  // Handler SIMPAN: nomor surat & penyimpanan diurus server action + fungsi
  // database (transaksi + FOR UPDATE), bukan dihitung di browser.
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()

    if (!currentConfig) {
      toast('error', 'Jenis surat tidak dikenal')
      return
    }

    setIsSubmitting(true)
    setErrorNomor('')

    try {
      const header: Record<string, string | null> = {}
      const detail: Record<string, string | number | null> = {}

      for (const field of currentConfig.fields) {
        const raw = dynamicFormData[field.name]
        let value: string | number | null = raw && raw.length > 0 ? raw : null
        if (field.type === 'number' && value !== null) value = Number(value)

        if (field.table === 'header') header[field.name] = value as string | null
        else detail[field.name] = value
      }

      const hasil = await simpanRegistrasiSurat({
        code: currentConfig.code,
        header,
        detail,
      })

      if (!hasil.ok) {
        setErrorNomor(hasil.error)
        toast('error', 'Gagal menyimpan registrasi', hasil.error)
        setIsSubmitting(false)
        return
      }

      toast(
        'success',
        'Registrasi tersimpan',
        `Surat "${currentConfig.label}" berhasil didaftarkan dengan nomor ${hasil.nomor}.`
      )
      router.push('/modul-a/registrasi/data')
      router.refresh()
    } catch (err) {
      console.error(err)
      toast('error', 'Terjadi kesalahan sistem', 'Data belum tersimpan. Silakan coba lagi.')
    } finally {
      setIsSubmitting(false)
    }
  }

  const kelengkapan = periksaKelengkapan(currentConfig, dynamicFormData)

  return (
    <div className="space-y-6 p-6 bg-slate-50 min-h-screen max-w-5xl mx-auto">
      {/* Header Halaman & Switcher Jenis Surat */}
      <div className="flex flex-col gap-4 rounded-2xl border border-brand-900/20 bg-gradient-to-br from-brand-800 via-brand-700 to-slate-500 px-6 py-5 text-white shadow-md shadow-brand-900/10 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <Link
              href="/modul-a/registrasi/data"
              className="text-xs text-white/70 hover:text-white flex items-center gap-1 transition-colors"
            >
              <ArrowLeft className="w-3.5 h-3.5" /> Kembali ke Data Surat
            </Link>
          </div>
          <h1 className="text-xl font-bold tracking-tight text-white sm:text-2xl">
            Formulir Registrasi: {currentConfig?.label || activeTypeQuery.toUpperCase()}
          </h1>
          <p className="text-sm text-white/70 mt-0.5">
            Isi formulir pelayanan di bawah ini sesuai dokumen pemohon.
          </p>
        </div>

        {/* Dropdown Pemilihan Jenis Surat */}
        <div className="flex items-center gap-2 bg-white border border-slate-200 p-2 rounded-lg shadow-sm">
          <FileText className="w-4 h-4 text-blue-600 ml-1" />
          <select
            value={activeTypeQuery}
            onChange={(e) => {
              const newType = e.target.value
              if (timerCariPenduduk.current) clearTimeout(timerCariPenduduk.current)
              urutanCariPenduduk.current++
              setSelectedType(newType)
              setDynamicFormData({})
              setPilihanPenduduk(null)
              setErrorNomor('')
              router.push(`/modul-a/registrasi/baru?type=${newType}`)
            }}
            className="bg-transparent text-xs font-semibold text-slate-800 focus:outline-none cursor-pointer pr-2"
          >
            {skMenu.map((item) => {
              if (item.kind === 'single') {
                return (
                  <option key={item.code} value={item.code}>
                    {item.label}
                  </option>
                )
              }
              return item.options.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {item.label} - {opt.label}
                </option>
              ))
            })}
          </select>
        </div>
      </div>

      {/* Form Isian Utama */}
      <form onSubmit={handleSubmit}>
        <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
            <h3 className="font-bold text-slate-900 text-base">
              Detail Isian Surat ({currentConfig?.label || activeTypeQuery})
            </h3>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-semibold ${
                  kelengkapan.status === 'lengkap'
                    ? 'border-blue-200 bg-blue-50 text-blue-700'
                    : 'border-amber-200 bg-amber-50 text-amber-700'
                }`}
              >
                Status: {kelengkapan.status === 'lengkap' ? 'Lengkap' : 'Belum Lengkap'}
              </span>
              <span className="text-xs font-mono bg-blue-50 text-blue-700 font-semibold px-2.5 py-1 rounded-full border border-blue-100">
                {currentConfig?.fields?.length || 0} Kolom Isian
              </span>
            </div>
          </div>

          {kelengkapan.kurang.length > 0 && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              Kolom belum diisi:{' '}
              <strong>{kelengkapan.kurang.map((f) => f.label).join(', ')}</strong>. Status
              otomatis menjadi Lengkap bila semua kolom terisi.
            </p>
          )}

          {currentConfig?.fields && currentConfig.fields.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {currentConfig.fields.map((field) => (
                <div
                  key={field.name}
                  className={field.type === 'textarea' ? 'sm:col-span-2' : ''}
                >
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    {field.label}{' '}
                    {field.required && <span className="text-red-500">*</span>}
                  </label>

                  {field.type === 'textarea' ? (
                    <textarea
                      rows={3}
                      value={dynamicFormData[field.name] || ''}
                      onChange={(e) => handleDynamicChange(field.name, e.target.value)}
                      placeholder={field.placeholder ?? `Masukkan ${field.label.toLowerCase()}...`}
                      required={field.required}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                    />
                  ) : field.type === 'select' ? (
                    <select
                      value={dynamicFormData[field.name] || ''}
                      onChange={(e) => handleDynamicChange(field.name, e.target.value)}
                      required={field.required}
                      className="w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600"
                    >
                      <option value="">-- Pilih {field.label} --</option>
                      {field.options?.map((opt) => (
                        <option key={opt.value} value={opt.value}>
                          {opt.label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id={`field-${field.name}`}
                      aria-invalid={field.name === 'nomor' && !!errorNomor}
                      type={field.type || 'text'}
                      value={dynamicFormData[field.name] || ''}
                      onChange={(e) => handleDynamicChange(field.name, e.target.value)}
                      placeholder={
                        field.name === 'nomor'
                          ? 'Nomor dibuat otomatis oleh sistem'
                          : field.auto === 'hari'
                            ? 'Terisi otomatis dari tanggal'
                            : field.placeholder ?? `Masukkan ${field.label.toLowerCase()}...`
                      }
                      required={field.name === 'nomor' ? false : field.required}
                      readOnly={field.auto === 'hari' || field.name === 'nomor'}
                      className={
                        field.auto === 'hari' || field.name === 'nomor'
                          ? 'w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-lg font-mono text-sm text-slate-700 cursor-not-allowed focus:outline-none'
                          : 'w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600'
                      }
                    />
                  )}

                  {field.name === 'nomor' && errorNomor && (
                    <p role="alert" className="mt-1.5 text-xs font-medium text-red-600">
                      {errorNomor}
                    </p>
                  )}

                  {pilihanPenduduk?.field === field.name && (
                    <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs">
                      <p className="mb-1.5 font-semibold text-amber-800">
                        Ada {pilihanPenduduk.daftar.length} warga dengan nama sama. Pilih yang sesuai:
                      </p>
                      <div className="flex flex-col gap-1">
                        {pilihanPenduduk.daftar.map((w) => (
                          <button
                            key={w.nik}
                            type="button"
                            onClick={() => pilihPenduduk(w)}
                            className="rounded-md border border-amber-300 bg-white px-2.5 py-1.5 text-left text-slate-700 hover:border-amber-500 hover:bg-amber-100"
                          >
                            <span className="font-semibold">{w.nama}</span>
                            <span className="mx-1.5 text-slate-400">•</span>
                            <span className="font-mono">NIK {w.nik}</span>
                            {w.alamat && (
                              <span className="ml-1.5 text-slate-500">
                                ({alamatLengkap(w.alamat, w.rt, w.rw)})
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <div className="p-6 bg-slate-50 rounded-lg text-xs text-slate-500 text-center">
              Jenis surat ini menggunakan kolom data standar registrasi desa.
            </div>
          )}

          {/* Tombol Form: Reset, Simpan, Cetak Surat */}
          <div className="pt-5 border-t border-slate-100 flex flex-wrap justify-end gap-3">
            <Link
              href="/modul-a/registrasi/data"
              className="px-4 py-2.5 border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-lg text-sm font-semibold transition-colors"
            >
              Batal
            </Link>
            <button
              type="button"
              onClick={handleReset}
              disabled={isSubmitting}
              className="px-4 py-2.5 border border-slate-200 hover:bg-slate-100 text-slate-700 rounded-lg text-sm font-semibold flex items-center gap-2 transition-colors disabled:opacity-50"
            >
              <RotateCcw className="w-4 h-4" /> Reset
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-6 py-2.5 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white rounded-lg text-sm font-semibold flex items-center gap-2 shadow-sm transition-colors"
            >
              <Save className="w-4 h-4" />
              {isSubmitting ? 'Menyimpan...' : 'Simpan'}
            </button>
          </div>
        </div>
      </form>
    </div>
  )
}