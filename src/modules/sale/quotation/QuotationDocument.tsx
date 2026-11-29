import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import { InvoiceDocument } from 'components/shared/invoice/InvoiceDocument'
import { exportElementPdf, waitForImages } from 'utils/pdf'

// A saved quotation as an A4 PDF, laid out like the sale invoice (Khmer over
// English labels). It's rendered off screen as HTML and captured, so Khmer
// text and the store font are shaped by the browser.
// The copy goes straight into <body>: inside the page, parent styles could
// recolour its text (see SoftInvoiceActions).
export const QuotationPdfExporter = ({ quotation, store, onDone }: any) => {
  const documentRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!quotation || !documentRef.current) return
    let cancelled = false
    const element = documentRef.current
    // Wait for the logo so it is part of the capture
    waitForImages(element)
      .then(async () => {
        if (cancelled) return
        await exportElementPdf(element, `${quotation.invoice}.pdf`, 'A4')
        if (!cancelled) onDone(null)
      })
      .catch((err) => {
        if (!cancelled) onDone(err)
      })
    return () => {
      cancelled = true
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quotation])

  if (!quotation) return null
  return createPortal(
    <div style={{ position: 'fixed', left: -10000, top: 0 }} aria-hidden>
      <InvoiceDocument
        ref={documentRef}
        kind='quotation'
        paperSize='A4'
        data={{ store, setting: {}, payment: { ...quotation, transactions: quotation.items || [] } }}
      />
    </div>,
    document.body,
  )
}
