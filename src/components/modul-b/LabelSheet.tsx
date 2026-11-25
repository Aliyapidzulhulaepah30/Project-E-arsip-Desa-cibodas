import BarcodeSvg from './BarcodeSvg'
import { NAMA_BULAN } from '@/lib/lokasi'
import type { JenisMap, Lokasi } from '@/types/database'

const LABEL_JENIS: Record<JenisMap, string> = {
  masuk: 'Surat Masuk',
  keluar: 'Surat Keluar',
}

export type LabelSekat = Pick<Lokasi, 'kode' | 'jenis_map' | 'tahun' | 'bulan'>

/**
 * Satu lembar label A4 berisi sekat-sekat terpilih. Setiap label: judul kecil
 * "Surat Masuk · 2026", nama bulan besar, barcode, dan kode di bawahnya.
 * Tata letak bawaan 3 kolom × 8 baris (≈ 63 × 33 mm per label, muat satu A4); `break-inside-avoid`
 * mencegah satu label terpotong antar halaman saat dicetak.
 */
export default function LabelSheet({
  lokasi,
  kolom = 3,
}: {
  lokasi: LabelSekat[]
  kolom?: 2 | 3
}) {
  return (
    <div
      className={`grid gap-x-[3mm] gap-y-[2mm] ${
        kolom === 2 ? 'grid-cols-2' : 'grid-cols-3'
      }`}
    >
      {lokasi.map((sekat) => (
        <div
          key={sekat.kode}
          className="break-inside-avoid flex h-[33mm] flex-col items-center justify-between rounded-md border border-slate-300 px-[3mm] py-[2mm] text-center"
        >
          <p className="text-[7pt] font-semibold uppercase tracking-wider text-slate-500">
            {LABEL_JENIS[sekat.jenis_map]} · {sekat.tahun}
          </p>
          <p className="text-[12pt] font-bold uppercase leading-tight text-slate-900">
            {NAMA_BULAN[sekat.bulan - 1] ?? `Bulan ${sekat.bulan}`}
          </p>
          <div className="w-full">
            <BarcodeSvg value={sekat.kode} height={40} showText={false} />
          </div>
          <p className="font-mono text-[9pt] font-bold tracking-wide text-slate-900">
            {sekat.kode}
          </p>
        </div>
      ))}
    </div>
  )
}
