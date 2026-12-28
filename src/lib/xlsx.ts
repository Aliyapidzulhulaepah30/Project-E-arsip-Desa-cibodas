import { buatZip } from './zip-util'

export type Baris = Record<string, unknown>

export type Lembar = {
  nama: string
  kolom: string[]
  baris: Baris[]
}

const XML_KEPALA = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'

function escapeXml(teks: string): string {
  return (
    teks
      // Buang karakter kontrol yang tidak sah di XML 1.0.
      .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;')
  )
}

function hurufKolom(indeks: number): string {
  let n = indeks + 1
  let hasil = ''
  while (n > 0) {
    const sisa = (n - 1) % 26
    hasil = String.fromCharCode(65 + sisa) + hasil
    n = Math.floor((n - 1) / 26)
  }
  return hasil
}

function selXml(ref: string, nilai: unknown, gaya: string): string {
  if (nilai === null || nilai === undefined) return ''
  if (typeof nilai === 'number' && Number.isFinite(nilai)) {
    return `<c r="${ref}"${gaya}><v>${nilai}</v></c>`
  }
  if (typeof nilai === 'boolean') {
    return `<c r="${ref}" t="b"${gaya}><v>${nilai ? 1 : 0}</v></c>`
  }
  const teks =
    typeof nilai === 'string'
      ? nilai
      : nilai instanceof Date
        ? nilai.toISOString()
        : JSON.stringify(nilai)
  return `<c r="${ref}" t="inlineStr"${gaya}><is><t xml:space="preserve">${escapeXml(teks)}</t></is></c>`
}

function lebarKolom(lembar: Lembar): number[] {
  return lembar.kolom.map((kolom) => {
    let terpanjang = kolom.length
    for (const baris of lembar.baris) {
      const nilai = baris[kolom]
      if (nilai === null || nilai === undefined) continue
      const panjang = String(nilai).length
      if (panjang > terpanjang) terpanjang = panjang
    }
    return Math.min(Math.max(terpanjang + 2, 10), 60)
  })
}

function xmlLembar(lembar: Lembar): string {
  const jumlahKolom = lembar.kolom.length
  const jumlahBaris = lembar.baris.length + 1
  const kolomTerakhir = hurufKolom(Math.max(jumlahKolom - 1, 0))
  const rentang = `A1:${kolomTerakhir}${jumlahBaris}`

  const barisXml: string[] = []

  const selHeader = lembar.kolom
    .map((nama, i) => selXml(`${hurufKolom(i)}1`, nama, ' s="1"'))
    .join('')
  barisXml.push(`<row r="1">${selHeader}</row>`)

  lembar.baris.forEach((baris, i) => {
    const nomor = i + 2
    const sel = lembar.kolom
      .map((kolom, j) => selXml(`${hurufKolom(j)}${nomor}`, baris[kolom], ''))
      .join('')
    barisXml.push(`<row r="${nomor}">${sel}</row>`)
  })

  const lebar = lebarKolom(lembar)
    .map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`)
    .join('')

  return (
    XML_KEPALA +
    '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    `<dimension ref="${rentang}"/>` +
    '<sheetViews><sheetView workbookViewId="0">' +
    '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>' +
    '</sheetView></sheetViews>' +
    '<sheetFormatPr defaultRowHeight="15"/>' +
    (lebar ? `<cols>${lebar}</cols>` : '') +
    `<sheetData>${barisXml.join('')}</sheetData>` +
    `<autoFilter ref="${rentang}"/>` +
    '</worksheet>'
  )
}

function xmlGaya(): string {
  return (
    XML_KEPALA +
    '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' +
    '<fonts count="2">' +
    '<font><sz val="11"/><name val="Calibri"/></font>' +
    '<font><b/><sz val="11"/><name val="Calibri"/></font>' +
    '</fonts>' +
    '<fills count="2">' +
    '<fill><patternFill patternType="none"/></fill>' +
    '<fill><patternFill patternType="gray125"/></fill>' +
    '</fills>' +
    '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="2">' +
    '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
    '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>' +
    '</cellXfs>' +
    '<cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>' +
    '</styleSheet>'
  )
}

/**
 * Susun buku kerja Excel (.xlsx) dari beberapa lembar. Header dilem di baris 1
 * dengan filter; semua sel teks disimpan sebagai teks supaya nol di depan
 * (nomor register) dan tanggal tidak berubah.
 */
export function buatWorkbook(lembar: Lembar[], waktu: Date): Uint8Array {
  const berkas: { nama: string; isi: Uint8Array }[] = []

  const tipeKonten =
    XML_KEPALA +
    '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">' +
    '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>' +
    '<Default Extension="xml" ContentType="application/xml"/>' +
    '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' +
    lembar
      .map(
        (_, i) =>
          `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`
      )
      .join('') +
    '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
    '</Types>'

  const relAkar =
    XML_KEPALA +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>' +
    '</Relationships>'

  const workbook =
    XML_KEPALA +
    '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">' +
    '<sheets>' +
    lembar
      .map(
        (l, i) =>
          `<sheet name="${escapeXml(l.nama)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`
      )
      .join('') +
    '</sheets>' +
    '</workbook>'

  const relWorkbook =
    XML_KEPALA +
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' +
    lembar
      .map(
        (_, i) =>
          `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`
      )
      .join('') +
    `<Relationship Id="rId${lembar.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>` +
    '</Relationships>'

  const teks = (isi: string) => new TextEncoder().encode(isi)

  berkas.push({ nama: '[Content_Types].xml', isi: teks(tipeKonten) })
  berkas.push({ nama: '_rels/.rels', isi: teks(relAkar) })
  berkas.push({ nama: 'xl/workbook.xml', isi: teks(workbook) })
  berkas.push({ nama: 'xl/_rels/workbook.xml.rels', isi: teks(relWorkbook) })
  berkas.push({ nama: 'xl/styles.xml', isi: teks(xmlGaya()) })
  lembar.forEach((l, i) => {
    berkas.push({ nama: `xl/worksheets/sheet${i + 1}.xml`, isi: teks(xmlLembar(l)) })
  })

  return buatZip(berkas, waktu)
}
