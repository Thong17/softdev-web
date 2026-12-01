import { yupResolver } from '@hookform/resolvers/yup'
import Button from 'components/shared/Button'
import { DialogTitle } from 'components/shared/DialogTitle'
import { MiniSelectField, SelectField, TextField } from 'components/shared/form'
import { AlertDialog } from 'components/shared/table/AlertDialog'
import useLanguage from 'hooks/useLanguage'
import useTheme from 'hooks/useTheme'
import useWeb from 'hooks/useWeb'
import { useFieldArray, useForm } from 'react-hook-form'
import useUnsavedChanges from 'hooks/useUnsavedChanges'
import { writeOffSchema } from './schema'
import { conditionOptions, writeOffTypeOptions } from './constants'
import { currencySymbolOptions } from 'constants/variables'
import Axios from 'constants/functions/Axios'
import useNotify from 'hooks/useNotify'
import { responsiveGrid } from 'utils'

export const WriteOffDialog = ({ dialog, setDialog, defaultValues, data, onReload }: any) => {
  const { language } = useLanguage()
  const { theme } = useTheme()
  const { width, device } = useWeb()
  const { notify } = useNotify()
  const {
    control,
    register,
    handleSubmit,
    watch,
    formState: { errors, isDirty },
  } = useForm({ resolver: yupResolver(writeOffSchema), defaultValues })
  const { guardClose, trackChanges } = useUnsavedChanges({ isDirty, enabled: !!dialog.open })

  const { fields } = useFieldArray({
    control,
    name: 'transactions'
  })

  const handleCloseDialog = () => {
    setDialog({ open: false })
  }

  const submit = (payload: any) => {
    // Implement write-off logic here 
    let body = {
      transactions: payload?.transactions?.map((item: any) => {
        if (item.writeOffType === 'REPOSSESS') {
          return {
            id: item.id,
            writeOffType: item.writeOffType,
            remainingCostCurrency: item.remainingCostCurrency,
            remainingCost: item.remainingCost,
            newPrice: item.newPrice,
            newPriceCurrency: item.newPriceCurrency,
            condition: item.condition,
            reason: item.reason,
            note: item.note,
          }
        } else {
          return {
            id: item.id,
            writeOffType: item.writeOffType,
            amount: item.amount,
            currency: item.currency,
            condition: item.condition,
            reason: item.reason,
            note: item.note,
          }
        }
      })
    }
    Axios({
      method: 'PUT',
      url: `/sale/loan/writeOff/${data?._id}`,
      body,
    })
      .then((data) => {
        notify('Write off successful', 'success')
        onReload()
        handleCloseDialog()
      })
      .catch((err) => {
        notify(err?.response?.data?.msg, 'error')
      })
  }

  // ✕, Cancel and the backdrop ask before discarding changes; closing after a save does not
  const handleCancelDialog = guardClose(handleCloseDialog)

  return (
    <AlertDialog isOpen={dialog.open} handleClose={handleCancelDialog}>
      <DialogTitle
        title={language['WRITE_OFF_LOAN']}
        onClose={handleCancelDialog}
      />
      <form {...trackChanges} onSubmit={handleSubmit(submit)}>
        <div style={{ padding: '20px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
          {
            fields?.map((item: any, key) => (
              <div key={key} style={{
                fontFamily: theme.font.family,
                display: 'grid',
                width: width < 1024 ? '80vw' : '60vw',
                padding: 20,
                gridColumnGap: 20,
                ...responsiveGrid(device === 'mobile', '1fr 1fr 1fr', watch(`transactions.${key}.writeOffType`) === 'REPOSSESS' ? `
                                  'writeOffType remainingCost newPrice'
                                  'condition note note'
                                  'reason reason reason'
                                  'action action action'
                              ` : `
                                  'writeOffType amount condition'
                                  'note note note'
                                  'reason reason reason'
                                  'action action action'
                              `),
                borderRadius: theme.radius.ternary, 
                backgroundColor: theme.background.secondary,
                boxSizing: 'border-box'

              }}>
                <div style={{ gridArea: 'writeOffType' }}>
                  <SelectField
                    defaultValue={(fields[key] as any)?.writeOffType}
                    label={language['WRITE_OFF_TYPE']}
                    required
                    options={writeOffTypeOptions}
                    err={errors?.writeOffType?.message}
                    {...register(`transactions.${key}.writeOffType`)}
                  />
                </div>
                {watch(`transactions.${key}.writeOffType`) === 'REPOSSESS' ? <>
                  <div style={{ gridArea: 'remainingCost' }}>
                    <TextField
                      type='number'
                      step='any'
                      label={language['REMAINING_COST']}
                      required
                      err={errors?.remainingCost?.message}
                      {...register(`transactions.${key}.remainingCost`)}
                      icon={
                        <div
                          style={{ position: 'absolute', right: 0, display: 'flex' }}
                        >
                          <MiniSelectField
                            defaultValue={(fields[key] as any)?.remainingCostCurrency}
                            options={currencySymbolOptions}
                            width={33}
                            {...register(`transactions.${key}.remainingCostCurrency`)}
                            sx={{
                              position: 'absolute',
                              top: -1,
                              right: -5,
                              height: 23,
                              '& div': {
                                paddingRight: '0 !important',
                              },
                              '& .MuiSelect-select': {
                                position: 'absolute',
                                top: -2,
                              },
                              '& .MuiSvgIcon-root': {
                                top: -1,
                                right: 0,
                              },
                            }}
                          />
                        </div>
                      }
                    />
                  </div>
                  <div style={{ gridArea: 'newPrice' }}>
                    <TextField
                      type='number'
                      step='any'
                      label={language['NEW_PRICE']}
                      required
                      err={errors?.newPrice?.message}
                      {...register(`transactions.${key}.newPrice`)}
                      icon={
                        <div
                          style={{ position: 'absolute', right: 0, display: 'flex' }}
                        >
                          <MiniSelectField
                            defaultValue={(fields[key] as any)?.newPriceCurrency}
                            options={currencySymbolOptions}
                            width={33}
                            {...register(`transactions.${key}.newPriceCurrency`)}
                            sx={{
                              position: 'absolute',
                              top: -1,
                              right: -5,
                              height: 23,
                              '& div': {
                                paddingRight: '0 !important',
                              },
                              '& .MuiSelect-select': {
                                position: 'absolute',
                                top: -2,
                              },
                              '& .MuiSvgIcon-root': {
                                top: -1,
                                right: 0,
                              },
                            }}
                          />
                        </div>
                      }
                    />
                  </div>
                </> : <div style={{ gridArea: 'amount' }}>
                    <TextField
                      type='number'
                      step='any'
                      label={language['AMOUNT']}
                      err={errors?.amount?.message}
                      {...register(`transactions.${key}.amount`)}
                      icon={
                        <div
                          style={{ position: 'absolute', right: 0, display: 'flex' }}
                        >
                          <MiniSelectField
                            defaultValue={(fields[key] as any)?.currency}
                            options={currencySymbolOptions}
                            width={33}
                            {...register(`transactions.${key}.currency`)}
                            sx={{
                              position: 'absolute',
                              top: -1,
                              right: -5,
                              height: 23,
                              '& div': {
                                paddingRight: '0 !important',
                              },
                              '& .MuiSelect-select': {
                                position: 'absolute',
                                top: -2,
                              },
                              '& .MuiSvgIcon-root': {
                                top: -1,
                                right: 0,
                              },
                            }}
                          />
                        </div>
                      }
                    />
                  </div>
                }
                <div style={{ gridArea: 'condition' }}>
                  <SelectField
                    defaultValue={(fields[key] as any)?.condition}
                    options={conditionOptions}
                    label={language['CONDITION']}
                    err={errors?.condition?.message}
                    {...register(`transactions.${key}.condition`)}
                  />
                </div>
                <div style={{ gridArea: 'note' }}>
                  <TextField
                    label={language['NOTE']}
                    err={errors?.note?.message}
                    {...register(`transactions.${key}.note`)}
                  />
                </div>
                <div style={{ gridArea: 'reason' }}>
                  <TextField
                    label={language['REASON']}
                    err={errors?.reason?.message}
                    {...register(`transactions.${key}.reason`)}
                  />
                </div>
              </div>
            ))
          }
        </div>
        <div style={{ gridArea: 'action', display: 'flex', justifyContent: 'end', padding: '0 20px 20px' }}>
          <Button
            onClick={handleCancelDialog}
            style={{ backgroundColor: `${theme.color.error}22`, color: theme.color.error }}
          >
            {language['CANCEL']}
          </Button>
          <Button
            type='submit'
            style={{ marginLeft: 10, backgroundColor: `${theme.color.info}22`, color: theme.color.info }}
            onClick={handleSubmit(submit)}
            autoFocus
          >
            { dialog.stockId ? language['UPDATE'] : language['CREATE'] }
          </Button>
        </div>
      </form>
    </AlertDialog>
  )
}