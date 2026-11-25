'use client'

import { useEffect, useRef } from 'react'
import JsBarcode from 'jsbarcode'

/**
 * Barcode Code 128 yang digambar `jsbarcode` ke elemen <svg> di browser.
 * SVG dibuat responsif (lebar mengikuti wadah, rasio tetap) supaya tidak
 * terdistorsi saat diperbesar — lihat bagian 4 dan 9 design.md.
 */
export default function BarcodeSvg({
  value,
  height = 64,
  showText = true,
}: {
  value: string
  height?: number
  showText?: boolean
}) {
  const ref = useRef<SVGSVGElement>(null)

  useEffect(() => {
    if (!ref.current || !value) return

    JsBarcode(ref.current, value, {
      format: 'CODE128',
      height,
      displayValue: showText,
      width: 2,
      // Zona tenang kiri-kanan setara ±10 modul (≥ 3 mm saat label dicetak).
      margin: 24,
      fontSize: 16,
      textMargin: 2,
      lineColor: '#0f172a',
      background: 'transparent',
    })
  }, [value, height, showText])

  return (
    <svg
      ref={ref}
      role="img"
      aria-label={`Barcode ${value}`}
      className="block w-full h-auto"
    />
  )
}
