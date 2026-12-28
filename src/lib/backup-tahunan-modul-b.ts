import type { createClient } from '@/utils/supabase/server'
import { buatWorkbook, type Baris, type Lembar } from './xlsx'
import { alirZip, pecahNama, type EntriZip } from './zip-util'

type KlienSupabase = Awaited<ReturnType<typeof createClient>>

type ResponsBaris<T> = {
  data: T[] | null
  error: { message: string } | null
}

const UKURAN_HALAMAN = 1000
const BUCKET_ARSIP = 'arsip-dokumen'

export type BarisSurat = {
  id: string
  nomor_register: string | null
  nomor: string | null
  tanggal: string | null
  status: string | null
  lokasi_id: string | null
  file_url: string | null
  created_at: string | null
  document_types?: { name?: string | null } | { name?: string | null }[] | null
}

export type BarisBerkas = {
  id: string
  document_id: string
  storage_path: string
  file_name: string
  mime_type: string | null
  size_bytes: number | null
  is_primary: boolean | null
  created_at: string | null
}

export type BarisLog = {
  id: string
  document_id: string
  action: string | null
  description: string | null
  created_at: string | null
}

export type RingkasanTahunan = {
  tahun: number
  jumlahSurat: number
  jumlahBerkas: number
  totalUkuran: number
}

export type DataTahun = RingkasanTahunan & {
  surat: BarisSurat[]
  berkas: BarisBerkas[]
  log: BarisLog[]
  kodeLokasi: Map<string, string>
}

// PostgREST membatasi jumlah baris per permintaan; ambil bertahap.
async function ambilSemuaBaris<T>(
  ambil: (mulai: number, akhir: number) => PromiseLike<ResponsBaris<T>>
): Promise<T[]> {
  const hasil: T[] = []
  let mulai = 0

  for (;;) {
    const { data, error } = await ambil(mulai, mulai + UKURAN_HALAMAN - 1)
    if (error) throw new Error(error.message)

    const baris = data ?? []
    for (const item of baris) hasil.push(item)

    if (baris.length < UKURAN_HALAMAN) break
    mulai += UKURAN_HALAMAN
  }

  return hasil
}

function tahunDariTanggal(nilai: string | null | undefined): number | null {
  if (!nilai) return null
  const cocok = /^(\d{4})/.exec(String(nilai).trim())
  if (!cocok) return null
  const tahun = Number(cocok[1])
  return Number.isInteger(tahun) && tahun >= 1900 && tahun <= 2999 ? tahun : null
}

/**
 * Tahun arsip sebuah surat diambil dari tanggal surat; bila tanggal kosong,
 * dari tanggal pencatatan.
 */
export function tahunSurat(baris: {
  tanggal?: string | null
  created_at?: string | null
}): number {
  return (
    tahunDariTanggal(baris.tanggal) ??
    tahunDariTanggal(baris.created_at) ??
    new Date().getFullYear()
  )
}

export function formatUkuran(byte: number): string {
  if (byte >= 1024 * 1024 * 1024) return `${(byte / (1024 * 1024 * 1024)).toFixed(2)} GB`
  if (byte >= 1024 * 1024) return `${(byte / (1024 * 1024)).toFixed(1)} MB`
  if (byte >= 1024) return `${Math.ceil(byte / 1024)} KB`
  return `${byte} B`
}

function angkaUkuran(nilai: number | null | undefined): number {
  return typeof nilai === 'number' && Number.isFinite(nilai) && nilai > 0 ? nilai : 0
}

function formatTanggal(nilai: string | null | undefined): string {
  if (!nilai) return '-'
  const cocok = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(nilai).trim())
  if (!cocok) return String(nilai)
  const tanggal = new Date(Number(cocok[1]), Number(cocok[2]) - 1, Number(cocok[3]))
  if (Number.isNaN(tanggal.getTime())) return String(nilai)
  return tanggal.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
}

function formatWaktu(nilai: string | null | undefined): string {
  if (!nilai) return '-'
  const waktu = new Date(nilai)
  if (Number.isNaN(waktu.getTime())) return String(nilai)
  const tanggal = waktu.toLocaleDateString('id-ID', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  })
  const jam = waktu.toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })
  return `${tanggal} pukul ${jam}`
}

const LABEL_STATUS: Record<string, string> = {
  tersedia: 'Tersedia',
  dipinjam: 'Dipinjam',
  hilang: 'Hilang',
}

const LABEL_AKSI: Record<string, string> = {
  tambah: 'Daftar surat',
  ubah: 'Ubah data',
  arsip: 'Arsipkan',
  pindah: 'Pindah sekat',
  pinjam: 'Pinjam',
  kembali: 'Kembali',
}

const LABEL_JENIS_BERKAS: Record<string, string> = {
  'application/pdf': 'PDF',
  'image/jpeg': 'JPG',
  'image/png': 'PNG',
}

function labelStatus(status: string | null): string {
  if (!status) return '-'
  return LABEL_STATUS[status] ?? status
}

function labelJenisBerkas(mime: string | null): string {
  if (!mime) return '-'
  const bersih = mime.toLowerCase()
  return LABEL_JENIS_BERKAS[bersih] ?? bersih
}

function labelAksi(aksi: string | null): string {
  if (!aksi) return '-'
  return LABEL_AKSI[aksi] ?? aksi
}

// Nama bagian folder/berkas yang aman untuk Windows dan ZIP.
function bagianNamaAman(teks: string, cadangan: string): string {
  const bersih = teks
    .replace(/[\u0000-\u001F\u007F]/g, '')
    .replace(/[\\/:*?"<>|]+/g, '-')
    .replace(/-{2,}/g, '-')
    .trim()
    .replace(/^[-. ]+/, '')
    .replace(/[-. ]+$/, '')
    .slice(0, 80)
  return bersih || cadangan
}

function namaUnik(nama: string, terpakai: Set<string>): string {
  const kunci = nama.toLowerCase()
  if (!terpakai.has(kunci)) {
    terpakai.add(kunci)
    return nama
  }

  const garis = nama.lastIndexOf('/')
  const folder = garis >= 0 ? nama.slice(0, garis + 1) : ''
  const { dasar, ekstensi } = pecahNama(nama.slice(garis + 1))
  for (let nomor = 2; ; nomor++) {
    const calon = `${folder}${dasar} (${nomor})${ekstensi}`
    const kunciCalon = calon.toLowerCase()
    if (!terpakai.has(kunciCalon)) {
      terpakai.add(kunciCalon)
      return calon
    }
  }
}

function namaJenisSurat(surat: BarisSurat): string {
  const relasi = surat.document_types
  const nama = Array.isArray(relasi) ? relasi[0]?.name : relasi?.name
  return nama ? String(nama) : '-'
}

function labelSurat(surat: BarisSurat): string {
  return (
    String(surat.nomor_register ?? '').trim() ||
    String(surat.nomor ?? '').trim() ||
    surat.id
  )
}

/** Ringkasan per tahun untuk halaman backup: jumlah surat, berkas, ukuran. */
export async function ambilRingkasanTahunan(
  supabase: KlienSupabase
): Promise<RingkasanTahunan[]> {
  const [dokumen, berkas] = await Promise.all([
    ambilSemuaBaris<{ id: string; tanggal: string | null; created_at: string | null }>(
      (mulai, akhir) =>
        supabase
          .from('documents')
          .select('id, tanggal, created_at')
          .order('id', { ascending: true })
          .range(mulai, akhir)
    ),
    ambilSemuaBaris<{ document_id: string; size_bytes: number | null }>((mulai, akhir) =>
      supabase
        .from('document_files')
        .select('document_id, size_bytes')
        .order('id', { ascending: true })
        .range(mulai, akhir)
    ),
  ])

  const peta = new Map<number, RingkasanTahunan>()
  const tahunDokumen = new Map<string, number>()

  for (const surat of dokumen) {
    const tahun = tahunSurat(surat)
    tahunDokumen.set(surat.id, tahun)
    const isi =
      peta.get(tahun) ?? { tahun, jumlahSurat: 0, jumlahBerkas: 0, totalUkuran: 0 }
    isi.jumlahSurat += 1
    peta.set(tahun, isi)
  }

  for (const item of berkas) {
    const tahun = tahunDokumen.get(item.document_id)
    if (tahun === undefined) continue
    const isi = peta.get(tahun)
    if (!isi) continue
    isi.jumlahBerkas += 1
    isi.totalUkuran += angkaUkuran(item.size_bytes)
  }

  return [...peta.values()].sort((a, b) => b.tahun - a.tahun)
}

/**
 * Data surat + berkas satu tahun, tanpa riwayat. Dipakai aksi hapus berkas
 * tahun agar tidak perlu memuat log.
 */
export async function daftarBerkasTahun(
  supabase: KlienSupabase,
  tahun: number
): Promise<{ surat: BarisSurat[]; berkas: BarisBerkas[]; totalUkuran: number }> {
  const dokumen = await ambilSemuaBaris<BarisSurat>((mulai, akhir) =>
    supabase
      .from('documents')
      .select(
        'id, nomor_register, nomor, tanggal, status, lokasi_id, file_url, created_at, document_types(name)'
      )
      .order('id', { ascending: true })
      .range(mulai, akhir)
  )

  const surat = dokumen.filter((item) => tahunSurat(item) === tahun)
  if (surat.length === 0) return { surat: [], berkas: [], totalUkuran: 0 }

  const idSurat = new Set(surat.map((item) => item.id))
  const semuaBerkas = await ambilSemuaBaris<BarisBerkas>((mulai, akhir) =>
    supabase
      .from('document_files')
      .select(
        'id, document_id, storage_path, file_name, mime_type, size_bytes, is_primary, created_at'
      )
      .order('id', { ascending: true })
      .range(mulai, akhir)
  )

  const berkas = semuaBerkas.filter((item) => idSurat.has(item.document_id))
  const totalUkuran = berkas.reduce((jumlah, item) => jumlah + angkaUkuran(item.size_bytes), 0)

  return { surat, berkas, totalUkuran }
}

/** Data lengkap satu tahun untuk isi backup (surat, berkas, riwayat). */
export async function ambilDataTahun(
  supabase: KlienSupabase,
  tahun: number
): Promise<DataTahun> {
  const { surat, berkas, totalUkuran } = await daftarBerkasTahun(supabase, tahun)

  let log: BarisLog[] = []
  const kodeLokasi = new Map<string, string>()

  if (surat.length > 0) {
    const idSurat = new Set(surat.map((item) => item.id))

    const [semuaLog, lokasi] = await Promise.all([
      ambilSemuaBaris<BarisLog>((mulai, akhir) =>
        supabase
          .from('document_logs')
          .select('id, document_id, action, description, created_at')
          .order('created_at', { ascending: true })
          .order('id', { ascending: true })
          .range(mulai, akhir)
      ),
      ambilSemuaBaris<{ id: string; kode: string }>((mulai, akhir) =>
        supabase
          .from('locations')
          .select('id, kode')
          .order('kode', { ascending: true })
          .range(mulai, akhir)
      ),
    ])

    log = semuaLog.filter((item) => idSurat.has(item.document_id))
    for (const item of lokasi) kodeLokasi.set(item.id, item.kode)
  }

  // Surat tanpa tanggal ditaruh di akhir daftar.
  const kunciTanggal = (surat: BarisSurat) => String(surat.tanggal ?? '9999-99-99')
  const urutTanggal = (a: BarisSurat, b: BarisSurat) =>
    kunciTanggal(a).localeCompare(kunciTanggal(b)) ||
    labelSurat(a).localeCompare(labelSurat(b))

  surat.sort(urutTanggal)

  return {
    tahun,
    jumlahSurat: surat.length,
    jumlahBerkas: berkas.length,
    totalUkuran,
    surat,
    berkas,
    log,
    kodeLokasi,
  }
}

function teksPanduan(data: DataTahun, email: string | null): string {
  const waktu = new Date()
  const baris = [
    `BACKUP ARSIP TAHUN ${data.tahun}`,
    '='.repeat(20 + String(data.tahun).length),
    `Dibuat pada   : ${formatWaktu(waktu.toISOString())}`,
    `Dibuat oleh   : ${email ?? '-'}`,
    `Jumlah surat  : ${data.jumlahSurat}`,
    `Jumlah berkas : ${data.jumlahBerkas} (${formatUkuran(data.totalUkuran)})`,
    '',
    'ISI FILE ZIP INI',
    `1. PANDUAN.txt                      : penjelasan singkat ini.`,
    `2. Data Surat Tahun ${data.tahun}.xlsx : daftar surat, berkas, dan riwayat tahun ${data.tahun}.`,
    '   Buka dengan Excel untuk membaca atau mencetaknya.',
    ...(data.jumlahBerkas > 0
      ? [
          `3. folder berkas                    : semua berkas PDF, JPG, dan PNG surat tahun ${data.tahun},`,
          '   disusun per nomor surat.',
        ]
      : [
          `3. folder berkas                    : belum ada berkas yang diunggah untuk tahun ${data.tahun}.`,
        ]),
    '',
    'CARA MENYIMPAN',
    '- Simpan file ZIP ini di dua tempat aman, misalnya komputer dan flashdisk.',
    '- Buka file ZIP dan pastikan isinya lengkap sebelum menghapus apa pun dari aplikasi.',
    '- Jangan bagikan file ini ke orang lain karena berisi data surat dan berkas asli.',
    '',
    'MENGOSONGKAN PENYIMPANAN',
    `- Setelah file ZIP ini aman, kembali ke halaman Backup di aplikasi.`,
    `- Klik "Hapus Berkas ${data.tahun}". Semua berkas PDF/JPG surat tahun ${data.tahun} akan`,
    '  dihapus dari penyimpanan aplikasi. Data surat dan riwayat tetap ada di aplikasi.',
    '- Jangan hapus berkas sebelum file ZIP ini tersimpan dan bisa dibuka dengan benar.',
    '',
    'Catatan: data pendaftaran pemohon di Modul A tidak ikut di dalam backup ini.',
    '',
  ]
  return `${baris.join('\r\n')}\r\n`
}

function lembarDataTahun(data: DataTahun, email: string | null): Lembar[] {
  const labelPerSurat = new Map<string, string>()
  for (const surat of data.surat) labelPerSurat.set(surat.id, labelSurat(surat))

  const berkasUtama = new Map<string, string>()
  for (const berkas of data.berkas) {
    if (berkas.is_primary && !berkasUtama.has(berkas.document_id)) {
      berkasUtama.set(berkas.document_id, berkas.file_name)
    }
  }

  const ringkasan: Baris[] = [
    { Keterangan: 'Tahun arsip', Nilai: data.tahun },
    { Keterangan: 'Dibuat pada', Nilai: formatWaktu(new Date().toISOString()) },
    { Keterangan: 'Dibuat oleh', Nilai: email ?? '-' },
    { Keterangan: 'Jumlah surat', Nilai: data.jumlahSurat },
    { Keterangan: 'Jumlah berkas', Nilai: data.jumlahBerkas },
    { Keterangan: 'Total ukuran berkas', Nilai: formatUkuran(data.totalUkuran) },
    {
      Keterangan: 'Catatan',
      Nilai:
        'Berkas asli ada di folder berkas/ dalam file ZIP ini. Data pendaftaran pemohon di Modul A tidak ikut.',
    },
  ]

  const barisSurat: Baris[] = data.surat.map((surat, i) => ({
    No: i + 1,
    'Nomor Register': surat.nomor_register || '-',
    'Nomor Surat': surat.nomor || '-',
    Tanggal: formatTanggal(surat.tanggal),
    'Jenis Surat': namaJenisSurat(surat),
    Status: labelStatus(surat.status),
    Sekat: (surat.lokasi_id && data.kodeLokasi.get(surat.lokasi_id)) || '-',
    'Berkas Utama': berkasUtama.get(surat.id) || '-',
  }))

  const berkasUrut = [...data.berkas].sort(
    (a, b) =>
      (labelPerSurat.get(a.document_id) ?? '').localeCompare(
        labelPerSurat.get(b.document_id) ?? ''
      ) ||
      a.file_name.localeCompare(b.file_name) ||
      a.id.localeCompare(b.id)
  )

  const barisBerkas: Baris[] = berkasUrut.map((berkas, i) => ({
    No: i + 1,
    'Nomor Register': labelPerSurat.get(berkas.document_id) ?? '-',
    'Nama Berkas': berkas.file_name || '-',
    Ukuran: formatUkuran(angkaUkuran(berkas.size_bytes)),
    'Jenis Berkas': labelJenisBerkas(berkas.mime_type),
    'Berkas Utama': berkas.is_primary ? 'Ya' : 'Tidak',
    'Tanggal Unggah': formatTanggal(berkas.created_at),
  }))

  const barisRiwayat: Baris[] = data.log.map((log, i) => ({
    No: i + 1,
    'Nomor Register': labelPerSurat.get(log.document_id) ?? '-',
    Aktivitas: labelAksi(log.action),
    Keterangan: log.description || '-',
    Waktu: formatWaktu(log.created_at),
  }))

  return [
    { nama: 'Ringkasan', kolom: ['Keterangan', 'Nilai'], baris: ringkasan },
    {
      nama: 'Daftar Surat',
      kolom: [
        'No',
        'Nomor Register',
        'Nomor Surat',
        'Tanggal',
        'Jenis Surat',
        'Status',
        'Sekat',
        'Berkas Utama',
      ],
      baris: barisSurat,
    },
    {
      nama: 'Daftar Berkas',
      kolom: [
        'No',
        'Nomor Register',
        'Nama Berkas',
        'Ukuran',
        'Jenis Berkas',
        'Berkas Utama',
        'Tanggal Unggah',
      ],
      baris: barisBerkas,
    },
    {
      nama: 'Riwayat Aktivitas',
      kolom: ['No', 'Nomor Register', 'Aktivitas', 'Keterangan', 'Waktu'],
      baris: barisRiwayat,
    },
  ]
}

/**
 * Susun ZIP backup satu tahun: panduan, daftar data Excel, dan semua berkas
 * asli surat tahun itu (disusun per nomor surat). Isi dialirkan bertahap per
 * berkas agar server tidak menampung seluruh backup di memori. Mengembalikan
 * null bila tahun tersebut belum punya surat.
 */
export async function buatZipBackupTahun(
  supabase: KlienSupabase,
  tahun: number,
  email: string | null
): Promise<ReadableStream<Uint8Array> | null> {
  const data = await ambilDataTahun(supabase, tahun)
  if (data.jumlahSurat === 0) return null

  const waktu = new Date()
  const terpakai = new Set<string>()
  const entri: EntriZip[] = []

  const panduan = teksPanduan(data, email)
  entri.push({
    nama: namaUnik('PANDUAN.txt', terpakai),
    muat: () => new TextEncoder().encode(panduan),
  })

  const lembar = lembarDataTahun(data, email)
  entri.push({
    nama: namaUnik(`Data Surat Tahun ${tahun}.xlsx`, terpakai),
    muat: () => buatWorkbook(lembar, waktu),
  })

  const labelPerSurat = new Map<string, string>()
  for (const surat of data.surat) {
    labelPerSurat.set(surat.id, bagianNamaAman(labelSurat(surat), 'tanpa-nomor-surat'))
  }

  const berkasUrut = [...data.berkas].sort(
    (a, b) =>
      (labelPerSurat.get(a.document_id) ?? '').localeCompare(
        labelPerSurat.get(b.document_id) ?? ''
      ) ||
      a.file_name.localeCompare(b.file_name) ||
      a.id.localeCompare(b.id)
  )

  for (const berkas of berkasUrut) {
    if (!berkas.storage_path) continue

    const folder = labelPerSurat.get(berkas.document_id) ?? 'tanpa-nomor-surat'
    const namaAsli =
      bagianNamaAman(berkas.file_name, '') ||
      bagianNamaAman(berkas.storage_path.split('/').pop() ?? 'berkas', 'berkas')
    const nama = namaUnik(`berkas/${folder}/${namaAsli}`, terpakai)

    const path = berkas.storage_path
    entri.push({
      nama,
      muat: async () => {
        const { data: isi, error } = await supabase.storage.from(BUCKET_ARSIP).download(path)
        if (error || !isi) {
          throw new Error(
            `Gagal mengunduh berkas ${path}: ${error?.message ?? 'data kosong'}`
          )
        }
        return new Uint8Array(await isi.arrayBuffer())
      },
    })
  }

  return alirZip(entri, waktu)
}
