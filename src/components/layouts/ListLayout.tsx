import useTheme from 'hooks/useTheme'
import useWeb from 'hooks/useWeb'
import { forwardRef } from 'react'
import { CustomListContainer } from 'styles'

// Column widths: the usual four, or narrower ones when a fifth is given
const widths = {
  four: { title: '30%', first: '15%', second: '15%', third: '10%', fourth: '20%', fifth: '0' },
  five: { title: '26%', first: '13%', second: '13%', third: '9%', fourth: '14%', fifth: '14%' },
}

const Item = (props, ref) => {
  const { picture, title, first, second, third, fourth, fifth, onClick, action, display, status } =
    props
  const width = fifth !== undefined ? widths.five : widths.four
  return (
    // onClick is optional: rows on the stock and product lists have none
    <div style={{ display: display ? display === 'block' ? 'flex' : 'none' : 'flex' }} className='list-item' onClick={() => onClick?.()} ref={ref}>
      <div style={{ flex: '0 50px', display: 'flex', justifyContent: 'center' }}>
        <span className={`status ${status ? 'active' : 'inactive'}`} />
      </div>
      <div className='img' style={{ flex: 'initial', padding: '0 10px' }}>
        <img
          src={`${process.env.REACT_APP_API_UPLOADS}${
            picture ? picture : 'default.png'
          }`}
          alt={picture}
          loading='lazy'
        />
      </div>
      <div className="content" style={{ flex: `0 ${width.title}` }}>
        {title}
      </div>
      <div className="content" style={{ flex: `0 ${width.first}` }}>
        {first}
      </div>
      <div className="content" style={{ flex: `0 ${width.second}` }}>
        {second}
      </div>
      <div className="content" style={{ flex: `0 ${width.third}` }}>
        {third}
      </div>
      <div className="content" style={{ flex: `0 ${width.fourth}` }}>
        {fourth}
      </div>
      {fifth !== undefined && (
        <div className="content" style={{ flex: `0 ${width.fifth}` }}>
          {fifth}
        </div>
      )}
      <div className='action' style={{ position: 'absolute', right: 20 }}>
        {action}
      </div>
    </div>
  )
}

const ListItem = forwardRef(Item)

export { ListItem }

export const ListLayout = ({
  isLoading = false,
  children
}) => {
  const { theme } = useTheme()
  const { device } = useWeb()

  return (
    <CustomListContainer
      loading={isLoading ? 'loading' : 'complete'}
      styled={theme}
      device={device}
    >
      {children}
    </CustomListContainer>
  )
}
