import Breadcrumbs from '../components/Breadcrumbs'
import { useState } from 'react'
import { MenuItem } from '@mui/material'
import { SortIcon } from 'components/shared/icons/SortIcon'
import useLanguage from 'hooks/useLanguage'
import { FilterButton } from 'components/shared/table/FilterButton'
import { SearchField } from 'components/shared/table/SearchField'
import useTheme from 'hooks/useTheme'
import { CustomButton } from 'styles/index'
import useAuth from 'hooks/useAuth'
import { ClearPaymentDialog } from './ClearPaymentDialog'
import useWeb from 'hooks/useWeb'
import { TextField } from 'components/shared/form'
import SearchRoundedIcon from '@mui/icons-material/SearchRounded'
import { DrawerSection, FilterDrawer, FilterHeaderButton } from 'components/shared/table/FilterDrawer'


export const Header = ({ handleSearch, handleFilter, queryParams }) => {
  const { theme } = useTheme()
  const { language } = useLanguage()
  const { user } = useAuth()
  const { width } = useWeb()
  const compact = width < 1024
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [searchText, setSearchText] = useState('')

  const [sortObj, setSortObj] = useState({
    description: false,
    createdAt: false,
  })

  const handleChangeFilter = ({ filter }) => {
    setSortObj({ ...sortObj, [filter]: !sortObj[filter] })
    return handleFilter({ filter, asc: sortObj[filter] })
  }

  const FilterOption = () => {
    return (
      <>
        <MenuItem onClick={() => handleChangeFilter({ filter: 'description' })}>
          <SortIcon asc={sortObj.description} />
          {language['BY_DESCRIPTION']}
        </MenuItem>
        <MenuItem onClick={() => handleChangeFilter({ filter: 'createdAt' })}>
          <SortIcon asc={sortObj.createdAt} />
          {language['BY_DATE']}
        </MenuItem>
      </>
    )
  }

  const [paymentDialog, setPaymentDialog] = useState<any>({
      open: false,
  })

  const handleClearPayment = () => {
    setPaymentDialog({ ...paymentDialog, open: true })
  }

  return (
    <>
      <Breadcrumbs page='payment' />
      <ClearPaymentDialog 
        theme={theme}
        dialog={paymentDialog}
        setDialog={setPaymentDialog} 
        queryParams={queryParams}
      />
      <div style={{ display: 'flex', alignItems: 'center' }}>
        {/* Phones and tablets: search and sort in the drawer */}
        {compact ? (
          <>
            <FilterHeaderButton active={!!searchText} onClick={() => setDrawerOpen(true)} />
            <FilterDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)}>
              <TextField
                label={language['SEARCH'] || 'Search'}
                onChange={(event) => {
                  setSearchText(event.target.value)
                  handleSearch(event)
                }}
                icon={<SearchRoundedIcon fontSize='small' style={{ color: theme.text.tertiary }} />}
              />
              <DrawerSection label={language['SORT'] || 'Sort'}><FilterOption /></DrawerSection>
            </FilterDrawer>
          </>
        ) : (
          <>
            <SearchField onChange={handleSearch} />
            <FilterButton style={{ marginLeft: 10 }}>
              <FilterOption />
            </FilterButton>
          </>
        )}
        {
        (user?.isDefault && user?.privilege?.payment?.delete) 
          && <CustomButton onClick={handleClearPayment} styled={theme} style={{
            marginLeft: 10,
            backgroundColor: `${theme.color.error}22`,
            color: theme.color.error,
          }}>
            {language['CLEAR_PAYMENT']}
          </CustomButton>
        }
      </div>
    </>
  )
}
