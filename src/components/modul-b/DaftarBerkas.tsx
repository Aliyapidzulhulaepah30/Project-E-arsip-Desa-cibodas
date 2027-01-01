'use client'

import { useEffect, useState, useTransition } from 'react'
import {
  AlertCircle,
  Download,
  ExternalLink,
  Eye,
  FileCheck,
  FileText,
  ImageIcon,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react'
import { dapatkanUrlAksesBerkas, hapusBerkas } from '@/app/modul-b/arsip/actions'

export type ItemBerkasDokumen = {
  id: string
  document_id: string
  storage_path: string
  file_name: string
  mime_type: string | null
  size_bytes: number | null
  is_primary: boolean
  uploaded_by: string | null
  penunggah: string
  created_at: string
  urlLihat: string | null
  urlUnduh: string | null
}

function formatUkuranBerkas(byte: number | null | undefined): string {
  if (byte === null || byte === undefined || isNaN(byte)) return '-'
  if (byte >= 1024 * 1024) {
    return `${(byte / (1024 * 1024)).toFixed(1)} MB`
  }
  if (byte >= 1024) {
    return `${Math.ceil(byte / 1024)} KB`
  }
  return `${byte} B`
}

function formatTanggalWaktu(iso: string | null | undefined): string {
  if (!iso) return '-'
  const d = new Date(iso)
  if (isNaN(d.getTime())) return '-'
  return d.toLocaleDateString('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  })
}

function isPdf(mime: string | null, name: string): boolean {
  if (mime?.toLowerCase() === 'application/pdf') return true
  return name.toLowerCase().endsWith('.pdf')
}

export default function DaftarBerkas({
  items,
  isAdmin = false,
  onDihapus,
}: {
  items: ItemBerkasDokumen[]
  isAdmin?: boolean
  onDihapus?: () => void
}) {
  const [berkasAktif, setBerkasAktif] = useState<ItemBerkasDokumen | null>(null)
  const [urlLihatAktif, setUrlLihatAktif] = useState<string | null>(null)
  const [urlUnduhAktif, setUrlUnduhAktif] = useState<string | null>(null)
  const [memuatUrl, mulaiMuatUrl] = useTransition()
  const [pesanGalat, setPesanGalat] = useState<string | null>(null)
  const [konfirmasiHapus, setKonfirmasiHapus] = useState<string | null>(null)
  const [sedangMenghapus, mulaiHapus] = useTransition()
  const [pesanHapus, setPesanHapus] = useState<{ ok: boolean; pesan: string } | null>(null)
  const [alasanHapus, setAlasanHapus] = useState('')

  // Tangani keyboard Escape untuk menutup modal pratinjau
  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.key === 'Escape' && berkasAktif) {
        tutupModal()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [berkasAktif])

  function bukaModal(item: ItemBerkasDokumen) {
    setBerkasAktif(item)
    setUrlLihatAktif(item.urlLihat)
    setUrlUnduhAktif(item.urlUnduh)
    setPesanGalat(null)

    // Jika URL belum ada, minta signed URL baru ke server
    if (!item.urlLihat) {
      segarTautan(item.id)
    }
  }

  function tutupModal() {
    setBerkasAktif(null)
    setUrlLihatAktif(null)
    setUrlUnduhAktif(null)
    setPesanGalat(null)
  }

  function segarTautan(fileId: string) {
    setPesanGalat(null)
    mulaiMuatUrl(async () => {
      try {
        const hasil = await dapatkanUrlAksesBerkas(fileId)
        if (!hasil.ok) {
          setPesanGalat(hasil.pesan || 'Gagal memuat tautan berkas.')
          return
        }
        setUrlLihatAktif(hasil.urlLihat ?? null)
        setUrlUnduhAktif(hasil.urlUnduh ?? null)
      } catch (err) {
        console.error('Gagal menyegarkan tautan berkas:', err)
        setPesanGalat('Gagal menghubungi server untuk memuat tautan berkas.')
      }
    })
  }

  function konfirmasiHapusBerkas(fileId: string) {
    setPesanHapus(null)
    setAlasanHapus('')
    setKonfirmasiHapus(fileId)
  }

  function batalHapus() {
    setKonfirmasiHapus(null)
    setPesanHapus(null)
    setAlasanHapus('')
  }

  function lakukanHapus(fileId: string) {
    if (alasanHapus.trim().length < 5) {
      setPesanHapus({ ok: false, pesan: 'Alasan penghapusan wajib diisi (minimal 5 karakter).' })
      return
    }
    mulaiHapus(async () => {
      try {
        const hasil = await hapusBerkas(fileId, alasanHapus)
        setPesanHapus(hasil)
        if (hasil.ok) {
          setKonfirmasiHapus(null)
          onDihapus?.()
        }
      } catch (err) {
        console.error('Gagal menghapus berkas:', err)
        setPesanHapus({ ok: false, pesan: 'Gagal menghubungi server. Coba lagi.' })
      }
    })
  }

  if (items.length === 0) {
    return (
      <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-6 text-center">
        <FileText className="mx-auto h-8 w-8 text-slate-400" />
        <p className="mt-2 text-xs font-semibold text-slate-700">
          Belum ada berkas digital
        </p>
        <p className="mt-0.5 text-[11px] text-slate-500">
          Unggah hasil scan surat (PDF, JPG, atau PNG) melalui formulir di bawah.
        </p>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-100 bg-slate-50/80 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <tr>
              <th scope="col" className="px-4 py-3">Berkas</th>
              <th scope="col" className="px-4 py-3">Ukuran</th>
              <th scope="col" className="px-4 py-3">Tanggal Unggah</th>
              <th scope="col" className="px-4 py-3">Penunggah</th>
              <th scope="col" className="px-4 py-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 text-slate-700">
            {items.map((item) => {
              const fileIsPdf = isPdf(item.mime_type, item.file_name)

              return (
                <tr key={item.id} className="hover:bg-slate-50/60 transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2.5">
                      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-600">
                        {fileIsPdf ? (
                          <FileText className="h-4 w-4 text-emerald-600" />
                        ) : (
                          <ImageIcon className="h-4 w-4 text-blue-600" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className="font-medium text-slate-900 truncate max-w-[200px] sm:max-w-xs block"
                            title={item.file_name}
                          >
                            {item.file_name}
                          </span>
                          {item.is_primary && (
                            <span className="inline-flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 text-[10px] font-semibold text-emerald-700 border border-emerald-200">
                              <FileCheck className="h-3 w-3" /> Utama
                            </span>
                          )}
                        </div>
                        <span className="text-[11px] text-slate-400">
                          {fileIsPdf ? 'Dokumen PDF' : 'Gambar'}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-slate-600 font-mono text-[11px]">
                    {formatUkuranBerkas(item.size_bytes)}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                    {formatTanggalWaktu(item.created_at)}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-slate-600">
                    {item.penunggah}
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap text-right">
                    <div className="inline-flex items-center gap-1.5 justify-end">
                      <button
                        type="button"
                        onClick={() => bukaModal(item)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 hover:text-emerald-700 text-xs font-medium shadow-xs transition-colors"
                        title="Lihat Pratinjau Berkas"
                      >
                        <Eye className="h-3.5 w-3.5 text-emerald-600" />
                        <span>Lihat</span>
                      </button>

                      {item.urlUnduh ? (
                        <a
                          href={item.urlUnduh}
                          download={item.file_name}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 hover:text-emerald-700 text-xs font-medium shadow-xs transition-colors"
                          title="Unduh Berkas"
                        >
                          <Download className="h-3.5 w-3.5 text-slate-500" />
                          <span>Unduh</span>
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            bukaModal(item)
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium shadow-xs transition-colors"
                          title="Unduh Berkas"
                        >
                          <Download className="h-3.5 w-3.5 text-slate-500" />
                          <span>Unduh</span>
                        </button>
                      )}

                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => konfirmasiHapusBerkas(item.id)}
                          disabled={sedangMenghapus}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-red-200 bg-white hover:bg-red-50 text-red-600 hover:text-red-700 text-xs font-medium shadow-xs transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                          title="Hapus Berkas"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Hapus</span>
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>

      {/* Modal Pratinjau Berkas */}
      {berkasAktif && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="judul-modal-berkas"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150"
          onClick={(e) => {
            if (e.target === e.currentTarget) tutupModal()
          }}
        >
          <div className="flex flex-col w-full max-w-4xl max-h-[90vh] bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden">
            {/* Header Modal */}
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 bg-slate-50/80">
              <div className="flex items-center gap-2.5 min-w-0 pr-3">
                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-white border border-slate-200 text-slate-600">
                  {isPdf(berkasAktif.mime_type, berkasAktif.file_name) ? (
                    <FileText className="h-4 w-4 text-emerald-600" />
                  ) : (
                    <ImageIcon className="h-4 w-4 text-blue-600" />
                  )}
                </div>
                <div className="min-w-0">
                  <h3
                    id="judul-modal-berkas"
                    className="text-xs sm:text-sm font-bold text-slate-900 truncate"
                    title={berkasAktif.file_name}
                  >
                    {berkasAktif.file_name}
                  </h3>
                  <p className="text-[11px] text-slate-500">
                    {formatUkuranBerkas(berkasAktif.size_bytes)} · Diunggah oleh{' '}
                    {berkasAktif.penunggah} · {formatTanggalWaktu(berkasAktif.created_at)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                {urlLihatAktif && (
                  <a
                    href={urlLihatAktif}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 hover:text-emerald-700 text-xs font-semibold transition-colors"
                    title="Buka berkas di tab baru"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span className="hidden sm:inline">Tab Baru</span>
                  </a>
                )}

                {urlUnduhAktif && (
                  <a
                    href={urlUnduhAktif}
                    download={berkasAktif.file_name}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold shadow-xs transition-colors"
                    title="Unduh berkas ke perangkat"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Unduh</span>
                  </a>
                )}

                <button
                  type="button"
                  onClick={tutupModal}
                  className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700 transition-colors ml-1"
                  aria-label="Tutup jendela pratinjau"
                >
                  <X className="h-5 w-5" />
                </button>
              </div>
            </div>

            {/* Isi Pratinjau */}
            <div className="flex-1 overflow-auto p-4 bg-slate-100/70 flex flex-col items-center justify-center min-h-[300px]">
              {memuatUrl ? (
                <div className="flex flex-col items-center gap-2 p-8 text-slate-500">
                  <RefreshCw className="h-6 w-6 animate-spin text-emerald-600" />
                  <p className="text-xs font-medium">Menyiapkan tautan berkas...</p>
                </div>
              ) : pesanGalat ? (
                <div className="flex flex-col items-center gap-3 p-6 text-center max-w-md bg-white rounded-xl border border-red-200 text-red-700">
                  <p className="text-xs font-semibold">{pesanGalat}</p>
                  <button
                    type="button"
                    onClick={() => segarTautan(berkasAktif.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-semibold hover:bg-red-700 transition-colors"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Coba Lagi</span>
                  </button>
                </div>
              ) : urlLihatAktif ? (
                isPdf(berkasAktif.mime_type, berkasAktif.file_name) ? (
                  <div className="w-full flex flex-col items-center">
                    <iframe
                      src={urlLihatAktif}
                      className="w-full h-[65vh] rounded-lg border border-slate-200 bg-white shadow-xs"
                      title={`Pratinjau ${berkasAktif.file_name}`}
                    />
                    <p className="mt-2 text-[11px] text-slate-500 text-center">
                      Pratinjau PDF di atas bergantung pada dukungan peramban Anda. Bila
                      tampilan kosong, klik tombol <strong>Tab Baru</strong> atau{' '}
                      <strong>Unduh</strong> di atas.
                    </p>
                  </div>
                ) : (
                  <div className="flex items-center justify-center max-h-[70vh] p-2 bg-white rounded-lg border border-slate-200 shadow-xs">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={urlLihatAktif}
                      alt={berkasAktif.file_name}
                      className="max-h-[65vh] max-w-full object-contain rounded"
                    />
                  </div>
                )
              ) : (
                <div className="flex flex-col items-center gap-2 text-slate-500">
                  <p className="text-xs">Tautan berkas belum siap.</p>
                  <button
                    type="button"
                    onClick={() => segarTautan(berkasAktif.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition-colors"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Muat Tautan</span>
                  </button>
                </div>
              )}
            </div>

            {/* Footer Modal */}
            <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3 bg-white text-[11px] text-slate-500">
              <span>
                Tautan pratinjau berlaku selama 10 menit (signed URL privat).
              </span>
              <button
                type="button"
                onClick={tutupModal}
                className="px-3 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 font-medium transition-colors"
              >
                Tutup
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Dialog Konfirmasi Hapus */}
      {konfirmasiHapus && (() => {
        const berkas = items.find((i) => i.id === konfirmasiHapus)
        if (!berkas) return null

        return (
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="judul-modal-hapus"
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs animate-in fade-in duration-150"
            onClick={(e) => {
              if (e.target === e.currentTarget && !sedangMenghapus) batalHapus()
            }}
          >
            <div className="w-full max-w-sm bg-white rounded-xl shadow-2xl border border-slate-200 overflow-hidden">
              <div className="px-5 pt-5 pb-3">
                <div className="flex items-center gap-3 mb-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100">
                    <Trash2 className="h-5 w-5 text-red-600" />
                  </div>
                  <div>
                    <h3 id="judul-modal-hapus" className="text-sm font-bold text-slate-900">
                      Hapus berkas?
                    </h3>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      Tindakan ini tidak bisa dibatalkan.
                    </p>
                  </div>
                </div>

                <p className="text-xs text-slate-700 leading-relaxed">
                  Berkas <strong className="font-semibold">{berkas.file_name}</strong> akan
                  dihapus dari penyimpanan secara permanen.
                  {berkas.is_primary && (
                    <span className="block mt-1 text-amber-700 font-medium">
                      Ini adalah berkas utama. Berkas lain (bila ada) akan dijadikan berkas
                      utama secara otomatis.
                    </span>
                  )}
                </p>

                <div className="mt-3">
                  <label htmlFor="alasan-hapus-berkas" className="mb-1 block text-[11px] font-semibold text-slate-700">
                    Alasan penghapusan <span className="text-red-600">*</span>
                  </label>
                  <textarea
                    id="alasan-hapus-berkas"
                    value={alasanHapus}
                    onChange={(e) => setAlasanHapus(e.target.value)}
                    rows={3}
                    disabled={sedangMenghapus}
                    placeholder="Contoh: berkas salah unggah atau duplikat"
                    className="w-full resize-none rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-800 placeholder:text-slate-400 focus:border-red-400 focus:outline-none focus:ring-2 focus:ring-red-100 disabled:opacity-60"
                  />
                  <p className="mt-1 text-[10px] text-slate-400">
                    Wajib diisi, minimal 5 karakter. Nama akun Anda dan alasan akan tercatat di log hapus.
                  </p>
                </div>

                {pesanHapus && !pesanHapus.ok && (
                  <div className="mt-3 flex items-start gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[11px] text-red-700">
                    <AlertCircle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                    <span>{pesanHapus.pesan}</span>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-slate-100 px-5 py-3 bg-slate-50/80">
                <button
                  type="button"
                  onClick={batalHapus}
                  disabled={sedangMenghapus}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-slate-700 text-xs font-medium transition-colors disabled:opacity-50"
                >
                  Batal
                </button>
                <button
                  type="button"
                  onClick={() => lakukanHapus(berkas.id)}
                  disabled={sedangMenghapus || alasanHapus.trim().length < 5}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-xs font-semibold shadow-xs transition-colors disabled:opacity-70 disabled:cursor-not-allowed"
                >
                  {sedangMenghapus ? (
                    <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Trash2 className="h-3.5 w-3.5" />
                  )}
                  {sedangMenghapus ? 'Menghapus...' : 'Ya, hapus'}
                </button>
              </div>
            </div>
          </div>
        )
      })()}
    </div>
  )
}
