import { useCallback, useEffect, useState, type FormEvent } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { NetError, fetchState, join } from './api'
import { COLORS, NAME_MAX, type PhoneState } from './logic/game'
import { CantConnect, Expired, NotStarted } from './screens'
import { getDevice, getProfile, setDevice, setJoinToken, setProfile } from './storage'
import { Moose, Spinner } from './ui'

type View = { kind: 'loading' } | { kind: 'none' } | { kind: 'expired' } | { kind: 'net' } | { kind: 'form'; state: PhoneState } | { kind: 'joining' }

/** /hunt/join?s=JOIN_TOKEN, reached from the QR code on the hub's lobby screen. */
export function JoinPage() {
  const [params] = useSearchParams()
  const joinToken = params.get('s')
  const navigate = useNavigate()
  const [view, setView] = useState<View>({ kind: 'loading' })
  const profile = getProfile()
  const [name, setName] = useState(profile?.name ?? '')
  const [color, setColor] = useState<string>(profile?.color ?? 'honey')
  const [err, setErr] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!joinToken) {
      setView({ kind: 'none' })
      return
    }
    setView({ kind: 'loading' })
    try {
      const { data } = await fetchState({ joinToken, deviceToken: getDevice()?.token })
      if ('error' in data) setView({ kind: 'expired' })
      else if (data.session.status === 'finished' || data.session.status === 'ended') setView({ kind: 'expired' })
      else if (data.me) navigate('/hunt/play', { replace: true })
      else setView({ kind: 'form', state: data })
    } catch (e) {
      setView(e instanceof NetError ? { kind: 'net' } : { kind: 'expired' })
    }
  }, [joinToken, navigate])

  useEffect(() => { void load() }, [load])

  async function submit(e: FormEvent) {
    e.preventDefault()
    const clean = name.replace(/\s+/g, ' ').trim()
    if (!clean) {
      setErr('Add a name so your team knows who found what.')
      return
    }
    if (!joinToken) return
    setView({ kind: 'joining' })
    try {
      const res = await join(joinToken, clean, color, getDevice()?.token ?? null)
      if ('error' in res) {
        if (res.error === 'name') {
          setErr('Add a name so your team knows who found what.')
          void load()
        } else setView({ kind: 'expired' })
        return
      }
      setDevice({ token: res.deviceToken, sessionId: res.session.id })
      setProfile({ name: clean, color })
      setJoinToken(joinToken)
      navigate('/hunt/play', { replace: true })
    } catch (e2) {
      setView(e2 instanceof NetError ? { kind: 'net' } : { kind: 'expired' })
    }
  }

  if (view.kind === 'loading') return <Spinner title="Finding the hunt…" text="Checking the code from the hub." />
  if (view.kind === 'joining') return <Spinner title="Joining the hunt…" text="Telling the hub you’re here." />
  if (view.kind === 'none') return <NotStarted onRetry={() => navigate(getDevice() ? '/hunt/play' : '/hunt/join', { replace: true })} />
  if (view.kind === 'expired') return <Expired onRetry={() => { void load() }} />
  if (view.kind === 'net') return <CantConnect onRetry={() => { void load() }} />

  return (
    <form onSubmit={submit} style={{ display: 'contents' }}>
      <div className="p-body top">
        <Moose className="p-moose-md" />
        <div className="p-kicker" style={{ textAlign: 'center' }}>{view.state.hunt.title}</div>
        <h1 className="p-h1" style={{ textAlign: 'center' }}>Join the investigation</h1>
        <label className="label" htmlFor="hh-name">Your name</label>
        <input
          id="hh-name"
          className="p-input"
          maxLength={NAME_MAX}
          value={name}
          autoComplete="nickname"
          aria-describedby="hh-name-help"
          aria-invalid={err ? true : undefined}
          onChange={(e) => { setName(e.target.value.replace(/^\s+/, '')); setErr(null) }}
        />
        <div id="hh-name-help" className={err ? 'p-field-help err' : 'p-field-help'} role={err ? 'alert' : undefined}>
          {err ?? `So your team knows who found what. ${name.length}/${NAME_MAX}`}
        </div>
        <span className="label" id="hh-color">Your color</span>
        <div className="p-swatches" role="radiogroup" aria-labelledby="hh-color">
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              className="p-swatch"
              data-color={c}
              role="radio"
              aria-checked={color === c}
              aria-label={c}
              onClick={() => setColor(c)}
            />
          ))}
        </div>
      </div>
      <div className="p-foot">
        <button className="btn btn-gold btn-lg btn-block" type="submit">Join</button>
      </div>
    </form>
  )
}
