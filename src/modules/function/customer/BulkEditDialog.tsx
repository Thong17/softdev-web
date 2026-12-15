import { useEffect, useMemo, useState } from 'react'
import { Box, Checkbox, IconButton, Switch, Tooltip } from '@mui/material'
import UndoRoundedIcon from '@mui/icons-material/UndoRounded'
import ErrorOutlineRoundedIcon from '@mui/icons-material/ErrorOutlineRounded'
import { AlertDialog } from 'components/shared/table/AlertDialog'
import { DialogTitle } from 'components/shared/DialogTitle'
import { StickyTable, ITableColumn } from 'components/shared/table/StickyTable'
import Button from 'components/shared/Button'
import Axios from 'constants/functions/Axios'
import useTheme from 'hooks/useTheme'
import useNotify from 'hooks/useNotify'
import useAlert from 'hooks/useAlert'
import useLanguage from 'hooks/useLanguage'
import { debounce } from 'utils'
import { defaultGroups, defaultSources } from './Form'

// The fields the dialog edits, in column order. `tier` is one select: Auto
// (earned by spending) or a tier, which locks it.
type FieldKey = 'displayName' | 'fullName' | 'type' | 'companyName' | 'group' | 'source' | 'discount' | 'tier' | 'telegram' | 'email' | 'address' | 'note'
interface IField { key: FieldKey, label: string, fallback: string, width: number, kind: 'text' | 'number' | 'select' | 'list' }

const fields: IField[] = [
  { key: 'displayName', label: 'PHONE', fallback: 'Phone', width: 130, kind: 'text' },
  { key: 'fullName', label: 'FULL_NAME', fallback: 'Name', width: 160, kind: 'text' },
  { key: 'type', label: 'TYPE', fallback: 'Type', width: 115, kind: 'select' },
  { key: 'companyName', label: 'COMPANY_NAME', fallback: 'Company', width: 150, kind: 'text' },
  { key: 'group', label: 'GROUP', fallback: 'Group', width: 130, kind: 'list' },
  { key: 'source', label: 'INCOME_SOURCE', fallback: 'Source', width: 120, kind: 'list' },
  { key: 'discount', label: 'DISCOUNT', fallback: 'Discount', width: 80, kind: 'number' },
  { key: 'tier', label: 'TIER', fallback: 'Tier', width: 120, kind: 'select' },
  { key: 'telegram', label: 'TELEGRAM', fallback: 'Telegram', width: 130, kind: 'text' },
  { key: 'email', label: 'EMAIL', fallback: 'Email', width: 170, kind: 'text' },
  { key: 'address', label: 'ADDRESS', fallback: 'Address', width: 190, kind: 'text' },
  { key: 'note', label: 'NOTE', fallback: 'Note', width: 170, kind: 'text' },
]

// Unsaved changes per customer, kept apart from the page on screen so they
// survive paging, searching and filtering. `base` is the customer as loaded
// when first edited (its updatedAt tells the server whether someone else
// saved it since).
interface IDraft { base: any, changes: Partial<Record<FieldKey, string>> }

const AUTO = 'auto'
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

// The value a field starts with, as the text the cell edits
const originalOf = (customer: any, key: FieldKey): string => {
  if (key === 'tier') return customer.tierLocked && customer.tier?._id ? customer.tier._id : AUTO
  if (key === 'type') return customer.type || 'INDIVIDUAL'
  if (key === 'discount') return String(customer.discount ?? 0)
  return customer[key] ?? ''
}

// Why a value can't be saved, or '' when it can
const problemOf = (key: FieldKey, value: string): string => {
  if (key === 'displayName' && !value.trim()) return 'Phone is required'
  if (key === 'discount' && value.trim() !== '' && (!/^\d+(\.\d+)?$/.test(value.trim()) || Number(value) > 100)) return 'Discount is 0 to 100'
  if (key === 'email' && value.trim() && !emailPattern.test(value.trim())) return 'Invalid email'
  return ''
}

// Draft changes as the API takes them
const toPayload = (changes: IDraft['changes']) => {
  const body: any = {}
  Object.entries(changes).forEach(([key, value]) => {
    if (key === 'tier') Object.assign(body, value === AUTO ? { tierLocked: false } : { tier: value, tierLocked: true })
    else if (key === 'discount') body.discount = value === '' ? 0 : Number(value)
    else body[key] = (value as string).trim()
  })
  return body
}

// Filters carried from the customer list (page and size are the dialog's own)
const listFilterKeys = ['search', 'group', 'tier', 'owing', 'inactiveDays', 'filter', 'sort']

interface IBulkEditDialog {
  open: boolean
  onClose: () => void
  // After a save, so the list behind shows the new values
  onSaved: () => void
  listQuery: Record<string, string>
  tiers: any[]
  groups: string[]
}

// Bulk edit: an editable table of customers, paged like the list, with
// changes kept across pages and saved together. Rows the server turns down
// stay with the reason; the rest are saved.
export const BulkEditDialog = ({ open, onClose, onSaved, listQuery, tiers, groups }: IBulkEditDialog) => {
  const { theme } = useTheme()
  const { notify } = useNotify()
  const confirm = useAlert()
  const { language } = useLanguage()
  const t = (key: string, fallback: string) => language[key] || fallback

  const [query, setQuery] = useState<Record<string, any>>({ page: 0, limit: 25 })
  const [search, setSearch] = useState('')
  const [rows, setRows] = useState<any[]>([])
  const [count, setCount] = useState(0)
  const [loading, setLoading] = useState(false)
  const [saving, setSaving] = useState(false)
  const [drafts, setDrafts] = useState<Record<string, IDraft>>({})
  const [errors, setErrors] = useState<Record<string, string>>({})
  // Ticked customers by id (they may be on other pages)
  const [selected, setSelected] = useState<Record<string, any>>({})
  const [changedOnly, setChangedOnly] = useState(false)
  const [sources, setSources] = useState<string[]>([])
  const [applyField, setApplyField] = useState<FieldKey>('group')
  const [applyValue, setApplyValue] = useState('')

  // Each opening starts from the list's filters, with nothing changed
  useEffect(() => {
    if (!open) return
    const carried = Object.fromEntries(Object.entries(listQuery).filter(([key, value]) => listFilterKeys.includes(key) && value !== ''))
    setQuery({ ...carried, page: 0, limit: 25 })
    setSearch(carried.search || '')
    setDrafts({})
    setErrors({})
    setSelected({})
    setChangedOnly(false)
    Axios({ method: 'GET', url: '/organize/customer/options' })
      .then((response) => setSources(response?.data?.data?.sources || []))
      .catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const fetchRows = () => {
    setLoading(true)
    Axios({ method: 'GET', url: '/organize/customer/rm', params: new URLSearchParams(Object.entries(query).map(([key, value]) => [key, String(value)])) })
      .then((response) => {
        setRows(response?.data?.data || [])
        setCount(response?.data?.length || 0)
      })
      .catch((err) => notify(err?.response?.data?.msg, 'error'))
      .finally(() => setLoading(false))
  }

  useEffect(() => {
    if (open) fetchRows()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, open])

  const updateQuery = (data: Record<string, any>) => {
    setQuery((prev) => {
      const next = { ...prev, ...data, ...((data.limit || data.search !== undefined) && { page: 0 }) }
      Object.keys(next).forEach((key) => (next[key] === '' || next[key] === undefined) && delete next[key])
      return next
    })
  }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const updateSearch = useMemo(() => debounce((value) => updateQuery({ search: value }), 300), [])

  const valueOf = (customer: any, key: FieldKey) => drafts[customer._id]?.changes[key] ?? originalOf(customer, key)

  // A value equal to the original is no change at all
  const setField = (customer: any, key: FieldKey, value: string) => {
    setDrafts((prev) => {
      const draft = prev[customer._id] || { base: customer, changes: {} }
      const changes = { ...draft.changes }
      if (value === originalOf(draft.base, key)) delete changes[key]
      else changes[key] = value
      const next = { ...prev }
      if (Object.keys(changes).length) next[customer._id] = { ...draft, changes }
      else delete next[customer._id]
      return next
    })
    setErrors((prev) => {
      if (!prev[customer._id]) return prev
      const next = { ...prev }
      delete next[customer._id]
      return next
    })
  }

  const undoRow = (id: string) => {
    setDrafts((prev) => {
      const next = { ...prev }
      delete next[id]
      return next
    })
    setErrors((prev) => {
      const next = { ...prev }
      delete next[id]
      return next
    })
  }

  const draftList = Object.values(drafts)
  const changedCount = draftList.length
  const invalidCount = draftList.filter((draft) => Object.entries(draft.changes).some(([key, value]) => problemOf(key as FieldKey, value as string))).length
  const selectedList = Object.values(selected)

  // "Changed" shows every edited customer, from any page, as first loaded
  const shown = changedOnly ? draftList.map((draft) => draft.base) : rows

  const toggleRow = (customer: any) => setSelected((prev) => {
    const next = { ...prev }
    if (next[customer._id]) delete next[customer._id]
    else next[customer._id] = customer
    return next
  })
  const allShownSelected = shown.length > 0 && shown.every((customer) => selected[customer._id])
  const toggleShown = () => setSelected((prev) => {
    const next = { ...prev }
    shown.forEach((customer) => (allShownSelected ? delete next[customer._id] : (next[customer._id] = customer)))
    return next
  })

  const applyToSelected = () => {
    const problem = problemOf(applyField, applyValue)
    if (problem) return notify(problem, 'error')
    selectedList.forEach((customer) => setField(drafts[customer._id]?.base || customer, applyField, applyValue))
    notify(`${t(fields.find((field) => field.key === applyField)!.label, applyField)} set for ${selectedList.length}`, 'success')
  }

  const save = () => {
    if (!changedCount || invalidCount) return
    setSaving(true)
    const customers = draftList.map((draft) => ({ _id: draft.base._id, updatedAt: draft.base.updatedAt, changes: toPayload(draft.changes) }))
    Axios({ method: 'PUT', url: '/organize/customer/bulk-update', body: { customers } })
      .then((response) => {
        const saved: string[] = response?.data?.data?.saved || []
        const failed: { _id: string, msg: string }[] = response?.data?.data?.failed || []
        setDrafts((prev) => {
          const next = { ...prev }
          saved.forEach((id) => delete next[id])
          return next
        })
        // Saved rows that still carry a message (e.g. the tier) are only reported
        setErrors(Object.fromEntries(failed.filter((item) => !saved.includes(item._id)).map((item) => [item._id, item.msg])))
        notify(response?.data?.msg, failed.length ? 'warning' : 'success')
        if (saved.length) {
          onSaved()
          fetchRows()
        }
      })
      .catch((err) => notify(err?.response?.data?.msg || t('COULD_NOT_SAVE', 'Could not save'), 'error'))
      .finally(() => setSaving(false))
  }

  const close = () => {
    if (!changedCount) return onClose()
    confirm({
      title: t('DISCARD_CHANGES_TITLE', 'Discard changes?'),
      description: `${changedCount} ${changedCount === 1 ? 'customer has' : 'customers have'} unsaved changes.`,
      variant: 'warning',
    })
      .then(onClose)
      .catch(() => {})
  }

  const discardAll = () => {
    confirm({ title: t('DISCARD_CHANGES_TITLE', 'Discard changes?'), description: `Undo the changes to ${changedCount} ${changedCount === 1 ? 'customer' : 'customers'}.`, variant: 'warning' })
      .then(() => {
        setDrafts({})
        setErrors({})
        setChangedOnly(false)
      })
      .catch(() => {})
  }

  const typeOptions = [
    { label: t('INDIVIDUAL', 'Individual'), value: 'INDIVIDUAL' },
    { label: t('BUSINESS', 'Business'), value: 'BUSINESS' },
  ]
  const tierOptions = [{ label: t('AUTO_TIER', 'Auto'), value: AUTO }, ...tiers.map((tier) => ({ label: tier.name, value: tier._id }))]
  const optionsOf = (key: FieldKey) => (key === 'type' ? typeOptions : tierOptions)
  const groupList = Array.from(new Set([...defaultGroups, ...groups]))
  const sourceList = Array.from(new Set([...defaultSources, ...sources]))

  const cellStyle = (changed: boolean, invalid: boolean, width: number): React.CSSProperties => ({
    width,
    height: 32,
    boxSizing: 'border-box',
    padding: '0 8px',
    fontFamily: 'inherit',
    fontSize: 13,
    color: theme.text.primary,
    backgroundColor: changed ? `${theme.color.info}1f` : theme.background.primary,
    border: invalid ? `1px solid ${theme.color.error}` : changed ? `1px solid ${theme.color.info}99` : theme.border.quaternary,
    borderRadius: theme.radius.primary,
    outline: 'none',
  })

  // One editable cell
  const editor = (customer: any, field: IField, value: string, onChange: (value: string) => void, changed = false, label?: string) => {
    const problem = problemOf(field.key, value)
    const style = cellStyle(changed, !!problem, field.width)
    const common = { 'aria-label': label || field.fallback, title: problem || undefined }
    if (field.kind === 'select') {
      return (
        <select {...common} value={value} onChange={(event) => onChange(event.target.value)} style={style}>
          {optionsOf(field.key).map((option) => (
            <option key={option.value} value={option.value} style={{ backgroundColor: theme.background.primary, color: theme.text.primary }}>{option.label}</option>
          ))}
        </select>
      )
    }
    return (
      <input
        {...common}
        value={value}
        list={field.kind === 'list' ? `bulk-${field.key}` : undefined}
        inputMode={field.kind === 'number' ? 'decimal' : undefined}
        autoComplete='off'
        onChange={(event) => onChange(event.target.value)}
        style={style}
      />
    )
  }

  const columns: ITableColumn<string>[] = [
    {
      id: 'select',
      label: <Checkbox size='small' checked={allShownSelected} indeterminate={!allShownSelected && shown.some((customer) => selected[customer._id])} onChange={toggleShown} inputProps={{ 'aria-label': 'Select all shown' }} sx={{ padding: 0.5, color: theme.text.tertiary }} />,
      minWidth: 40,
    },
    ...fields.map((field) => ({ id: field.key, label: field.label, minWidth: field.width + 16, noWrap: true })),
    { id: 'status', label: '', minWidth: 70, align: 'right' as const },
  ]

  const tableRows = shown.map((customer) => {
    const draft = drafts[customer._id]
    const base = draft?.base || customer
    const error = errors[customer._id]
    const row: any = {
      id: customer._id,
      _dataId: error ? 'error' : draft ? 'changed' : undefined,
      select: <Checkbox size='small' checked={!!selected[customer._id]} onChange={() => toggleRow(base)} inputProps={{ 'aria-label': `Select ${base.displayName}` }} sx={{ padding: 0.5, color: theme.text.tertiary }} />,
      status: (
        <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center', gap: 4 }}>
          {error && (
            <Tooltip title={error}>
              <ErrorOutlineRoundedIcon style={{ color: theme.color.error, fontSize: 20 }} aria-label={error} />
            </Tooltip>
          )}
          {draft && (
            <Tooltip title='Undo this row'>
              <IconButton size='small' onClick={() => undoRow(customer._id)} aria-label='Undo this row' style={{ color: theme.text.secondary }}>
                <UndoRoundedIcon fontSize='small' />
              </IconButton>
            </Tooltip>
          )}
        </div>
      ),
    }
    fields.forEach((field) => {
      row[field.key] = editor(base, field, valueOf(base, field.key), (value) => setField(base, field.key, value), draft?.changes[field.key] !== undefined, `${field.fallback} of ${base.displayName}`)
    })
    return row
  })

  const applyFieldInfo = fields.find((field) => field.key === applyField)!
  const toolbarBox: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }

  return (
    <AlertDialog isOpen={open} handleClose={close}>
      <DialogTitle title={t('BULK_EDIT', 'Bulk edit')} onClose={close} />
      <datalist id='bulk-group'>{groupList.map((item) => <option key={item} value={item} />)}</datalist>
      <datalist id='bulk-source'>{sourceList.map((item) => <option key={item} value={item} />)}</datalist>
      <div style={{ width: 'min(1500px, 96vw)', height: 'calc(86vh - 70px)', padding: '0 16px 16px 16px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 10 }}>
        <div style={{ ...toolbarBox, justifyContent: 'space-between' }}>
          <div style={toolbarBox}>
            <input
              value={search}
              placeholder={t('SEARCH', 'Search')}
              aria-label='Search customers'
              disabled={changedOnly}
              onChange={(event) => {
                setSearch(event.target.value)
                updateSearch(event.target.value)
              }}
              style={{ ...cellStyle(false, false, 220), height: 34 }}
            />
            <label style={{ display: 'flex', alignItems: 'center', gap: 2, color: theme.text.secondary, fontSize: 13, cursor: 'pointer', whiteSpace: 'nowrap' }}>
              <Switch
                size='small'
                checked={changedOnly}
                disabled={!changedCount && !changedOnly}
                onChange={(event) => setChangedOnly(event.target.checked)}
                inputProps={{ 'aria-label': 'Show changed customers only' }}
              />
              {t('SHOW_CHANGED', 'Changed only')} ({changedCount})
            </label>
          </div>
          {selectedList.length > 0 && (
            <div style={{ ...toolbarBox, padding: '4px 8px', borderRadius: theme.radius.primary, backgroundColor: `${theme.color.info}14` }}>
              <span style={{ color: theme.text.secondary, fontSize: 13 }}>
                {t('SET_FOR_SELECTED', 'Set for selected')} ({selectedList.length})
              </span>
              <select
                aria-label='Field to set'
                value={applyField}
                onChange={(event) => {
                  const key = event.target.value as FieldKey
                  setApplyField(key)
                  setApplyValue(key === 'type' ? 'INDIVIDUAL' : key === 'tier' ? AUTO : '')
                }}
                style={cellStyle(false, false, 130)}
              >
                {fields.filter((field) => field.key !== 'displayName').map((field) => (
                  <option key={field.key} value={field.key} style={{ backgroundColor: theme.background.primary }}>{t(field.label, field.fallback)}</option>
                ))}
              </select>
              {editor({}, { ...applyFieldInfo, width: 160 }, applyValue, setApplyValue, false, 'Value to set')}
              <Button onClick={applyToSelected} style={{ backgroundColor: `${theme.color.info}22`, color: theme.color.info }}>
                {t('APPLY', 'Apply')}
              </Button>
              <Button onClick={() => setSelected({})} style={{ backgroundColor: `${theme.text.tertiary}22`, color: theme.text.secondary }}>
                {t('CLEAR', 'Clear')}
              </Button>
            </div>
          )}
        </div>

        <Box
          sx={{
            flex: 1,
            minHeight: 0,
            // The page controls are placed at the bottom of the nearest
            // positioned box: this one, not the dialog (they'd cover Save)
            position: 'relative',
            '& > div, & .table-container': { height: '100%', boxSizing: 'border-box' },
            // Beats the list's own height (calc(100vh - 250px), set as
            // `.table-container .table`), so the rows scroll inside this box,
            // above the page controls, instead of running under them
            '&& .table-container .table': { maxHeight: '100%' },
            '& td': { paddingTop: '6px', paddingBottom: '6px' },
            '& tr[data-id="error"] td': { backgroundColor: `${theme.color.error}14` },
          }}
        >
          <StickyTable
            columns={columns}
            rows={tableRows}
            loading={loading && !changedOnly}
            pagination={!changedOnly}
            count={count}
            limit={query.limit}
            skip={query.page}
            setQuery={updateQuery}
          />
        </Box>

        <div style={{ ...toolbarBox, justifyContent: 'space-between' }}>
          <span style={{ color: theme.text.secondary, fontSize: 14 }}>
            {changedCount} {changedCount === 1 ? 'customer' : 'customers'} changed
            {invalidCount > 0 && <span style={{ color: theme.color.error }}> · {invalidCount} with a wrong value (hover the red cells)</span>}
            {Object.keys(errors).length > 0 && <span style={{ color: theme.color.error }}> · {Object.keys(errors).length} not saved</span>}
          </span>
          <div style={toolbarBox}>
            {changedCount > 0 && (
              <Button onClick={discardAll} style={{ backgroundColor: `${theme.text.tertiary}22`, color: theme.text.secondary }}>
                {t('DISCARD', 'Discard')}
              </Button>
            )}
            <Button
              loading={saving}
              disabled={!changedCount || invalidCount > 0}
              onClick={save}
              style={{ backgroundColor: `${theme.color.info}${!changedCount || invalidCount ? '11' : '22'}`, color: theme.color.info }}
            >
              {t('SAVE', 'Save')}{changedCount ? ` ${changedCount}` : ''}
            </Button>
          </div>
        </div>
      </div>
    </AlertDialog>
  )
}
