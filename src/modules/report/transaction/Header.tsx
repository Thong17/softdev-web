import SaleBreadcrumbs from '../components/Breadcrumbs'
import { useState } from 'react'
import { IconButton, MenuItem } from '@mui/material'
import { SortIcon } from 'components/shared/icons/SortIcon'
import useLanguage from 'hooks/useLanguage'
import { FilterButton } from 'components/shared/table/FilterButton'
import { SearchField } from 'components/shared/table/SearchField'
import useTheme from 'hooks/useTheme'
import RestartAltRoundedIcon from '@mui/icons-material/RestartAltRounded'
import { CustomHeaderButton } from 'styles/index'
import Axios from 'constants/functions/Axios'
import useNotify from 'hooks/useNotify'
import useAlert from 'hooks/useAlert'
import { useAppDispatch } from 'app/hooks'
import { getListTransaction } from './redux'
import useWeb from 'hooks/useWeb'
import { TextField } from 'components/shared/form'
import SearchRoundedIcon from '@mui/icons-material/SearchRounded'
import { DrawerSection, FilterDrawer, FilterHeaderButton } from 'components/shared/table/FilterDrawer'

export const Header = ({ handleSearch, handleFilter }) => {
  const { theme } = useTheme()
  const { notify } = useNotify()
  const confirm = useAlert()
  const { language } = useLanguage()
  const dispatch = useAppDispatch()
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
    const { language } = useLanguage()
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

  const handleReverseAll = () => {
    confirm({
      title: language['CONFIRM_REVERSE_ALL'],
      description: language['DESC_REVERSE_ALL'],
      variant: 'error'
    })
      .then(() => {
        Axios({
          method: 'DELETE',
          url: '/sale/transaction/reverseAll',
        })
          .then(data => {
            notify(data?.data?.msg, 'success')
            dispatch(getListTransaction({}))
          })
          .catch(err => notify(err?.response?.data?.msg))
      })
      .catch()
  }

  return (
    <>
      <SaleBreadcrumbs page='transaction' />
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
        <CustomHeaderButton onClick={handleReverseAll} styled={theme} style={{ marginLeft: 10 }}>
          <IconButton><RestartAltRoundedIcon /></IconButton>
        </CustomHeaderButton>
      </div>
    </>
  )
}
