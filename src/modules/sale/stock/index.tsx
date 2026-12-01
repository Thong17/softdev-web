import Container from 'components/shared/Container'
import { useCallback, useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router'
import { useAppDispatch, useAppSelector } from 'app/hooks'
import useLanguage from 'hooks/useLanguage'
import useWeb from 'hooks/useWeb'
import useAuth from 'hooks/useAuth'
import useNotify from 'hooks/useNotify'
import Axios from 'constants/functions/Axios'
import useTheme from 'hooks/useTheme'
import { Header } from './Header'
import { Data, createData } from './constant'
import { debounce } from 'utils'
import useAlert from 'hooks/useAlert'
import {
  CircularProgress,
  Skeleton,
} from '@mui/material'
import { GridItem, GridLayout } from 'components/layouts/GridLayout'
import { ListItem, ListLayout } from 'components/layouts/ListLayout'
import { StockCostDialog } from 'components/shared/dialog/StockCostDialog'
import { Tooltip } from '@mui/material'
import useConfig from 'hooks/useConfig'
import { QuantityStatus } from 'components/shared/QuantityStatus'
import {
  getListProduct,
  selectListProduct,
} from 'modules/organize/product/redux'
import { BarcodeReader } from 'components/shared/barcode/BarcodeReader'
import { getListCodeProduct, selectListCodeProduct } from 'shared/redux'

export const Stocks = () => {
  const dispatch = useAppDispatch()
  const {
    data: products,
    status,
    count: countProduct,
    hasMore: hasMoreProduct,
  } = useAppSelector(selectListProduct)
  const { data: listCode } = useAppSelector(selectListCodeProduct)
  const [hasMore, setHasMore] = useState(true)
  const [count, setCount] = useState(0)
  const { lang, language } = useLanguage()
  const { device } = useWeb()
  const { user } = useAuth()
  // Cost column and its popup: only for roles that may see stock costs (the
  // API also leaves costs out for everyone else)
  const canViewCost = !!user?.privilege?.product?.viewCost
  const [costProductId, setCostProductId] = useState<string | null>(null)
  const priceCell = (obj) => (
    <>
      <span className='subject'>{language['PRICE']}</span>
      <span>{obj.priceTag}</span>
    </>
  )
  // Lowest ~ highest cost of the stock on hand; a click lists the batches
  // and the one the next sale takes from
  const costLink = (obj) => (
    <Tooltip title={language['SEE_STOCK_COST'] || 'Click to see full stock cost'}>
      <span
        role='button'
        onClick={(event) => {
          event.stopPropagation()
          setCostProductId(obj.id)
        }}
        style={{ cursor: 'pointer', textDecoration: 'underline', textUnderlineOffset: 3 }}
      >
        {obj.costRange}
      </span>
    </Tooltip>
  )
  const costCell = (obj) => (
    <>
      <span className='subject'>{language['COST']}</span>
      {obj.costRange ? costLink(obj) : <span>--</span>}
    </>
  )
  // Grid card: the cost takes the place of the Qty label (the quantity stays
  // on the right); Qty when there's no cost to show
  const gridSubLeft = (obj) => (canViewCost && obj.costRange ? costLink(obj) : (language['QTY'] || 'Qty'))
  const { theme } = useTheme()
  const { notify } = useNotify()
  const [rowData, setRowData] = useState<Data[]>([])
  const navigate = useNavigate()
  const { toggleDisplay, display } = useConfig()
  const [loading, setLoading] = useState(status !== 'SUCCESS' ? true : false)
  const confirm = useAlert()
  const [isGrid, setIsGrid] = useState(display === 'grid' ? true : false)
  const [search, setSearch] = useState('')
  const [offset, setOffset] = useState(0)
  const [filterObj, setFilterObj] = useState<any>({
    filter: 'createdAt',
    asc: false,
  })
  const limit = 40

  const changeLayout = () => {
    setIsGrid(!isGrid)
    toggleDisplay(isGrid ? 'list' : 'grid')
  }

  useEffect(() => {
    if (status !== 'SUCCESS') return
    const handleEnableStock = (id) => {
      confirm({
        title: language['CONFIRM_ENABLE_STOCK'],
        description: language['DESC_ENABLE_STOCK'],
        variant: 'info',
      })
        .then(() => {
          Axios({
            method: 'PUT',
            url: `/organize/product/stock/${id}/enable`,
          })
            .then((result) => {
              notify(result?.data?.msg, 'success')

              const query = new URLSearchParams()
              query.append('search', search)
              query.append('limit', limit.toString())
              query.append('offset', '0')
              query.append('filter', filterObj.filter)
              query.append('sort', filterObj.asc ? 'asc' : 'desc')
              setRowData([])
              dispatch(getListProduct({ query }))
            })
            .catch((err) => notify(err?.response?.data?.msg, 'error'))
        })
        .catch(() => {})
    }

    let unmounted = false
    setHasMore(hasMoreProduct || false)
    setCount(countProduct || 0)
    setTimeout(() => {
      if (!unmounted) {
        const listProducts = products.map((product: any) => {
          return createData(
            product._id,
            product.profile?.filename,
            product.tags,
            product.name?.[lang] || product.name?.['English'],
            product.stocks,
            parseFloat(product?.price),
            product?.currency,
            product?.code || '...',
            product?.isStock,
            product?.brand?.name?.[lang] || product?.brand?.name?.['English'],
            product?.category?.name?.[lang] || product?.category?.name?.['English'],
            product.description || '...',
            product.createdBy || '...',
            product.createdAt,
            product.status,
            user?.privilege,
            user?.drawer?.buyRate,
            device,
            navigate,
            handleEnableStock
          )
        })
    
        setRowData((prev) => [...prev, ...listProducts])
        setLoading(false)
        setFetching(false)
      }
    }, 100)
    return () => {
      unmounted = true
    }
    // eslint-disable-next-line
  }, [status, products, lang, hasMoreProduct, countProduct])

  const updateQuery = debounce((value) => {
    if (hasMore) {
      setRowData([])
      setOffset(0)
    }
    setSearch(value)
  }, 300)

  const handleFilter = (option) => {
    setFilterObj(option)
    if (hasMore) {
      setRowData([])
      setOffset(0)
    }
  }

  const handleSearch = (e) => {
    updateQuery(e.target.value)
  }

  useEffect(() => {
    dispatch(getListCodeProduct())
  }, [dispatch])
  
  const observer: any = useRef()
  const [fetching, setFetching] = useState(false)
  const lastProductElement = useCallback(
    (node) => {
      if (fetching) return
      if (observer.current) observer.current.disconnect()
      observer.current = new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting && count && count > offset + limit) {
          setOffset((prev) => prev + limit)
        }
      })
      if (node) observer.current.observe(node)
    },
    [fetching, count, offset]
  )

  useEffect(() => {
    if (!hasMore) {
      const _search = new RegExp(search || '', 'i')
      setRowData((prevData) => {
        return prevData
          .map((data) => {
            let obj = data

            if (!_search.test(data.tags)) {
              obj['display'] = 'none'
            } else {
              obj['display'] = 'block'
            }
            return obj
          })
          .sort((a, b) => {
            if (!filterObj.asc) {
              if (b[filterObj.filter] < a[filterObj.filter]) return -1
              if (b[filterObj.filter] > a[filterObj.filter]) return 1
              return 0
            } else {
              if (a[filterObj.filter] < b[filterObj.filter]) return -1
              if (a[filterObj.filter] > b[filterObj.filter]) return 1
              return 0
            }
          })
      })
      return
    }
    setFetching(true)
    const query = new URLSearchParams()
    query.append('search', search)
    query.append('limit', limit.toString())
    query.append('offset', offset.toString())
    query.append('filter', filterObj.filter)
    query.append('sort', filterObj.asc ? 'asc' : 'desc')
    dispatch(getListProduct({ query }))
    // eslint-disable-next-line
  }, [dispatch, offset, search, filterObj])

  const handleScanProduct = (code) => {
    const scannedProduct = listCode.find((item: any) => item.code === code)
    if (!scannedProduct) return
    if (scannedProduct.isStock) navigate(`/sale/stock/item/${scannedProduct._id}`)
    else {
      confirm({
        title: language['CONFIRM_ENABLE_STOCK'],
        description: language['DESC_ENABLE_STOCK'],
        variant: 'info',
      })
        .then(() => {
          Axios({
            method: 'PUT',
            url: `/organize/product/stock/${scannedProduct._id}/enable`,
          })
            .then(() => {
              navigate(`/sale/stock/item/${scannedProduct._id}`)
            })
            .catch((err) => notify(err?.response?.data?.msg, 'error'))
        })
        .catch(() => {})
    }
  }

  return (
    <Container
      header={
        <Header
          changeLayout={changeLayout}
          isGrid={isGrid}
          styled={theme}
          navigate={navigate}
          handleSearch={handleSearch}
          handleFilter={handleFilter}
        />
      }
    >
      <BarcodeReader onScan={handleScanProduct} onError={() => {}} />
      {/* Batches in stock with their cost, and the one the next sale takes from */}
      <StockCostDialog productId={costProductId} onClose={() => setCostProductId(null)} />
      {isGrid ? (
        <GridLayout>
          {!loading
            ? rowData.map((obj: any, index) => {
                if (rowData.length === index + 1) {
                  return (
                    <GridItem
                      ref={lastProductElement}
                      key={index}
                      title={obj.name}
                      picture={obj.profile}
                      subLeft={gridSubLeft(obj)}
                      subRight={
                        obj.isStock ? (
                          <QuantityStatus
                            qty={obj.stock}
                            min={obj.alertAt}
                            onClick={() => navigate(`/sale/stock/item/${obj.id}`)}
                          />
                        ) : (
                          <span style={{ color: theme.color.success }}>{language['AVAILABLE']}</span>
                        )
                      }
                      action={obj.action}
                      status={obj.status}
                      display={obj.display}
                      expireAt={obj.expireAt}
                    />
                  )
                } else {
                  return (
                    <GridItem
                      key={index}
                      title={obj.name}
                      picture={obj.profile}
                      subLeft={gridSubLeft(obj)}
                      subRight={
                        obj.isStock ? (
                          <QuantityStatus
                            qty={obj.stock}
                            min={obj.alertAt}
                            onClick={() => navigate(`/sale/stock/item/${obj.id}`)}
                          />
                        ) : (
                          <span style={{ color: theme.color.success }}>{language['AVAILABLE']}</span>
                        )
                      }
                      action={obj.action}
                      status={obj.status}
                      display={obj.display}
                      expireAt={obj.expireAt}
                    />
                  )
                }
              })
            : Array.apply(null, Array(25)).map((value, key) => {
                return (
                  <div key={key}>
                    <Skeleton
                      variant='rectangular'
                      height={130}
                      width={150}
                      style={{ borderRadius: theme.radius.secondary }}
                    />
                    <div
                      className='content'
                      style={{ padding: '7px 0', boxSizing: 'border-box' }}
                    >
                      <Skeleton
                        variant='rectangular'
                        height={30}
                        width='100%'
                        style={{ borderRadius: theme.radius.secondary }}
                      />
                      <Skeleton
                        variant='text'
                        height={30}
                        width={70}
                        style={{ borderRadius: theme.radius.secondary }}
                      />
                    </div>
                  </div>
                )
              })}
        </GridLayout>
      ) : (
        <ListLayout isLoading={loading}>
          {!loading
            ? rowData.map((obj: any, index) => {
                if (rowData.length === index + 1) {
                  return (
                    <ListItem
                      ref={lastProductElement}
                      key={index}
                      picture={obj.profile}
                      title={
                        <>
                          <span>{obj.name}</span>
                          <span>{obj.description}</span>
                        </>
                      }
                      first={
                        <>
                          <span className='subject'>{language['CATEGORY']}</span>
                          <span>{obj.category}</span>
                        </>
                      }
                      second={
                        <>
                          <span className='subject'>{language['BRAND']}</span>
                          <span>{obj.brand}</span>
                        </>
                      }
                      third={
                        <>
                          <span className='subject'>{language['STOCK']}</span>
                          <span>{obj.isStock ? obj.stock : language['AVAILABLE']}</span>
                        </>
                      }
                      fourth={canViewCost ? costCell(obj) : priceCell(obj)}
                      fifth={canViewCost ? priceCell(obj) : undefined}
                      action={obj.action}
                      status={obj.status}
                      display={obj.display}
                    />
                  )
                } else {
                  return (
                    <ListItem
                      key={index}
                      picture={obj.profile}
                      title={
                        <>
                          <span>{obj.name}</span>
                          <span>{obj.description}</span>
                        </>
                      }
                      first={
                        <>
                          <span className='subject'>{language['CATEGORY']}</span>
                          <span>{obj.category}</span>
                        </>
                      }
                      second={
                        <>
                          <span className='subject'>{language['BRAND']}</span>
                          <span>{obj.brand}</span>
                        </>
                      }
                      third={
                        <>
                          <span className='subject'>{language['STOCK']}</span>
                          <span>{obj.isStock ? obj.stock : language['AVAILABLE']}</span>
                        </>
                      }
                      fourth={canViewCost ? costCell(obj) : priceCell(obj)}
                      fifth={canViewCost ? priceCell(obj) : undefined}
                      action={obj.action}
                      status={obj.status}
                      display={obj.display}
                    />
                  )
                }
              })
            : Array.apply(null, Array(25)).map((value, key) => {
                return (
                  <Skeleton
                    key={key}
                    variant='rectangular'
                    width='100%'
                    height={90}
                    style={{
                      marginBottom: 10,
                      borderRadius: theme.radius.secondary,
                    }}
                  />
                )
              })}
        </ListLayout>
      )}
      {fetching && (
        <div
          style={{
            width: '100%',
            display: 'flex',
            justifyContent: 'center',
            padding: 10,
          }}
        >
          <CircularProgress style={{ width: 30, height: 30 }} />
        </div>
      )}
    </Container>
  )
}

export { Stock } from './Stock'
