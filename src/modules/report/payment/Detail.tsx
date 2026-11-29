import { PayLaterHistory } from 'modules/sale/payment/PayLaterHistory'
import { SoftInvoiceActions } from 'components/shared/invoice/SoftInvoiceActions'
import { useAppDispatch, useAppSelector } from 'app/hooks'
import { PaymentInvoice } from 'components/shared/invoice/PaymentInvoice'
import { AlertDialog } from 'components/shared/table/AlertDialog'
import useLanguage from 'hooks/useLanguage'
import { getStore, selectStore } from 'modules/organize/store/redux'
import { useEffect, useState } from 'react'
import { CustomDetailContainer } from 'styles/container'
import { CustomButton } from 'styles/index'

export const Detail = ({
  theme,
  dialog,
  setDialog,
 }: any) => {
  const [payment, setPayment] = useState(null)
  const { language } = useLanguage()
  const { status } = useAppSelector(selectStore)
  const dispatch = useAppDispatch()
  useEffect(() => {
      if (status !== 'INIT') return
        dispatch(
          getStore({
            id: 'store',
            fields: [
              'name',
              'logo',
              'contact',
              'address',
              'type',
              'other',
              'font',
              'tax',
            ],
          })
        )
        // eslint-disable-next-line
  }, [status])
  
  const handleCloseDialog = () => {
    setDialog({ ...dialog, stockId: null, open: false })
  }

  useEffect(() => {
    setPayment(dialog?.payment)
  }, [dialog?.payment])

  return (
    <AlertDialog
      isOpen={dialog.open}
      handleClose={handleCloseDialog}
    >
      <CustomDetailContainer styled={theme} width="auto">
        <PaymentInvoice payment={payment} />
        {/* Pay Later sales: balance and payments received */}
        {dialog.payment?.isPayLater && <PayLaterHistory paymentId={dialog.payment._id} />}
        <div style={{ display: 'flex', gap: 10 }}>
          <CustomButton
            onClick={handleCloseDialog}
            styled={theme}
            style={{
              borderRadius: theme.radius.secondary,
              backgroundColor: `${theme.color.error}22`,
              color: theme.color.error,
              width: '100%',
            }}
          >
            {language['CLOSE']}
          </CustomButton>
          {/* All printing is in Export Invoice: the A4 / A5 invoice and the
              thermal receipt (Store Config › Soft Invoice) */}
          {dialog.payment?._id && <SoftInvoiceActions paymentId={dialog.payment._id} style={{ borderRadius: theme.radius.secondary }} />}
        </div>
      </CustomDetailContainer>
    </AlertDialog>
  )
}
