'use client'

import { useState, useEffect } from 'react'
import { useSearchParams, useRouter } from 'next/navigation'
import Link from 'next/link'
import { createClient } from '@/utils/supabase/client'
import { skMenu, skTypes, SkTypeConfig } from '@/lib/sk-types'
import { namaHari, jamSekarang } from '@/lib/tanggal-hari'
import { ArrowLeft, FileText, Save, RotateCcw } from 'lucide-react'
import { useFeedback } from '@/components/ui/Feedback'

// Penanganan penolakan nomor surat ganda (index unik documents_no_register_unik)
const JUDUL_NOMOR_GANDA = 'Nomor surat sudah digunakan'
const PESAN_NOMOR_GANDA =
  'Nomor surat ini sudah dipakai. Silakan gunakan nomor lain.'

function isNomorGanda(error: { code?: string; message?: string } | null) {
  return error?.code === '23505' && (error.message ?? '').includes('documents_no_register_unik')
}

// Gulir ke kolom No. Surat lalu letakkan kursor di sana
function arahkanKeNomor() {
  const el = document.getElementById('field-nomor')
  el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
  el?.focus({ preventScroll: true })
}

export default function RegistrasiBaruPage() {
  const router = useRouter()
  const { toast } = useFeedback()
  const searchParams = useSearchParams()
  const selectedTypeParam = searchParams.get('type') || 'reg_keterangan'

  const [selectedType, setSelectedType] = useState(selectedTypeParam)
  const [dynamicFormData, setDynamicFormData] = useState<Record<string, string>>({})
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorNomor, setErrorNomor] = useState('')

  // Nilai aktif yang diutamakan langsung dari URL query agar selalu sinkron
  const activeTypeQuery = searchParams.get('type') || selectedType

  // Konfigurasi field dinamis dari skTypes
  const currentConfig: SkTypeConfig | undefined = skTypes.find(
    (item) => item.code.toLowerCase() === activeTypeQuery.toLowerCase()
  )

  const handleDynamicChange = (fieldName: string, value: string) => {
    if (fieldName === 'nomor') setErrorNomor('')
    setDynamicFormData((prev) => {
      const next = { ...prev, [fieldName]: value }
      // Isian otomatis: hari lahir dihitung dari tanggal lahir, pukul diisi jam sekarang bila kosong
      if (fieldName === 'tanggal_lahir') {
        if (currentConfig?.fields.some((f) => f.auto === 'hari')) {
          next.hari_lahir = namaHari(value)
        }
        if (currentConfig?.fields.some((f) => f.auto === 'pukul') && !next.pukul_lahir) {
          next.pukul_lahir = jamSekarang()
        }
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

  const handleReset = () => {
    setDynamicFormData({})
    setErrorNomor('')
  }

  // Handler SIMPAN ke skema asli: tabel induk `documents` + tabel detail jenis surat
  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()

    if (!currentConfig) {
      toast('error', 'Jenis surat tidak dikenal')
      return
    }

    setIsSubmitting(true)
    setErrorNomor('')

    try {
      const supabase = createClient()

      // 1. Cek User Login
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        toast('error', 'Sesi berakhir', 'Silakan login kembali.')
        setIsSubmitting(false)
        return
      }

      // 2. Cari baris master document_types yang kodenya sama dengan jenis terpilih
      const { data: jenis, error: jenisErr } = await supabase
        .from('document_types')
        .select('id, code, name')
        .eq('code', currentConfig.code)
        .maybeSingle()

      if (jenisErr || !jenis) {
        toast('error', 'Jenis surat tidak ditemukan', `Kode "${currentConfig.code}" belum ada di master document_types.`)
        setIsSubmitting(false)
        return
      }

      // 3. Pisahkan isian menjadi kolom header `documents` dan kolom tabel detail
      const header: Record<string, string | null> = {}
      const detail: Record<string, string | number | null> = {}

      for (const field of currentConfig.fields) {
        const raw = dynamicFormData[field.name]
        let value: string | number | null = raw && raw.length > 0 ? raw : null
        if (field.type === 'number' && value !== null) value = Number(value)

        if (field.table === 'header') header[field.name] = value as string | null
        else detail[field.name] = value
      }

      // Hanya ada satu nomor di formulir: No. Surat. Nilai yang sama ikut
      // ditulis ke kolom warisan `nomor_register` agar Modul B (QR/barcode,
      // pencarian scan) tetap bekerja.
      header.nomor_register = header.nomor ?? null

      // 4. Simpan dokumen induk.
      //    Hanya memakai kolom yang benar-benar ada di tabel `documents`:
      //    nomor (disinkron ke nomor_register), tanggal, document_type_id,
      //    registration_status, created_by. Nama/NIK pemohon dibaca dari
      //    tabel detail saat ditampilkan.
      const { data: doc, error: regError } = await supabase
        .from('documents')
        .insert({
          ...header,
          document_type_id: jenis.id,
          registration_status: 'belum_lengkap',
          created_by: user.id,
        })
        .select('id')
        .single()

      if (regError || !doc) {
        console.error('Gagal menyimpan dokumen:', regError)
        if (isNomorGanda(regError)) {
          setErrorNomor(PESAN_NOMOR_GANDA)
          toast('error', JUDUL_NOMOR_GANDA, PESAN_NOMOR_GANDA)
          arahkanKeNomor()
        } else {
          toast('error', 'Gagal menyimpan registrasi', 'Periksa kembali isian, lalu coba lagi.')
        }
        setIsSubmitting(false)
        return
      }

      // 5. Simpan baris tabel detail sesuai jenis surat
      const { error: detailError } = await supabase
        .from(currentConfig.detailTable)
        .insert({ ...detail, document_id: doc.id })

      if (detailError) {
        // Batalkan dokumen induk supaya tidak ada data menggantung
        await supabase.from('documents').delete().eq('id', doc.id)
        toast('error', 'Gagal menyimpan rincian surat', detailError.message)
        setIsSubmitting(false)
        return
      }

      await supabase.from('document_logs').insert({
        document_id: doc.id,
        action: 'tambah',
        description: `${user.email ?? 'Staf'} mendaftarkan surat baru (${jenis.name})`,
        performed_by: user.id,
      })

      toast('success', 'Registrasi tersimpan', `Surat "${jenis.name}" berhasil didaftarkan.`)
      router.push('/modul-a/registrasi/data')
      router.refresh()
    } catch (err) {
      console.error(err)
      toast('error', 'Terjadi kesalahan sistem', 'Data belum tersimpan. Silakan coba lagi.')
    } finally {
      setIsSubmitting(false)
    }
  }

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
              setSelectedType(newType)
              setDynamicFormData({})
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
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <h3 className="font-bold text-slate-900 text-base">
              Detail Isian Surat ({currentConfig?.label || activeTypeQuery})
            </h3>
            <span className="text-xs font-mono bg-blue-50 text-blue-700 font-semibold px-2.5 py-1 rounded-full border border-blue-100">
              {currentConfig?.fields?.length || 0} Kolom Isian
            </span>
          </div>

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
                      placeholder={`Masukkan ${field.label.toLowerCase()}...`}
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
                        field.auto === 'hari'
                          ? 'Terisi otomatis dari tanggal lahir'
                          : `Masukkan ${field.label.toLowerCase()}...`
                      }
                      required={field.required}
                      readOnly={field.auto === 'hari'}
                      className={
                        field.auto === 'hari'
                          ? 'w-full px-3 py-2 bg-slate-100 border border-slate-200 rounded-lg text-sm text-slate-600 cursor-not-allowed focus:outline-none'
                          : field.name === 'nomor' && errorNomor
                            ? 'w-full px-3 py-2 bg-red-50 border border-red-500 rounded-lg text-sm text-slate-800 focus:outline-none focus:ring-2 focus:ring-red-500'
                            : 'w-full px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-sm text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600'
                      }
                    />
                  )}

                  {field.name === 'nomor' && errorNomor && (
                    <p role="alert" className="mt-1.5 text-xs font-medium text-red-600">
                      {errorNomor}
                    </p>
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