import { Badge, Drawer, IconButton, MenuItem } from '@mui/material'
import FilterListRoundedIcon from '@mui/icons-material/FilterListRounded'
import CloseRoundedIcon from '@mui/icons-material/CloseRounded'
import Button from 'components/shared/Button'
import useTheme from 'hooks/useTheme'
import useWeb from 'hooks/useWeb'
import useLanguage from 'hooks/useLanguage'
import { HeaderButton } from './HeaderButton'

// The filters of a listing on phones and tablets: a see-through, blurred
// panel that slides in from the right, so the header fits the screen.
// Kept on the page while closed, so a search box in it keeps its text.
export const FilterDrawer = ({ open, onClose, onClear, clearDisabled, children }: {
  open: boolean
  onClose: () => void
  onClear?: () => void
  clearDisabled?: boolean
  children: any
}) => {
  const { theme } = useTheme()
  const { device } = useWeb()
  const { language } = useLanguage()

  return (
    <Drawer
      anchor='right'
      open={open}
      onClose={onClose}
      keepMounted
      // A dialog's level (a drawer's own is lower): from a list inside a
      // dialog (the customer picker) it opened behind the dialog. Menus opened
      // from the drawer are on this level too and come later, so stay on top.
      sx={{ zIndex: (theme) => theme.zIndex.modal }}
      BackdropProps={{ style: { backgroundColor: '#0000001a' } }}
      PaperProps={{
        // When the content is taller than the screen the drawer scrolls;
        // without this, the column squeezed its items (the search box was cut)
        sx: { '& > *': { flexShrink: 0 } },
        style: {
          width: 'min(320px, 85vw)',
          backgroundColor: `${theme.background.primary}b3`,
          backdropFilter: 'blur(20px)',
          WebkitBackdropFilter: 'blur(20px)',
          boxShadow: 'none',
          borderLeft: theme.border.quaternary,
          color: theme.text.primary,
          padding: 20,
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          gap: 20,
        },
      }}
    >
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
        <span style={{ fontSize: theme.responsive[device]?.text.h4 }}>{language['FILTER'] || 'Filter'}</span>
        <IconButton onClick={onClose} style={{ color: theme.text.secondary }}>
          <CloseRoundedIcon />
        </IconButton>
      </div>
      {children}
      {onClear && (
        <>
          <span style={{ flex: 1 }} />
          <Button
            disabled={clearDisabled}
            onClick={onClear}
            style={{ backgroundColor: `${theme.text.tertiary}22`, color: theme.text.secondary }}
          >
            {language['CLEAR'] || 'Clear'}
          </Button>
        </>
      )}
    </Drawer>
  )
}

// Opens the drawer; the badge counts the filters that are on
export const FilterDrawerButton = ({ count = 0, onClick, size = 30, style }: {
  count?: number
  onClick: () => void
  size?: number
  style?: React.CSSProperties
}) => {
  const { theme } = useTheme()
  return (
    <IconButton
      onClick={onClick}
      style={{ color: count ? theme.color.info : theme.text.secondary, width: size, height: size, ...style }}
    >
      <Badge badgeContent={count} color='info' max={9}>
        <FilterListRoundedIcon style={{ fontSize: size * 0.67 }} />
      </Badge>
    </IconButton>
  )
}

// The same button in a page header, like the other header buttons; a dot
// while a search or filter is on
export const FilterHeaderButton = ({ active = false, onClick, style }: {
  active?: boolean
  onClick: () => void
  style?: React.CSSProperties
}) => (
  <HeaderButton style={{ marginLeft: 10, ...style }} onClick={onClick}>
    <Badge variant='dot' color='info' invisible={!active}>
      <FilterListRoundedIcon />
    </Badge>
  </HeaderButton>
)

// One full-width row: a sort option, an on/off filter or an action
export const DrawerRow = ({ icon, label, active = false, onClick, component, htmlFor }: {
  icon?: any
  label: any
  active?: boolean
  onClick?: () => void
  // component='label' with htmlFor: the row opens a file input
  component?: 'label'
  htmlFor?: string
}) => {
  const { theme } = useTheme()
  return (
    <MenuItem
      onClick={onClick}
      {...(component ? { component, htmlFor } as any : {})}
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 10,
        padding: '8px 10px',
        borderRadius: theme.radius.secondary,
        color: active ? theme.color.info : theme.text.secondary,
        backgroundColor: active ? `${theme.color.info}15` : undefined,
      }}
    >
      {icon}
      <span>{label}</span>
    </MenuItem>
  )
}

// A titled group of rows in the drawer (Sort, Data, ...)
export const DrawerSection = ({ label, children }: { label: string, children: any }) => {
  const { theme } = useTheme()
  return (
    <div>
      <div style={{ fontSize: 12, color: theme.text.tertiary, marginBottom: 5 }}>{label}</div>
      {children}
    </div>
  )
}
