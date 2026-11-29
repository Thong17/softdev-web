import { Tooltip } from '@mui/material'
import CropFreeIcon from '@mui/icons-material/CropFree'
import useLanguage from 'hooks/useLanguage'

// The scan icon inside a Code field; a click opens the camera scanner
export const ScanIcon = ({ onClick }: { onClick: () => void }) => {
  const { language } = useLanguage()
  return (
    <Tooltip title={language['SCAN_CODE'] || 'Scan Barcode / QR'}>
      <span
        role='button'
        onClick={(event) => {
          event.preventDefault()
          event.stopPropagation()
          onClick()
        }}
        style={{ display: 'inline-flex', cursor: 'pointer' }}
      >
        <CropFreeIcon fontSize='small' />
      </span>
    </Tooltip>
  )
}
