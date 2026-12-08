import StoreBreadcrumbs from '../components/Breadcrumbs'
import { useEffect, useState } from 'react'
import { DefaultHeader } from 'components/shared/table/DefaultHeader'
import useLanguage from 'hooks/useLanguage'
import { MenuItem } from '@mui/material'
import { SortIcon } from 'components/shared/icons/SortIcon'

export const Header = ({
  changeLayout,
  isGrid,
  styled,
  navigate,
  handleSearch,
  handleFilter,
  handleImport
}) => {
  const [grid, setGrid] = useState(isGrid)
  const [sortObj, setSortObj] = useState({
    name: false,
    createdAt: false,
    price: false,
  })

  const handleChangeFilter = ({ filter }) => {
    setSortObj({ ...sortObj, [filter]: !sortObj[filter] })
    return handleFilter({ filter, asc: sortObj[filter] })
  }

  const FilterOption = () => {
    const { language } = useLanguage()
    return <>
      <MenuItem onClick={() => handleChangeFilter({ filter: 'name' })}><SortIcon asc={sortObj.name} />{language['BY_NAME']}</MenuItem>
      <MenuItem onClick={() => handleChangeFilter({ filter: 'createdAt' })}><SortIcon asc={sortObj.createdAt} />{language['BY_DATE']}</MenuItem>
      <MenuItem onClick={() => handleChangeFilter({ filter: 'price' })}><SortIcon asc={sortObj.price} />{language['BY_PRICE']}</MenuItem>
    </>
  }
  
  useEffect(() => {
    setGrid(isGrid)
  }, [isGrid])

  return (
    <DefaultHeader
      optionAction={true}
      exportUrl='/organize/product/excel/export'
      filterOption={<FilterOption />}
      filterDrawer
      styled={styled}
      navigate={navigate}
      handleImport={handleImport}
      handleSearch={handleSearch}
      breadcrumb={<StoreBreadcrumbs page='product' />}
      createUrl='/organize/product/create'
      filename='products'
      layout={{ isGrid: grid, onToggle: () => changeLayout() }}
    />
  )
}
