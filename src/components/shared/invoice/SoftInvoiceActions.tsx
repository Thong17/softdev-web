import { CSSProperties, useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useReactToPrint } from 'react-to-print'
import { CircularProgress, IconButton, Tooltip } from '@mui/material'
import PrintRoundedIcon from '@mui/icons-material/PrintRounded'
import PictureAsPdfRoundedIcon from '@mui/icons-material/PictureAsPdfRounded'
import DescriptionRoundedIcon from '@mui/icons-material/DescriptionRounded'
import ReceiptRoundedIcon from '@mui/icons-material/ReceiptRounded'
import { AlertDialog } from 'components/shared/table/AlertDialog'
import { DialogTitle } from 'components/shared/DialogTitle'
import Axios from 'constants/functions/Axios'
import useTheme from 'hooks/useTheme'
import useWeb from 'hooks/useWeb'
import useNotify from 'hooks/useNotify'
import useLanguage from 'hooks/useLanguage'
import { CustomButton } from 'styles'
import { exportElementPdf, PaperSize, paperHeightPx, paperWidthPx, waitForImages } from 'utils/pdf'
import { handleReceiptPrint, initQzTray } from 'utils/printer'
import { currencyFormat, timeFormat } from 'utils'
import { IInvoiceData, InvoiceDocument } from './InvoiceDocument'

// Printed on the receipt; capitalised, so a reprint never opens the cash
// drawer (the receipt does that only for 'cash')
const receiptMethod = { cash: 'Cash', transfer: 'Transfer', loan: 'Loan', later: 'Credit' }

const papers: { value: PaperSize, label: string, size: string }[] = [
  { value: 'A4', label: 'A4', size: '210 × 297 mm' },
  { value: 'A5', label: 'A5', size: '148 × 210 mm' },
]

// "Export Invoice" for one sale (paymentId) or a group payment (groupId): a
// dialog to pick A4 / A5, preview, then Print or Save PDF. Shows nothing
// unless Store Config › Soft Invoice is turned on.
// `variant='icon'` is a small print icon for table rows: it loads nothing
// until clicked, then says so if Soft Invoice is off.
// `variant='auto'` has no button: it opens the dialog as soon as it's shown
// (e.g. right after collecting a payment) and calls onClose when it's done,
// or straight away when Soft Invoice is off.
export const SoftInvoiceActions = ({ paymentId, groupId, style, variant = 'button', onClose }: { paymentId?: string | null, groupId?: string | null, style?: CSSProperties, variant?: 'button' | 'icon' | 'auto', onClose?: () => void }) => {
  const isAuto = variant === 'auto'
  // Both load on demand rather than ahead
  const isIcon = variant === 'icon' || isAuto
  const { theme } = useTheme()
  const { width } = useWeb()
  const { notify } = useNotify()
  const { language } = useLanguage()
  const t = (key: string, fallback: string) => (language[key] as string) || fallback
  const [data, setData] = useState<IInvoiceData | null>(null)
  const [enabled, setEnabled] = useState(false)
  const [open, setOpen] = useState(false)
  const [loading, setLoading] = useState(false)
  const [paper, setPaper] = useState<PaperSize>('A4')
  const [defaultPaper, setDefaultPaper] = useState<PaperSize>('A4')
  const [busy, setBusy] = useState<'print' | 'pdf' | 'receipt' | null>(null)
  const documentRef = useRef<HTMLDivElement>(null)
  const url = groupId ? `/sale/payment/invoice/group/${groupId}` : paymentId ? `/sale/payment/invoice/${paymentId}` : null

  const load = () => url
    ? Axios({ method: 'GET', url }).then((response) => {
      const result = response?.data?.data
      setData(result)
      return result
    })
    : Promise.resolve(null)

  // Learn whether soft invoices are on, and the default paper size
  useEffect(() => {
    setData(null)
    setEnabled(false)
    if (isIcon) return
    load()
      .then((result) => {
        setEnabled(!!result?.setting?.enabled)
        if (result?.setting?.paperSize) setDefaultPaper(result.setting.paperSize)
      })
      .catch(() => setEnabled(false))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url])

  // Opening reloads the sale so the invoice shows it as it is now
  const handleOpen = () => {
    if (isIcon) {
      // Not loaded yet: learn the setting first, open only when it's on
      setLoading(true)
      load()
        .then((result) => {
          if (!result?.setting?.enabled) {
            // Asked for: say why nothing opens; shown by itself: just stop
            if (isAuto) return onClose?.()
            return notify(t('SOFT_INVOICE_OFF', 'Soft Invoice is turned off (Store › Printing)'), 'error')
          }
          setEnabled(true)
          setPaper(result.setting.paperSize || 'A4')
          setOpen(true)
        })
        .catch((err) => {
          notify(err?.response?.data?.msg || t('COULD_NOT_LOAD_INVOICE', 'Could not load the invoice'), 'error')
          if (isAuto) onClose?.()
        })
        .finally(() => setLoading(false))
      return
    }
    setPaper(defaultPaper)
    setOpen(true)
    setLoading(true)
    load()
      .catch((err) => notify(err?.response?.data?.msg || t('COULD_NOT_LOAD_INVOICE', 'Could not load the invoice'), 'error'))
      .finally(() => setLoading(false))
  }

  // Auto: open once it's shown, for its sale
  useEffect(() => {
    if (isAuto && url) handleOpen()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isAuto, url])

  const closeDialog = () => {
    if (busy) return
    setOpen(false)
    onClose?.()
  }

  const invoiceNo = data?.group?.invoice || data?.payment?.invoice || 'invoice'

  const print = useReactToPrint({
    content: () => documentRef.current,
    documentTitle: invoiceNo,
    pageStyle: `@page { size: ${paper}; margin: 0 } html, body { margin: 0 }`,
    onBeforeGetContent: () => (documentRef.current ? waitForImages(documentRef.current).then(() => undefined) : Promise.resolve()),
    onAfterPrint: () => setBusy(null),
    onPrintError: () => {
      setBusy(null)
      notify(t('COULD_NOT_OPEN_PRINT', 'Could not open the print window'), 'error')
    },
  })

  const handlePrint = () => {
    if (busy || !documentRef.current) return
    setBusy('print')
    print()
  }

  const handlePdf = () => {
    if (busy || !documentRef.current) return
    setBusy('pdf')
    const element = documentRef.current
    waitForImages(element)
      .then(() => exportElementPdf(element, `${invoiceNo}.pdf`, paper))
      .catch((err) => notify(err?.message || t('COULD_NOT_CREATE_PDF', 'Could not create the PDF'), 'error'))
      .finally(() => setBusy(null))
  }

  // The customer receipt on the thermal receipt printer (QZ Tray), as at
  // Cashing; one sale only
  const handleReceipt = async () => {
    const sale = data?.payment
    if (busy || !sale || data?.group) return
    setBusy('receipt')
    try {
      const setting = (await Axios({ method: 'GET', url: '/organize/store/getTelegramSetting' }))?.data?.data || {}
      if (!setting.receiptPrinterName) throw new Error(t('NO_RECEIPT_PRINTER', 'No receipt printer is set (Store › Printing)'))
      await initQzTray().catch(() => { throw new Error(t('RECEIPT_PRINTING_UNAVAILABLE', 'Receipt printing is not available on this device')) })
      const [discount] = sale.discounts || []
      const [tax] = sale.services || []
      await handleReceiptPrint({
        name: data?.store?.name,
        invoice: sale.invoice,
        cashier: sale.createdBy?.username,
        createdAt: timeFormat(sale.createdAt, 'YYYY-MM-DD HH:mm'),
        transactions: (sale.transactions || []).map((item) => ({
          item: item.product?.name?.English ?? item.description,
          qty: item.quantity,
          disc: currencyFormat(item.discount?.value, item.discount?.type, 0, true) + (item.discount?.isFixed ? ' Fixed' : ''),
          price: currencyFormat(item.price, item.currency, 0, true),
          total: currencyFormat(item.total?.value, item.total?.currency, 0, true),
          options: (item.options || []).map((option) => ({ name: option.property?.name?.English, value: option.name?.English })),
        })),
        subtotal: currencyFormat(sale.subtotal?.USD, 'USD', 0, true),
        discount: currencyFormat(discount?.value, discount?.type, 0, true) + (discount?.isFixed ? ' Fixed' : ''),
        tax: currencyFormat(tax?.value, tax?.type, 0, true),
        total: currencyFormat(sale.total?.value, sale.total?.currency, 0, true),
        address: data?.store?.address,
        footer: data?.store?.other,
        paymentMethod: receiptMethod[sale.paymentMethod] || sale.paymentMethod,
      } as any, setting.receiptPrinterName, setting.receiptPrinterCharPerLine || 48)
      notify(t('RECEIPT_SENT', 'Receipt sent to the printer'), 'success')
    } catch (err: any) {
      notify(err?.response?.data?.msg || err?.message || t('COULD_NOT_PRINT_RECEIPT', 'Could not print the receipt'), 'error')
    } finally {
      setBusy(null)
    }
  }

  if (!url || (!isIcon && !enabled)) return null

  // The preview is the real document, scaled down to fit the dialog
  const previewWidth = width < 1024 ? Math.min(width - 80, 360) : 360
  const scale = previewWidth / paperWidthPx[paper]

  return (
    <>
      {isAuto ? null : isIcon ? (
        <Tooltip title={t('EXPORT_INVOICE', 'Export Invoice')}>
          <span>
            <IconButton
              size='small'
              disabled={loading && !open}
              onClick={(event) => {
                event.stopPropagation()
                handleOpen()
              }}
              style={{ backgroundColor: `${theme.color.info}22`, borderRadius: theme.radius.primary, color: theme.color.info, ...style }}
            >
              {loading && !open ? <CircularProgress size={16} style={{ color: theme.color.info }} /> : <PrintRoundedIcon style={{ fontSize: 18 }} />}
            </IconButton>
          </span>
        </Tooltip>
      ) : (
        <CustomButton
          styled={theme}
          onClick={handleOpen}
          style={{ backgroundColor: `${theme.color.info}22`, color: theme.color.info, width: '100%', ...style }}
        >
          <DescriptionRoundedIcon style={{ fontSize: 19, marginRight: 5 }} />
          {t('EXPORT_INVOICE', 'Export Invoice')}
        </CustomButton>
      )}

      {/* AlertDialog leaves an empty <div> where it's placed, which would take
          a slot (and a gap) in the button row; the dialog itself opens over
          the page, so the placeholder can be hidden */}
      <span style={{ display: 'none' }}>
      <AlertDialog isOpen={open} handleClose={closeDialog}>
        <DialogTitle title={`${t('EXPORT_INVOICE', 'Export Invoice')}${data ? ` · ${invoiceNo}` : ''}`} onClose={closeDialog} />
        <div style={{ display: 'flex', flexDirection: width < 1024 ? 'column' : 'row', gap: 20, padding: '0 20px 20px 20px', boxSizing: 'border-box' }}>
          {/* Preview */}
          <div
            style={{
              width: previewWidth,
              height: paperHeightPx[paper] * scale,
              flexShrink: 0,
              overflow: 'hidden',
              borderRadius: theme.radius.secondary,
              border: theme.border.quaternary,
              backgroundColor: '#ffffff',
              position: 'relative',
            }}
          >
            {loading || !data ? (
              <div style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center' }}><CircularProgress size={24} /></div>
            ) : (
              <div style={{ transform: `scale(${scale})`, transformOrigin: 'top left', width: paperWidthPx[paper] }}>
                <InvoiceDocument data={data} paperSize={paper} />
              </div>
            )}
          </div>

          {/* Paper size and actions */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 12, minWidth: 220 }}>
            <span style={{ color: theme.text.secondary, fontSize: 14 }}>{t('PAPER_SIZE', 'Paper size')}</span>
            {papers.map((option) => {
              const active = paper === option.value
              return (
                <div
                  key={option.value}
                  role='button'
                  onClick={() => !busy && setPaper(option.value)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    padding: '10px 14px',
                    borderRadius: theme.radius.secondary,
                    border: active ? `1px solid ${theme.color.info}` : theme.border.quaternary,
                    backgroundColor: active ? `${theme.color.info}14` : 'transparent',
                    color: active ? theme.color.info : theme.text.secondary,
                    cursor: busy ? 'default' : 'pointer',
                  }}
                >
                  <b>{option.label}</b>
                  <span style={{ fontSize: 13, opacity: 0.8 }}>{option.size}</span>
                </div>
              )
            })}
            <div style={{ flex: 1 }} />
            <CustomButton
              styled={theme}
              onClick={handlePrint}
              disabled={!data || loading || !!busy}
              style={{ backgroundColor: `${theme.color.info}22`, color: theme.color.info, width: '100%' }}
            >
              {busy === 'print' ? <CircularProgress size={14} style={{ color: theme.color.info, marginRight: 6 }} /> : <PrintRoundedIcon style={{ fontSize: 19, marginRight: 6 }} />}
              {t('PRINT', 'Print')}
            </CustomButton>
            <CustomButton
              styled={theme}
              onClick={handlePdf}
              disabled={!data || loading || !!busy}
              style={{ backgroundColor: `${theme.color.error}22`, color: theme.color.error, width: '100%' }}
            >
              {busy === 'pdf' ? <CircularProgress size={14} style={{ color: theme.color.error, marginRight: 6 }} /> : <PictureAsPdfRoundedIcon style={{ fontSize: 19, marginRight: 6 }} />}
              {t('SAVE_PDF', 'Save PDF')}
            </CustomButton>
            {/* The small thermal receipt, for one sale */}
            {data?.payment && !data?.group && (
              <CustomButton
                styled={theme}
                onClick={handleReceipt}
                disabled={loading || !!busy}
                style={{ backgroundColor: `${theme.color.warning}22`, color: theme.color.warning, width: '100%' }}
              >
                {busy === 'receipt' ? <CircularProgress size={14} style={{ color: theme.color.warning, marginRight: 6 }} /> : <ReceiptRoundedIcon style={{ fontSize: 19, marginRight: 6 }} />}
                {t('PRINT_RECEIPT', 'Print Receipt')}
              </CustomButton>
            )}
          </div>
        </div>
      </AlertDialog>
      </span>

      {/* Full size, off screen: what is printed and captured into the PDF.
          It goes straight into <body>: inside the page, parent styles such as
          Cashing's "& span { color }" would recolor the invoice's text */}
      {open && data && createPortal(
        <div style={{ position: 'fixed', left: -10000, top: 0 }} aria-hidden>
          <InvoiceDocument ref={documentRef} data={data} paperSize={paper} />
        </div>,
        document.body,
      )}
    </>
  )
}
