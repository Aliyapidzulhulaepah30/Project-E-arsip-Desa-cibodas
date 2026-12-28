// Konfigurasi 14 jenis surat FISIK sesuai skema asli di Supabase
// (tabel `documents` sebagai induk + 14 tabel detail, dikelola oleh
// tim Modul B). Struktur field di sini HARUS sinkron dengan kolom
// asli tiap tabel detail.
//
// Asumsi: document_types.code sama persis dengan nama tabel detail
// (mis. code='sk_na_laki' untuk tabel sk_na_laki). Kalau ternyata
// beda, registrasi akan gagal dengan pesan "jenis surat tidak
// ditemukan" — tinggal sesuaikan nilai `code` di bawah.

export type FieldConfig = {
  name: string
  label: string
  type: 'text' | 'textarea' | 'date' | 'time' | 'number' | 'select'
  table: 'header' | 'detail'
  required?: boolean
  options?: { value: string; label: string }[]
  /** Isi otomatis: 'hari' dari tanggal lahir, 'pukul' dari jam saat ini. */
  auto?: 'hari' | 'pukul'
}

export type SkTypeConfig = {
  code: string
  label: string
  detailTable: string
  fields: FieldConfig[]
  /** Nama kolom di tabel detail yang dipakai sebagai "Nama" untuk pencarian (kalau ada). */
  namaColumn?: string
  /** Nama kolom di tabel detail yang dipakai sebagai "NIK" untuk pencarian (kalau ada). */
  nikColumn?: string
}

function headerFields(): FieldConfig[] {
  return [
    { name: 'nomor', label: 'No. Surat', type: 'text', table: 'header', required: true },
    { name: 'tanggal', label: 'Tanggal', type: 'date', table: 'header', required: true },
  ]
}

export const skTypes: SkTypeConfig[] = [
  {
    code: 'reg_keterangan',
    label: 'Reg. Keterangan',
    detailTable: 'reg_keterangan',
    namaColumn: 'nama',
    nikColumn: 'nik',
    fields: [
      // No. Surat opsional khusus Reg. Keterangan: boleh kosong.
      { name: 'nomor', label: 'No. Surat', type: 'text', table: 'header' },
      { name: 'tanggal', label: 'Tanggal', type: 'date', table: 'header', required: true },
      { name: 'keterangan', label: 'Keterangan', type: 'textarea', table: 'detail' },
      { name: 'nama', label: 'Nama', type: 'text', table: 'detail', required: true },
      { name: 'tempat_lahir', label: 'Tempat Lahir', type: 'text', table: 'detail' },
      { name: 'tanggal_lahir', label: 'Tanggal Lahir', type: 'date', table: 'detail' },
      { name: 'nik', label: 'NIK', type: 'text', table: 'detail', required: true },
      { name: 'pekerjaan', label: 'Pekerjaan', type: 'text', table: 'detail' },
      { name: 'alamat', label: 'Alamat', type: 'textarea', table: 'detail', required: true },
      { name: 'keperluan', label: 'Keperluan', type: 'textarea', table: 'detail' },
    ],
  },
  {
    code: 'sk_serbaguna',
    label: 'SK Serba Guna',
    detailTable: 'sk_serbaguna',
    namaColumn: 'nama_pemohon',
    nikColumn: 'nik',
    fields: [
      ...headerFields(),
      { name: 'nama_pemohon', label: 'Nama Pemohon', type: 'text', table: 'detail', required: true },
      { name: 'nik', label: 'NIK', type: 'text', table: 'detail', required: true },
      { name: 'tempat_lahir', label: 'Tempat Lahir', type: 'text', table: 'detail' },
      { name: 'tanggal_lahir', label: 'Tanggal Lahir', type: 'date', table: 'detail' },
      {
        name: 'jenis_kelamin', label: 'Jenis Kelamin', type: 'select', table: 'detail', required: true,
        options: [{ value: 'Laki-laki', label: 'Laki-laki' }, { value: 'Perempuan', label: 'Perempuan' }],
      },
      {
        name: 'status_perkawinan', label: 'Status Perkawinan', type: 'select', table: 'detail', required: true,
        options: [
          { value: 'Kawin', label: 'Kawin' }, { value: 'Cerai Hidup', label: 'Cerai Hidup' },
          { value: 'Cerai Mati', label: 'Cerai Mati' }, { value: 'Belum Kawin', label: 'Belum Kawin' },
        ],
      },
      { name: 'pekerjaan', label: 'Pekerjaan', type: 'text', table: 'detail' },
      { name: 'alamat', label: 'Alamat', type: 'textarea', table: 'detail', required: true },
      { name: 'maksud_tujuan', label: 'Maksud/Tujuan', type: 'textarea', table: 'detail' },
    ],
  },
  {
    code: 'sk_usaha',
    label: 'SK Usaha',
    detailTable: 'sk_usaha',
    namaColumn: 'nama',
    nikColumn: 'nik',
    fields: [
      ...headerFields(),
      { name: 'nama', label: 'Nama', type: 'text', table: 'detail', required: true },
      { name: 'tempat_lahir', label: 'Tempat Lahir', type: 'text', table: 'detail' },
      { name: 'tanggal_lahir', label: 'Tanggal Lahir', type: 'date', table: 'detail' },
      { name: 'nik', label: 'NIK', type: 'text', table: 'detail', required: true },
      { name: 'usaha', label: 'Usaha', type: 'text', table: 'detail', required: true },
      { name: 'alamat', label: 'Alamat', type: 'textarea', table: 'detail', required: true },
      { name: 'keperluan', label: 'Keperluan', type: 'textarea', table: 'detail' },
    ],
  },
  {
    code: 'sk_ktm',
    label: 'SK KTM',
    detailTable: 'sk_ktm',
    namaColumn: 'nama',
    nikColumn: 'nik',
    fields: [
      ...headerFields(),
      { name: 'nama', label: 'Nama', type: 'text', table: 'detail', required: true },
      { name: 'tempat_lahir', label: 'Tempat Lahir', type: 'text', table: 'detail' },
      { name: 'tanggal_lahir', label: 'Tanggal Lahir', type: 'date', table: 'detail' },
      { name: 'pekerjaan', label: 'Pekerjaan', type: 'text', table: 'detail' },
      { name: 'alamat', label: 'Alamat', type: 'textarea', table: 'detail', required: true },
      { name: 'nik', label: 'NIK', type: 'text', table: 'detail', required: true },
      { name: 'no_kk', label: 'No. KK', type: 'text', table: 'detail', required: true },
      { name: 'keperluan', label: 'Keperluan', type: 'textarea', table: 'detail' },
      { name: 'desil', label: 'Desil', type: 'text', table: 'detail' },
    ],
  },
  {
    code: 'sk_na_laki',
    label: 'SK NA — Laki-laki',
    detailTable: 'sk_na_laki',
    namaColumn: 'nama',
    nikColumn: 'nik',
    fields: [
      ...headerFields(),
      { name: 'nama', label: 'Nama', type: 'text', table: 'detail', required: true },
      { name: 'nik', label: 'NIK', type: 'text', table: 'detail', required: true },
      { name: 'tempat_lahir', label: 'Tempat Lahir', type: 'text', table: 'detail' },
      { name: 'tanggal_lahir', label: 'Tanggal Lahir', type: 'date', table: 'detail' },
      { name: 'alamat', label: 'Alamat', type: 'textarea', table: 'detail', required: true },
      {
        name: 'status', label: 'Status', type: 'select', table: 'detail', required: true,
        options: [
          { value: 'Duda Cerai', label: 'Duda Cerai' }, { value: 'Duda Mati', label: 'Duda Mati' },
          { value: 'Jejaka', label: 'Jejaka' },
        ],
      },
      { name: 'pekerjaan', label: 'Pekerjaan', type: 'text', table: 'detail' },
    ],
  },
  {
    code: 'sk_na_perempuan',
    label: 'SK NA — Perempuan',
    detailTable: 'sk_na_perempuan',
    namaColumn: 'nama',
    nikColumn: 'nik',
    fields: [
      ...headerFields(),
      { name: 'nama', label: 'Nama', type: 'text', table: 'detail', required: true },
      { name: 'nik', label: 'NIK', type: 'text', table: 'detail', required: true },
      { name: 'tempat_lahir', label: 'Tempat Lahir', type: 'text', table: 'detail' },
      { name: 'tanggal_lahir', label: 'Tanggal Lahir', type: 'date', table: 'detail' },
      { name: 'nama_ayah', label: 'Nama Ayah', type: 'text', table: 'detail' },
      {
        name: 'status', label: 'Status', type: 'select', table: 'detail', required: true,
        options: [
          { value: 'Janda Cerai Hidup', label: 'Janda Cerai Hidup' },
          { value: 'Janda Cerai Mati', label: 'Janda Cerai Mati' },
          { value: 'Perawan', label: 'Perawan' },
        ],
      },
      { name: 'wali_nikah', label: 'Wali Nikah', type: 'text', table: 'detail' },
      { name: 'alamat', label: 'Alamat', type: 'textarea', table: 'detail', required: true },
      { name: 'tanggal_pernikahan', label: 'Tanggal Pernikahan', type: 'date', table: 'detail' },
      { name: 'keterangan', label: 'Keterangan', type: 'textarea', table: 'detail' },
    ],
  },
  {
    code: 'sk_pindah_datang',
    label: 'SK Pindah — Datang',
    detailTable: 'sk_pindah_datang',
    namaColumn: 'nama',
    nikColumn: 'nik',
    fields: [
      ...headerFields(),
      { name: 'nama', label: 'Nama', type: 'text', table: 'detail', required: true },
      { name: 'tempat_lahir', label: 'Tempat Lahir', type: 'text', table: 'detail' },
      { name: 'tanggal_lahir', label: 'Tanggal Lahir', type: 'date', table: 'detail' },
      { name: 'no_kk', label: 'No. KK', type: 'text', table: 'detail', required: true },
      { name: 'nik', label: 'NIK', type: 'text', table: 'detail', required: true },
      { name: 'pekerjaan', label: 'Pekerjaan', type: 'text', table: 'detail' },
      { name: 'alamat_asal', label: 'Alamat Asal', type: 'textarea', table: 'detail', required: true },
      { name: 'alamat_tujuan', label: 'Alamat Tujuan', type: 'textarea', table: 'detail', required: true },
      { name: 'alasan_pindah', label: 'Alasan Pindah', type: 'textarea', table: 'detail' },
      { name: 'pengikut', label: 'Pengikut', type: 'text', table: 'detail' },
    ],
  },
  {
    code: 'sk_pindah_keluar',
    label: 'SK Pindah — Keluar',
    detailTable: 'sk_pindah_keluar',
    namaColumn: 'nama',
    nikColumn: 'nik',
    fields: [
      ...headerFields(),
      { name: 'nama', label: 'Nama', type: 'text', table: 'detail', required: true },
      { name: 'tempat_lahir', label: 'Tempat Lahir', type: 'text', table: 'detail' },
      { name: 'tanggal_lahir', label: 'Tanggal Lahir', type: 'date', table: 'detail' },
      { name: 'no_kk', label: 'No. KK', type: 'text', table: 'detail', required: true },
      { name: 'nik', label: 'NIK', type: 'text', table: 'detail', required: true },
      { name: 'pekerjaan', label: 'Pekerjaan', type: 'text', table: 'detail' },
      { name: 'alamat_asal', label: 'Alamat Asal', type: 'textarea', table: 'detail', required: true },
      { name: 'alamat_tujuan', label: 'Alamat Tujuan', type: 'textarea', table: 'detail', required: true },
      { name: 'alasan_pindah', label: 'Alasan Pindah', type: 'textarea', table: 'detail' },
      { name: 'pengikut', label: 'Pengikut', type: 'text', table: 'detail' },
    ],
  },
  {
    code: 'izin_keramaian',
    label: 'Izin Keramaian',
    detailTable: 'izin_keramaian',
    namaColumn: 'nama',
    nikColumn: 'nik',
    fields: [
      ...headerFields(),
      { name: 'nama', label: 'Nama', type: 'text', table: 'detail', required: true },
      { name: 'nik', label: 'NIK', type: 'text', table: 'detail', required: true },
      { name: 'umur', label: 'Umur', type: 'number', table: 'detail' },
      { name: 'tanggal_lahir', label: 'Tanggal Lahir', type: 'date', table: 'detail' },
      { name: 'keperluan', label: 'Keperluan', type: 'textarea', table: 'detail' },
      { name: 'jenis_hiburan', label: 'Jenis Hiburan', type: 'text', table: 'detail', required: true },
      { name: 'pimpinan_hiburan', label: 'Pimpinan Hiburan', type: 'text', table: 'detail' },
      { name: 'jumlah_undangan', label: 'Jumlah Undangan', type: 'number', table: 'detail' },
      { name: 'alamat', label: 'Alamat', type: 'textarea', table: 'detail', required: true },
      { name: 'tanggal_kegiatan', label: 'Tanggal Kegiatan', type: 'date', table: 'detail', required: true },
    ],
  },
  {
    code: 'legalisir_umum',
    label: 'Legalisir Umum',
    detailTable: 'legalisir_umum',
    namaColumn: 'nama_pemohon',
    nikColumn: 'nik',
    fields: [
      ...headerFields(),
      { name: 'nama_pemohon', label: 'Nama Pemohon', type: 'text', table: 'detail', required: true },
      { name: 'nik', label: 'NIK', type: 'text', table: 'detail', required: true },
      { name: 'tempat_lahir', label: 'Tempat Lahir', type: 'text', table: 'detail' },
      { name: 'tanggal_lahir', label: 'Tanggal Lahir', type: 'date', table: 'detail' },
      { name: 'alamat', label: 'Alamat', type: 'textarea', table: 'detail', required: true },
      { name: 'dokumen_dilegalisir', label: 'Dokumen yang Dilegalisir', type: 'text', table: 'detail', required: true },
      { name: 'maksud_tujuan', label: 'Maksud/Tujuan', type: 'textarea', table: 'detail' },
      { name: 'keterangan', label: 'Keterangan', type: 'textarea', table: 'detail' },
    ],
  },
  {
    code: 'letter_c',
    label: 'Letter C',
    detailTable: 'letter_c',
    fields: [
      ...headerFields(),
      { name: 'letter_c', label: 'Letter C', type: 'text', table: 'detail', required: true },
      { name: 'persil', label: 'Persil', type: 'text', table: 'detail' },
      { name: 'dls_kelas', label: 'DLS / Kelas', type: 'text', table: 'detail' },
      { name: 'luas', label: 'Luas', type: 'number', table: 'detail' },
      { name: 'untuk_keperluan', label: 'Untuk Keperluan', type: 'textarea', table: 'detail' },
      { name: 'keterangan', label: 'Keterangan', type: 'textarea', table: 'detail' },
    ],
  },
  {
    code: 'reg_proposal',
    label: 'Reg. Proposal',
    detailTable: 'reg_proposal',
    namaColumn: 'nama_proyek_usulan',
    fields: [
      ...headerFields(),
      { name: 'nama_proyek_usulan', label: 'Nama Proyek/Usulan', type: 'text', table: 'detail', required: true },
      { name: 'volume_ukuran', label: 'Volume/Ukuran', type: 'text', table: 'detail' },
      { name: 'lokasi', label: 'Lokasi', type: 'text', table: 'detail' },
      {
        name: 'sifat', label: 'Sifat', type: 'select', table: 'detail',
        options: [{ value: 'Baru', label: 'Baru' }, { value: 'Rehab', label: 'Rehab' }, { value: 'Lanjutan', label: 'Lanjutan' }],
      },
      { name: 'susunan_pengurus_panitia', label: 'Susunan Pengurus/Panitia', type: 'textarea', table: 'detail' },
      { name: 'sumber_biaya', label: 'Sumber Biaya', type: 'text', table: 'detail' },
      { name: 'jumlah', label: 'Jumlah', type: 'number', table: 'detail' },
      { name: 'keterangan', label: 'Keterangan', type: 'textarea', table: 'detail' },
    ],
  },
  {
    code: 'sk_kelahiran',
    label: 'Surat Kelahiran',
    detailTable: 'sk_kelahiran',
    namaColumn: 'nama',
    nikColumn: 'nik',
    fields: [
      { name: 'nomor', label: 'No. Surat', type: 'text', table: 'header', required: true },
      { name: 'tanggal', label: 'Tanggal', type: 'date', table: 'header', required: true },
      { name: 'nama', label: 'Nama', type: 'text', table: 'detail', required: true },
      { name: 'nik', label: 'NIK', type: 'text', table: 'detail', required: true },
      { name: 'tempat_lahir', label: 'Tempat Lahir', type: 'text', table: 'detail' },
      { name: 'tanggal_lahir', label: 'Tanggal Lahir', type: 'date', table: 'detail' },
      { name: 'pukul_lahir', label: 'Pukul Lahir', type: 'time', table: 'detail', auto: 'pukul' },
      { name: 'hari_lahir', label: 'Hari Lahir', type: 'text', table: 'detail', auto: 'hari' },
      {
        name: 'jenis_kelamin', label: 'Jenis Kelamin', type: 'select', table: 'detail', required: true,
        options: [{ value: 'Laki-laki', label: 'Laki-laki' }, { value: 'Perempuan', label: 'Perempuan' }],
      },
      { name: 'anak_ke', label: 'Anak Ke-', type: 'number', table: 'detail' },
      { name: 'nama_ayah', label: 'Nama Ayah', type: 'text', table: 'detail' },
      { name: 'umur_ayah', label: 'Umur Ayah', type: 'number', table: 'detail' },
      { name: 'nama_ibu', label: 'Nama Ibu', type: 'text', table: 'detail' },
      { name: 'umur_ibu', label: 'Umur Ibu', type: 'number', table: 'detail' },
      { name: 'alamat_rt_rw', label: 'Alamat RT/RW', type: 'text', table: 'detail' },
    ],
  },
  {
    code: 'sk_kematian',
    label: 'Surat Kematian',
    detailTable: 'sk_kematian',
    namaColumn: 'nama_almarhum',
    nikColumn: 'nik',
    fields: [
      { name: 'nomor', label: 'No. Surat', type: 'text', table: 'header', required: true },
      { name: 'tanggal', label: 'Tanggal Pencatatan', type: 'date', table: 'header', required: true },
      { name: 'tanggal_kematian', label: 'Tanggal Kematian', type: 'date', table: 'detail' },
      { name: 'hari_kematian', label: 'Hari Kematian', type: 'text', table: 'detail' },
      { name: 'nama_almarhum', label: 'Nama yang Meninggal', type: 'text', table: 'detail', required: true },
      { name: 'nik', label: 'NIK', type: 'text', table: 'detail', required: true },
      { name: 'umur', label: 'Umur', type: 'number', table: 'detail' },
      {
        name: 'jenis_kelamin', label: 'Jenis Kelamin', type: 'select', table: 'detail', required: true,
        options: [{ value: 'Laki-laki', label: 'Laki-laki' }, { value: 'Perempuan', label: 'Perempuan' }],
      },
      { name: 'tempat_meninggal', label: 'Tempat Meninggal', type: 'text', table: 'detail' },
      { name: 'alamat', label: 'Alamat', type: 'textarea', table: 'detail' },
      { name: 'disebabkan', label: 'Disebabkan', type: 'textarea', table: 'detail' },
      { name: 'pelapor', label: 'Pelapor', type: 'text', table: 'detail' },
      { name: 'hubungan_keluarga', label: 'Hubungan Keluarga', type: 'text', table: 'detail' },
    ],
  },
]

export function getSkType(code: string): SkTypeConfig | undefined {
  return skTypes.find((t) => t.code === code)
}

// Menu untuk halaman "Registrasi Surat Baru": SK NA dan SK Pindah
// ditampilkan sebagai SATU jenis dengan pilihan varian, walau di
// baliknya menulis ke tabel fisik yang berbeda.
export type SkMenuOption =
  | { kind: 'single'; code: string; label: string }
  | {
      kind: 'group'
      key: string
      label: string
      variantLabel: string
      options: { value: string; label: string }[]
    }

export const skMenu: SkMenuOption[] = [
  { kind: 'single', code: 'reg_keterangan', label: 'Reg. Keterangan' },
  { kind: 'single', code: 'sk_serbaguna', label: 'SK Serba Guna' },
  { kind: 'single', code: 'sk_usaha', label: 'SK Usaha' },
  { kind: 'single', code: 'sk_ktm', label: 'SK KTM' },
  {
    kind: 'group', key: 'sk_na', label: 'SK NA (Nikah)', variantLabel: 'Jenis Kelamin',
    options: [{ value: 'sk_na_laki', label: 'Laki-laki' }, { value: 'sk_na_perempuan', label: 'Perempuan' }],
  },
  {
    kind: 'group', key: 'sk_pindah', label: 'SK Pindah', variantLabel: 'Arah Pindah',
    options: [{ value: 'sk_pindah_datang', label: 'Datang' }, { value: 'sk_pindah_keluar', label: 'Keluar' }],
  },
  { kind: 'single', code: 'izin_keramaian', label: 'Izin Keramaian' },
  { kind: 'single', code: 'legalisir_umum', label: 'Legalisir Umum' },
  { kind: 'single', code: 'letter_c', label: 'Letter C' },
  { kind: 'single', code: 'reg_proposal', label: 'Reg. Proposal' },
  { kind: 'single', code: 'sk_kelahiran', label: 'Surat Kelahiran' },
  { kind: 'single', code: 'sk_kematian', label: 'Surat Kematian' },
]

/**
 * Daftar embed PostgREST untuk mengambil nama & NIK pemohon dari 14 tabel
 * detail sekaligus (relasi documents -> <tabel detail> lewat document_id).
 * Dipakai halaman daftar & dashboard karena `documents` tidak punya kolom
 * nama_pemohon/nik_pemohon.
 */
export function detailEmbedSelect(codes?: string[]): string {
  const daftar = codes ? skTypes.filter((t) => codes.includes(t.code)) : skTypes
  return daftar
    .map((t) => {
      const kolom = ['document_id', t.namaColumn, t.nikColumn].filter(Boolean)
      return `${t.detailTable}(${kolom.join(',')})`
    })
    .join(',')
}

/** Ambil nama & NIK dari baris hasil embed `detailEmbedSelect()`. */
export function ambilPemohon(row: Record<string, unknown>): {
  nama: string | null
  nik: string | null
} {
  for (const t of skTypes) {
    const isi = row[t.detailTable]
    // PostgREST mengembalikan ARRAY untuk relasi one-to-many, tetapi OBJEK
    // tunggal bila `document_id` di tabel detail unik (one-to-one).
    // Keduanya harus ditangani, kalau tidak nama & NIK tampil "-".
    const d = (Array.isArray(isi) ? isi[0] : isi) as Record<string, unknown> | null | undefined
    if (d && typeof d === 'object') {
      const nama = t.namaColumn ? d[t.namaColumn] : null
      const nik = t.nikColumn ? d[t.nikColumn] : null
      return {
        nama: nama === undefined || nama === null ? null : String(nama),
        nik: nik === undefined || nik === null ? null : String(nik),
      }
    }
  }
  return { nama: null, nik: null }
}

export const registrationStatusLabel: Record<string, string> = {
  belum_lengkap: 'Belum Lengkap',
  lengkap: 'Lengkap',
  terverifikasi: 'Terverifikasi (siap diarsipkan)',
}