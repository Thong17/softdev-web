import { SearchField } from 'components/shared/table/SearchField'
import { FilterButton } from 'components/shared/table/FilterButton'
import { OptionButton } from 'components/shared/table/OptionButton'
import { MenuItem } from '@mui/material'
import { CustomButton } from 'styles'
import useLanguage from 'hooks/useLanguage'
import Axios from 'constants/functions/Axios'
import useNotify from 'hooks/useNotify'
import { convertBufferToArrayBuffer, downloadBuffer } from 'utils/index'
import { languages } from 'contexts/language/constant'
import { useState } from 'react'
import useWeb from 'hooks/useWeb'
import { TextField } from 'components/shared/form'
import SearchRoundedIcon from '@mui/icons-material/SearchRounded'
import FileUploadRoundedIcon from '@mui/icons-material/FileUploadRounded'
import FileDownloadRoundedIcon from '@mui/icons-material/FileDownloadRounded'
import GridViewRoundedIcon from '@mui/icons-material/GridViewRounded'
import AddRoundedIcon from '@mui/icons-material/AddRounded'
import ViewListRoundedIcon from '@mui/icons-material/ViewListRounded'
import { Box } from '@mui/material'
import { HeaderButton } from './HeaderButton'
import { DrawerRow, DrawerSection, FilterDrawer, FilterHeaderButton } from './FilterDrawer'

// On phones and tablets, search, layout, sort, the page's filters and
// Import / Export move into a drawer on the right, so the header fits the
// screen (filterDrawer={false} keeps them in the header).
// layout: { isGrid, onToggle } adds the list / grid toggle.
// filters: the page's own filters (after the search on wide screens, in the
// drawer on small ones); activeFilters: how many of them are on, for the dot.
// children: buttons that always stay in the header.
export const DefaultHeader = ({ optionAction, exportUrl, styled, navigate, handleSearch, handleImport, breadcrumb, createUrl, filterOption, filterDrawer = true, layout, filters, activeFilters = 0, children }: any) => {
  const { language } = useLanguage()
  const { notify } = useNotify()
  const { width } = useWeb()
  const compact = filterDrawer && width < 1024
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [searchText, setSearchText] = useState('')
  const handleExport = () => {
    if (!exportUrl) return
    const config = {
      responseType: "arraybuffer",
      body: { languages: Object.keys(languages) },
      headers: {
        Accept: "application/octet-stream",
      },
    }
    Axios({ url: exportUrl, method: 'POST', ...config })
      .then(data => {
        downloadBuffer(convertBufferToArrayBuffer(data?.data?.file?.data), data?.data?.name)
      })
      .catch(err => notify(err?.response?.data?.message, 'error'))
  }

  // On phones and tablets: a plus, the size of the other header buttons
  const createButton = createUrl && (
    <CustomButton
      style={{
        marginLeft: 10,
        backgroundColor: `${styled.color.success}22`,
        color: styled.color.success,
        ...(compact && { minWidth: 40, width: 40, height: 36, padding: 0 }),
      }}
      styled={styled}
      onClick={() => navigate(createUrl)}
    >
      {compact ? <AddRoundedIcon /> : language['CREATE']}
    </CustomButton>
  )

  const layoutButton = layout && (
    <HeaderButton style={{ marginLeft: 10 }} onClick={layout.onToggle}>
      {!layout.isGrid ? <GridViewRoundedIcon /> : <ViewListRoundedIcon />}
    </HeaderButton>
  )

  if (compact) {
    const hasDrawer = handleSearch || filterOption || optionAction || layout || filters
    return (
      <>
        {breadcrumb}
        <div style={{ display: 'flex', alignItems: 'center' }}>
          {children}
          {hasDrawer && <FilterHeaderButton active={!!searchText || activeFilters > 0} onClick={() => setDrawerOpen(true)} />}
          {createButton}
        </div>
        {hasDrawer && (
          <FilterDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)}>
            {handleSearch && (
              <TextField
                label={language['SEARCH'] || 'Search'}
                onChange={(event) => {
                  setSearchText(event.target.value)
                  handleSearch(event)
                }}
                icon={<SearchRoundedIcon fontSize='small' style={{ color: styled.text.tertiary }} />}
              />
            )}
            {filters && (
              // The page's filters, one under another and full width (their
              // header margins dropped; a label left, its control right)
              <Box sx={{
                display: 'flex',
                flexDirection: 'column',
                gap: '10px',
                '& > *': {
                  marginLeft: '0 !important',
                  width: '100%',
                  minHeight: 42,
                  boxSizing: 'border-box',
                  justifyContent: 'space-between',
                },
                // A button (e.g. Tiers) keeps its text in the middle
                '& > button': { justifyContent: 'center' },
              }}>
                {filters}
              </Box>
            )}
            {layout && (
              <DrawerSection label={language['LAYOUT'] || 'Layout'}>
                <DrawerRow icon={<ViewListRoundedIcon fontSize='small' />} label={language['LIST_VIEW'] || 'List'} active={!layout.isGrid} onClick={() => layout.isGrid && layout.onToggle()} />
                <DrawerRow icon={<GridViewRoundedIcon fontSize='small' />} label={language['GRID_VIEW'] || 'Grid'} active={layout.isGrid} onClick={() => !layout.isGrid && layout.onToggle()} />
              </DrawerSection>
            )}
            {filterOption && <DrawerSection label={language['SORT'] || 'Sort'}>{filterOption}</DrawerSection>}
            {optionAction && (
              <DrawerSection label={language['DATA'] || 'Data'}>
                {handleImport && <>
                  <DrawerRow component='label' htmlFor='file-upload' icon={<FileUploadRoundedIcon fontSize='small' />} label={language['IMPORT_DATA']} />
                  <input
                    id='file-upload'
                    type='file'
                    onChange={(event) => {
                      setDrawerOpen(false)
                      handleImport(event)
                    }}
                    style={{ display: 'none' }}
                    accept='.csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel'
                  />
                </>}
                <DrawerRow icon={<FileDownloadRoundedIcon fontSize='small' />} label={language['EXPORT_DATA']} onClick={handleExport} />
              </DrawerSection>
            )}
          </FilterDrawer>
        )}
      </>
    )
  }

  return (
      <>
        {breadcrumb}
        <div style={{ display: 'flex', alignItems: 'center' }}>
          {handleSearch && <SearchField onChange={handleSearch} />}
          {filters}
          {layoutButton}
          {children}
          {filterOption && <FilterButton style={{ marginLeft: 10 }}>
            {filterOption}
          </FilterButton>}
          {optionAction && <OptionButton style={{ marginLeft: 10 }}>
            {/* Import only where the page handles it (the stock list only exports) */}
            {handleImport && <MenuItem>
              <label htmlFor='file-upload' style={{ cursor: 'pointer' }}>
                {language['IMPORT_DATA']}
              </label>
              <input
                id='file-upload'
                type='file'
                onChange={handleImport}
                style={{ display: 'none' }}
                accept='.csv, application/vnd.openxmlformats-officedocument.spreadsheetml.sheet, application/vnd.ms-excel'
              />
            </MenuItem>}
            <MenuItem onClick={handleExport}>
              {language['EXPORT_DATA']}
            </MenuItem>
          </OptionButton>}
          {createButton}
        </div>
      </>
    )
  }
