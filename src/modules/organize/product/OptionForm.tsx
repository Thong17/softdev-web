import { CustomButton } from 'styles'
import { AlertDialog } from 'components/shared/table/AlertDialog'
import { optionSchema } from './schema'
import { yupResolver } from '@hookform/resolvers/yup'
import { useForm } from 'react-hook-form'
import useUnsavedChanges from 'hooks/useUnsavedChanges'
import {
  DetailField,
  FileField,
  LocaleField,
} from 'components/shared/form'
import Axios from 'constants/functions/Axios'
import useNotify from 'hooks/useNotify'
import { currencyOptions } from 'constants/variables'
import { CurrencyField } from 'components/shared/form/CurrencyField'
import { useEffect, useState } from 'react'
import { IImage } from 'components/shared/form/UploadField'
import useWeb from 'hooks/useWeb'
import { updateOption, createOption } from './redux'
import { useAppDispatch } from 'app/hooks'
import { DialogTitle } from 'components/shared/DialogTitle'
import useLanguage from 'hooks/useLanguage'

export const OptionForm = ({
  dialog,
  setDialog,
  defaultValues,
  theme,
}: any) => {
  const { language } = useLanguage()
  const {
    reset,
    watch,
    register,
    handleSubmit,
    setValue,
    setError,
    getValues,
    formState: { errors, isDirty },
  } = useForm({ resolver: yupResolver(optionSchema), defaultValues })
  const { guardClose, trackChanges } = useUnsavedChanges({ isDirty, enabled: !!dialog.open })
  const dispatch = useAppDispatch()
  const { notify, loadify } = useNotify()
  const { width } = useWeb()
  const [imagePath, setImagePath] = useState<IImage | undefined>(
    defaultValues?.imagePath
  )
  const [currency, setCurrency] = useState(defaultValues?.currency)
  const currencyValue = watch('currency')

  useEffect(() => {
    const selectedCurrency = currencyOptions.find(
      (key) => key.value === currencyValue
    )

    setCurrency(selectedCurrency?.value || 'USD')
  }, [currencyValue])

  useEffect(() => {
    reset(defaultValues)
    setImagePath(defaultValues?.imagePath)
  }, [defaultValues, reset])

  const handleLocaleChange = (data) => {
    setValue('name', data)
  }

  const handleChangeImages = (event) => {
    const profile = event.target.files[0]

    const formData = new FormData()
    formData.append('images', profile)

    const response = Axios({
      method: 'POST',
      url: `/shared/upload/image`,
      body: formData,
      headers: {
        'content-type': 'multipart/form-data',
      },
    })
    loadify(response)
    response.then((data) => {
      const fileIds = data?.data?.data?.[0]?._id
      const file: IImage = {
        filename: data?.data?.data?.[0]?.filename,
        _id: data?.data?.data?.[0]?._id,
      }
      setValue('profile', fileIds)
      setImagePath(file)
    })
  }

  const handleCloseDialog = () => {
    setDialog({ ...dialog, propertyId: null, optionId: null, open: false })
  }

  const handleDeleteImage = () => {
    setValue('profile', null)
    setImagePath(undefined)
  }

  const submit = (data) => {
    delete data.imagePath
    Axios({
      method: dialog.optionId ? 'PUT' : 'POST',
      url: dialog.optionId
        ? `/organize/product/option/update/${dialog.optionId}`
        : `/organize/product/option/create`,
      body: {
        ...data,
        product: dialog.productId,
        property: dialog.propertyId,
      },
    })
      .then((data) => {
        notify(data?.data?.msg, 'success')
        dialog.optionId
          ? dispatch(updateOption(data?.data?.data))
          : dispatch(createOption(data?.data?.data))

        handleCloseDialog()
      })
      .catch((err) => {
        if (!err?.response?.data?.msg) {
          setError(err?.response?.data[0]?.key, {
            message: err?.response?.data[0]?.path,
          })
        }

        notify(err?.response?.data?.msg, 'error')
      })
  }

  // ✕, Cancel and the backdrop ask before discarding changes; closing after a save does not
  const handleCancelDialog = guardClose(handleCloseDialog)

  return (
    <AlertDialog isOpen={dialog.open} handleClose={handleCancelDialog}>
      <DialogTitle title={language['OPTION_FORM']} onClose={handleCancelDialog} />
      <form
        {...trackChanges}
        style={{
          fontFamily: theme.font.family,
          display: 'grid',
          gridTemplateColumns: '1fr 1fr 1fr',
          width: width < 1024 ? '80vw' : '60vw',
          padding: 20,
          gridColumnGap: 20,
          gridTemplateAreas: `
                            'option option option'
                            'price price price'
                            'profile profile profile'
                            'description description description'
                            'action action action'
                          `,
        }}
      >
        <div style={{ gridArea: 'option' }}>
          <LocaleField
            name='name'
            err={errors?.name}
            describe={language['OPTION']}
            required
            defaultValue={getValues('name')}
            onChange={handleLocaleChange}
          />
        </div>
        <div style={{ gridArea: 'price' }}>
          <CurrencyField
            label={language['PRICE']}
            err={errors?.price?.message || errors?.currency?.message}
            {...register('price')}
            currency={{ value: currency, ...register('currency') }}
          />
        </div>
        <div style={{ gridArea: 'profile' }}>
          <FileField
            height={130}
            images={imagePath && [imagePath]}
            name='profile'
            label={language['PROFILE']}
            accept='image/png, image/jpeg'
            err={errors?.profile?.message}
            selected={getValues('profile')}
            onChange={handleChangeImages}
            handleDelete={handleDeleteImage}
          />
        </div>
        <div style={{ gridArea: 'description' }}>
          <DetailField
            type='text'
            label={language['DESCRIPTION']}
            style={{ height: 70 }}
            {...register('description')}
          />
        </div>
        <div
          style={{ gridArea: 'action', display: 'flex', justifyContent: 'end' }}
        >
          <CustomButton
            styled={theme}
            onClick={handleCancelDialog}
            style={{
              backgroundColor: `${theme.color.error}22`,
              color: theme.color.error,
            }}
          >
            {language['CANCEL']}
          </CustomButton>
          <CustomButton
            type='submit'
            style={{
              marginLeft: 10,
              backgroundColor: `${theme.color.info}22`,
              color: theme.color.info,
            }}
            styled={theme}
            onClick={handleSubmit(submit)}
            autoFocus
          >
            {dialog.optionId ? language['UPDATE'] : language['CREATE']}
          </CustomButton>
        </div>
      </form>
    </AlertDialog>
  )
}
