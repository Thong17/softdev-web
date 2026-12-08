import useTheme from 'hooks/useTheme'
import useWeb from 'hooks/useWeb'
import { CustomCustomerContainer } from 'styles'
import { useAppDispatch, useAppSelector } from 'app/hooks'
import { useCallback, useEffect, useRef, useState } from 'react'
import {
  getListBrand,
  getListCategory,
  getListCustomer,
  selectListCustomer,
} from 'shared/redux'
import ArrowRightRoundedIcon from '@mui/icons-material/ArrowRightRounded'
import { CircularProgress, MenuItem, Skeleton } from '@mui/material'
import useLanguage from 'hooks/useLanguage'
import { debounce } from 'utils'
import { MiniSearchField } from '../table/SearchField'
import { MiniFilterButton } from '../table/FilterButton'
import { SortIcon } from 'components/shared/icons/SortIcon'
import DoneAllRoundedIcon from '@mui/icons-material/DoneAllRounded'
import BookmarksRoundedIcon from '@mui/icons-material/BookmarksRounded'
import DiscountIcon from '@mui/icons-material/Discount'
import { IconButton } from '@mui/material'
import Axios from 'constants/functions/Axios'
import useNotify from 'hooks/useNotify'
import { CustomerLayout, CustomerItem } from 'components/layouts/CustomerLayout'
import useAlert from 'hooks/useAlert'
import LocationOnRoundedIcon from '@mui/icons-material/LocationOnRounded'
import { TextEllipsis } from '../TextEllipsis'
import LocalPhoneRoundedIcon from '@mui/icons-material/LocalPhoneRounded'
import AccountCircleRoundedIcon from '@mui/icons-material/AccountCircleRounded'
import CancelRoundedIcon from '@mui/icons-material/CancelRounded'
import Button from '../Button'
import { DrawerRow, DrawerSection, FilterDrawer, FilterDrawerButton } from '../table/FilterDrawer'

export const CustomerStatistic = ({ phone, mode='edit', name = null, address = null, point = 0, picture = null, onClear, ...props }: any) => {
  const { theme } = useTheme()
  const { device } = useWeb()
  const { language } = useLanguage()
  
  return (
    <CustomCustomerContainer device={device} styled={theme} {...props}>
      <AccountCircleRoundedIcon />
      {phone ? 
        <div style={{ display: 'flex', gap: 10, alignItems: 'center' }}>
          <div style={{ display: 'flex', flexDirection: 'column', width: '100%', marginLeft: 5 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 1 }}>
              {phone && <LocalPhoneRoundedIcon style={{ fontSize: 13 }} />}
              <p style={{ fontSize: 13, color: theme.text.secondary, lineHeight: 1.2 }}>{phone}</p>
              {name && <p style={{ fontSize: 13, lineHeight: 1.3, marginLeft: 5 }}>{`~ ${name}`}</p>}
            </div>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'start' }}>
              {address && <LocationOnRoundedIcon style={{ fontSize: 12, marginRight: 5, color: theme.text.quaternary }} />}
              <TextEllipsis style={{ fontSize: 11, color: theme.text.quaternary, lineHeight: 1, width: 'fit-content', maxWidth: 250 }}>{address}</TextEllipsis>
            </div>
          </div>
          {(mode === 'edit' && onClear) && <IconButton onClick={(e) => {
            e.stopPropagation()
            onClear()
          }}>
            <CancelRoundedIcon style={{ fontSize: 18, color: theme.text.secondary }} />
          </IconButton>}
        </div> : <p style={{ fontSize: 13, marginLeft: 5 }}>{language['SELECT_CUSTOMER']}</p>}
    </CustomCustomerContainer>
  )
}

const mappedCustomer = (data) => {
  return {
    ...data,
  }
}

export const CustomerContainer = ({
  onClickCustomer,
  onEditCustomer,
  onHistoryCustomer,
  actions,
  filterSelected,
  filterPromotion,
  promotionId,
  toggleReload,
  height,
}: any) => {
  const dispatch = useAppDispatch()
  const [count, setCount] = useState(0)
  const {
    data,
    count: countCustomer,
    status,
  } = useAppSelector(selectListCustomer)
  const { theme } = useTheme()
  const confirm = useAlert()
  const { device } = useWeb()
  const { notify } = useNotify()
  const { lang, language } = useLanguage()
  const [loading, setLoading] = useState(true)
  const [fetching, setFetching] = useState(false)
  const [customers, setCustomers] = useState<any[]>([])
  const [selected, setSelected] = useState(false)
  const [promotion, setPromotion] = useState(false)
  const [favorite, setFavorite] = useState(false)
  const [search, setSearch] = useState('')
  const [offset, setOffset] = useState(0)
  // Bumped to fetch the first page again (after a customer is added or edited)
  const [reloadKey, setReloadKey] = useState(0)
  // The next page that arrives replaces the list instead of adding to it
  const replaceNext = useRef(false)
  const [filterObj, setFilterObj] = useState<any>({
    filter: 'createdAt',
    asc: false,
  })
  const limit = 20

  const [sortObj, setSortObj] = useState({
    name: false,
    createdAt: false,
  })
  const searchRef = useRef<any>()
  const { width } = useWeb()
  const compact = width < 1024
  const [filterOpen, setFilterOpen] = useState(false)
  const activeFilters = [favorite, selected, promotion].filter(Boolean).length

  const handleToggleFavorite = () => {
    setCustomers([])
    setOffset(0)
    setFavorite(!favorite)
  }

  const handleToggleSelected = () => {
    setCustomers([])
    setOffset(0)
    setSelected(!selected)
  }

  const handleTogglePromotion = () => {
    setCustomers([])
    setOffset(0)
    setPromotion(!promotion)
  }

  const handleClickCustomer = (data) => {
    onClickCustomer && onClickCustomer(data)
  }

  const handleChangeFilter = ({ filter }) => {
    setSortObj({ ...sortObj, [filter]: !sortObj[filter] })
    setFilterObj({ filter, asc: sortObj[filter] })
    setCustomers([])
    setOffset(0)
  }

  const updateQuery = debounce((value) => {
    setSearch(value)
    setCustomers([])
    setOffset(0)
  }, 300)

  const handleSearch = (e) => {
    updateQuery(e.target.value)
  }

  const observer: any = useRef()
  const lastCustomerElement = useCallback(
    (node) => {
      if (fetching) return
      if (observer.current) observer.current.disconnect()
      observer.current = new IntersectionObserver((entries) => {
        if (entries[0].isIntersecting && count && count > offset + limit) {
          setOffset((prevOffset) => prevOffset + limit)
        }
      })
      if (node) observer.current.observe(node)
    },
    [fetching, count, offset]
  )

  useEffect(() => {
    setFetching(true)
    const query = new URLSearchParams()
    query.append('search', search)
    query.append('limit', limit.toString())
    query.append('offset', offset.toString())
    query.append('filter', filterObj.filter)
    query.append('favorite', favorite ? 'on' : 'off')
    query.append('sort', filterObj.asc ? 'asc' : 'desc')
    if (selected && promotionId) query.append('promotion', promotionId)
    dispatch(getListCustomer(query))
  }, [dispatch, offset, search, favorite, promotionId, filterObj, selected, reloadKey])

  useEffect(() => {
    dispatch(getListBrand())
    dispatch(getListCategory())
  }, [dispatch])

  useEffect(() => {
    if (status !== 'SUCCESS') return
    let unmounted = false
    setCount(countCustomer || 0)
    setTimeout(() => {
      if (!unmounted) {
        const page = data.map((customer) => mappedCustomer(customer))
        const replace = replaceNext.current
        replaceNext.current = false
        setCustomers((prevData) => (replace ? page : [...prevData, ...page]))
        setLoading(false)
        setFetching(false)
      }
    }, 300)
    return () => {
      unmounted = true
    }
  }, [status, data, lang, countCustomer])

  // A customer was added or edited: fetch the first page again with the current
  // search and filters. The rows shown stay until the new page replaces them.
  // (Skips the first run, when the list is loading anyway. It used to skip
  // whenever the list was empty, so a search with no results never refreshed.)
  const firstReloadRun = useRef(true)
  useEffect(() => {
    if (firstReloadRun.current) {
      firstReloadRun.current = false
      return
    }
    replaceNext.current = true
    setOffset(0)
    setReloadKey((key) => key + 1)
  }, [toggleReload])

  const handleEditCustomer = (id) => {
    const customer = customers.find(item => item._id === id)
    onEditCustomer(customer)
  }

  const handleHistoryCustomer = (id) => {
    const customer = customers.find(item => item._id === id)
    onHistoryCustomer && onHistoryCustomer(customer)
  }

  const handleDeleteCustomer = (id) => {
    confirm({
      title: language['CONFIRM_DELETE_CUSTOMER'],
      description: language['DESCRIPTION_DELETE_CUSTOMER'],
      variant: 'error'
    })
      .then(() => {
        Axios({
          url: `/organize/customer/disable/${id}`,
          method: 'DELETE',
        }).then(data => {
          notify(data?.data?.msg, 'success')
          setCustomers(prev => prev.filter(item => item._id !== id))
        }).catch(err => notify(err?.response?.data?.msg, 'error'))
      })
      .catch(() => {})
  }

  return (
    <div
      style={{ height: '100%', boxSizing: 'border-box', position: 'relative' }}
    >
      <div
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          alignItems: 'center',
        }}
      >
        <div
          style={{
            fontSize: theme.responsive[device]?.text.h4,
            marginBottom: 0,
            display: 'flex',
            alignItems: 'center',
          }}
        >
          <ArrowRightRoundedIcon fontSize='large' />
          <span style={{ fontSize: theme.responsive[device]?.text.primary }}>
            {language['CUSTOMER']}
          </span>
        </div>

        <div
          style={{
            display: 'flex',
            justifyContent: 'end',
            alignItems: 'center',
            width: 'fit-content',
          }}
        >
          <MiniSearchField ref={searchRef} onChange={handleSearch} isActive={true} />
          {/* Phones and tablets: sort and the on/off filters in the drawer;
              the search stays, it's what the list is opened for */}
          {compact ? (
            <>
              <FilterDrawerButton count={activeFilters} onClick={() => setFilterOpen(true)} style={{ margin: '0 10px 0 5px' }} />
              <FilterDrawer open={filterOpen} onClose={() => setFilterOpen(false)}>
                <DrawerSection label={language['SORT'] || 'Sort'}>
                  <DrawerRow icon={<SortIcon asc={sortObj.name} />} label={language['BY_NAME']} active={filterObj.filter === 'name'} onClick={() => handleChangeFilter({ filter: 'name' })} />
                  <DrawerRow icon={<SortIcon asc={sortObj.createdAt} />} label={language['BY_DATE']} active={filterObj.filter === 'createdAt'} onClick={() => handleChangeFilter({ filter: 'createdAt' })} />
                </DrawerSection>
                <div>
                  <DrawerRow icon={<BookmarksRoundedIcon style={{ fontSize: 17 }} />} label={language['FAVORITES'] || 'Favorites'} active={favorite} onClick={handleToggleFavorite} />
                  {filterSelected && <DrawerRow icon={<DoneAllRoundedIcon fontSize='small' />} label={language['SELECTED_ONLY'] || 'Selected only'} active={selected} onClick={handleToggleSelected} />}
                  {filterPromotion && <DrawerRow icon={<DiscountIcon style={{ fontSize: 17 }} />} label={language['PROMOTION'] || 'Promotion'} active={promotion} onClick={handleTogglePromotion} />}
                </div>
              </FilterDrawer>
              {actions}
            </>
          ) : <>
          <MiniFilterButton>
            <MenuItem onClick={() => handleChangeFilter({ filter: 'name' })}>
              <SortIcon asc={sortObj.name} /> {language['BY_NAME']}
            </MenuItem>
            <MenuItem
              onClick={() => handleChangeFilter({ filter: 'createdAt' })}
            >
              <SortIcon asc={sortObj.createdAt} /> {language['BY_DATE']}
            </MenuItem>
          </MiniFilterButton>
          <IconButton
            onClick={handleToggleFavorite}
            style={{
              color: favorite ? theme.color.info : theme.text.secondary,
              width: 30,
              height: 30,
              marginRight: 10,
            }}
          >
            <BookmarksRoundedIcon style={{ fontSize: 17 }} />
          </IconButton>
          {filterSelected && (
            <IconButton
              onClick={handleToggleSelected}
              style={{
                color: selected ? theme.color.info : theme.text.secondary,
                width: 30,
                height: 30,
                marginRight: 10,
              }}
            >
              <DoneAllRoundedIcon fontSize='small' />
            </IconButton>
          )}
          {filterPromotion && (
            <IconButton
              onClick={handleTogglePromotion}
              style={{
                color: promotion ? theme.color.info : theme.text.secondary,
                width: 30,
                height: 30,
                marginRight: 10,
              }}
            >
              <DiscountIcon style={{ fontSize: 17 }} />
            </IconButton>
          )}
          {actions}
          </>}
        </div>
      </div>
      <div
        style={{
          position: 'relative',
          height: 'calc(100% - 40px)',
          border: theme.border.dashed,
          borderRadius: theme.radius.quaternary,
          borderWidth: 2,
          overflowY: 'auto',
        }}
      >
        <div
          style={{
            height: height,
            width: '100%',
            position: 'absolute',
            top: 0,
            left: 0,
            padding: '0 10px',
            boxSizing: 'border-box',
          }}
        >
          {count > 0 ? <CustomerLayout>
            {!loading
              ? customers.map((customer: any, index) => {
                if (customers.length === index + 1) {
                  return (
                    <CustomerItem
                      id={customer._id}
                      ref={lastCustomerElement}
                      key={index}
                      name={customer.fullName}
                      contact={customer.displayName}
                      address={customer.address}
                      display={customer.display}
                      point={customer.point}
                      onClick={() =>
                        handleClickCustomer({
                          ...customer,
                          id: customer._id,
                          point: customer.point?.toFixed(0),
                        })
                      }
                      onEdit={handleEditCustomer}
                      onHistory={onHistoryCustomer ? handleHistoryCustomer : undefined}
                      onDelete={handleDeleteCustomer}
                      picture={customer.picture?.filename}
                    />
                  )
                }
                return (
                  <CustomerItem
                    id={customer._id}
                    key={index}
                    name={customer.fullName}
                    contact={customer.displayName}
                    address={customer.address}
                    display={customer.display}
                    point={customer.point}
                    onClick={() =>
                      handleClickCustomer({
                        ...customer,
                        id: customer._id,
                        displayName: customer.displayName,
                        point: customer.point?.toFixed(0),
                      })
                    }
                    onEdit={handleEditCustomer}
                    onHistory={onHistoryCustomer ? handleHistoryCustomer : undefined}
                    onDelete={handleDeleteCustomer}
                    picture={customer.picture?.filename}
                  />
                )
              }) 
              : Array.apply(null, Array(5)).map((index, key) => {
                  return (
                    <div key={key}>
                      <Skeleton
                        variant='rectangular'
                        height={30}
                        width={100}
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
          </CustomerLayout> : 
          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', gap: 10, marginTop: 20 }}>
            <span style={{ color: theme.text.quaternary }}>{language['NO_CUSTOMER_DESCRIPTION']}</span>
            <Button
              style={{
                color: theme.color.info,
                backgroundColor: `${theme.color.info}22`,
                textTransform: 'capitalize',
              }}
              onClick={() => {
                onEditCustomer({ displayName: search })
                updateQuery('')
                searchRef.current?.resetValue()
              }}
            >
              {`${language['ADD_CUSTOMER']}`}
            </Button>
          </div>
          }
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
        </div>
      </div>
    </div>
  )
}
