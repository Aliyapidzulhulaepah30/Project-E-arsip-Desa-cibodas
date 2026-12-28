import { deflateRawSync } from 'node:zlib'

/** Waktu format DOS untuk header ZIP (tanggal & jam lokal). */
export function tanggalDos(waktu: Date): { jam: number; tanggal: number } {
  const tahun = Math.max(waktu.getFullYear(), 1980)
  return {
    jam: (waktu.getHours() << 11) | (waktu.getMinutes() << 5) | (waktu.getSeconds() >> 1),
    tanggal: ((tahun - 1980) << 9) | ((waktu.getMonth() + 1) << 5) | waktu.getDate(),
  }
}

const TABEL_CRC32 = (() => {
  const tabel = new Uint32Array(256)
  for (let n = 0; n < 256; n++) {
    let c = n
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
    }
    tabel[n] = c >>> 0
  }
  return tabel
})()

/** CRC32 (IEEE) untuk satu berkas ZIP. */
export function crc32(data: Uint8Array): number {
  let crc = 0xffffffff
  for (let i = 0; i < data.length; i++) {
    crc = TABEL_CRC32[(crc ^ data[i]) & 0xff] ^ (crc >>> 8)
  }
  return (crc ^ 0xffffffff) >>> 0
}

/** Pisahkan nama berkas menjadi bagian dasar dan ekstensi untuk penomoran ganda. */
export function pecahNama(nama: string): { dasar: string; ekstensi: string } {
  const titik = nama.lastIndexOf('.')
  if (titik <= 0) return { dasar: nama, ekstensi: '' }
  return { dasar: nama.slice(0, titik), ekstensi: nama.slice(titik) }
}

/** Satu berkas yang akan dimasukkan ke ZIP aliran; isi dimuat saat gilirannya. */
export type EntriZip = {
  nama: string
  muat: () => Promise<Uint8Array> | Uint8Array
}

const UKURAN_POTONGAN = 64 * 1024
const MAKS_ZIP32 = 0xffffffff

/**
 * Alirkan entri ZIP satu per satu sebagai ReadableStream dengan metode "store"
 * (tanpa kompresi). Dipakai untuk backup berisi berkas besar: server hanya
 * memegang satu berkas di memori dan mengikuti kecepatan unduhan pengguna.
 */
export function alirZip(entri: EntriZip[], waktu: Date): ReadableStream<Uint8Array> {
  const iterator = (async function* (): AsyncGenerator<Uint8Array> {
    const { jam, tanggal } = tanggalDos(waktu)
    const pusat: Uint8Array[] = []
    let offset = 0

    for (const item of entri) {
      const isi = await item.muat()
      const nama = Buffer.from(item.nama, 'utf8')

      if (offset + 30 + nama.length + isi.length > MAKS_ZIP32) {
        throw new Error('Ukuran backup melebihi batas 4 GB untuk format ZIP.')
      }

      const mulai = offset
      const crc = crc32(isi)

      const kepala = Buffer.alloc(30)
      kepala.writeUInt32LE(0x04034b50, 0)
      kepala.writeUInt16LE(20, 4)
      kepala.writeUInt16LE(0x0800, 6)
      kepala.writeUInt16LE(0, 8)
      kepala.writeUInt16LE(jam, 10)
      kepala.writeUInt16LE(tanggal, 12)
      kepala.writeUInt32LE(crc, 14)
      kepala.writeUInt32LE(isi.length, 18)
      kepala.writeUInt32LE(isi.length, 22)
      kepala.writeUInt16LE(nama.length, 26)
      kepala.writeUInt16LE(0, 28)

      offset += 30 + nama.length + isi.length

      yield kepala
      yield nama
      for (let i = 0; i < isi.length; i += UKURAN_POTONGAN) {
        yield isi.subarray(i, i + UKURAN_POTONGAN)
      }

      const entriPusat = Buffer.alloc(46)
      entriPusat.writeUInt32LE(0x02014b50, 0)
      entriPusat.writeUInt16LE(20, 4)
      entriPusat.writeUInt16LE(20, 6)
      entriPusat.writeUInt16LE(0x0800, 8)
      entriPusat.writeUInt16LE(0, 10)
      entriPusat.writeUInt16LE(jam, 12)
      entriPusat.writeUInt16LE(tanggal, 14)
      entriPusat.writeUInt32LE(crc, 16)
      entriPusat.writeUInt32LE(isi.length, 20)
      entriPusat.writeUInt32LE(isi.length, 24)
      entriPusat.writeUInt16LE(nama.length, 28)
      entriPusat.writeUInt16LE(0, 30)
      entriPusat.writeUInt16LE(0, 32)
      entriPusat.writeUInt16LE(0, 34)
      entriPusat.writeUInt16LE(0, 36)
      entriPusat.writeUInt32LE(0, 38)
      entriPusat.writeUInt32LE(mulai, 42)

      pusat.push(entriPusat, nama)
    }

    const isiPusat = Buffer.concat(pusat)
    const akhir = Buffer.alloc(22)
    akhir.writeUInt32LE(0x06054b50, 0)
    akhir.writeUInt16LE(0, 4)
    akhir.writeUInt16LE(0, 6)
    akhir.writeUInt16LE(entri.length, 8)
    akhir.writeUInt16LE(entri.length, 10)
    akhir.writeUInt32LE(isiPusat.length, 12)
    akhir.writeUInt32LE(offset, 16)
    akhir.writeUInt16LE(0, 20)

    yield isiPusat
    yield akhir
  })()

  return new ReadableStream<Uint8Array>({
    async pull(controller) {
      const { value, done } = await iterator.next()
      if (done) {
        controller.close()
        return
      }
      controller.enqueue(value)
    },
    async cancel() {
      await iterator.return(undefined)
    },
  })
}

/**
 * Susun arsip ZIP di memori dari daftar berkas lengkap (dipakai untuk workbook
 * XLSX). Berkas kecil dipadatkan dengan deflate; bila hasilnya tidak lebih
 * kecil, disimpan apa adanya.
 */
export function buatZip(berkas: { nama: string; isi: Uint8Array }[], waktu: Date): Uint8Array {
  const { jam, tanggal } = tanggalDos(waktu)
  const lokal: Buffer[] = []
  const pusat: Buffer[] = []
  let offset = 0

  for (const item of berkas) {
    const nama = Buffer.from(item.nama, 'utf8')
    const asli = item.isi
    const crc = crc32(asli)
    const dipadatkan = deflateRawSync(asli)
    const pakaiDeflate = dipadatkan.length < asli.length
    const isi = pakaiDeflate ? dipadatkan : asli
    const metode = pakaiDeflate ? 8 : 0

    const kepala = Buffer.alloc(30)
    kepala.writeUInt32LE(0x04034b50, 0)
    kepala.writeUInt16LE(20, 4)
    kepala.writeUInt16LE(0x0800, 6)
    kepala.writeUInt16LE(metode, 8)
    kepala.writeUInt16LE(jam, 10)
    kepala.writeUInt16LE(tanggal, 12)
    kepala.writeUInt32LE(crc, 14)
    kepala.writeUInt32LE(isi.length, 18)
    kepala.writeUInt32LE(asli.length, 22)
    kepala.writeUInt16LE(nama.length, 26)
    kepala.writeUInt16LE(0, 28)

    lokal.push(kepala, nama, Buffer.from(isi))

    const entri = Buffer.alloc(46)
    entri.writeUInt32LE(0x02014b50, 0)
    entri.writeUInt16LE(20, 4)
    entri.writeUInt16LE(20, 6)
    entri.writeUInt16LE(0x0800, 8)
    entri.writeUInt16LE(metode, 10)
    entri.writeUInt16LE(jam, 12)
    entri.writeUInt16LE(tanggal, 14)
    entri.writeUInt32LE(crc, 16)
    entri.writeUInt32LE(isi.length, 20)
    entri.writeUInt32LE(asli.length, 24)
    entri.writeUInt16LE(nama.length, 28)
    entri.writeUInt16LE(0, 30)
    entri.writeUInt16LE(0, 32)
    entri.writeUInt16LE(0, 34)
    entri.writeUInt16LE(0, 36)
    entri.writeUInt32LE(0, 38)
    entri.writeUInt32LE(offset, 42)

    pusat.push(entri, nama)
    offset += kepala.length + nama.length + isi.length
  }

  const isiPusat = Buffer.concat(pusat)
  const akhir = Buffer.alloc(22)
  akhir.writeUInt32LE(0x06054b50, 0)
  akhir.writeUInt16LE(0, 4)
  akhir.writeUInt16LE(0, 6)
  akhir.writeUInt16LE(berkas.length, 8)
  akhir.writeUInt16LE(berkas.length, 10)
  akhir.writeUInt32LE(isiPusat.length, 12)
  akhir.writeUInt32LE(offset, 16)
  akhir.writeUInt16LE(0, 20)

  return new Uint8Array(Buffer.concat([...lokal, isiPusat, akhir]))
}
