import React, { useEffect, useState } from 'react'
import {
  LocaleField,
  FileField,
  SelectField,
  TextField,
} from 'components/shared/form'
import { LocaleDetail } from 'components/shared/form/LocaleField'
import Button from 'components/shared/Button'
import useWeb from 'hooks/useWeb'
import { useForm } from 'react-hook-form'
import { announcementSchema } from './schema'
import { yupResolver } from '@hookform/resolvers/yup'
import Axios from 'constants/functions/Axios'
import useNotify from 'hooks/useNotify'
import { useAppDispatch } from 'app/hooks'
import { getListAnnouncement } from './redux'
import { IImage } from 'components/shared/form/UploadField'
import useTheme from 'hooks/useTheme'
import { useNavigate } from 'react-router-dom'
import useUnsavedChanges from 'hooks/useUnsavedChanges'
import { responsiveGrid } from 'utils'
import useLanguage from 'hooks/useLanguage'

const AnnouncementForm = ({ defaultValues, id }: any) => {
  const { theme } = useTheme()
  const { language } = useLanguage()
  const statusOption = [
    { label: language['ENABLED'], value: true },
    { label: language['DISABLE'], value: false },
  ]
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const normalizedDefaultValues = {
    ...defaultValues,
    banner: typeof defaultValues?.banner === 'object' ? defaultValues.banner?._id : defaultValues?.banner,
  }
  const {
    reset,
    watch,
    register,
    handleSubmit,
    setValue,
    getValues,
    setError,
    formState: { errors, isDirty },
  } = useForm({ resolver: yupResolver(announcementSchema), defaultValues: normalizedDefaultValues })
  const { markSaved, trackChanges } = useUnsavedChanges({ isDirty })
  const { device } = useWeb()
  const { notify } = useNotify()
  const [loading, setLoading] = useState(false)
  const [status, setStatus] = useState(defaultValues?.status)
  const [bannerPath, setBannerPath] = useState<IImage>(defaultValues?.banner)
  const statusValue = watch('status')

  useEffect(() => {
    const selectedStatus = statusOption.find((key) => key.value === statusValue)
    setStatus(selectedStatus?.value)
  }, [statusValue])

  const handleChangeTitle = (title) => {
    setValue('title', title)
  }

  const handleChangeDescription = (description) => {
    setValue('description', description)
  }

  const handleChangeFile = (event) => {
    const image = event.target.files[0]
    const formData = new FormData()
    formData.append('icon', image)
    const response = Axios({
      method: 'POST',
      url: `/shared/upload/icon`,
      body: formData,
      headers: {
        'content-type': 'multipart/form-data',
      },
    })
    response.then((data) => {
      const filename: IImage = data.data.data as IImage
      const fileId = data.data.data._id
      setValue('banner', fileId)
      setBannerPath(filename)
    })
  }

  const submit = async (data) => {
    setLoading(true)
    const banner = data?.banner && typeof data.banner === 'object' ? data.banner._id : data.banner
    Axios({
      method: id ? 'PUT' : 'POST',
      url: id ? `/function/banner/update/${id}` : `/function/banner/create`,
      body: { ...data, banner },
    })
      .then((data) => {
        dispatch(getListAnnouncement({}))
        markSaved()
        notify(data?.data?.msg, 'success')
        if (!id) {
          reset(defaultValues)
          setBannerPath(defaultValues?.banner)
        }
      })
      .catch((err) => {
        if (!err?.response?.data?.msg) {
          setError(err?.response?.data[0]?.key, {
            message: err?.response?.data[0]?.path,
          })
        }

        notify(err?.response?.data?.msg, 'error')
      })
      .finally(() => setLoading(false))
  }

  return (
    <form
      {...trackChanges}
      onSubmit={handleSubmit(submit)}
      style={{
        display: 'grid',
        gridTemplateColumns:
          device === 'mobile' || device === 'tablet' ? '1fr' : '1fr',
        gridGap: 20,
      }}
    >
      <div
        style={{
          display: 'grid',
          gridColumnGap: 20,
          ...responsiveGrid(device === 'mobile', '1fr 1fr 1fr', `
                              'title title title'
                              'status status status'
                              'banner banner banner'
                              'startAt startAt expireAt'
                              'order order order'
                              'description description description'
                              'action action action'
                              `),
        }}
      >
        <div style={{ gridArea: 'title', marginTop: 20, marginBottom: 20 }}>
          <LocaleField
            onChange={handleChangeTitle}
            err={errors?.title}
            describe={language['TITLE']}
            name='title'
            defaultValue={getValues('title')}
          />
        </div>
        <div style={{ gridArea: 'status' }}>
          <SelectField
            value={status}
            options={statusOption}
            label={language['STATUS']}
            err={errors?.status?.message}
            {...register('status')}
          />
        </div>
        <div style={{ gridArea: 'banner' }}>
          <FileField
            height={200}
            images={bannerPath && [bannerPath]}
            selected={bannerPath?._id}
            name='banner'
            label={language['BANNER']}
            required
            accept='image/png, image/jpeg'
            onChange={handleChangeFile}
          />
          {errors?.banner?.message && (
            <div style={{ color: theme.color.error, fontSize: 12, marginTop: 4 }}>{errors.banner.message}</div>
          )}
        </div>
        <div style={{ gridArea: 'startAt' }}>
          <TextField
            type='datetime-local'
            label={language['DISPLAY_FROM']}
            required
            err={errors?.startAt?.message}
            {...register('startAt')}
          />
        </div>
        <div style={{ gridArea: 'expireAt' }}>
          <TextField
            type='datetime-local'
            label={language['DISPLAY_TO']}
            required
            err={errors?.expireAt?.message}
            {...register('expireAt')}
          />
        </div>
        <div style={{ gridArea: 'order' }}>
          <TextField
            type='number'
            step='any'
            label={language['ORDER']}
            err={errors?.order?.message}
            {...register('order')}
          />
        </div>
        <div style={{ gridArea: 'description', marginTop: 10, marginBottom: 20 }}>
          <LocaleDetail
            onChange={handleChangeDescription}
            err={errors?.description}
            describe={language['DESCRIPTION']}
            name='description'
            defaultValue={getValues('description')}
          />
        </div>
        <div
          style={{
            gridArea: 'action',
            marginTop: 10,
            display: 'flex',
            justifyContent: 'end',
          }}
        >
          <Button variant='contained' style={{ backgroundColor: `${theme.color.error}22`, color: theme.color.error }} onClick={() => navigate(-1)}>
            {language['CANCEL']}
          </Button>
          <Button
            loading={loading}
            type='submit'
            variant='contained'
            style={{ marginLeft: 10, backgroundColor: `${theme.color.info}22`, color: theme.color.info }}
          >
            { id ? language['SAVE'] : language['CREATE'] }
          </Button>
        </div>
      </div>
    </form>
  )
}

export default AnnouncementForm
