import { useAppDispatch, useAppSelector } from 'app/hooks'
import Container from 'components/shared/Container'
import { ProductContainer } from 'components/shared/container/ProductContainer'
import {
  InvoiceForm,
  ITransactionItem,
} from 'components/shared/form/InvoiceForm'
import useWeb from 'hooks/useWeb'
import { getInfoStore, selectInfoStore } from 'modules/organize/store/redux'
import { useEffect, useRef, useState } from 'react'
import PriceChangeRoundedIcon from '@mui/icons-material/PriceChangeRounded'
import ReplayRoundedIcon from '@mui/icons-material/ReplayRounded'
import { IconButton, Tooltip } from '@mui/material'
import CropFreeIcon from '@mui/icons-material/CropFree'
import { QrScanDialog } from 'components/shared/dialog/QrScanDialog'
import useLanguage from 'hooks/useLanguage'
import useTheme from 'hooks/useTheme'
import { ProductForm } from './ProductForm'
import { DrawerForm } from './DrawerForm'
import { PaymentForm } from './PaymentForm'
import useAuth from 'hooks/useAuth'
import Axios from 'constants/functions/Axios'
import useNotify from 'hooks/useNotify'
import { BarcodeReader } from 'components/shared/barcode/BarcodeReader'
import { getListCodeProduct, selectListCodeProduct } from 'shared/redux'
import { useLocation, useNavigate } from 'react-router-dom'
import { PaidOverlay, ICompletedSale } from './PaidOverlay'

// Cart items from the API in the shape the invoice panel uses
const toTransactionItem = (data): ITransactionItem => ({
  id: data._id,
  product: data.product?._id || data.product,
  description: data.description,
  discount: {
    value: data.discount?.value || 0,
    currency: data.discount?.type || 'PCT',
    isFixed: data.discount?.isFixed || false,
  },
  price: { value: data.price, currency: data.currency },
  quantity: data.quantity,
  total: data.total,
  profile: data.product?.profile?.filename,
})

export const Cashing = () => {
  const { user } = useAuth()
  const { notify } = useNotify()
  const { language } = useLanguage()
  const { device } = useWeb()
  const dispatch = useAppDispatch()
  const { data: listCode } = useAppSelector(selectListCodeProduct)
  const { data: preview } = useAppSelector(selectInfoStore)
  const [paymentId, setPaymentId] = useState(null)
  const [disableProduct, setDisableProduct] = useState(false)
  // Camera scanner (header button)
  const [scanOpen, setScanOpen] = useState(false)
  // The checked-out sale; the cart is covered until Clear
  const [completed, setCompleted] = useState<ICompletedSale | null>(null)
  const [productDialog, setProductDialog] = useState<any>({
    open: false,
    productId: null,
  })
  
  const [drawerDialog, setDrawerDialog] = useState({ open: false })
  const [paymentDialog, setPaymentDialog] = useState<any>({
    open: false,
    payment: null,
    customer: null,
  })
  const { theme } = useTheme()
  const [transaction, setTransaction] = useState<ITransactionItem | null>(null)
  const [reload, setReload] = useState(false)
  const [table, setTable] = useState('--');
  // Set when the cart came from a quotation; the payment links back to it
  const [quotationId, setQuotationId] = useState<string | null>(null)
  const location = useLocation()
  const navigate = useNavigate()

  useEffect(() => {
    dispatch(getInfoStore())
    dispatch(getListCodeProduct())
  }, [dispatch])

  // "To Cash" on a quotation opens this page with its cart items
  useEffect(() => {
    const fromQuotation = (location.state as any)?.fromQuotation
    if (!fromQuotation) return
    const { quotation, transactions } = fromQuotation
    invoiceRef.current?.loadCart({
      transactions: transactions.map(toTransactionItem),
      customer: quotation.customer,
      discounts: quotation.discounts,
      services: quotation.services,
      vouchers: quotation.vouchers,
    })
    setQuotationId(quotation._id)
    setReload((prev) => !prev)
    notify(`Loaded quotation ${quotation.invoice}`, 'success')
    // Clear the state so a refresh doesn't load the same items again
    navigate(location.pathname, { replace: true, state: null })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleClickProduct = (id) => {
    setProductDialog({ ...productDialog, productId: id })
  }

  const handlePayment = (data, callback, isPayment = true) => {
    if (data.transactions.length < 1) {
      callback('No transaction added')
      return notify('No transaction added', 'error')
    }
    if (paymentDialog.payment) {
      callback('Payment already created')
      return setPaymentDialog({ ...paymentDialog, open: true })
    }
    const body = {
      table: table,
      transactions: data.transactions.map((transaction) => transaction.id),
      discounts: [data.discount],
      vouchers: [data.voucher],
      services: [data.tax],
      customer: paymentDialog.customer?.id,
      ...(quotationId && { quotation: quotationId }),
    }

    Axios({
      method: 'POST',
      url: '/sale/payment/create',
      body,
    })
      .then((data) => {
        callback(null, data?.data?.data)
        if (!isPayment) return
        setPaymentDialog((prev) => ({
          ...prev,
          open: true,
          payment: data?.data?.data,
        }))
        setPaymentId(data?.data?.data?._id)
      })
      .catch((err) => {
        notify(err?.response?.data?.msg, 'error')
        callback(err?.response?.data?.msg)
      })
  }

  // Cart shortcut: save as Pay Later with nothing received; the whole total
  // is owed and collected later from Operation › Payment
  const handleCheckout = (data, callback) => {
    if (!paymentDialog.customer?.id) {
      notify('Choose a customer for Pay Later', 'error')
      return callback('Choose a customer for Pay Later')
    }
    handlePayment(data, (err, payment) => {
      if (err) return callback(err)
      Axios({
        method: 'PUT',
        url: `/sale/payment/checkout-later/${payment?._id}`,
        body: { customer: paymentDialog.customer?.id },
      })
        .then((response) => {
          setDisableProduct(true)
          notify('Saved as Pay Later', 'success')
          const saved = response?.data?.data
          setCompleted({ invoice: saved?.invoice, total: saved?.total, kind: 'later' })
          callback(null, saved)
        })
        .catch((err) => {
          notify(err?.response?.data?.msg, 'error')
          callback(err?.response?.data?.msg)
        })
    }, false)
  }

  const handleChangeCustomer = (data) => {
    // Functional updates: a payment refresh fired right after (e.g. the
    // customer's discount) must not put back the old customer
    setPaymentDialog((prev) => ({ ...prev, customer: data }))
  }

  const invoiceRef = useRef<any>()
  const paymentRef = useRef<any>()
  const handleClearPayment = () => {
    invoiceRef?.current?.callClearPayment()
    paymentRef?.current?.callClearPayment()
    setPaymentDialog({
      open: false,
      payment: null,
      customer: null,
    })
    setDisableProduct(false)
    setTable('--')
    setQuotationId(null)
    setCompleted(null)
  }

  const handleChangePayment = (data) => {
    setPaymentDialog((prev) => ({
      ...prev,
      payment: data,
    }))
  }

  const handleScanProduct = (code, fromCamera = false) => {
    const scannedStock = listCode.find((item: any) => item.stockCodes.includes(code))
    if (scannedStock) {
      Axios({
        method: 'POST',
        url: '/sale/transaction/stock',
        body: {
          stock: scannedStock.stocks.find(item => item.code === code)._id,
          quantity: 1,
        }
      }).then(response => {
        const data = response?.data?.data
        setReload(!reload)
        setTransaction({
          id: data._id,
          product: data.product?._id || data.product,
          description: data.description,
          discount: {
            value: data.discount?.value || 0,
            currency: data.discount?.type || 'PCT',
            isFixed: data.discount?.isFixed || false,
          },
          price: { value: data.price, currency: data.currency },
          quantity: data.quantity,
          total: data.total,
          profile: data.product?.profile?.filename
        })
      }).catch(err => {
        notify(err?.response?.data?.msg, 'error')
      })
      return
    }
    
    const scannedProduct = listCode.find((item: any) => item.code === code)
    if (!scannedProduct) {
      // The USB scanner also types into other fields, so only a camera scan says so
      if (fromCamera) notify(`${language['NO_PRODUCT_WITH_CODE'] || 'No product with this code'}: ${code}`, 'error')
      return
    }
    setProductDialog({ ...productDialog, productId: scannedProduct._id })
  }

  const [stockProducts, setStockProducts] = useState({})
  // A product changed from the cart (stock added, maybe a new price): its card updates
  const [changedProduct, setChangedProduct] = useState<any>(null)

  const handleUpdateStock = (data) => {
    setStockProducts(data)
  }

  const handleAddTransaction = (data, stockRemain) => {
    setStockProducts(stockRemain)
    setTransaction(toTransactionItem(data))
  }

  return (
    <Container>
      <BarcodeReader onScan={handleScanProduct} onError={() => {}} />
      <QrScanDialog
        open={scanOpen}
        mode='code'
        onScan={(text) => {
          setScanOpen(false)
          handleScanProduct(text.trim(), true)
        }}
        onClose={() => setScanOpen(false)}
      />
      <ProductForm
        dialog={productDialog}
        setDialog={setProductDialog}
        addTransaction={handleAddTransaction}
        onProductChanged={setChangedProduct}
      />
      <DrawerForm dialog={drawerDialog} setDialog={setDrawerDialog} />
      <PaymentForm
        ref={paymentRef}
        dialog={paymentDialog}
        setDialog={setPaymentDialog}
        onClear={handleClearPayment}
        // Picked through the cart, so it's saved on the payment like any change there
        onChooseCustomer={() => invoiceRef?.current?.callChooseCustomer()}
        onCheckout={(paid) => {
          setDisableProduct(true)
          if (paid) setCompleted({ invoice: paid.invoice, total: paid.total, kind: paid.paymentMethod === 'loan' ? 'loan' : paid.isPayLater && paid.balance?.USD > 0.01 ? 'later' : 'paid' })
        }}
      />
      <div
        style={{
          display: 'grid',
          gridTemplateColumns:
            device === 'mobile' || device === 'tablet' ? '1fr' : '1fr auto',
          gridTemplateAreas:
            device === 'mobile' || device === 'tablet'
              ? `'invoice invoice''product product'`
              : `'product invoice'`,
          gridGap: 30,
          height: 'fit-content',
        }}
      >
        <div style={{ gridArea: 'product' }}>
          <ProductContainer
            onClickProduct={handleClickProduct}
            filterPromotion={true}
            toggleReload={reload}
            updateStocks={stockProducts}
            updateProduct={changedProduct}
            isDisabled={disableProduct}
            // Covers the product grid once the sale is checked out
            overlay={completed && <PaidOverlay sale={completed} onClear={handleClearPayment} />}
            actions={
              <>
                {/* Scan a product or stock code with the camera, like the
                    barcode scanner does */}
                <Tooltip title={language['SCAN_CODE'] || 'Scan Barcode / QR'}>
                  <span>
                    <IconButton
                      disabled={disableProduct}
                      onClick={() => setScanOpen(true)}
                      style={{
                        color: disableProduct ? theme.text.quaternary : theme.color.info,
                        width: 30,
                        height: 30,
                        marginRight: 10,
                      }}
                    >
                      <CropFreeIcon style={{ fontSize: 22 }} />
                    </IconButton>
                  </span>
                </Tooltip>
                <IconButton
                  onClick={() =>
                    setDrawerDialog({ ...drawerDialog, open: true })
                  }
                  style={{
                    color: user?.drawer?.status
                      ? theme.color.success
                      : theme.color.error,
                    width: 30,
                    height: 30,
                    marginRight: 10,
                  }}
                >
                  <PriceChangeRoundedIcon style={{ fontSize: 23 }} />
                </IconButton>
                <IconButton
                  onClick={() => setReload(!reload)}
                  style={{
                    color: theme.text.secondary,
                    width: 30,
                    height: 30,
                    marginRight: 10,
                  }}
                >
                  <ReplayRoundedIcon style={{ fontSize: 21 }} />
                </IconButton>
              </>
            }
          />
        </div>
        <div
          style={{
            display: 'flex',
            justifyContent: 'center',
            gridArea: 'invoice',
          }}
        >
          <InvoiceForm
            ref={invoiceRef}
            id={paymentId}
            defaultTax={preview?.tax}
            transaction={transaction}
            onUpdate={() => setReload(!reload)}
            onUpdateStock={handleUpdateStock}
            onPayment={handlePayment}
            onCheckout={handleCheckout}
            onClear={handleClearPayment}
            onChangeCustomer={handleChangeCustomer}
            onChangePayment={handleChangePayment}
            table={table}
            setTable={setTable}
            disableForm={disableProduct}
            isCompleted={!!completed}
            invoice={paymentDialog.payment?.invoice}
          />
        </div>
      </div>
    </Container>
  )
}
