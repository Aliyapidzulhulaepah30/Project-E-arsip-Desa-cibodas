// Import master data penduduk dari file Excel (.xlsx) atau CSV.
// Berjalan di browser: membaca isi file, lalu mengembalikan baris siap simpan.

export type PendudukInput = {
  nik: string
  nama: string
  no_kk: string | null
  tempat_lahir: string | null
  tanggal_lahir: string | null
  jenis_kelamin: string | null
  agama: string | null
  status_perkawinan: string | null
  pekerjaan: string | null
  kewarganegaraan: string | null
  alamat: string | null
  rt: string | null
  rw: string | null
  hubungan_keluarga: string | null
}

export const KOLOM_TEMPLATE = [
  'NIK',
  'Nama',
  'No KK',
  'Tempat Lahir',
  'Tanggal Lahir',
  'Jenis Kelamin',
  'Agama',
  'Status Perkawinan',
  'Pekerjaan',
  'Kewarganegaraan',
  'Alamat',
  'RT',
  'RW',
  'Hubungan Keluarga',
]

function normalKey(teks: string): string {
  return teks.toLowerCase().replace(/[^a-z0-9]/g, '')
}

const ALIAS: Record<string, keyof PendudukInput> = {
  nik: 'nik',
  nomorindukkependudukan: 'nik',
  nama: 'nama',
  namalengkap: 'nama',
  nokk: 'no_kk',
  kk: 'no_kk',
  nomorkk: 'no_kk',
  nomorkartukeluarga: 'no_kk',
  tempatlahir: 'tempat_lahir',
  tanggallahir: 'tanggal_lahir',
  tgllahir: 'tanggal_lahir',
  jeniskelamin: 'jenis_kelamin',
  jk: 'jenis_kelamin',
  lp: 'jenis_kelamin',
  agama: 'agama',
  statusperkawinan: 'status_perkawinan',
  status: 'status_perkawinan',
  pekerjaan: 'pekerjaan',
  kewarganegaraan: 'kewarganegaraan',
  wn: 'kewarganegaraan',
  alamat: 'alamat',
  alamatlengkap: 'alamat',
  rt: 'rt',
  rw: 'rw',
  hubungankeluarga: 'hubungan_keluarga',
  hubungan: 'hubungan_keluarga',
}

/** "1945-08-17" / "17-08-1945" / "17/08/1945" / serial Excel -> "YYYY-MM-DD". */
export function normalTanggal(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null
  const teks = String(raw).trim()
  if (!teks) return null

  const iso = /^(\d{4})-(\d{2})-(\d{2})/.exec(teks)
  if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`

  const dmy = /^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/.exec(teks)
  if (dmy) {
    const d = dmy[1].padStart(2, '0')
    const m = dmy[2].padStart(2, '0')
    return `${dmy[3]}-${m}-${d}`
  }

  // Serial tanggal Excel (hari sejak 1899-12-30)
  if (/^\d+(\.\d+)?$/.test(teks)) {
    const serial = Number(teks)
    if (serial > 1 && serial < 60000) {
      const ms = Math.round((serial - 25569) * 86400 * 1000)
      const tgl = new Date(ms)
      if (!Number.isNaN(tgl.getTime())) {
        const y = tgl.getUTCFullYear()
        const m = String(tgl.getUTCMonth() + 1).padStart(2, '0')
        const d = String(tgl.getUTCDate()).padStart(2, '0')
        return `${y}-${m}-${d}`
      }
    }
  }
  return null
}

function normalKelamin(raw: string | null): string | null {
  if (!raw) return null
  const t = raw.trim().toLowerCase()
  if (!t) return null
  if (t === 'l' || t.startsWith('laki') || t === 'pria') return 'Laki-laki'
  if (t === 'p' || t.startsWith('perempuan') || t === 'wanita') return 'Perempuan'
  return raw.trim()
}

function teksAtauNull(raw: unknown): string | null {
  if (raw === null || raw === undefined) return null
  const t = String(raw).trim()
  return t === '' ? null : t
}

/** Ubah matriks (baris pertama = judul kolom) menjadi data penduduk siap simpan. */
export function matriksKePenduduk(matriks: string[][]): {
  data: PendudukInput[]
  dilewati: number
} {
  if (matriks.length === 0) return { data: [], dilewati: 0 }

  const header = matriks[0].map((h) => ALIAS[normalKey(h)] ?? null)
  const data: PendudukInput[] = []
  let dilewati = 0

  for (let i = 1; i < matriks.length; i++) {
    const baris = matriks[i]
    if (!baris || baris.every((sel) => String(sel ?? '').trim() === '')) continue

    const objek: Record<string, unknown> = {}
    header.forEach((kunci, j) => {
      if (kunci) objek[kunci] = baris[j]
    })

    const nik = teksAtauNull(objek.nik)?.replace(/\s+/g, '') ?? null
    const nama = teksAtauNull(objek.nama)
    if (!nik || !nama) {
      dilewati++
      continue
    }

    data.push({
      nik,
      nama,
      no_kk: teksAtauNull(objek.no_kk)?.replace(/\s+/g, '') ?? null,
      tempat_lahir: teksAtauNull(objek.tempat_lahir),
      tanggal_lahir: normalTanggal(objek.tanggal_lahir),
      jenis_kelamin: normalKelamin(teksAtauNull(objek.jenis_kelamin)),
      agama: teksAtauNull(objek.agama),
      status_perkawinan: teksAtauNull(objek.status_perkawinan),
      pekerjaan: teksAtauNull(objek.pekerjaan),
      kewarganegaraan: teksAtauNull(objek.kewarganegaraan),
      alamat: teksAtauNull(objek.alamat),
      rt: teksAtauNull(objek.rt),
      rw: teksAtauNull(objek.rw),
      hubungan_keluarga: teksAtauNull(objek.hubungan_keluarga),
    })
  }

  return { data, dilewati }
}

// --- Pembaca CSV -------------------------------------------------------------

function parseCsv(teks: string): string[][] {
  const bersih = teks.replace(/^\uFEFF/, '')
  const barisPertama = bersih.split(/\r?\n/)[0] ?? ''
  const pemisah = (barisPertama.match(/;/g)?.length ?? 0) > (barisPertama.match(/,/g)?.length ?? 0) ? ';' : ','

  const hasil: string[][] = []
  let baris: string[] = []
  let sel = ''
  let dalamKutip = false

  for (let i = 0; i < bersih.length; i++) {
    const c = bersih[i]
    if (dalamKutip) {
      if (c === '"') {
        if (bersih[i + 1] === '"') {
          sel += '"'
          i++
        } else {
          dalamKutip = false
        }
      } else {
        sel += c
      }
    } else if (c === '"') {
      dalamKutip = true
    } else if (c === pemisah) {
      baris.push(sel)
      sel = ''
    } else if (c === '\n') {
      baris.push(sel)
      sel = ''
      hasil.push(baris)
      baris = []
    } else if (c !== '\r') {
      sel += c
    }
  }
  if (sel !== '' || baris.length > 0) {
    baris.push(sel)
    hasil.push(baris)
  }
  return hasil
}

// --- Pembaca XLSX (ZIP + XML, tanpa pustaka tambahan) ------------------------

function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
  const ds = new DecompressionStream('deflate-raw')
  const stream = new Blob([data.slice()]).stream().pipeThrough(ds)
  return new Response(stream)
    .arrayBuffer()
    .then((buf) => new Uint8Array(buf))
}

async function bacaZip(berkas: Uint8Array): Promise<Map<string, Uint8Array>> {
  const view = new DataView(berkas.buffer, berkas.byteOffset, berkas.byteLength)
  const hasil = new Map<string, Uint8Array>()

  // Cari End of Central Directory (0x06054b50) dari belakang
  let eocd = -1
  for (let i = berkas.length - 22; i >= Math.max(0, berkas.length - 66000); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i
      break
    }
  }
  if (eocd < 0) throw new Error('File Excel tidak valid (ZIP rusak).')

  const jumlah = view.getUint16(eocd + 10, true)
  let offset = view.getUint32(eocd + 16, true)
  const decoder = new TextDecoder('utf-8')

  for (let i = 0; i < jumlah; i++) {
    if (view.getUint32(offset, true) !== 0x02014b50) break
    const metode = view.getUint16(offset + 10, true)
    const ukuranKompres = view.getUint32(offset + 20, true)
    const panjNama = view.getUint16(offset + 28, true)
    const panjExtra = view.getUint16(offset + 30, true)
    const panjKomentar = view.getUint16(offset + 32, true)
    const lokal = view.getUint32(offset + 42, true)
    const nama = decoder.decode(berkas.subarray(offset + 46, offset + 46 + panjNama))
    offset += 46 + panjNama + panjExtra + panjKomentar

    if (!nama.endsWith('.xml') && !nama.endsWith('.rels')) continue
    if (view.getUint32(lokal, true) !== 0x04034b50) continue
    const lNama = view.getUint16(lokal + 26, true)
    const lExtra = view.getUint16(lokal + 28, true)
    const mulai = lokal + 30 + lNama + lExtra
    const data = berkas.subarray(mulai, mulai + ukuranKompres)

    if (metode === 0) {
      hasil.set(nama, data)
    } else if (metode === 8) {
      hasil.set(nama, await inflateRaw(data))
    }
  }
  return hasil
}

function kolomKeIndeks(ref: string): number {
  const huruf = /^([A-Z]+)/i.exec(ref)?.[1]?.toUpperCase() ?? 'A'
  let n = 0
  for (const c of huruf) n = n * 26 + (c.charCodeAt(0) - 64)
  return n - 1
}

async function parseXlsx(berkas: Uint8Array): Promise<string[][]> {
  const zip = await bacaZip(berkas)
  const decoder = new TextDecoder('utf-8')
  const parser = new DOMParser()

  const shared: string[] = []
  const sharedXml = zip.get('xl/sharedStrings.xml')
  if (sharedXml) {
    const doc = parser.parseFromString(decoder.decode(sharedXml), 'application/xml')
    doc.querySelectorAll('si').forEach((si) => {
      const teks = Array.from(si.querySelectorAll('t'))
        .map((t) => t.textContent ?? '')
        .join('')
      shared.push(teks)
    })
  }

  // Cari lembar pertama lewat workbook rels, fallback ke sheet1.xml
  let sheetPath = 'xl/worksheets/sheet1.xml'
  const workbookXml = zip.get('xl/workbook.xml')
  const relsXml = zip.get('xl/_rels/workbook.xml.rels')
  if (workbookXml && relsXml) {
    const wb = parser.parseFromString(decoder.decode(workbookXml), 'application/xml')
    const rels = parser.parseFromString(decoder.decode(relsXml), 'application/xml')
    const sheet = wb.querySelector('sheet')
    const rid = sheet?.getAttribute('r:id') ?? sheet?.getAttributeNS(
      'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
      'id'
    )
    if (rid) {
      const rel = Array.from(rels.querySelectorAll('Relationship')).find(
        (r) => r.getAttribute('Id') === rid
      )
      const target = rel?.getAttribute('Target') ?? ''
      if (target) {
        sheetPath = target.startsWith('/')
          ? target.slice(1)
          : target.startsWith('xl/')
            ? target
            : `xl/${target}`
      }
    }
  }

  const sheetXml = zip.get(sheetPath)
  if (!sheetXml) throw new Error('Lembar Excel pertama tidak ditemukan.')

  const doc = parser.parseFromString(decoder.decode(sheetXml), 'application/xml')
  const matriks: string[][] = []

  doc.querySelectorAll('row').forEach((row) => {
    const baris: string[] = []
    row.querySelectorAll('c').forEach((cell) => {
      const ref = cell.getAttribute('r') ?? ''
      const indeks = kolomKeIndeks(ref)
      const tipe = cell.getAttribute('t')
      let nilai = ''
      if (tipe === 's') {
        const idx = Number(cell.querySelector('v')?.textContent ?? '-1')
        nilai = shared[idx] ?? ''
      } else if (tipe === 'inlineStr') {
        nilai = Array.from(cell.querySelectorAll('t'))
          .map((t) => t.textContent ?? '')
          .join('')
      } else {
        nilai = cell.querySelector('v')?.textContent ?? ''
      }
      while (baris.length <= indeks) baris.push('')
      baris[indeks] = nilai
    })
    matriks.push(baris)
  })

  return matriks
}

/** Baca file .xlsx atau .csv menjadi matriks teks. */
export async function bacaFilePenduduk(file: File): Promise<string[][]> {
  const nama = file.name.toLowerCase()
  if (nama.endsWith('.csv') || nama.endsWith('.txt')) {
    return parseCsv(await file.text())
  }
  if (nama.endsWith('.xlsx')) {
    const buf = new Uint8Array(await file.arrayBuffer())
    return parseXlsx(buf)
  }
  throw new Error('Format file harus .xlsx atau .csv.')
}

/** Contoh isi file CSV untuk diunduh pengguna. */
export function templateCsv(): string {
  const contoh = {
    NIK: '3205000000000001',
    Nama: 'Contoh Warga',
    'No KK': '3205000000000000',
    'Tempat Lahir': 'Bandung',
    'Tanggal Lahir': '01-01-1990',
    'Jenis Kelamin': 'Laki-laki',
    Agama: 'Islam',
    'Status Perkawinan': 'Kawin',
    Pekerjaan: 'Petani',
    Kewarganegaraan: 'Indonesia',
    Alamat: 'Kp. Cibodas',
    RT: '01',
    RW: '02',
    'Hubungan Keluarga': 'Kepala Keluarga',
  }
  const baris = [
    KOLOM_TEMPLATE.join(','),
    KOLOM_TEMPLATE.map((k) => `"${String(contoh[k as keyof typeof contoh] ?? '').replace(/"/g, '""')}"`).join(','),
  ]
  return baris.join('\r\n')
}
