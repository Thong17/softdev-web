import { useEffect, useRef, useState } from 'react'
import { Html5Qrcode } from 'html5-qrcode'
import { AlertDialog } from 'components/shared/table/AlertDialog'
import { DialogTitle } from 'components/shared/DialogTitle'
import Button from 'components/shared/Button'
import useTheme from 'hooks/useTheme'
import useWeb from 'hooks/useWeb'
import useLanguage from 'hooks/useLanguage'
import CameraswitchRoundedIcon from '@mui/icons-material/CameraswitchRounded'
import { CircularProgress, IconButton, Tooltip } from '@mui/material'

const READER_ID = 'qr-scan-reader'
// The camera frame's height; the same for every camera
const SCAN_FRAME_HEIGHT = 260

// Scans a QR code with the camera, or from an image (e.g. a screenshot of a
// customer's Telegram QR). Calls `onScan` with the text and closes.
// mode 'code': barcodes as well as QR (product / stock codes), with a wider
// scan box so a 1D barcode fits.
export const QrScanDialog = ({ open, title, onScan, onClose, mode = 'qr' }: {
  open: boolean
  title?: string
  onScan: (text: string) => void
  onClose: () => void
  mode?: 'qr' | 'code'
}) => {
  const { theme } = useTheme()
  const { language } = useLanguage()
  const isCode = mode === 'code'
  const t = (key: string, fallback: string) => language[key] || fallback
  const { width } = useWeb()
  const scannerRef = useRef<Html5Qrcode | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const [message, setMessage] = useState('')
  const [cameraOn, setCameraOn] = useState(false)
  // The camera keeps reporting the same code; only the first one counts
  const doneRef = useRef(false)
  // The device's cameras, known once one has started (labels need permission).
  // Switching steps through them by id: asking for "front"/"back" is only a
  // hint that many browsers ignore while a camera is open.
  const [cameras, setCameras] = useState<{ id: string, label: string }[]>([])
  // null: the rear camera; else the camera last picked on this device
  const [cameraId, setCameraId] = useState<string | null>(() => localStorage.getItem('scan-camera-id'))
  // A start still in progress, and the previous camera still stopping: a new
  // start waits for both, so two cameras are never open at once
  const startingRef = useRef<Promise<unknown>>(Promise.resolve())
  const stoppingRef = useRef<Promise<void>>(Promise.resolve())

  const stopCamera = () => {
    const scanner = scannerRef.current
    scannerRef.current = null
    setCameraOn(false)
    if (!scanner) return stoppingRef.current
    const starting = startingRef.current
    stoppingRef.current = (async () => {
      try {
        // Stopping mid-start would leave the camera running
        await starting.catch(() => {})
        if (scanner.isScanning) await scanner.stop()
        scanner.clear()
      } catch {}
    })()
    return stoppingRef.current
  }

  const switchCamera = () => {
    if (cameras.length < 2) return
    // The camera in use, as the browser reports it
    let current = cameraId
    try {
      current = (scannerRef.current?.getRunningTrackSettings() as any)?.deviceId || cameraId
    } catch {}
    const index = cameras.findIndex((camera) => camera.id === current)
    const next = cameras[(index + 1) % cameras.length]
    localStorage.setItem('scan-camera-id', next.id)
    setCameraId(next.id)
  }

  const finish = async (text: string) => {
    if (doneRef.current) return
    doneRef.current = true
    await stopCamera()
    onScan(text)
  }

  useEffect(() => {
    if (!open) return
    setMessage('')
    doneRef.current = false
    let cancelled = false
    // The reader element exists once the dialog has rendered
    const timer = setTimeout(async () => {
      await stoppingRef.current
      if (cancelled || !document.getElementById(READER_ID)) return
      const scanner = new Html5Qrcode(READER_ID, { verbose: false, ...(isCode && { useBarCodeDetectorIfSupported: true }) })
      scannerRef.current = scanner
      const config = { fps: 10, qrbox: isCode ? { width: 280, height: 150 } : { width: 220, height: 220 } }
      const start = (camera: string | MediaTrackConstraints) => scanner.start(camera, config, (text) => finish(text), () => {})
      const starting = (cameraId
        // The picked camera; if it's gone (another device), the rear one
        ? start(cameraId).catch(() => {
          localStorage.removeItem('scan-camera-id')
          return start({ facingMode: 'environment' })
        })
        : start({ facingMode: 'environment' }))
      startingRef.current = starting
      starting
        .then(() => {
          if (cancelled) return
          setCameraOn(true)
          // The video was started while hidden (opacity 0), which iOS may
          // refuse to play; play it again now it shows
          const video = document.querySelector<HTMLVideoElement>(`#${READER_ID} video`)
          video?.play().catch(() => {})
          // Every camera, for the switch button. Not Html5Qrcode.getCameras():
          // it opens a second camera to read the names, and iOS, which allows
          // one camera at a time, then cuts off the scanner's picture.
          // Permission is already given, so the list has the names.
          navigator.mediaDevices.enumerateDevices()
            .then((devices) => !cancelled && setCameras(devices
              .filter((device) => device.kind === 'videoinput')
              .map((device, index) => ({ id: device.deviceId, label: device.label || `Camera ${index + 1}` }))))
            .catch(() => {})
        })
        .catch(() => !cancelled && setMessage(t('CAMERA_NOT_AVAILABLE_SCAN', 'Camera not available. Allow camera access, or scan an image instead.')))
    }, 150)
    return () => {
      cancelled = true
      clearTimeout(timer)
      stopCamera()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, cameraId])

  const handleFile = async (event) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    setMessage('')
    // Scanning a file needs the camera stopped first
    await stopCamera()
    try {
      const scanner = new Html5Qrcode(READER_ID, { verbose: false, ...(isCode && { useBarCodeDetectorIfSupported: true }) })
      const text = await scanner.scanFile(file, false)
      scanner.clear()
      onScan(text)
    } catch {
      setMessage(t('NO_CODE_IN_IMAGE', 'No code found in that image.'))
    }
  }

  const handleClose = async () => {
    await stopCamera()
    onClose()
  }

  return (
    <AlertDialog isOpen={open} handleClose={handleClose}>
      <DialogTitle title={title || (isCode ? t('SCAN_CODE', 'Scan Barcode / QR') : t('SCAN_QR_CODE', 'Scan QR Code'))} onClose={handleClose} />
      <div style={{ width: width < 1024 ? '86vw' : 420, padding: '0 20px 20px 20px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', gap: 12 }}>
        {/* A fixed-height frame, so the dialog keeps its size whatever shape
            each camera's picture is (a taller picture is cropped top and
            bottom; the scan box stays in the middle). Squircle corners like
            the rest of the app; iOS Safari can paint a video black inside a
            rounded clipping box, so the frame gets its own layer and a mask,
            which makes Safari clip the video properly. */}
        <div
          className='qr-reader'
          style={{
            position: 'relative',
            width: '100%',
            height: SCAN_FRAME_HEIGHT,
            overflow: 'hidden',
            borderRadius: theme.radius.secondary,
            transform: 'translateZ(0)',
            WebkitMaskImage: '-webkit-radial-gradient(white, black)',
            display: 'flex',
            alignItems: 'center',
            backgroundColor: `${theme.text.secondary}11`,
          }}
        >
          <div
            id={READER_ID}
            style={{ width: '100%', opacity: cameraOn ? 1 : 0, transition: 'opacity 0.35s ease' }}
          />
          {/* While a camera starts (opening, or after Switch camera) */}
          <div
            style={{
              position: 'absolute',
              inset: 0,
              display: 'grid',
              placeItems: 'center',
              pointerEvents: 'none',
              opacity: !cameraOn && !message ? 1 : 0,
              transition: 'opacity 0.35s ease',
            }}
          >
            <CircularProgress size={30} thickness={4} style={{ color: theme.color.info }} />
          </div>
        </div>
        <span style={{ fontSize: 13, color: message ? theme.color.error : theme.text.tertiary }}>
          {message || (isCode ? t('POINT_CAMERA_AT_CODE', 'Point the camera at the barcode or QR code.') : t('POINT_CAMERA_AT_QR', 'Point the camera at the QR code.'))}
        </span>
        <input ref={fileRef} type='file' accept='image/*' onChange={handleFile} style={{ display: 'none' }} />
        <div style={{ display: 'flex', justifyContent: 'end' }}>
          {/* Only when there's another camera to switch to; the scanner
              restarts with the next one */}
          {cameraOn && cameras.length > 1 && (
            <Tooltip title={t('SWITCH_CAMERA', 'Switch camera')}>
              <IconButton
                aria-label={t('SWITCH_CAMERA', 'Switch camera')}
                onClick={switchCamera}
                style={{ marginRight: 'auto', backgroundColor: `${theme.text.secondary}22`, color: theme.text.secondary, borderRadius: theme.radius.primary }}
              >
                <CameraswitchRoundedIcon style={{ fontSize: 20 }} />
              </IconButton>
            </Tooltip>
          )}
          <Button
            style={{ backgroundColor: `${theme.color.error}22`, color: theme.color.error }}
            onClick={handleClose}
          >
            {t('CANCEL', 'Cancel')}
          </Button>
          <Button
            style={{ marginLeft: 10, backgroundColor: `${theme.color.info}22`, color: theme.color.info }}
            onClick={() => fileRef.current?.click()}
          >
            {t('SCAN_FROM_IMAGE', 'Scan from image')}
          </Button>
        </div>
      </div>
    </AlertDialog>
  )
}

export { parseTelegram } from 'utils/contactQr'
