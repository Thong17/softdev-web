import Button from 'components/shared/ButtonWrapper'
import { HelperText } from './HelperText'
import { AlertDialog } from 'components/shared/table/AlertDialog'
import { DialogTitle } from 'components/shared/DialogTitle'
import { DetailField, FileField, LocaleField, SelectField, TextField } from 'components/shared/form'
import { IImage } from 'components/shared/form/UploadField'
import CropFreeIcon from '@mui/icons-material/CropFree'
import { CurrencyField } from 'components/shared/form/CurrencyField'
import Axios from 'constants/functions/Axios'
import { useAppDispatch, useAppSelector } from 'app/hooks'
import {
  getListBrand,
  getListCategory,
  getListCodeProduct,
  selectListBrand,
  selectListCategory,
  selectListCodeProduct,
} from 'shared/redux'
import useAuth from 'hooks/useAuth'
import useLanguage from 'hooks/useLanguage'
import useNotify from 'hooks/useNotify'
import useWeb from 'hooks/useWeb'
import useUnsavedChanges from 'hooks/useUnsavedChanges'
import { useEffect, useMemo, useState } from 'react'
import { ProductContainer } from 'components/shared/container/ProductContainer'
import { IconButton, Tooltip } from '@mui/material'
import ContentCopyRoundedIcon from '@mui/icons-material/ContentCopyRounded'
import CheckRoundedIcon from '@mui/icons-material/CheckRounded'
import { copyText } from 'utils/clipboard'
import { currencyFormat, responsiveGrid } from 'utils'

// One line of the product card: label, value, and a copy button that turns
// into a check for a moment
const CopyRow = ({ theme, label, value, display, strong }: { theme: any, label: string, value: string, display?: any, strong?: boolean }) => {
  const { language } = useLanguage()
  const { notify } = useNotify()
  const [copied, setCopied] = useState(false)
  const handleCopy = async () => {
    if (!value) return
    if (!(await copyText(value))) return notify(language['COULD_NOT_COPY'] || 'Could not copy', 'error')
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }
  return (
    // As wide as its text (never wider than the card), so short ones share a
    // line. The label sits above; the copy icon follows the value on its line.
    <div style={{ display: 'flex', flexDirection: 'column', padding: '4px 0', flex: '0 1 auto', maxWidth: '100%', minWidth: 0 }}>
      <span style={{ fontSize: 11, color: theme.text.tertiary }}>{label}</span>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 4 }}>
        <span style={{ color: theme.text.primary, fontWeight: strong ? 600 : 'normal', whiteSpace: 'pre-wrap', wordBreak: 'break-word', minWidth: 0 }}>{display ?? (value || '--')}</span>
        <Tooltip title={copied ? language['COPIED'] : language['COPY']}>
          {/* Same height as a line of text, so it lines up with the value's first line */}
          <IconButton size='small' onClick={handleCopy} disabled={!value} style={{ padding: 2, marginTop: -1, color: copied ? theme.color.success : theme.text.secondary }}>
            {copied ? <CheckRoundedIcon style={{ fontSize: 17 }} /> : <ContentCopyRoundedIcon style={{ fontSize: 15 }} />}
          </IconButton>
        </Tooltip>
      </div>
    </div>
  )
}

const initNewProduct = { name: {}, price: '', currency: 'USD', code: '', brand: '', category: '', status: true, description: '' }

// Converts whole bundles of this product (e.g. reams) into another product's
// stock (e.g. sheets), either an existing product or one created here
export const ConvertForm = ({ dialog, setDialog, product, stocks, theme, onConverted }: any) => {
  const dispatch = useAppDispatch()
  const { data: listProduct } = useAppSelector(selectListCodeProduct)
  const { data: listBrand } = useAppSelector(selectListBrand)
  const { data: listCategory } = useAppSelector(selectListCategory)
  const { user } = useAuth()
  const { lang, language } = useLanguage()
  const statusOptions = [
    { label: language['ENABLED'], value: true },
    { label: language['DISABLE'], value: false },
  ]
  const { notify, loadify } = useNotify()
  const [images, setImages] = useState<IImage[]>([])
  const [profile, setProfile] = useState<string | null>(null)
  const [imagesTouched, setImagesTouched] = useState(false)
  const { width, device } = useWeb()
  const [mode, setMode] = useState<'existing' | 'new'>('existing')
  const [toProduct, setToProduct] = useState('')
  const [newProduct, setNewProduct] = useState<any>(initNewProduct)
  const [ratio, setRatio] = useState<any>('')
  const [quantity, setQuantity] = useState<any>(1)
  // `split`: 1 of this = ratio of target. `merge`: ratio of this = 1 of target.
  const [direction, setDirection] = useState<'split' | 'merge'>('split')
  const [errors, setErrors] = useState<any>({})
  // Optional new selling price for an existing target product
  const [newPrice, setNewPrice] = useState<any>('')
  const [newPriceCurrency, setNewPriceCurrency] = useState('USD')
  const [isLoading, setIsLoading] = useState(false)

  const productName = (item) => item?.name?.[lang] || item?.name?.['English'] || ''
  const canCreateProduct = !!user?.privilege?.product?.create
  const canChangePrice = !!user?.privilege?.product?.update

  // Batches oldest first, the order the API takes them in
  const batches = useMemo(() => [...(stocks || [])]
    .filter((stock) => stock.quantity > 0)
    .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime()), [stocks])
  const available = batches.reduce((total, stock) => total + stock.quantity, 0)

  useEffect(() => {
    if (!dialog.open) return
    dispatch(getListCodeProduct())
    dispatch(getListBrand())
    dispatch(getListCategory())
    const last = product?.lastConversion
    setMode(last?.product ? 'existing' : 'new')
    setToProduct(last?.product || '')
    setRatio(last?.ratio || '')
    setDirection(last?.direction === 'merge' ? 'merge' : 'split')
    setQuantity(1)
    setNewPrice('')
    setNewProduct({
      ...initNewProduct,
      currency: product?.currency || 'USD',
      brand: product?.brand?._id || product?.brand || '',
      category: product?.category?._id || product?.category || '',
    })
    // Start with the source product's photos; the user can add or remove them
    setImages((product?.images || []).filter((image) => image?.filename))
    setProfile(product?.profile?._id || product?.profile || null)
    setImagesTouched(false)
    setErrors({})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dialog.open])

  // The product list dialog for picking the target
  const [picking, setPicking] = useState(false)
  const handlePickTarget = (id: string) => {
    if (id === product?._id) return notify(language['CANNOT_CONVERT_TO_ITSELF'], 'error')
    setToProduct(id)
    setErrors((prev) => ({ ...prev, toProduct: undefined }))
    setPicking(false)
  }

  const toOptions = (list) => list.map((item: any) => ({ value: item._id, label: productName(item) }))
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const brandOptions = useMemo(() => toOptions(listBrand), [listBrand, lang])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const categoryOptions = useMemo(() => toOptions(listCategory), [listCategory, lang])

  const ratioValue = parseInt(ratio) || 0
  const quantityValue = parseInt(quantity) || 0
  const isMerge = direction === 'merge'
  // Break down: the input is how many to convert. Combine: how many to make.
  const consumedQuantity = isMerge ? quantityValue * ratioValue : quantityValue
  const produced = isMerge ? quantityValue : quantityValue * ratioValue

  // Same cost rule as the API: consumed batch cost spread over the new units
  const preview = useMemo(() => {
    let remaining = consumedQuantity
    const consumed: any[] = []
    for (const stock of batches) {
      if (remaining < 1) break
      const take = Math.min(remaining, stock.quantity)
      consumed.push({ cost: stock.cost * take, currency: stock.currency || 'USD' })
      remaining -= take
    }
    const currencies = Array.from(new Set(consumed.map((item) => item.currency)))
    const currency = currencies.length === 1 ? currencies[0] : 'USD'
    const sellRate = user?.drawer?.sellRate || 4000
    const totalCost = consumed.reduce((total, item) => total + (currency === 'USD' && item.currency === 'KHR' ? item.cost / sellRate : item.cost), 0)
    return { currency, unitCost: produced > 0 ? totalCost / produced : 0 }
  }, [batches, consumedQuantity, produced, user?.drawer?.sellRate])

  const targetProduct: any = mode === 'existing' ? listProduct.find((item: any) => item._id === toProduct) : null

  // Follow the target's currency until the user picks one
  useEffect(() => {
    if (targetProduct?.currency) setNewPriceCurrency(targetProduct.currency)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [toProduct])

  const targetName = mode === 'existing'
    ? (targetProduct ? productName(targetProduct) || targetProduct.code : '')
    : newProduct.name?.[lang] || newProduct.name?.['English']
  // In hints: the target's name, or "the converted product" until there is one
  const targetLabel = targetName || language['TARGET_PRODUCT']
  const fill = (key: string, values: Record<string, any>) => Object.entries(values)
    .reduce((text, [name, value]) => text.split(`{${name}}`).join(String(value)), (language[key] as string) || '')

  const handleClose = () => setDialog({ ...dialog, open: false })
  // Typing in the dialog counts as a change; ✕, Cancel and the backdrop ask first
  const { guardClose, trackChanges } = useUnsavedChanges({ enabled: !!dialog.open })
  const handleCancel = guardClose(handleClose)

  // Same upload flow as the product form
  const handleChangeImages = (event) => {
    const files = event.target.files
    const formData = new FormData()
    for (let index = 0; index < files.length; index++) {
      formData.append('images', files[index])
    }
    const response = Axios({
      method: 'POST',
      url: '/shared/upload/image',
      body: formData,
      headers: { 'content-type': 'multipart/form-data' },
    })
    loadify(response)
    response.then((data) => {
      setImagesTouched(true)
      const uploaded: IImage[] = data.data.data.map((file) => ({ filename: file.filename, _id: file._id }))
      setImages((prev) => [...prev, ...uploaded])
      setProfile((prev) => (prev && images.some((image) => image._id === prev)) ? prev : uploaded[0]?._id)
    })
  }

  const handleDeleteImage = (id) => {
    const remaining = images.filter((image) => image._id !== id)
    setImagesTouched(true)
    setImages(remaining)
    if (profile === id || !remaining.some((image) => image._id === profile)) setProfile(remaining[0]?._id || null)
  }

  const validate = () => {
    const err: any = {}
    if (mode === 'existing' && !toProduct) err.toProduct = language['SELECT_A_PRODUCT']
    if (mode === 'new') {
      if (!newProduct.name?.['English']) err.name = { English: { message: language['NAME_REQUIRED'] } }
      if (newProduct.price === '' || Number(newProduct.price) < 0) err.price = language['PRICE_REQUIRED']
      if (!newProduct.brand) err.brand = language['BRAND_REQUIRED']
      if (!newProduct.category) err.category = language['CATEGORY_REQUIRED']
    }
    if (mode === 'existing' && newPrice !== '' && !(Number(newPrice) >= 0)) err.newPrice = language['INVALID_PRICE']
    if (!Number.isInteger(Number(ratio)) || ratioValue < 1) err.ratio = language['WHOLE_NUMBER_MIN_1']
    if (!Number.isInteger(Number(quantity)) || quantityValue < 1) err.quantity = language['WHOLE_NUMBER_MIN_1']
    else if (consumedQuantity > available) {
      err.quantity = isMerge
        ? fill('NEEDS_ONLY_AVAILABLE', { n: consumedQuantity, available })
        : fill('ONLY_N_AVAILABLE', { available })
    }
    setErrors(err)
    return Object.keys(err).length === 0
  }

  const handleConvert = () => {
    if (!validate()) return
    setIsLoading(true)
    Axios({
      method: 'POST',
      url: '/sale/stock/convert',
      body: {
        fromProduct: product._id,
        ...(mode === 'existing'
          ? { toProduct, ...(newPrice !== '' && { newPrice: Number(newPrice), newPriceCurrency }) }
          : {
              newProduct: {
                ...newProduct,
                price: Number(newProduct.price),
                // Untouched and empty: let the API copy the source's main photo
                ...((imagesTouched || images.length > 0) && {
                  images: images.map((image) => image._id),
                  profile: images.some((image) => image._id === profile) ? profile : images[0]?._id || null,
                }),
              },
            }),
        direction,
        ratio: ratioValue,
        // The API always takes the number of this product's units used
        quantity: consumedQuantity,
      },
    })
      .then((response) => {
        notify(response?.data?.msg, 'success')
        handleClose()
        onConverted?.(response?.data?.data)
      })
      .catch((err) => notify(err?.response?.data?.msg || err?.message, 'error'))
      .finally(() => setIsLoading(false))
  }

  const toggleStyle = (active) => ({
    flex: 1,
    backgroundColor: active ? `${theme.color.info}22` : 'transparent',
    color: active ? theme.color.info : theme.text.secondary,
    border: theme.border.quaternary,
  })

  return (
    <AlertDialog isOpen={dialog.open} handleClose={handleCancel}>
      <DialogTitle title={language['CONVERT_STOCK']} onClose={handleCancel} />
      {/* Product list (search and filters) to pick the target, as in Migration › Images */}
      <AlertDialog isOpen={picking} handleClose={() => setPicking(false)}>
        <DialogTitle title={language['CHOOSE_CONVERT_TARGET']} onClose={() => setPicking(false)} />
        <div style={{ width: 'min(1100px, 92vw)', height: '70vh', padding: '10px 20px 20px 20px', boxSizing: 'border-box', overflowY: 'auto', color: theme.text.primary }}>
          {picking && <ProductContainer onClickProduct={handlePickTarget} />}
        </div>
      </AlertDialog>
      <div
        {...trackChanges}
        style={{
          fontFamily: theme.font.family,
          width: width < 1024 ? '80vw' : '50vw',
          padding: 20,
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          gap: 15,
        }}
      >
        <div style={{ display: 'flex', gap: 10 }}>
          <Button style={toggleStyle(mode === 'existing')} onClick={() => setMode('existing')}>
            {language['EXISTING_PRODUCT']}
          </Button>
          {canCreateProduct && (
            <Button style={toggleStyle(mode === 'new')} onClick={() => setMode('new')}>
              {language['NEW_PRODUCT']}
            </Button>
          )}
        </div>

        {mode === 'existing' ? (
          <div>
            {/* Opens the product list (search and filters) to pick the target */}
            <span style={{ fontSize: 13, color: theme.text.secondary }}>{language['CONVERT_TO']}</span>
            <div
              role='button'
              onClick={() => setPicking(true)}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
                marginTop: 4,
                minHeight: 44,
                padding: '6px 12px',
                boxSizing: 'border-box',
                border: errors.toProduct ? `1px solid ${theme.color.error}` : theme.border.quaternary,
                borderRadius: theme.radius.primary,
                cursor: 'pointer',
                color: theme.text.primary,
              }}
            >
              {targetProduct ? (
                <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{productName(targetProduct) || targetProduct.code}</span>
                  <span style={{ fontSize: 12, color: theme.text.tertiary }}>
                    {[targetProduct.code, currencyFormat(targetProduct.price, targetProduct.currency)].filter(Boolean).map((part, index) => <span key={index}>{index > 0 && ' · '}{part}</span>)}
                  </span>
                </div>
              ) : (
                <span style={{ color: theme.text.tertiary }}>{language['CHOOSE_A_PRODUCT']}</span>
              )}
              <span style={{ fontSize: 13, color: theme.color.info, whiteSpace: 'nowrap' }}>{targetProduct ? language['PICK_ANOTHER'] : ''}</span>
            </div>
            {/* The space under the box, like a field's error line */}
            <div style={{ minHeight: 20, fontSize: 12, paddingLeft: 7, paddingTop: 2, color: theme.color.error }}>{errors.toProduct}</div>
            {canChangePrice && toProduct && (
              <div>
                <CurrencyField
                  label={language['NEW_PRICE']}
                  err={errors.newPrice}
                  value={newPrice}
                  onChange={(event) => setNewPrice(event.target.value)}
                  currency={{ value: newPriceCurrency, onChange: (event) => setNewPriceCurrency(event.target.value as string) }}
                />
                {!errors.newPrice && (
                  <HelperText theme={theme}>
                    {language['CURRENT_PRICE']}: {targetProduct ? currencyFormat(targetProduct.price, targetProduct.currency) : '--'} · {language['LEAVE_BLANK_TO_KEEP']}
                  </HelperText>
                )}
              </div>
            )}
          </div>
        ) : (
          <>
          {/* The product being converted, to copy from into the new one's
              fields. Each item is as wide as its text and they wrap onto more
              lines as needed. Copying changes no field, so it isn't a change. */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              alignItems: 'flex-start',
              gap: '4px 24px',
              padding: '6px 14px',
              borderRadius: theme.radius.secondary,
              border: theme.border.quaternary,
              backgroundColor: `${theme.text.secondary}08`,
            }}
          >
            {Object.entries(product?.name || {}).filter(([, value]) => !!value).map(([key, value]) => (
              <CopyRow key={key} theme={theme} label={`${language['NAME']} (${key})`} value={String(value)} strong />
            ))}
            <CopyRow
              theme={theme}
              label={language['PRICE']}
              value={String(product?.price ?? '')}
              display={currencyFormat(product?.price, product?.currency)}
            />
            {product?.description && <CopyRow theme={theme} label={language['DESCRIPTION']} value={product.description} />}
          </div>
          {/* Same layout as the product form (modules/organize/product/Form.tsx) */}
          <div
            style={{
              display: 'grid',
              gridColumnGap: 20,
              ...responsiveGrid(device === 'mobile', '1fr 1fr 1fr 1fr', `
                'category category brand brand'
                'product product product product'
                'price price status status'
                'code code code code'
                'profile profile profile profile'
                'description description description description'
              `),
            }}
          >
            <div style={{ gridArea: 'category' }}>
              <SelectField
                search={true}
                label={language['CATEGORY']}
                value={newProduct.category}
                options={categoryOptions}
                err={errors.category}
                onChange={(event) => setNewProduct((prev) => ({ ...prev, category: event.target.value }))}
              />
            </div>
            <div style={{ gridArea: 'brand' }}>
              <SelectField
                search={true}
                label={language['BRAND']}
                value={newProduct.brand}
                options={brandOptions}
                err={errors.brand}
                onChange={(event) => setNewProduct((prev) => ({ ...prev, brand: event.target.value }))}
              />
            </div>
            <div style={{ gridArea: 'product', marginTop: 20, marginBottom: 20 }}>
              <LocaleField
                describe={language['PRODUCT']}
                name='name'
                err={errors.name}
                defaultValue={newProduct.name}
                onChange={(name) => setNewProduct((prev) => ({ ...prev, name }))}
              />
            </div>
            <div style={{ gridArea: 'price' }}>
              <CurrencyField
                label={language['PRICE']}
                err={errors.price}
                value={newProduct.price}
                onChange={(event) => setNewProduct((prev) => ({ ...prev, price: event.target.value }))}
                currency={{ value: newProduct.currency, onChange: (event) => setNewProduct((prev) => ({ ...prev, currency: event.target.value })) }}
              />
              {!errors.price && ratioValue > 0 && product?.price > 0 && (
                <HelperText theme={theme}>
                  {isMerge
                    ? fill('PRICE_OF', { from: productName(product) }) + ` × ${ratioValue} = ${Number((product.price * ratioValue).toFixed(4))}`
                    : fill('PRICE_OF', { from: productName(product) }) + ` ÷ ${ratioValue} = ${Number((product.price / ratioValue).toFixed(4))}`}
                </HelperText>
              )}
            </div>
            <div style={{ gridArea: 'status' }}>
              <SelectField
                label={language['STATUS']}
                value={newProduct.status}
                options={statusOptions}
                onChange={(event) => setNewProduct((prev) => ({ ...prev, status: event.target.value }))}
              />
            </div>
            <div style={{ gridArea: 'code' }}>
              <TextField
                type='text'
                label={language['CODE']}
                icon={<CropFreeIcon fontSize='small' />}
                value={newProduct.code}
                onChange={(event) => setNewProduct((prev) => ({ ...prev, code: event.target.value }))}
              />
            </div>
            <div style={{ gridArea: 'profile' }}>
              <FileField
                height={200}
                images={images}
                name='profile'
                label={language['IMAGES']}
                accept='image/png, image/jpeg'
                multiple
                selected={profile || undefined}
                onChange={handleChangeImages}
                handleDelete={handleDeleteImage}
                handleChangeActive={(active) => setProfile(active)}
              />
            </div>
            <div style={{ gridArea: 'description' }}>
              <DetailField
                type='text'
                label={language['DESCRIPTION']}
                style={{ height: 70 }}
                value={newProduct.description}
                onChange={(event) => setNewProduct((prev) => ({ ...prev, description: event.target.value }))}
              />
            </div>
          </div>
          </>
        )}

        <div style={{ display: 'flex', gap: 10 }}>
          <Button style={toggleStyle(!isMerge)} onClick={() => setDirection('split')}>
            {language['BREAK_DOWN']}
          </Button>
          <Button style={toggleStyle(isMerge)} onClick={() => setDirection('merge')}>
            {language['COMBINE']}
          </Button>
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gridColumnGap: 20 }}>
          <div>
            <TextField
              type='number'
              step='1'
              min='1'
              label={isMerge ? language['RATIO_MERGE_LABEL'] : language['RATIO_SPLIT_LABEL']}
              err={errors.ratio}
              value={ratio}
              onChange={(event) => setRatio(event.target.value)}
            />
            {!errors.ratio && (
              <HelperText theme={theme}>
                {fill(isMerge ? 'RATIO_MERGE_HINT' : 'RATIO_SPLIT_HINT', { n: ratioValue || 'N', from: productName(product), to: targetLabel })}
              </HelperText>
            )}
          </div>
          <div>
            <TextField
              type='number'
              step='1'
              min='1'
              label={isMerge ? language['NUMBER_TO_MAKE'] : language['NUMBER_TO_CONVERT']}
              err={errors.quantity}
              value={quantity}
              onChange={(event) => setQuantity(event.target.value)}
            />
            {!errors.quantity && (
              <HelperText theme={theme}>
                {isMerge
                  ? fill('USES_OF_AVAILABLE', { used: consumedQuantity, available, from: productName(product) })
                  : fill('N_AVAILABLE', { available, from: productName(product) })}
              </HelperText>
            )}
          </div>
        </div>

        <div
          style={{
            padding: 15,
            borderRadius: theme.radius.secondary,
            backgroundColor: `${theme.color.info}11`,
            color: theme.text.secondary,
            lineHeight: 1.7,
          }}
        >
          <div>
            <b>{consumedQuantity.toLocaleString()} {productName(product)}</b> → <b>{produced.toLocaleString()} {targetLabel}</b>
          </div>
          <div>
            {language['UNIT_COST']}: {preview.currency === 'KHR'
              ? currencyFormat(preview.unitCost, 'KHR', 2)
              : `$${Number(preview.unitCost.toFixed(4))}`}
          </div>
          <div>Remaining {productName(product)}: {Math.max(available - consumedQuantity, 0)}</div>
        </div>

        <div style={{ display: 'flex', justifyContent: 'end' }}>
          <Button
            onClick={handleCancel}
            style={{ backgroundColor: `${theme.color.error}22`, color: theme.color.error }}
          >
            {language['CANCEL']}
          </Button>
          <Button
            isLoading={isLoading}
            onClick={handleConvert}
            style={{ marginLeft: 10, backgroundColor: `${theme.color.info}22`, color: theme.color.info }}
          >
            {language['CONVERT']}
          </Button>
        </div>
      </div>
    </AlertDialog>
  )
}
