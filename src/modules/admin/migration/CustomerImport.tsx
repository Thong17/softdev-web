import { useRef, useState } from 'react'
import { Box } from '@mui/material'
import FileDownloadRoundedIcon from '@mui/icons-material/FileDownloadRounded'
import UploadFileRoundedIcon from '@mui/icons-material/UploadFileRounded'
import CloseRoundedIcon from '@mui/icons-material/CloseRounded'
import Button from 'components/shared/Button'
import { HintBox } from 'components/shared/HintBox'
import { StickyTable, ITableColumn } from 'components/shared/table/StickyTable'
import { TextHighlight } from 'components/shared/TextHighlight'
import Axios from 'constants/functions/Axios'
import useTheme from 'hooks/useTheme'
import useNotify from 'hooks/useNotify'
import useAlert from 'hooks/useAlert'
import { convertBufferToArrayBuffer, downloadBuffer } from 'utils'

export interface ICustomerImportRow {
  row: number
  phone: string
  fullName: string
  type: string
  companyName: string
  contactPerson: string
  taxId: string
  contact: string
  email: string
  telegram: string
  dateOfBirth: string
  address: string
  discount: number | string
  group: string
  source: string
  note: string
  errors: string[]
  warnings: string[]
}

type Column = 'row' | 'phone' | 'name' | 'type' | 'contact' | 'dateOfBirth' | 'address' | 'discount' | 'group' | 'problems' | 'action'
const columns: ITableColumn<Column>[] = [
  { id: 'row', label: 'Row', minWidth: 50 },
  { id: 'phone', label: 'Phone', minWidth: 110 },
  { id: 'name', label: 'Name', minWidth: 160 },
  { id: 'type', label: 'Type', minWidth: 90 },
  { id: 'contact', label: 'Contact', minWidth: 160 },
  { id: 'dateOfBirth', label: 'Birthday', minWidth: 95 },
  { id: 'address', label: 'Address', minWidth: 150 },
  { id: 'discount', label: 'Discount', minWidth: 70 },
  { id: 'group', label: 'Group / Source', minWidth: 110 },
  { id: 'problems', label: 'Problems', minWidth: 220 },
  { id: 'action', label: '', minWidth: 50, align: 'right' },
]

// Customer import from Excel: preview every row, remove the red ones, confirm
export const CustomerImport = () => {
  const { theme } = useTheme()
  const { notify } = useNotify()
  const confirm = useAlert()
  const fileInput = useRef<HTMLInputElement>(null)
  const [rows, setRows] = useState<ICustomerImportRow[]>([])
  const [fileName, setFileName] = useState('')
  const [loading, setLoading] = useState(false)
  const [downloading, setDownloading] = useState(false)

  const handleTemplate = () => {
    setDownloading(true)
    Axios({ method: 'GET', url: '/admin/migration/customer/template' })
      .then((response) => downloadBuffer(convertBufferToArrayBuffer(response?.data?.file?.data), response?.data?.name))
      .catch((err) => notify(err?.response?.data?.msg || 'Failed to download the template', 'error'))
      .finally(() => setDownloading(false))
  }

  const handleFile = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = '' // the same file can be chosen again after editing it
    if (!file) return
    const formData = new FormData()
    formData.append('excel', file)
    setLoading(true)
    Axios({ method: 'POST', url: '/admin/migration/customer/preview', body: formData, headers: { 'content-type': 'multipart/form-data' } })
      .then((response) => {
        setRows(response?.data?.data || [])
        setFileName(file.name)
      })
      .catch((err) => notify(err?.response?.data?.msg || 'This file could not be read', 'error'))
      .finally(() => setLoading(false))
  }

  const removeRow = (row: number) => setRows((prev) => prev.filter((item) => item.row !== row))
  const removeErrorRows = () => setRows((prev) => prev.filter((item) => !item.errors.length))

  const errorCount = rows.filter((item) => item.errors.length).length
  const warningCount = rows.filter((item) => item.warnings.length).length

  const handleImport = () => {
    if (!rows.length || errorCount) return
    confirm({
      title: 'Import customers?',
      description: `This creates ${rows.length} customer${rows.length === 1 ? '' : 's'}.${warningCount ? ` ${warningCount} row${warningCount === 1 ? ' has a warning' : 's have warnings'}; they will still be imported.` : ''}`,
      variant: 'info',
    })
      .then(() => {
        setLoading(true)
        Axios({ method: 'POST', url: '/admin/migration/customer/import', body: { rows } })
          .then((response) => {
            notify(response?.data?.msg, 'success')
            setRows([])
            setFileName('')
          })
          .catch((err) => {
            notify(err?.response?.data?.msg || 'Import failed', 'error')
            // Checked again on the server: show what it found (e.g. a phone added meanwhile)
            if (Array.isArray(err?.response?.data?.data)) setRows(err.response.data.data)
          })
          .finally(() => setLoading(false))
      })
      .catch(() => {})
  }

  const stacked = (lines: string[]) => {
    const shown = lines.filter(Boolean)
    if (!shown.length) return '--'
    return (
      <span style={{ display: 'flex', flexDirection: 'column' }}>
        <span>{shown[0]}</span>
        {shown.slice(1).map((line) => <span key={line} style={{ color: theme.text.tertiary, fontSize: 12 }}>{line}</span>)}
      </span>
    )
  }

  const tableRows = rows.map((item) => ({
    id: item.row,
    _dataId: item.errors.length ? 'error' : item.warnings.length ? 'warning' : undefined,
    row: item.row,
    phone: item.phone || '--',
    name: stacked([item.fullName, item.companyName, item.contactPerson && `Contact: ${item.contactPerson}`, item.taxId && `Tax ID: ${item.taxId}`]),
    type: item.type === 'BUSINESS'
      ? <TextHighlight text='Business' color={theme.color.info} size={11} />
      : item.type === 'INDIVIDUAL' ? 'Individual' : item.type || '--',
    contact: stacked([item.contact, item.email, item.telegram]),
    dateOfBirth: item.dateOfBirth || '--',
    address: item.address ? <span style={{ whiteSpace: 'normal' }}>{item.address}</span> : '--',
    discount: item.discount === '' ? '--' : `${item.discount}%`,
    group: stacked([item.group, item.source]),
    problems: (item.errors.length || item.warnings.length) ? (
      <span style={{ display: 'flex', flexDirection: 'column', gap: 2, whiteSpace: 'normal' }}>
        {item.errors.map((message) => <span key={message} style={{ color: theme.color.error }}>{message}</span>)}
        {item.warnings.map((message) => <span key={message} style={{ color: theme.color.warning }}>{message}</span>)}
      </span>
    ) : '--',
    action: (
      <Button
        onClick={() => removeRow(item.row)}
        style={{ minWidth: 0, padding: 6, backgroundColor: `${theme.color.error}18`, color: theme.color.error }}
        aria-label={`Remove row ${item.row}`}
      >
        <CloseRoundedIcon style={{ fontSize: 16 }} />
      </Button>
    ),
  }))

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <HintBox>
        Fill the template (one customer per row) and choose it here. PHONE is required and must be new; TYPE is INDIVIDUAL (default) or BUSINESS; BIRTHDAY is a date (YYYY-MM-DD); DISCOUNT is a percent from 0 to 100. Rows in red can't be imported: the phone already belongs to a customer, it repeats an earlier row, or a value is wrong. Remove them (or fix the file and choose it again), then Import. New customers start in the lowest tier.
      </HintBox>
      <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
        <Button loading={downloading} onClick={handleTemplate} style={{ backgroundColor: `${theme.color.success}22`, color: theme.color.success }}>
          <FileDownloadRoundedIcon style={{ fontSize: 18, marginRight: 6 }} />
          Download template
        </Button>
        <input ref={fileInput} type='file' accept='.xlsx,.xls' onChange={handleFile} style={{ display: 'none' }} />
        <Button loading={loading && !rows.length} onClick={() => fileInput.current?.click()} style={{ backgroundColor: `${theme.color.info}22`, color: theme.color.info }}>
          <UploadFileRoundedIcon style={{ fontSize: 18, marginRight: 6 }} />
          Choose Excel file
        </Button>
        {fileName && <span style={{ color: theme.text.tertiary, fontSize: 13 }}>{fileName}</span>}
      </div>

      {rows.length > 0 && (
        <>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'center' }}>
            <span style={{ flex: 1, minWidth: 220, color: theme.text.secondary, fontSize: 14 }}>
              {rows.length} row{rows.length === 1 ? '' : 's'}
              {errorCount > 0 && <span style={{ color: theme.color.error }}> · {errorCount} with errors</span>}
              {warningCount > 0 && <span style={{ color: theme.color.warning }}> · {warningCount} with warnings</span>}
            </span>
            {errorCount > 0 && (
              <Button onClick={removeErrorRows} style={{ backgroundColor: `${theme.color.error}18`, color: theme.color.error }}>
                Remove {errorCount} red row{errorCount === 1 ? '' : 's'}
              </Button>
            )}
            <Button
              onClick={() => { setRows([]); setFileName('') }}
              style={{ backgroundColor: `${theme.text.tertiary}22`, color: theme.text.secondary }}
            >
              Clear
            </Button>
            <Button
              loading={loading}
              disabled={errorCount > 0}
              onClick={handleImport}
              style={{ backgroundColor: `${theme.color.info}${errorCount ? '11' : '22'}`, color: theme.color.info }}
            >
              Import {rows.length}
            </Button>
          </div>
          <Box
            sx={{
              '& tr[data-id="error"] td': { backgroundColor: theme.color.error + '11' },
              '& tr[data-id="warning"] td': { backgroundColor: theme.color.warning + '0d' },
            }}
          >
            <StickyTable columns={columns} rows={tableRows} pagination={false} />
          </Box>
        </>
      )}
    </div>
  )
}
