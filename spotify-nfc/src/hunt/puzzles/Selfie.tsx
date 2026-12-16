import { useCallback, useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react'
import type { PhoneStep } from '../logic/game'
import { HintButton, HintCard, Icon, MooseSays } from '../ui'
import { StepFrame } from './frame'

type Phase = 'brief' | 'opening' | 'live' | 'preview' | 'uploading' | 'error'

function stopStream(stream: MediaStream | null) {
  stream?.getTracks().forEach((t) => t.stop())
}

export function SelfiePuzzle({
  head,
  step,
  level,
  onHint,
  hintDisabled,
  busy,
  error,
  onSubmit,
}: {
  head: ReactNode
  step: PhoneStep
  level: number
  onHint: () => void
  hintDisabled: boolean
  busy: boolean
  error: string | null
  onSubmit: (blob: Blob) => void | Promise<void>
}) {
  const [phase, setPhase] = useState<Phase>('brief')
  const [previewUrl, setPreviewUrl] = useState<string | null>(null)
  const [blob, setBlob] = useState<Blob | null>(null)
  const [camError, setCamError] = useState<string | null>(null)
  const fileRef = useRef<HTMLInputElement>(null)
  const videoRef = useRef<HTMLVideoElement>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const tier = Math.min(level, step.hints.length || 1)

  const clearPreview = useCallback(() => {
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return null
    })
    setBlob(null)
  }, [])

  const closeCamera = useCallback(() => {
    stopStream(streamRef.current)
    streamRef.current = null
    if (videoRef.current) videoRef.current.srcObject = null
  }, [])

  useEffect(() => () => {
    closeCamera()
  }, [closeCamera])

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
  }, [previewUrl])

  useEffect(() => {
    if (busy) setPhase('uploading')
  }, [busy])

  useEffect(() => {
    if (!busy && error) {
      closeCamera()
      setPhase('error')
    }
  }, [busy, error, closeCamera])

  useEffect(() => {
    if (phase !== 'live') return
    const video = videoRef.current
    const stream = streamRef.current
    if (!video || !stream) return
    video.srcObject = stream
    void video.play().catch(() => { /* autoplay quirks; shutter still works once frames arrive */ })
  }, [phase])

  async function openCamera() {
    setCamError(null)
    setPhase('opening')
    clearPreview()
    closeCamera()
    if (!navigator.mediaDevices?.getUserMedia) {
      setCamError('Camera isn’t available in this browser. You can still pick a photo.')
      setPhase('error')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: { ideal: 'user' },
          width: { ideal: 1280 },
          height: { ideal: 960 },
        },
      })
      streamRef.current = stream
      setPhase('live')
    } catch {
      setCamError('Couldn’t open the selfie camera. Check permissions, or pick a photo instead.')
      setPhase('error')
    }
  }

  function capture() {
    const video = videoRef.current
    if (!video || video.videoWidth < 2) return
    const canvas = document.createElement('canvas')
    canvas.width = video.videoWidth
    canvas.height = video.videoHeight
    const ctx = canvas.getContext('2d')
    if (!ctx) return
    ctx.drawImage(video, 0, 0)
    canvas.toBlob((next) => {
      if (!next) return
      clearPreview()
      setBlob(next)
      setPreviewUrl(URL.createObjectURL(next))
      closeCamera()
      setPhase('preview')
    }, 'image/jpeg', 0.92)
  }

  function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !file.type.startsWith('image/')) return
    closeCamera()
    clearPreview()
    setCamError(null)
    setPreviewUrl(URL.createObjectURL(file))
    setBlob(file)
    setPhase('preview')
  }

  async function submit() {
    if (!blob || busy) return
    await onSubmit(blob)
  }

  const statusError = phase === 'error' ? (error || camError) : null

  const foot = (
    <>
      {phase === 'brief' || phase === 'error' ? (
        <button type="button" className="btn btn-primary btn-lg btn-block" onClick={() => void openCamera()} disabled={busy}>
          {phase === 'error' ? 'Try camera again' : 'Start Face Scan'}
        </button>
      ) : null}
      {phase === 'error' ? (
        <button type="button" className="btn btn-secondary btn-block" onClick={() => fileRef.current?.click()} disabled={busy}>
          Pick a photo
        </button>
      ) : null}
      {phase === 'opening' ? (
        <button type="button" className="btn btn-primary btn-lg btn-block" disabled>
          Opening camera…
        </button>
      ) : null}
      {phase === 'live' ? (
        <button type="button" className="btn btn-gold btn-lg btn-block" onClick={capture}>
          Take selfie
        </button>
      ) : null}
      {phase === 'preview' ? (
        <div className="p-row">
          <button type="button" className="btn btn-secondary" onClick={() => void openCamera()} disabled={busy}>
            Retake
          </button>
          <button type="button" className="btn btn-gold btn-lg" style={{ flex: 2 }} onClick={() => void submit()} disabled={busy || !blob}>
            {busy ? 'Unlocking map…' : 'Submit selfie'}
          </button>
        </div>
      ) : null}
      {phase === 'uploading' ? (
        <button type="button" className="btn btn-gold btn-lg btn-block" disabled>
          Unlocking map…
        </button>
      ) : null}
      <HintButton level={tier} max={Math.max(step.hints.length, 1)} onHint={onHint} disabled={hintDisabled || busy} block />
    </>
  )

  return (
    <StepFrame head={head} foot={foot}>
      <div className="sf-warn" role="alert">
        <div className="p-icon-circle tone-warn sf-warn-icon" aria-hidden="true">
          <Icon name="facescan" size={52} />
        </div>
        <div className="sf-warn-kicker">Clue locked</div>
        <h2 className="sf-warn-title">Facial Scan Needed</h2>
      </div>
      <MooseSays who="Moose">
        Forgot I added security to this clue. Looks like the clue is locked, we need to take a picture together to unlock it.
      </MooseSays>

      {phase !== 'brief' ? (
        <div className="sf-panel" aria-live="polite">
          {phase === 'opening' ? (
            <div className="sf-scan" role="status">
              <div className="sf-scan-ring" aria-hidden="true" />
              <p className="sf-status">Opening the selfie camera…</p>
            </div>
          ) : null}
          {phase === 'live' ? (
            <>
              <p className="sf-status">Get Moose in the frame, then take the selfie.</p>
              <div className="sf-camera">
                <video ref={videoRef} className="sf-video" playsInline muted autoPlay />
              </div>
            </>
          ) : null}
          {statusError ? <p className="sf-status">{statusError}</p> : null}
          {previewUrl && (phase === 'preview' || phase === 'uploading' || (phase === 'error' && previewUrl)) ? (
            <figure className="sf-preview">
              <img src={previewUrl} alt="Selfie preview with Moose" />
              {phase === 'preview' || phase === 'uploading' ? (
                <figcaption className="sf-caption">
                  <span className="sf-caption-icon" aria-hidden="true"><Icon name="info" size={22} /></span>
                  <div className="sf-caption-copy">
                    <strong className="sf-caption-title">Looking good!</strong>
                    <span className="sf-caption-text">Let&apos;s make sure both Moose and everyone involved is in this photo!</span>
                  </div>
                </figcaption>
              ) : null}
            </figure>
          ) : null}
        </div>
      ) : null}

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        capture="user"
        className="sf-file"
        onChange={onFile}
        aria-label="Take or choose a selfie with Moose"
      />

      {tier >= 1 && step.hints[tier - 1] ? (
        <div style={{ marginTop: 10 }}>
          <HintCard label={tier >= step.hints.length ? 'Show me how' : `Hint ${tier}`}>{step.hints[tier - 1]}</HintCard>
        </div>
      ) : null}
    </StepFrame>
  )
}
