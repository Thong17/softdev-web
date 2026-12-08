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
import FilterListRoundedIcon from '@mui/icons-material/FilterListRounded'
import GridViewRoundedIcon from '@mui/icons-material/GridViewRounded'
import AddRoundedIcon from '@mui/icons-material/AddRounded'
import ViewListRoundedIcon from '@mui/icons-material/ViewListRounded'
import { Badge } from '@mui/material'
import { HeaderButton } from './HeaderButton'
import { DrawerRow, DrawerSection, FilterDrawer } from './FilterDrawer'

// filterDrawer: on phones and tablets, search, sort and Import / Export move
// into a drawer on the right, so the header fits the screen.
// layout: { isGrid, onToggle } adds the list / grid toggle (in the drawer
// when there is one)
export const DefaultHeader = ({ optionAction, exportUrl, styled, navigate, handleSearch, handleImport, breadcrumb, createUrl, filterOption, filterDrawer, layout, children }: any) => {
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
    const hasDrawer = handleSearch || filterOption || optionAction || layout
    return (
      <>
        {breadcrumb}
        <div style={{ display: 'flex', alignItems: 'center' }}>
          {children}
          {/* Like the page's other header buttons; a dot while searching */}
          {hasDrawer && (
            <HeaderButton style={{ marginLeft: 10 }} onClick={() => setDrawerOpen(true)}>
              <Badge variant='dot' color='info' invisible={!searchText}>
                <FilterListRoundedIcon />
              </Badge>
            </HeaderButton>
          )}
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
