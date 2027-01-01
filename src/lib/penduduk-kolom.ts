// Peta kolom Data Penduduk -> nama field pada formulir surat.
// Semua kolom `penduduk` yang punya padanan field surat akan diisi
// otomatis saat nama pemohon diketik.

export type KolomPenduduk =
  | 'nama'
  | 'nik'
  | 'no_kk'
  | 'tempat_lahir'
  | 'tanggal_lahir'
  | 'jenis_kelamin'
  | 'agama'
  | 'status_perkawinan'
  | 'pekerjaan'
  | 'kewarganegaraan'
  | 'alamat'
  | 'rt'
  | 'rw'
  | 'hubungan_keluarga'

/** Nama field formulir -> kolom Data Penduduk sumber isian. */
export const PETA_KOLOM_PENDUDUK: Record<string, KolomPenduduk> = {
  nama: 'nama',
  nama_pemohon: 'nama',
  nama_almarhum: 'nama',
  nik: 'nik',
  no_kk: 'no_kk',
  tempat_lahir: 'tempat_lahir',
  tanggal_lahir: 'tanggal_lahir',
  jenis_kelamin: 'jenis_kelamin',
  agama: 'agama',
  status_perkawinan: 'status_perkawinan',
  pekerjaan: 'pekerjaan',
  kewarganegaraan: 'kewarganegaraan',
  alamat: 'alamat',
  alamat_asal: 'alamat',
  rt: 'rt',
  rw: 'rw',
  hubungan_keluarga: 'hubungan_keluarga',
}

/** True bila field formulir bisa diisi dari Data Penduduk. */
export function isFieldDariPenduduk(fieldName: string): boolean {
  return fieldName in PETA_KOLOM_PENDUDUK
}
