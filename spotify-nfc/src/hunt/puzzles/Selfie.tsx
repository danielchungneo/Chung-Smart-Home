import { useCallback, useEffect, useRef, useState, type ChangeEvent, type ReactNode } from 'react'
import type { PhoneStep } from '../logic/game'
import { HintButton, HintCard, Icon, MooseSays } from '../ui'
import { StepFrame } from './frame'

type Phase = 'brief' | 'preview' | 'uploading' | 'error'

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
  const fileRef = useRef<HTMLInputElement>(null)
  const tier = Math.min(level, step.hints.length || 1)

  const clearPreview = useCallback(() => {
    setPreviewUrl((prev) => {
      if (prev) URL.revokeObjectURL(prev)
      return null
    })
    setBlob(null)
  }, [])

  useEffect(() => () => {
    if (previewUrl) URL.revokeObjectURL(previewUrl)
  }, [previewUrl])

  useEffect(() => {
    if (busy) setPhase('uploading')
  }, [busy])

  useEffect(() => {
    if (!busy && error) setPhase('error')
  }, [busy, error])

  function openNativeCamera() {
    fileRef.current?.click()
  }

  function onFile(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file || !file.type.startsWith('image/')) return
    clearPreview()
    setPreviewUrl(URL.createObjectURL(file))
    setBlob(file)
    setPhase('preview')
  }

  async function approve() {
    if (!blob || busy) return
    await onSubmit(blob)
  }

  const foot = (
    <>
      {phase === 'brief' || phase === 'error' ? (
        <button type="button" className="btn btn-primary btn-lg btn-block" onClick={openNativeCamera} disabled={busy}>
          {phase === 'error' ? 'Try camera again' : 'Start Face Scan'}
        </button>
      ) : null}
      {phase === 'preview' ? (
        <div className="p-row">
          <button type="button" className="btn btn-secondary" onClick={openNativeCamera} disabled={busy}>
            Retake
          </button>
          <button type="button" className="btn btn-gold btn-lg" style={{ flex: 2 }} onClick={() => void approve()} disabled={busy || !blob}>
            {busy ? 'Unlocking map…' : 'Approve photo'}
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

      {phase === 'error' && error ? (
        <div className="sf-panel" aria-live="polite">
          <p className="sf-status">{error}</p>
        </div>
      ) : null}

      {previewUrl && (phase === 'preview' || phase === 'uploading' || (phase === 'error' && previewUrl)) ? (
        <div className="sf-panel" aria-live="polite">
          <figure className="sf-preview">
            <img src={previewUrl} alt="Selfie preview with Moose" />
            {phase === 'preview' || phase === 'uploading' ? (
              <figcaption className="sf-caption">
                <span className="sf-caption-icon" aria-hidden="true"><Icon name="info" size={22} /></span>
                <div className="sf-caption-copy">
                  <strong className="sf-caption-title">Looking good?</strong>
                  <span className="sf-caption-text">Make sure Moose and everyone is in the photo, then approve it.</span>
                </div>
              </figcaption>
            ) : null}
          </figure>
        </div>
      ) : null}

      <input
        ref={fileRef}
        type="file"
        accept="image/*"
        capture="user"
        className="sf-file"
        onChange={onFile}
        aria-label="Take a selfie with Moose"
      />

      {tier >= 1 && step.hints[tier - 1] ? (
        <div style={{ marginTop: 10 }}>
          <HintCard label={tier >= step.hints.length ? 'Show me how' : `Hint ${tier}`}>{step.hints[tier - 1]}</HintCard>
        </div>
      ) : null}
    </StepFrame>
  )
}
