'use client'

import { createContext, useContext, useEffect, useState } from 'react'
import Image from 'next/image'
import Link from 'next/link'
import { useParams } from 'next/navigation'
import { createClient } from '@/utils/supabase/client'
import { getSkType, PENANDATANGAN_BAWAAN } from '@/lib/sk-types'
import {
  alamatLengkap,
  anakKe,
  isi,
  parseAnggotaKeluarga,
  parsePengikut,
  pukulWib,
  rtRw,
  tanggalIndo,
  tanggalPendek,
} from '@/lib/surat-format'
import { ArrowLeft, FileX, Printer, RefreshCw } from 'lucide-react'

interface DokumenInduk {
  id: string
  nomor: string | null
  nomor_register: string | null
  tanggal: string | null
  penandatangan_jabatan: string | null
  penandatangan_nama: string | null
  penandatangan_nipd: string | null
  document_types: { name: string; code: string } | null
}

type Data = Record<string, unknown>

// Blok tanda tangan dipilih di formulir (kepala desa atau a.n sekretariat).
// Nama & NIPD diisi manual karena penanda tangan bisa berbeda tiap surat.
const BLOK_TANDA_TANGAN: Record<string, string[]> = {
  kepala_desa: ['KEPALA DESA CIBODAS'],
  an_kepala_desa_sekretariat: ['An. KEPALA DESA CIBODAS', 'Sekretariat'],
}

type Penandatangan = { jabatan: string; nama: string; nipd: string }
const PenandatanganContext = createContext<Penandatangan>({
  jabatan: PENANDATANGAN_BAWAAN,
  nama: '',
  nipd: '',
})

// Nilai isian keterangan/keperluan yang disisipkan ke kalimat surat:
// selalu teks hitam tebal sesuai sampel.
function Konteks({ nilai }: { nilai: unknown }) {
  return <strong style={{ color: '#000', fontWeight: 700 }}>{isi(nilai)}</strong>
}

const FONT_SURAT = 'var(--font-sans), "Times New Roman", Times, serif'

// Semua nama orang dicetak hitam tebal di semua jenis surat.
const POLA_NAMA = /nama|n\s+a\s+m\s+a|pelapor|pimpinan hiburan|wali nikah/i

function Baris({ label, nilai, tebal = false }: { label: string; nilai: string; tebal?: boolean }) {
  const tebalNilai = tebal || POLA_NAMA.test(label)
  return (
    <tr>
      <td style={{ width: '190px', verticalAlign: 'top', padding: '1px 0' }}>{label}</td>
      <td style={{ width: '14px', verticalAlign: 'top', padding: '1px 0' }}>:</td>
      <td
        style={{
          verticalAlign: 'top',
          padding: '1px 0',
          fontWeight: tebalNilai ? 700 : undefined,
          color: tebalNilai ? '#000' : undefined,
        }}
      >
        {nilai}
      </td>
    </tr>
  )
}

function TabelData({ children, indent = true }: { children: React.ReactNode; indent?: boolean }) {
  return (
    <table
      style={{
        borderCollapse: 'collapse',
        marginLeft: indent ? '24px' : 0,
        marginTop: '2px',
        marginBottom: '2px',
      }}
    >
      <tbody>{children}</tbody>
    </table>
  )
}

function KopSurat() {
  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
        <Image
          src="/logo.png"
          alt="Logo Kabupaten Bandung Barat"
          width={76}
          height={86}
          style={{ height: '84px', width: 'auto', objectFit: 'contain', flexShrink: 0 }}
          priority
        />
        <div style={{ flex: 1, textAlign: 'center', lineHeight: 1.25 }}>
          <div style={{ fontSize: '14pt', fontWeight: 600 }}>PEMERINTAH KABUPATEN BANDUNG BARAT</div>
          <div style={{ fontSize: '14pt', fontWeight: 600 }}>KECAMATAN LEMBANG</div>
          <div style={{ fontSize: '18pt', fontWeight: 700, letterSpacing: '0.5px' }}>DESA CIBODAS</div>
          <div style={{ fontSize: '10pt' }}>
            Jalan Maribaya Timur No. 100 Telp. (022) 70842177 Cibodas - Lembang 40391
          </div>
        </div>
      </div>
      <div style={{ borderTop: '3px double #000', marginTop: '6px', marginBottom: '18px' }} />
    </>
  )
}

// Isi blok tanda tangan kanan (desa). Dipakai surat biasa dan SK Serba Guna.
function BlokTtdKanan({ tanggal }: { tanggal: string | null }) {
  const { jabatan, nama, nipd } = useContext(PenandatanganContext)
  const blok = BLOK_TANDA_TANGAN[jabatan] ?? BLOK_TANDA_TANGAN[PENANDATANGAN_BAWAAN]
  return (
    <>
      <div>Cibodas, {tanggalIndo(tanggal)}</div>
      {blok.map((baris) => (
        <div key={baris}>{baris}</div>
      ))}
      <div style={{ height: '72px' }} />
      <div style={{ fontWeight: 700, textDecoration: 'underline', minHeight: '1.5em' }}>
        {nama || '\u00A0'}
      </div>
      {nipd && <div>NIPD : {nipd}</div>}
    </>
  )
}

function TandaTangan({ tanggal }: { tanggal: string | null }) {
  return (
    <div style={{ marginTop: '28px', marginLeft: 'auto', width: '300px', textAlign: 'center' }}>
      <BlokTtdKanan tanggal={tanggal} />
    </div>
  )
}

function Surat({ judul, nomor, tanggal, children, footer }: {
  judul: string
  nomor: string | null
  tanggal: string | null
  children: React.ReactNode
  footer?: React.ReactNode
}) {
  return (
    <div
      className="surat-cetak"
      style={{
        fontFamily: FONT_SURAT,
        fontSize: '12pt',
        lineHeight: 1.5,
        color: '#000',
        background: '#fff',
        width: '210mm',
        maxWidth: '100%',
        minHeight: '297mm',
        margin: '0 auto',
        padding: '18mm 20mm',
        boxSizing: 'border-box',
        border: '1px solid #000',
        boxShadow: '0 8px 30px rgba(15,23,42,0.15)',
      }}
    >
      <KopSurat />
      <div style={{ textAlign: 'center', marginBottom: '18px' }}>
        <div style={{ fontWeight: 700, fontSize: '13pt', textDecoration: 'underline' }}>{judul}</div>
        <div>Nomor : {isi(nomor)}</div>
      </div>
      {children}
      {footer ?? <TandaTangan tanggal={tanggal} />}
    </div>
  )
}

function Pembuka() {
  return (
    <p style={{ margin: '0 0 4px' }}>
      Yang bertanda tangan di bawah ini Kepala Desa Cibodas Kecamatan Lembang Kabupaten
      Bandung Barat, dengan ini menerangkan bahwa :
    </p>
  )
}

function SuratKematian({ d, tanggal }: { d: Data; tanggal: string | null }) {
  const umurTgl = `${d.umur ? `${isi(d.umur)} Tahun` : '-'} / ${isi(d.tempat_lahir)}, ${tanggalPendek(d.tanggal_lahir)}`
  return (
    <Surat judul="SURAT KETERANGAN KEMATIAN" nomor={d.nomor as string | null} tanggal={tanggal}>
      <Pembuka />
      <TabelData>
        <Baris label="Nama" nilai={isi(d.nama_almarhum)} />
        <Baris label="NIK" nilai={isi(d.nik)} />
        <Baris label="Umur/Tgl Lahir" nilai={umurTgl} />
        <Baris label="Jenis Kelamin" nilai={isi(d.jenis_kelamin)} />
        <Baris label="Alamat" nilai={isi(alamatLengkap(d.alamat, d.rt, d.rw))} />
      </TabelData>
      <p style={{ margin: '12px 0 4px' }}>Telah meninggal dunia pada :</p>
      <TabelData>
        <Baris label="Hari" nilai={isi(d.hari_kematian)} />
        <Baris label="Tanggal" nilai={tanggalIndo(d.tanggal_kematian)} />
        <Baris label="Di" nilai={isi(d.tempat_meninggal)} />
        <Baris label="Disebabkan" nilai={isi(d.disebabkan)} />
        <Baris label="Pelapor" nilai={isi(d.pelapor)} />
        <Baris label="Hubungan Keluarga" nilai={isi(d.hubungan_keluarga)} />
      </TabelData>
      <p style={{ marginTop: '14px' }}>
        Demikian Surat keterangan ini dibuat, dan untuk dipergunakan sebagaimana mestinya.
      </p>
    </Surat>
  )
}

function SuratDomisili({ d, tanggal }: { d: Data; tanggal: string | null }) {
  const lahir = `${isi(d.tempat_lahir)}, ${tanggalPendek(d.tanggal_lahir)}`
  return (
    <Surat judul="SURAT KETERANGAN DOMISILI" nomor={d.nomor as string | null} tanggal={tanggal}>
      <Pembuka />
      <TabelData>
        <Baris label="Nama" nilai={isi(d.nama)} />
        <Baris label="NIK" nilai={isi(d.nik)} />
        <Baris label="Tempat Tgl Lahir" nilai={lahir} />
        <Baris label="Jenis Kelamin" nilai={isi(d.jenis_kelamin)} />
        <Baris label="Kewarganegaraan" nilai={isi(d.kewarganegaraan)} />
        <Baris label="Agama" nilai={isi(d.agama)} />
        <Baris label="Status Perkawinan" nilai={isi(d.status_perkawinan)} />
        <Baris label="Pekerjaan" nilai={isi(d.pekerjaan)} />
        <Baris label="Alamat" nilai={isi(alamatLengkap(d.alamat, d.rt, d.rw))} />
      </TabelData>
      <p style={{ marginTop: '14px' }}>
        Berdasarkan Surat Keterangan Pengantar dari Ketua RW {isi(d.pengantar_dari)} Nomor{' '}
        {isi(d.nomor_pengantar)} tanggal {tanggalIndo(d.tanggal_pengantar)} dan menurut
        pengakuannya bahwa pada saat ini tinggal / berdomisili di{' '}
        <Konteks nilai={d.ket_domisili || alamatLengkap(d.alamat, d.rt, d.rw)} />.
      </p>
      <p style={{ marginTop: '10px' }}>
        Surat keterangan ini dipergunakan untuk persyaratan <Konteks nilai={d.keperluan} />.
      </p>
      <p style={{ marginTop: '14px' }}>
        Demikian surat keterangan ini kami buat dengan sebenarnya dan untuk dipergunakan
        sebagaimana mestinya.
      </p>
    </Surat>
  )
}

function SuratKelahiran({ d, tanggal }: { d: Data; tanggal: string | null }) {
  const lahir = `${isi(d.tempat_lahir)}, ${tanggalPendek(d.tanggal_lahir)}`
  return (
    <Surat judul="SURAT KETERANGAN KELAHIRAN" nomor={d.nomor as string | null} tanggal={tanggal}>
      <Pembuka />
      <TabelData>
        <Baris label="Nama" nilai={isi(d.nama)} />
        <Baris label="NIK" nilai={isi(d.nik)} />
        <Baris label="Jenis Kelamin" nilai={isi(d.jenis_kelamin)} />
        <Baris label="Dilahirkan di" nilai={lahir} />
        <Baris label="Pukul hari" nilai={pukulWib(d.pukul_lahir)} />
        <Baris label="Anak Ke" nilai={anakKe(d.anak_ke)} />
        <Baris label="Hari" nilai={isi(d.hari_lahir)} />
        <Baris label="RT / RW" nilai={rtRw(d.rt, d.rw)} />
      </TabelData>
      <p style={{ margin: '12px 0 4px' }}>Nama Orangtua :</p>
      <TabelData>
        <Baris label="Nama Ayah" nilai={isi(d.nama_ayah)} />
        <Baris label="Agama" nilai={isi(d.agama_ayah)} />
        <Baris label="Pekerjaan" nilai={isi(d.pekerjaan_ayah)} />
        <Baris label="Alamat" nilai={isi(alamatLengkap(d.alamat_ayah))} />
        <Baris label="Umur" nilai={d.umur_ayah ? `${isi(d.umur_ayah)} Tahun` : '-'} />
      </TabelData>
      <div style={{ height: '6px' }} />
      <TabelData>
        <Baris label="Nama Ibu" nilai={isi(d.nama_ibu)} />
        <Baris label="Agama" nilai={isi(d.agama_ibu)} />
        <Baris label="Pekerjaan" nilai={isi(d.pekerjaan_ibu)} />
        <Baris label="Alamat" nilai={isi(alamatLengkap(d.alamat_ibu))} />
        <Baris label="Umur" nilai={d.umur_ibu ? `${isi(d.umur_ibu)} Tahun` : '-'} />
      </TabelData>
      <p style={{ marginTop: '14px' }}>
        Demikian surat keterangan Kelahiran ini kami buat dengan sebenarnya, untuk dapat
        dipergunakan seperlunya.
      </p>
    </Surat>
  )
}

function SuratKtm({ d, tanggal }: { d: Data; tanggal: string | null }) {
  const lahir = `${isi(d.tempat_lahir)}, ${tanggalPendek(d.tanggal_lahir)}`
  const anggota = parseAnggotaKeluarga(d.anggota_keluarga)
  return (
    <Surat
      judul="SURAT KETERANGAN TIDAK MAMPU"
      nomor={d.nomor as string | null}
      tanggal={tanggal}
    >
      <Pembuka />
      <TabelData>
        <Baris label="Nama" nilai={isi(d.nama)} />
        <Baris label="NIK" nilai={isi(d.nik)} />
        <Baris label="No. KK" nilai={isi(d.no_kk)} />
        <Baris label="Tempat Tgl Lahir" nilai={lahir} />
        <Baris label="Jenis Kelamin" nilai={isi(d.jenis_kelamin)} />
        <Baris label="Kewarganegaraan" nilai={isi(d.kewarganegaraan)} />
        <Baris label="Agama" nilai={isi(d.agama)} />
        <Baris label="Status Perkawinan" nilai={isi(d.status_perkawinan)} />
        <Baris label="Pekerjaan" nilai={isi(d.pekerjaan)} />
        <Baris label="Alamat" nilai={isi(alamatLengkap(d.alamat, d.rt, d.rw))} />
      </TabelData>
      <p style={{ marginTop: '12px' }}>
        Orang tersebut diatas adalah benar warga masyarakat Desa Cibodas Kecamatan Lembang
        sesuai dengan surat pengantar dari Ketua RW {isi(d.pengantar_dari)} Nomor{' '}
        {isi(d.nomor_pengantar)} tanggal {tanggalIndo(d.tanggal_pengantar)}, dan sepanjang
        pengetahuan serta hasil penelitian dari kantor kami bahwa orang tersebut{' '}
        <Konteks nilai={d.pernyataan || 'Betul benar keluarga Kurang Mampu'} />.
      </p>
      <p style={{ marginTop: '10px', fontWeight: 700, color: '#000' }}>
        Dan surat keterangan ini diberikan untuk {isi(d.keperluan)}, yaitu :
      </p>
      <table
        style={{
          width: '100%',
          borderCollapse: 'collapse',
          marginTop: '14px',
          fontSize: '11pt',
        }}
      >
        <thead>
          <tr>
            <th style={{ border: '1px solid #000', padding: '4px 6px', width: '38px' }}>NO</th>
            <th style={{ border: '1px solid #000', padding: '4px 6px' }}>NAMA</th>
            <th style={{ border: '1px solid #000', padding: '4px 6px' }}>NIK</th>
            <th style={{ border: '1px solid #000', padding: '4px 6px' }}>
              HUBUNGAN DENGAN KEPALA KELUARGA
            </th>
          </tr>
        </thead>
        <tbody>
          {anggota.length > 0 ? (
            anggota.map((a, i) => (
              <tr key={i}>
                <td style={{ border: '1px solid #000', padding: '4px 6px', textAlign: 'center' }}>
                  {i + 1}
                </td>
                <td style={{ border: '1px solid #000', padding: '4px 6px', fontWeight: 700, color: '#000' }}>
                  {a.nama}
                </td>
                <td style={{ border: '1px solid #000', padding: '4px 6px' }}>{a.nik}</td>
                <td style={{ border: '1px solid #000', padding: '4px 6px' }}>{a.hubungan}</td>
              </tr>
            ))
          ) : (
            <tr>
              <td style={{ border: '1px solid #000', padding: '4px 6px', textAlign: 'center' }}>
                1
              </td>
              <td style={{ border: '1px solid #000', padding: '4px 6px' }}>{isi(d.nama)}</td>
              <td style={{ border: '1px solid #000', padding: '4px 6px' }}>{isi(d.nik)}</td>
              <td style={{ border: '1px solid #000', padding: '4px 6px' }}>Kepala Keluarga</td>
            </tr>
          )}
        </tbody>
      </table>
      <p style={{ marginTop: '14px' }}>
        Demikian Surat Keterangan ini kami buat dengan sebenarnya, untuk dipergunakan
        seperlunya.
      </p>
    </Surat>
  )
}

function SuratUsaha({ d, tanggal }: { d: Data; tanggal: string | null }) {
  const lahir = `${isi(d.tempat_lahir)}, ${tanggalPendek(d.tanggal_lahir)}`
  return (
    <Surat judul="SURAT KETERANGAN USAHA" nomor={d.nomor as string | null} tanggal={tanggal}>
      <Pembuka />
      <TabelData>
        <Baris label="Nama" nilai={isi(d.nama)} />
        <Baris label="NIK" nilai={isi(d.nik)} />
        <Baris label="Tempat Tgl Lahir" nilai={lahir} />
        <Baris label="Jenis Kelamin" nilai={isi(d.jenis_kelamin)} />
        <Baris label="Kewarganegaraan" nilai={isi(d.kewarganegaraan)} />
        <Baris label="Agama" nilai={isi(d.agama)} />
        <Baris label="Status Perkawinan" nilai={isi(d.status_perkawinan)} />
        <Baris label="Pekerjaan" nilai={isi(d.pekerjaan)} />
        <Baris label="Alamat" nilai={isi(alamatLengkap(d.alamat, d.rt, d.rw))} />
      </TabelData>
      <p style={{ marginTop: '14px' }}>
        Sesuai dengan Surat Keterangan Pengantar dari Ketua RW {isi(d.pengantar_dari)} Nomor{' '}
        {isi(d.nomor_pengantar)} tanggal {tanggalIndo(d.tanggal_pengantar)} dengan ini
        menerangkan bahwa yang bersangkutan benar memiliki usaha {isi(d.usaha)}.
      </p>
      <p style={{ marginTop: '10px' }}>
        Surat keterangan ini dipergunakan untuk <Konteks nilai={d.keperluan} />.
      </p>
      <p style={{ marginTop: '14px' }}>
        Demikian surat keterangan ini kami buat untuk dipergunakan sebagaimana mestinya.
      </p>
    </Surat>
  )
}

function SuratSerbaGuna({ d, tanggal }: { d: Data; tanggal: string | null }) {
  const lahir = `${isi(d.tempat_lahir)}, ${tanggalPendek(d.tanggal_lahir)}`
  const footer = (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'flex-start',
        gap: '24px',
        marginTop: '28px',
      }}
    >
      <div style={{ textAlign: 'center', width: '300px' }}>
        <div>Tanda Tangan Yang bersangkutan</div>
        <div style={{ height: '72px' }} />
        <div style={{ fontWeight: 700, color: '#000', textDecoration: 'underline' }}>
          {isi(d.nama_pemohon)}
        </div>
      </div>
      <div style={{ textAlign: 'center', width: '300px' }}>
        <BlokTtdKanan tanggal={tanggal} />
      </div>
    </div>
  )
  return (
    <Surat
      judul="SURAT KETERANGAN SERBA GUNA"
      nomor={d.nomor as string | null}
      tanggal={tanggal}
      footer={footer}
    >
      <p style={{ margin: '0 0 4px' }}>
        Dengan ini Kepala Desa Cibodas Kecamatan Lembang Kabupaten Bandung Barat,
        menerangkan bahwa :
      </p>
      <TabelData indent={false}>
        <Baris label="N a m a" nilai={isi(d.nama_pemohon)} />
        <Baris label="NIK" nilai={isi(d.nik)} />
        <Baris label="Tempat Tgl Lahir" nilai={lahir} />
        <Baris label="Jenis Kelamin" nilai={isi(d.jenis_kelamin)} />
        <Baris label="Warganegara" nilai={isi(d.kewarganegaraan)} />
        <Baris label="Agama" nilai={isi(d.agama)} />
        <Baris label="Status Perkawinan" nilai={isi(d.status_perkawinan)} />
        <Baris label="Pekerjaan" nilai={isi(d.pekerjaan)} />
        <Baris label="Alamat" nilai={isi(alamatLengkap(d.alamat, d.rt, d.rw))} />
      </TabelData>
      <p style={{ marginTop: '14px' }}>
        Orang tersebut diatas adalah betul penduduk Desa Cibodas Kecamatan Lembang
        Kabupaten Bandung Barat, sesuai dengan surat pengantar dari Ketua Rw.{' '}
        {isi(d.pengantar_dari)} No. {isi(d.nomor_pengantar)}, Tanggal{' '}
        {tanggalIndo(d.tanggal_pengantar)}.
      </p>
      <p style={{ marginTop: '10px', fontWeight: 700, color: '#000' }}>
        Surat keterangan ini di gunakan untuk : {isi(d.maksud_tujuan)}.
      </p>
      <p style={{ marginTop: '14px' }}>
        Demikian surat keterangan serba guna ini kami buat, dan untuk dipergunakan
        sebagaimana mestinya.
      </p>
    </Surat>
  )
}

function SuratPindah({ d, tanggal }: { d: Data; tanggal: string | null }) {
  const lahir = `${isi(d.tempat_lahir)}, ${tanggalPendek(d.tanggal_lahir)}`
  const daftar = parsePengikut(d.daftar_pengikut)
  const pengikut = daftar.length > 0 ? daftar : []
  const barisKosong = Math.max(0, 3 - pengikut.length)
  const sel = { border: '1px solid #000', padding: '3px 5px' }
  return (
    <Surat
      judul="SURAT KETERANGAN PINDAH"
      nomor={d.nomor as string | null}
      tanggal={tanggal}
    >
      <TabelData indent={false}>
        <Baris label="1. Nama Lengkap" nilai={isi(d.nama)} />
        <Baris label="2. Jenis Kelamin" nilai={isi(d.jenis_kelamin)} />
        <Baris label="3. Tempat Tgl Lahir" nilai={lahir} />
        <Baris label="4. No. KTP/NIK" nilai={isi(d.nik)} />
        <Baris label="5. No. KK" nilai={isi(d.no_kk)} />
        <Baris label="6. Kewarganegaraan" nilai={isi(d.kewarganegaraan)} />
        <Baris label="7. Agama" nilai={isi(d.agama)} />
        <Baris label="8. Status Perkawinan" nilai={isi(d.status_perkawinan)} />
        <Baris label="9. Pekerjaan" nilai={isi(d.pekerjaan)} />
        <Baris label="10. Alamat Asal" nilai={isi(alamatLengkap(d.alamat_asal, d.rt, d.rw))} />
        <Baris label="11. Pada Tanggal" nilai={tanggalPendek(d.tanggal_pindah)} />
        <Baris label="12. Alasan Pindah" nilai={isi(d.alasan_pindah)} />
        <Baris label="Pindah Ke" nilai={isi(d.alamat_tujuan)} />
        <Baris label="Provinsi" nilai={isi(d.provinsi_tujuan)} />
        <Baris label="Kabupaten/Kota" nilai={isi(d.kabupaten_tujuan)} />
        <Baris label="Kecamatan" nilai={isi(d.kecamatan_tujuan)} />
        <Baris label="Desa/Kelurahan" nilai={isi(d.desa_tujuan)} />
        <Baris label="13. Pengikut" nilai={isi(d.pengikut)} />
      </TabelData>
      <table
        style={{
          width: '100%',
          borderCollapse: 'collapse',
          marginTop: '12px',
          fontSize: '10pt',
        }}
      >
        <thead>
          <tr>
            {['NO', 'Nama', 'Jenis Kelamin (L/P)', 'Umur', 'Status Perkawinan', 'Pendidikan', 'Nomor KTP/NIK', 'Ket.'].map(
              (h) => (
                <th key={h} style={{ ...sel, textAlign: 'center' }}>
                  {h}
                </th>
              )
            )}
          </tr>
        </thead>
        <tbody>
          {pengikut.map((p, i) => (
            <tr key={i}>
              <td style={{ ...sel, textAlign: 'center' }}>{i + 1}</td>
              <td style={{ ...sel, fontWeight: 700, color: '#000' }}>{isi(p.nama)}</td>
              <td style={{ ...sel, textAlign: 'center' }}>{isi(p.jenisKelamin)}</td>
              <td style={{ ...sel, textAlign: 'center' }}>{isi(p.umur)}</td>
              <td style={sel}>{isi(p.status)}</td>
              <td style={sel}>{isi(p.pendidikan)}</td>
              <td style={sel}>{isi(p.nik)}</td>
              <td style={sel}>{isi(p.ket)}</td>
            </tr>
          ))}
          {Array.from({ length: barisKosong }).map((_, i) => (
            <tr key={`kosong-${i}`}>
              {Array.from({ length: 8 }).map((__, j) => (
                <td key={j} style={sel}>
                  &nbsp;
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <p style={{ marginTop: '14px' }}>
        Berdasarkan surat pengantar dari Ketua RW. {isi(d.pengantar_dari)} Reg No :{' '}
        {isi(d.nomor_pengantar)} tanggal {tanggalPendek(d.tanggal_pengantar)}
      </p>
    </Surat>
  )
}

function SuratUmum({
  d,
  tanggal,
  judul,
  nomor,
  labelField,
}: {
  d: Data
  tanggal: string | null
  judul: string
  nomor: string | null
  labelField: { name: string; label: string }[]
}) {
  const teknis = [
    'id',
    'document_id',
    'created_at',
    'updated_at',
    'created_by',
    'nomor',
    'tanggal',
    'penandatangan_jabatan',
    'penandatangan_nama',
    'penandatangan_nipd',
  ]
  const baris = labelField.filter((f) => !teknis.includes(f.name))
  const isKonteks = (f: { name: string; label: string }) =>
    ['keterangan', 'keperluan', 'untuk_keperluan'].includes(f.name) ||
    /^(keterangan|keperluan)/i.test(f.label)
  return (
    <Surat judul={judul.toUpperCase()} nomor={nomor} tanggal={tanggal}>
      <Pembuka />
      <TabelData>
        {baris.map((f) => (
          <Baris key={f.name} label={f.label} nilai={isi(d[f.name])} tebal={isKonteks(f)} />
        ))}
      </TabelData>
      {Boolean(d.nomor_pengantar || d.pengantar_dari || d.tanggal_pengantar) && (
        <p style={{ marginTop: '14px' }}>
          Berdasarkan surat pengantar dari Ketua RT/RW {isi(d.pengantar_dari)} Nomor{' '}
          {isi(d.nomor_pengantar)} tanggal {tanggalIndo(d.tanggal_pengantar)}, yang
          bersangkutan berdomisili di Desa Cibodas Kecamatan Lembang Kabupaten Bandung Barat.
        </p>
      )}
      <p style={{ marginTop: '14px' }}>
        Demikian surat keterangan ini kami buat dengan sebenarnya dan untuk dipergunakan
        sebagaimana mestinya.
      </p>
    </Surat>
  )
}

export default function CetakSuratPage() {
  const params = useParams()
  const idDokumen = String(params.id ?? '')
  const [doc, setDoc] = useState<DokumenInduk | null>(null)
  const [detail, setDetail] = useState<Data>({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let aktif = true
    const muat = async () => {
      try {
        const supabase = createClient()
        const { data: docData, error: docErr } = await supabase
          .from('documents')
          // select('*') supaya halaman cetak tetap jalan walau kolom baru
          // (penanda tangan) belum ditambahkan ke database.
          .select(`
            *,
            document_types (
              name,
              code
            )
          `)
          .eq('id', idDokumen)
          .single()

        if (docErr || !docData) {
          if (aktif) setError(docErr?.message ?? 'Data surat tidak ditemukan.')
          return
        }

        const induk = docData as unknown as DokumenInduk
        const config = getSkType(induk.document_types?.code ?? '')
        let isiDetail: Data = {}

        if (config) {
          const { data: detailData, error: detailErr } = await supabase
            .from(config.detailTable)
            .select('*')
            .eq('document_id', induk.id)
            .maybeSingle()
          if (detailErr) {
            if (aktif) setError(detailErr.message)
            return
          }
          if (detailData) isiDetail = detailData as Data
        }

        if (aktif) {
          setDoc(induk)
          setDetail(isiDetail)
        }
      } catch (err) {
        if (aktif) setError(err instanceof Error ? err.message : 'Gagal memuat data surat.')
      } finally {
        if (aktif) setLoading(false)
      }
    }
    if (idDokumen) muat()
    return () => {
      aktif = false
    }
  }, [idDokumen])

  if (loading) {
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-sm text-slate-500">
        <RefreshCw className="h-6 w-6 animate-spin text-brand-600" />
        <span>Memuat surat...</span>
      </div>
    )
  }

  if (error || !doc) {
    return (
      <div className="mx-auto flex min-h-[50vh] max-w-md flex-col items-center justify-center gap-4 text-center">
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-red-50 text-red-600">
          <FileX className="h-6 w-6" />
        </div>
        <div>
          <h1 className="text-lg font-bold text-slate-900">Surat tidak ditemukan</h1>
          <p className="mt-1 text-sm text-slate-500">{error ?? 'Data surat tidak tersedia.'}</p>
        </div>
        <Link
          href="/modul-a/registrasi/data"
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand-700 px-4 text-sm font-medium text-white hover:bg-brand-800"
        >
          <ArrowLeft className="h-4 w-4" /> Kembali ke Data Surat
        </Link>
      </div>
    )
  }

  const kode = doc.document_types?.code ?? ''
  const config = getSkType(kode)
  const data = {
    ...detail,
    nomor: doc.nomor ?? doc.nomor_register ?? '',
    tanggal: doc.tanggal ?? '',
  }
  const tanggalSurat = doc.tanggal

  let surat: React.ReactNode
  if (kode === 'sk_kematian') {
    surat = <SuratKematian d={data} tanggal={tanggalSurat} />
  } else if (kode === 'sk_domisili') {
    surat = <SuratDomisili d={data} tanggal={tanggalSurat} />
  } else if (kode === 'sk_kelahiran') {
    surat = <SuratKelahiran d={data} tanggal={tanggalSurat} />
  } else if (kode === 'sk_ktm') {
    surat = <SuratKtm d={data} tanggal={tanggalSurat} />
  } else if (kode === 'sk_usaha') {
    surat = <SuratUsaha d={data} tanggal={tanggalSurat} />
  } else if (kode === 'sk_serbaguna') {
    surat = <SuratSerbaGuna d={data} tanggal={tanggalSurat} />
  } else if (kode === 'sk_pindah_datang' || kode === 'sk_pindah_keluar') {
    surat = <SuratPindah d={data} tanggal={tanggalSurat} />
  } else {
    surat = (
      <SuratUmum
        d={data}
        tanggal={tanggalSurat}
        judul={doc.document_types?.name ?? 'Surat Keterangan'}
        nomor={doc.nomor ?? doc.nomor_register}
        labelField={config?.fields ?? []}
      />
    )
  }

  return (
    <div>
      {/* Bilah aksi layar — tidak ikut tercetak */}
      <div className="tanpa-cetak mb-5 flex flex-wrap items-center justify-between gap-3 print:hidden">
        <Link
          href={`/modul-a/registrasi/data/${doc.id}`}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-brand-700 px-4 text-sm font-medium text-white shadow-sm hover:bg-brand-800"
        >
          <ArrowLeft className="h-4 w-4" /> Kembali ke Detail
        </Link>
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex h-10 items-center gap-2 rounded-xl bg-blue-600 px-5 text-sm font-semibold text-white shadow-sm hover:bg-blue-700"
        >
          <Printer className="h-4 w-4" /> Cetak Surat
        </button>
      </div>

      <PenandatanganContext.Provider
        value={{
          jabatan: (doc.penandatangan_jabatan ?? '').trim() || PENANDATANGAN_BAWAAN,
          nama: (doc.penandatangan_nama ?? '').trim(),
          nipd: (doc.penandatangan_nipd ?? '').trim(),
        }}
      >
        {surat}
      </PenandatanganContext.Provider>
    </div>
  )
}
