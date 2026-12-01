import useTheme from 'hooks/useTheme'

// The red * after a required field's label. It's only a mark: the field's
// own validation still decides what can be saved.
export const RequiredMark = () => {
  const { theme } = useTheme()
  return <span aria-hidden style={{ color: theme.color.error, marginLeft: 3 }}>*</span>
}

// A label with the mark when `required`
export const withMark = (label: any, required?: boolean) => (required && label ? <>{label}<RequiredMark /></> : label)
