import { PETA_KOLOM_PENDUDUK } from '@/lib/penduduk-kolom'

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
  /** Contoh isian (placeholder) khusus field ini. */
  placeholder?: string
}

export type SkTypeConfig = {
  code: string
  label: string
  detailTable: string
  /** Kode klasifikasi untuk nomor surat otomatis, mis. "474.4". */
  kodeKlasifikasi: string
  /** Unit pengirim di akhir nomor surat: "Pem" | "Kesra" | "Ekbang" (sesuai form sampel). */
  kodeUnit: string
  fields: FieldConfig[]
  /** Nama kolom di tabel detail yang dipakai sebagai "Nama" untuk pencarian (kalau ada). */
  namaColumn?: string
  /** Nama kolom di tabel detail yang dipakai sebagai "NIK" untuk pencarian (kalau ada). */
  nikColumn?: string
  /** Contoh format nomor surat untuk placeholder input No. Surat. */
  nomorPlaceholder?: string
}

// Pilihan bersama untuk 5 surat keterangan pelayanan (sesuai form sampel).
const OPSI_JENIS_KELAMIN: { value: string; label: string }[] = [
  { value: 'Laki-laki', label: 'Laki-laki' },
  { value: 'Perempuan', label: 'Perempuan' },
]
const OPSI_AGAMA: { value: string; label: string }[] = [
  { value: 'Islam', label: 'Islam' },
  { value: 'Kristen', label: 'Kristen' },
  { value: 'Katolik', label: 'Katolik' },
  { value: 'Hindu', label: 'Hindu' },
  { value: 'Buddha', label: 'Buddha' },
  { value: 'Konghucu', label: 'Konghucu' },
  { value: 'Kepercayaan', label: 'Kepercayaan terhadap Tuhan YME' },
]
const OPSI_STATUS_PERKAWINAN: { value: string; label: string }[] = [
  { value: 'Belum Kawin', label: 'Belum Kawin' },
  { value: 'Kawin', label: 'Kawin' },
  { value: 'Cerai Hidup', label: 'Cerai Hidup' },
  { value: 'Cerai Mati', label: 'Cerai Mati' },
]
const OPSI_KEWARGANEGARAAN: { value: string; label: string }[] = [
  { value: 'Indonesia', label: 'Indonesia' },
  { value: 'WNI Keturunan', label: 'WNI Keturunan' },
  { value: 'WNA', label: 'WNA' },
]

// Pilihan blok tanda tangan; nama & NIPD diisi manual di formulir karena
// penanda tangannya bisa berbeda tiap surat.
export const OPSI_PENANDATANGAN: { value: string; label: string }[] = [
  { value: 'kepala_desa', label: 'Kepala Desa Cibodas' },
  { value: 'an_kepala_desa_sekretariat', label: 'a.n Kepala Desa Cibodas Sekretariat' },
]

export const PENANDATANGAN_BAWAAN = 'an_kepala_desa_sekretariat'

function penandatanganFields(): FieldConfig[] {
  return [
    {
      name: 'penandatangan_jabatan',
      label: 'Tanda Tangan Atas Nama',
      type: 'select',
      table: 'header',
      options: OPSI_PENANDATANGAN,
      placeholder: 'Pilih blok tanda tangan',
    },
    {
      name: 'penandatangan_nama',
      label: 'Nama Penanda Tangan',
      type: 'text',
      table: 'header',
      placeholder: 'cth: YUYU WAHYU',
    },
    {
      name: 'penandatangan_nipd',
      label: 'NIPD Penanda Tangan',
      type: 'text',
      table: 'header',
      placeholder: 'cth: 197108060120090010095 (kosongkan bila tidak ada)',
    },
  ]
}

function headerFields(): FieldConfig[] {
  return [
    { name: 'nomor', label: 'No. Surat', type: 'text', table: 'header', required: true },
    { name: 'tanggal', label: 'Tanggal', type: 'date', table: 'header', required: true },
    ...penandatanganFields(),
  ]
}

// Identitas pemohon yang tampil di surat Domisili, KTM, dan Usaha.
function identitasPemohon(): FieldConfig[] {
  return [
    { name: 'nama', label: 'Nama', type: 'text', table: 'detail', required: true },
    { name: 'nik', label: 'NIK', type: 'text', table: 'detail', required: true },
    { name: 'tempat_lahir', label: 'Tempat Lahir', type: 'text', table: 'detail' },
    { name: 'tanggal_lahir', label: 'Tanggal Lahir', type: 'date', table: 'detail' },
    { name: 'jenis_kelamin', label: 'Jenis Kelamin', type: 'select', table: 'detail', required: true, options: OPSI_JENIS_KELAMIN },
    { name: 'kewarganegaraan', label: 'Kewarganegaraan', type: 'select', table: 'detail', options: OPSI_KEWARGANEGARAAN },
    { name: 'agama', label: 'Agama', type: 'select', table: 'detail', options: OPSI_AGAMA },
    { name: 'status_perkawinan', label: 'Status Perkawinan', type: 'select', table: 'detail', options: OPSI_STATUS_PERKAWINAN },
    { name: 'pekerjaan', label: 'Pekerjaan', type: 'text', table: 'detail' },
    { name: 'alamat', label: 'Alamat Lengkap', type: 'textarea', table: 'detail', required: true },
    { name: 'rt', label: 'RT', type: 'text', table: 'detail', placeholder: 'cth: 04' },
    { name: 'rw', label: 'RW', type: 'text', table: 'detail', placeholder: 'cth: 02' },
  ]
}

// Data surat pengantar Ketua RW yang dirujuk surat Domisili, KTM, Usaha, dan Serba Guna.
function pengantarRw(): FieldConfig[] {
  return [
    { name: 'nomor_pengantar', label: 'Nomor Surat Pengantar RW', type: 'text', table: 'detail', placeholder: 'cth: 149/-/RT.04/RW.02/XI/2026' },
    { name: 'tanggal_pengantar', label: 'Tanggal Surat Pengantar RW', type: 'date', table: 'detail' },
    { name: 'pengantar_dari', label: 'Pengantar dari (Ketua RW / RT / Kampung)', type: 'text', table: 'detail', placeholder: 'cth: 02' },
  ]
}

// Data RT/RW dan surat pengantar RT/RW untuk jenis surat yang belum punya contoh form.
function pengantarRtRw(): FieldConfig[] {
  return [
    { name: 'rt', label: 'RT', type: 'text', table: 'detail', placeholder: 'cth: 04' },
    { name: 'rw', label: 'RW', type: 'text', table: 'detail', placeholder: 'cth: 02' },
    { name: 'pengantar_dari', label: 'Pengantar dari (Ketua RT / RW)', type: 'text', table: 'detail', placeholder: 'cth: 02' },
    { name: 'nomor_pengantar', label: 'No. Pengantar dari RT/RW', type: 'text', table: 'detail', placeholder: 'cth: 149/-/RT.04/RW.02/XI/2026' },
    { name: 'tanggal_pengantar', label: 'Tanggal Pengantar RT/RW', type: 'date', table: 'detail' },
  ]
}

// Field bersama untuk SK Pindah (Datang & Keluar) sesuai form sampel.
function pindahFields(): FieldConfig[] {
  return [
    ...headerFields(),
    { name: 'nama', label: 'Nama Lengkap', type: 'text', table: 'detail', required: true },
    { name: 'jenis_kelamin', label: 'Jenis Kelamin', type: 'select', table: 'detail', required: true, options: OPSI_JENIS_KELAMIN },
    { name: 'tempat_lahir', label: 'Tempat Lahir', type: 'text', table: 'detail' },
    { name: 'tanggal_lahir', label: 'Tanggal Lahir', type: 'date', table: 'detail' },
    { name: 'nik', label: 'No. KTP/NIK', type: 'text', table: 'detail', required: true },
    { name: 'no_kk', label: 'No. KK', type: 'text', table: 'detail', required: true },
    { name: 'kewarganegaraan', label: 'Kewarganegaraan', type: 'select', table: 'detail', options: OPSI_KEWARGANEGARAAN },
    { name: 'agama', label: 'Agama', type: 'select', table: 'detail', options: OPSI_AGAMA },
    { name: 'status_perkawinan', label: 'Status Perkawinan', type: 'select', table: 'detail', options: OPSI_STATUS_PERKAWINAN },
    { name: 'pekerjaan', label: 'Pekerjaan', type: 'text', table: 'detail' },
    { name: 'alamat_asal', label: 'Alamat Asal', type: 'textarea', table: 'detail', required: true },
    { name: 'rt', label: 'RT (Alamat Asal)', type: 'text', table: 'detail', placeholder: 'cth: 04' },
    { name: 'rw', label: 'RW (Alamat Asal)', type: 'text', table: 'detail', placeholder: 'cth: 02' },
    { name: 'tanggal_pindah', label: 'Pada Tanggal', type: 'date', table: 'detail' },
    { name: 'alasan_pindah', label: 'Alasan Pindah', type: 'textarea', table: 'detail' },
    { name: 'alamat_tujuan', label: 'Pindah Ke (Alamat Tujuan)', type: 'textarea', table: 'detail', required: true },
    { name: 'provinsi_tujuan', label: 'Provinsi Tujuan', type: 'text', table: 'detail' },
    { name: 'kabupaten_tujuan', label: 'Kabupaten/Kota Tujuan', type: 'text', table: 'detail' },
    { name: 'kecamatan_tujuan', label: 'Kecamatan Tujuan', type: 'text', table: 'detail' },
    { name: 'desa_tujuan', label: 'Desa/Kelurahan Tujuan', type: 'text', table: 'detail' },
    { name: 'pengikut', label: 'Jumlah Pengikut', type: 'text', table: 'detail', placeholder: 'cth: 1 Orang' },
    {
      name: 'daftar_pengikut',
      label: 'Daftar Pengikut',
      type: 'textarea',
      table: 'detail',
      placeholder:
        'Satu baris satu pengikut, format: Nama | L/P | Umur | Status Perkawinan | Pendidikan | NIK | Ket. Contoh:\nSITI | P | 30 | Kawin | SMA | 3217015308020012 | Istri',
    },
    ...pengantarRw(),
  ]
}

export const skTypes: SkTypeConfig[] = [
  {
    code: 'reg_keterangan',
    label: 'Reg. Keterangan',
    detailTable: 'reg_keterangan',
    kodeKlasifikasi: '474.0',
    kodeUnit: 'Pem',
    namaColumn: 'nama',
    nikColumn: 'nik',
    fields: [
      // No. Surat opsional khusus Reg. Keterangan: boleh kosong.
      { name: 'nomor', label: 'No. Surat', type: 'text', table: 'header' },
      { name: 'tanggal', label: 'Tanggal', type: 'date', table: 'header', required: true },
      ...penandatanganFields(),
      { name: 'keterangan', label: 'Keterangan', type: 'textarea', table: 'detail' },
      { name: 'nama', label: 'Nama', type: 'text', table: 'detail', required: true },
      { name: 'tempat_lahir', label: 'Tempat Lahir', type: 'text', table: 'detail' },
      { name: 'tanggal_lahir', label: 'Tanggal Lahir', type: 'date', table: 'detail' },
      { name: 'nik', label: 'NIK', type: 'text', table: 'detail', required: true },
      { name: 'pekerjaan', label: 'Pekerjaan', type: 'text', table: 'detail' },
      { name: 'alamat', label: 'Alamat', type: 'textarea', table: 'detail', required: true },
      { name: 'keperluan', label: 'Keperluan', type: 'textarea', table: 'detail' },
      ...pengantarRtRw(),
    ],
  },
  {
    code: 'sk_serbaguna',
    label: 'SK Serba Guna',
    detailTable: 'sk_serbaguna',
    kodeKlasifikasi: '474.4',
    kodeUnit: 'Pem',
    nomorPlaceholder: 'cth: 474.4/.../Pem',
    namaColumn: 'nama_pemohon',
    nikColumn: 'nik',
    fields: [
      ...headerFields(),
      { name: 'nama_pemohon', label: 'Nama', type: 'text', table: 'detail', required: true },
      { name: 'nik', label: 'NIK', type: 'text', table: 'detail', required: true },
      { name: 'tempat_lahir', label: 'Tempat Lahir', type: 'text', table: 'detail' },
      { name: 'tanggal_lahir', label: 'Tanggal Lahir', type: 'date', table: 'detail' },
      { name: 'jenis_kelamin', label: 'Jenis Kelamin', type: 'select', table: 'detail', required: true, options: OPSI_JENIS_KELAMIN },
      { name: 'kewarganegaraan', label: 'Warganegara', type: 'select', table: 'detail', options: OPSI_KEWARGANEGARAAN },
      { name: 'agama', label: 'Agama', type: 'select', table: 'detail', options: OPSI_AGAMA },
      { name: 'status_perkawinan', label: 'Status Perkawinan', type: 'select', table: 'detail', required: true, options: OPSI_STATUS_PERKAWINAN },
      { name: 'pekerjaan', label: 'Pekerjaan', type: 'text', table: 'detail' },
      { name: 'alamat', label: 'Alamat', type: 'textarea', table: 'detail', required: true },
      { name: 'rt', label: 'RT', type: 'text', table: 'detail', placeholder: 'cth: 04' },
      { name: 'rw', label: 'RW', type: 'text', table: 'detail', placeholder: 'cth: 02' },
      ...pengantarRw(),
      {
        name: 'maksud_tujuan',
        label: 'Keterangan Digunakan Untuk',
        type: 'textarea',
        table: 'detail',
        placeholder: 'Contoh: Pengganti E-KTP yang sedang dalam proses pembuatan',
      },
    ],
  },
  // ---- 5 kategori surat sesuai form sampel (diutamakan di menu) ----
  {
    code: 'sk_kematian',
    label: 'Surat Keterangan Kematian',
    detailTable: 'sk_kematian',
    kodeKlasifikasi: '474.3',
    kodeUnit: 'Kesra',
    namaColumn: 'nama_almarhum',
    nikColumn: 'nik',
    nomorPlaceholder: 'cth: 474.3/.../Kesra',
    fields: [
      { name: 'nomor', label: 'No. Surat', type: 'text', table: 'header', required: true },
      { name: 'tanggal', label: 'Tanggal Surat', type: 'date', table: 'header', required: true },
      ...penandatanganFields(),
      { name: 'nama_almarhum', label: 'Nama', type: 'text', table: 'detail', required: true },
      { name: 'nik', label: 'NIK', type: 'text', table: 'detail', required: true },
      { name: 'umur', label: 'Umur (tahun)', type: 'number', table: 'detail' },
      { name: 'tempat_lahir', label: 'Tempat Lahir', type: 'text', table: 'detail' },
      { name: 'tanggal_lahir', label: 'Tanggal Lahir', type: 'date', table: 'detail' },
      {
        name: 'jenis_kelamin', label: 'Jenis Kelamin', type: 'select', table: 'detail', required: true,
        options: OPSI_JENIS_KELAMIN,
      },
      { name: 'alamat', label: 'Alamat', type: 'textarea', table: 'detail', required: true },
      { name: 'rt', label: 'RT', type: 'text', table: 'detail', placeholder: 'cth: 04' },
      { name: 'rw', label: 'RW', type: 'text', table: 'detail', placeholder: 'cth: 02' },
      { name: 'tanggal_kematian', label: 'Tanggal Meninggal', type: 'date', table: 'detail', required: true },
      { name: 'hari_kematian', label: 'Hari Meninggal', type: 'text', table: 'detail', auto: 'hari' },
      { name: 'tempat_meninggal', label: 'Meninggal di', type: 'text', table: 'detail' },
      { name: 'disebabkan', label: 'Disebabkan', type: 'textarea', table: 'detail' },
      { name: 'pelapor', label: 'Pelapor', type: 'text', table: 'detail' },
      { name: 'hubungan_keluarga', label: 'Hubungan Keluarga', type: 'text', table: 'detail' },
    ],
  },
  {
    code: 'sk_domisili',
    label: 'Surat Keterangan Domisili',
    detailTable: 'sk_domisili',
    kodeKlasifikasi: '474.4',
    kodeUnit: 'Pem',
    namaColumn: 'nama',
    nikColumn: 'nik',
    nomorPlaceholder: 'cth: 474.4/.../Pem',
    fields: [
      ...headerFields(),
      ...identitasPemohon(),
      ...pengantarRw(),
      {
        name: 'ket_domisili',
        label: 'Keterangan Domisili Saat Ini (manual)',
        type: 'textarea',
        table: 'detail',
        placeholder: 'cth: Kp. Cidadap Rt. 04 Rw. 04 Desa Cibodas Kecamatan Lembang Kabupaten Bandung Barat',
      },
      {
        name: 'keperluan',
        label: 'Keperluan',
        type: 'textarea',
        table: 'detail',
        placeholder: 'Contoh: Ke Bank',
      },
    ],
  },
  {
    code: 'sk_kelahiran',
    label: 'Surat Keterangan Kelahiran',
    detailTable: 'sk_kelahiran',
    kodeKlasifikasi: '474.1',
    kodeUnit: 'Kesra',
    namaColumn: 'nama',
    nikColumn: 'nik',
    nomorPlaceholder: 'cth: 474.1/.../Kesra',
    fields: [
      { name: 'nomor', label: 'No. Surat', type: 'text', table: 'header', required: true },
      { name: 'tanggal', label: 'Tanggal Surat', type: 'date', table: 'header', required: true },
      ...penandatanganFields(),
      { name: 'nama', label: 'Nama', type: 'text', table: 'detail', required: true },
      { name: 'nik', label: 'NIK', type: 'text', table: 'detail', required: true },
      {
        name: 'jenis_kelamin', label: 'Jenis Kelamin', type: 'select', table: 'detail', required: true,
        options: OPSI_JENIS_KELAMIN,
      },
      { name: 'tempat_lahir', label: 'Dilahirkan di', type: 'text', table: 'detail' },
      { name: 'tanggal_lahir', label: 'Tanggal Lahir', type: 'date', table: 'detail' },
      { name: 'rt', label: 'RT', type: 'text', table: 'detail', placeholder: 'cth: 04' },
      { name: 'rw', label: 'RW', type: 'text', table: 'detail', placeholder: 'cth: 02' },
      { name: 'pukul_lahir', label: 'Pukul Lahir', type: 'time', table: 'detail', auto: 'pukul' },
      { name: 'hari_lahir', label: 'Hari Lahir', type: 'text', table: 'detail', auto: 'hari' },
      { name: 'anak_ke', label: 'Anak Ke-', type: 'number', table: 'detail' },
      { name: 'nama_ayah', label: 'Nama Ayah', type: 'text', table: 'detail' },
      { name: 'umur_ayah', label: 'Umur Ayah', type: 'number', table: 'detail' },
      { name: 'agama_ayah', label: 'Agama Ayah', type: 'select', table: 'detail', options: OPSI_AGAMA },
      { name: 'pekerjaan_ayah', label: 'Pekerjaan Ayah', type: 'text', table: 'detail' },
      { name: 'alamat_ayah', label: 'Alamat Ayah', type: 'textarea', table: 'detail' },
      { name: 'nama_ibu', label: 'Nama Ibu', type: 'text', table: 'detail' },
      { name: 'umur_ibu', label: 'Umur Ibu', type: 'number', table: 'detail' },
      { name: 'agama_ibu', label: 'Agama Ibu', type: 'select', table: 'detail', options: OPSI_AGAMA },
      { name: 'pekerjaan_ibu', label: 'Pekerjaan Ibu', type: 'text', table: 'detail' },
      { name: 'alamat_ibu', label: 'Alamat Ibu', type: 'textarea', table: 'detail' },
    ],
  },
  {
    code: 'sk_ktm',
    label: 'Surat Keterangan Tidak Mampu',
    detailTable: 'sk_ktm',
    kodeKlasifikasi: '445',
    kodeUnit: 'Kesra',
    namaColumn: 'nama',
    nikColumn: 'nik',
    nomorPlaceholder: 'cth: 445/.../Kesra',
    fields: [
      ...headerFields(),
      ...identitasPemohon(),
      { name: 'no_kk', label: 'No. KK', type: 'text', table: 'detail' },
      {
        name: 'anggota_keluarga',
        label: 'Anggota Keluarga',
        type: 'textarea',
        table: 'detail',
        placeholder:
          'Satu baris satu anggota, format: Nama | NIK | Hubungan dengan Kepala Keluarga. Contoh:\nSITI NURMAHISA | 3217015308020012 | Istri',
      },
      ...pengantarRw(),
      {
        name: 'pernyataan',
        label: 'Pernyataan',
        type: 'textarea',
        table: 'detail',
        placeholder: 'Contoh: Betul benar keluarga Kurang Mampu',
      },
      {
        name: 'keperluan',
        label: 'Keterangan Diberikan Untuk',
        type: 'textarea',
        table: 'detail',
        placeholder: 'Contoh: pengajuan BPJS untuk Istrinya',
      },
      { name: 'desil', label: 'Desil', type: 'text', table: 'detail' },
    ],
  },
  {
    code: 'sk_usaha',
    label: 'Surat Keterangan Usaha',
    detailTable: 'sk_usaha',
    kodeKlasifikasi: '517',
    kodeUnit: 'Ekbang',
    namaColumn: 'nama',
    nikColumn: 'nik',
    nomorPlaceholder: 'cth: 517/.../Ekbang',
    fields: [
      ...headerFields(),
      ...identitasPemohon(),
      { name: 'usaha', label: 'Nama / Jenis Usaha', type: 'text', table: 'detail', required: true },
      ...pengantarRw(),
      {
        name: 'keperluan',
        label: 'Keperluan',
        type: 'textarea',
        table: 'detail',
        placeholder: 'Contoh: Ke Bank',
      },
    ],
  },
  {
    code: 'sk_na_laki',
    label: 'SK NA — Laki-laki',
    detailTable: 'sk_na_laki',
    kodeKlasifikasi: '474.2',
    kodeUnit: 'Pem',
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
      ...pengantarRtRw(),
    ],
  },
  {
    code: 'sk_na_perempuan',
    label: 'SK NA — Perempuan',
    detailTable: 'sk_na_perempuan',
    kodeKlasifikasi: '474.2',
    kodeUnit: 'Pem',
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
      ...pengantarRtRw(),
    ],
  },
  {
    code: 'sk_pindah_datang',
    label: 'SK Pindah — Datang',
    detailTable: 'sk_pindah_datang',
    kodeKlasifikasi: '475',
    kodeUnit: 'Pem',
    nomorPlaceholder: 'cth: 475/.../Pem',
    namaColumn: 'nama',
    nikColumn: 'nik',
    fields: pindahFields(),
  },
  {
    code: 'sk_pindah_keluar',
    label: 'SK Pindah — Keluar',
    detailTable: 'sk_pindah_keluar',
    kodeKlasifikasi: '475',
    kodeUnit: 'Pem',
    nomorPlaceholder: 'cth: 475/.../Pem',
    namaColumn: 'nama',
    nikColumn: 'nik',
    fields: pindahFields(),
  },
  {
    code: 'izin_keramaian',
    label: 'Izin Keramaian',
    detailTable: 'izin_keramaian',
    kodeKlasifikasi: '300',
    kodeUnit: 'Pem',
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
      ...pengantarRtRw(),
    ],
  },
  {
    code: 'legalisir_umum',
    label: 'Legalisir Umum',
    detailTable: 'legalisir_umum',
    kodeKlasifikasi: '474.0',
    kodeUnit: 'Pem',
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
      ...pengantarRtRw(),
    ],
  },
  {
    code: 'letter_c',
    label: 'Letter C',
    detailTable: 'letter_c',
    kodeKlasifikasi: '593',
    kodeUnit: 'Pem',
    fields: [
      ...headerFields(),
      { name: 'letter_c', label: 'Letter C', type: 'text', table: 'detail', required: true },
      { name: 'persil', label: 'Persil', type: 'text', table: 'detail' },
      { name: 'dls_kelas', label: 'DLS / Kelas', type: 'text', table: 'detail' },
      { name: 'luas', label: 'Luas', type: 'number', table: 'detail' },
      { name: 'untuk_keperluan', label: 'Untuk Keperluan', type: 'textarea', table: 'detail' },
      { name: 'keterangan', label: 'Keterangan', type: 'textarea', table: 'detail' },
      ...pengantarRtRw(),
    ],
  },
  {
    code: 'reg_proposal',
    label: 'Reg. Proposal',
    detailTable: 'reg_proposal',
    kodeKlasifikasi: '400',
    kodeUnit: 'Pem',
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
      ...pengantarRtRw(),
    ],
  },
]

// Field yang tidak berasal dari Data Penduduk bersifat opsional.
// Field identitas pemohon (nama, NIK, No. KK, jenis kelamin, alamat, dll.)
// tetap wajib karena terisi otomatis dari Data Penduduk.
for (const t of skTypes) {
  for (const f of t.fields) {
    if (!(f.name in PETA_KOLOM_PENDUDUK)) f.required = false
  }
}

export function getSkType(code: string): SkTypeConfig | undefined {
  return skTypes.find((t) => t.code === code)
}

/** Susun nomor surat: [kode_klasifikasi] / [nomor_urut 3 digit] / [unit].
 *  Unit sesuai form sampel: Pem (Domisili, Serba Guna, Pindah), Kesra (Kematian,
 *  Kelahiran, KTM), Ekbang (Usaha). */
export function formatNomorSurat(kodeKlasifikasi: string, nomorUrut: number, kodeUnit = 'Pem'): string {
  return `${kodeKlasifikasi} / ${String(nomorUrut).padStart(3, '0')} / ${kodeUnit}`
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

// 7 jenis surat aktif (sesuai 7 form sampel di folder `5 form surat`).
// Jenis surat lama lain tetap ada di `skTypes` agar data lama masih bisa
// dibaca/dicetak, tetapi disembunyikan dulu dari menu & filter.
export const skMenu: SkMenuOption[] = [
  { kind: 'single', code: 'sk_kematian', label: 'Surat Keterangan Kematian' },
  { kind: 'single', code: 'sk_domisili', label: 'Surat Keterangan Domisili' },
  { kind: 'single', code: 'sk_kelahiran', label: 'Surat Keterangan Kelahiran' },
  { kind: 'single', code: 'sk_ktm', label: 'Surat Keterangan Tidak Mampu' },
  { kind: 'single', code: 'sk_usaha', label: 'Surat Keterangan Usaha' },
  { kind: 'single', code: 'sk_serbaguna', label: 'SK Serba Guna' },
  {
    kind: 'group', key: 'sk_pindah', label: 'SK Pindah', variantLabel: 'Arah Pindah',
    options: [{ value: 'sk_pindah_datang', label: 'Datang' }, { value: 'sk_pindah_keluar', label: 'Keluar' }],
  },
]

/** Semua kode jenis surat yang sedang aktif di menu. */
export const kodeSuratAktif: string[] = skMenu.flatMap((m) =>
  m.kind === 'single' ? [m.code] : m.options.map((o) => o.value)
)

export function isKodeSuratAktif(code: string): boolean {
  return kodeSuratAktif.includes(code)
}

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