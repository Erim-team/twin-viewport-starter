import { createRoot } from 'react-dom/client'
import { useEffect, useRef, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import { CAMERAS, Viewport } from './scene/Viewport'
import type { CameraPreset } from './scene/Viewport'
import {
  DEFAULT_RPM, HEALTH_COLORS, HISTORY_LENGTH, MAX_RPM, MIN_RPM, MODES, SAMPLE_INTERVAL,
  initialHistory, sampleTelemetry,
} from './sim/telemetry'
import type { Mode, Sample } from './sim/telemetry'
import { download } from './sim/export'
import './styles.css'

const formatRpm = (rpm: number) => rpm.toLocaleString('en-US')
const modes = Object.keys(MODES) as Mode[]

function Icon({ name }: { name: 'play' | 'pause' | 'orbit' | 'cube' | 'camera' | 'arrow' | 'wave' | 'heat' }) {
  const paths: Record<typeof name, ReactNode> = {
    play: <path d="m9 5 12 7-12 7z" />,
    pause: <><path d="M9 5v14M16 5v14" /></>,
    orbit: <><ellipse cx="12" cy="12" rx="10" ry="5" transform="rotate(-25 12 12)" /><path d="M12 5v14" /><circle cx="12" cy="12" r="1" /></>,
    cube: <path d="m12 3 8 4.5v9L12 21l-8-4.5v-9L12 3Zm0 9 8-4.5M12 12 4 7.5M12 12v9" />,
    camera: <><path d="M3 7h4l2-3h6l2 3h4v13H3z" /><circle cx="12" cy="13" r="3" /></>,
    arrow: <path d="M7 17 17 7M7 7h10v10" />,
    wave: <path d="M2 12h4l3-7 4 14 3-7h6" />,
    heat: <><path d="M10 14V5a2 2 0 0 1 4 0v9a4 4 0 1 1-4 0Zm2 2v-5" /></>,
  }
  return <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor"
    strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">{paths[name]}</svg>
}

function Sparkline({ values, min, max, color, id }: {
  values: number[]; min: number; max: number; color: string; id: string
}) {
  const points = values.map((value, index) =>
    `${(index * 248 / (values.length - 1)).toFixed(2)},${(44 - (value - min) * 40 / (max - min)).toFixed(2)}`).join(' ')
  return (
    <svg className="spark" viewBox="0 0 248 48" preserveAspectRatio="none" aria-hidden="true">
      <defs><linearGradient id={id} x2="0" y2="1" gradientUnits="objectBoundingBox">
        <stop offset="0" stopColor={color} stopOpacity=".24" />
        <stop offset="1" stopColor={color} stopOpacity="0" />
      </linearGradient></defs>
      <path d="M0 14h248M0 29h248M0 44h248" fill="none" className="spark-grid" />
      <polygon points={`0,48 ${points} 248,48`} fill={`url(#${id})`} />
      <polyline points={points} fill="none" stroke={color} strokeWidth="1.5" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

function App() {
  const [mode, setMode] = useState<Mode>('normal')
  const [rpm, setRpm] = useState(DEFAULT_RPM)
  const [playing, setPlaying] = useState(() => !window.matchMedia('(prefers-reduced-motion: reduce)').matches)
  const [hotspots, setHotspots] = useState(false)
  const [orbit, setOrbit] = useState(false)
  const [wireframe, setWireframe] = useState(false)
  const [preset, setPreset] = useState<CameraPreset>('Overview')
  const [cameraRevision, setCameraRevision] = useState(0)
  const [history, setHistory] = useState(() => initialHistory('normal', DEFAULT_RPM))
  const [sample, setSample] = useState<Sample>(() => sampleTelemetry('normal', DEFAULT_RPM, 0))
  const elapsed = useRef(0)

  useEffect(() => {
    setSample(sampleTelemetry(mode, rpm, elapsed.current))
    if (!playing) return
    const timer = window.setInterval(() => {
      elapsed.current += SAMPLE_INTERVAL
      const reading = sampleTelemetry(mode, rpm, elapsed.current)
      setHistory((current) => [...current.slice(1 - HISTORY_LENGTH), reading])
      setSample(reading)
    }, SAMPLE_INTERVAL * 1000)
    return () => window.clearInterval(timer)
  }, [mode, rpm, playing])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return
      const target = event.target as HTMLElement | null
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) return
      const key = event.key.toLowerCase()
      if (key === ' ') {
        event.preventDefault()
        setPlaying((value) => !value)
      } else if (key === 'h') {
        setHotspots((value) => !value)
      } else if (key === 'o') {
        setOrbit((value) => !value)
      } else if (key === 'w') {
        setWireframe((value) => !value)
      } else if (key >= '1' && key <= String(CAMERAS.length)) {
        const nextPreset = CAMERAS[Number(key) - 1]
        setPreset(nextPreset)
        setCameraRevision((value) => value + 1)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [])

  const color = HEALTH_COLORS[sample.health]
  const label = MODES[mode].label
  const rangeStyle = { '--range-progress': `${(rpm - MIN_RPM) * 100 / (MAX_RPM - MIN_RPM)}%` } as CSSProperties
  return (
    <div className="shell">
      <header className="topbar">
        <a className="brand" href="https://erim-team.github.io">
          <span className="brand-mark"><Icon name="cube" /></span> ERIM Team
        </a>
        <span className="top-divider" />
        <span className="workspace">Engineering Lab</span>
        <a className="repo-link" href="https://github.com/erim-team/twin-viewport-starter">Source code <Icon name="arrow" /></a>
      </header>

      <main className="content">
        <section className="title-row" aria-label="Asset overview">
          <div>
            <p className="eyebrow"><span /> INTERACTIVE DIGITAL TWIN</p>
            <h1>Rotary Drive Twin</h1>
            <p className="subtitle">Centrifugal skid · Motor, coupling &amp; instrumented bearings</p>
          </div>
          <div className="feed-label"><span className={playing ? 'feed-on' : ''} /> SYNTHETIC FEED <b>{playing ? 'LIVE' : 'PAUSED'}</b></div>
        </section>

        <div className="workspace-grid">
          <section className="viewport-panel" aria-labelledby="viewport-title">
            <header className="panel-header">
              <h2 id="viewport-title"><Icon name="cube" /> 3D Viewport</h2>
              <div className="view-tools">
                <button type="button" aria-pressed={hotspots} aria-keyshortcuts="H" title="Toggle sensor hotspots (H)"
                  onClick={() => setHotspots(!hotspots)}>Hotspots <kbd>H</kbd></button>
                <button type="button" aria-pressed={orbit} onClick={() => setOrbit(!orbit)} title="Toggle auto-orbit">
                  <Icon name="orbit" /> <span>Auto-Orbit</span>
                </button>
                <button type="button" aria-pressed={wireframe} onClick={() => setWireframe(!wireframe)}
                  aria-label="Wireframe view" title="Toggle solid and wireframe display">
                  <Icon name="cube" /> <span>{wireframe ? 'Wireframe' : 'Solid'}</span>
                </button>
              </div>
            </header>
            <div className="viewport-frame">
              <Viewport {...{ rpm, mode, sample, hotspots, playing, orbit, wireframe, preset, cameraRevision }} />
              {!hotspots && <div className="scene-label"><i /> ROTARY DRIVE SKID</div>}
              {!hotspots && <div className="scene-key" style={{ "--beacon": color } as CSSProperties}><span /> Sensor beacons</div>}
              {!hotspots && <p className="scene-help">Drag to orbit <b>·</b> Scroll to zoom</p>}
            </div>
            <div className="camera-bar">
              <span className="camera-label"><Icon name="camera" /> Camera</span>
              {CAMERAS.map((camera) =>
                <button key={camera} type="button" aria-pressed={preset === camera} onClick={() => {
                  setPreset(camera)
                  setCameraRevision((value) => value + 1)
                }}>{camera}</button>,
              )}
            </div>
          </section>

          <aside className="sidebar" aria-label="Operating controls and telemetry">
            <section className="side-panel controls-panel">
              <div className="side-heading">
                <h2>Operating Controls</h2>
                <button type="button" className="play-button" onClick={() => setPlaying(!playing)}>
                  <Icon name={playing ? 'pause' : 'play'} /> {playing ? 'Pause' : 'Play'}
                </button>
              </div>
              <label className="rpm-label" htmlFor="rpm">Shaft speed <output htmlFor="rpm">{formatRpm(rpm)} <small>RPM</small></output></label>
              <input id="rpm" type="range" min={MIN_RPM} max={MAX_RPM} step="10" value={rpm}
                style={rangeStyle} onChange={(event) => setRpm(Number(event.target.value))} />
              <div className="range-labels"><span>600</span><span>3,600 RPM</span></div>
              <p className="mode-label" id="mode-label">Fault injection</p>
              <div className="modes" role="group" aria-labelledby="mode-label">
                {modes.map((entry) =>
                  <button key={entry} type="button" aria-pressed={mode === entry}
                    onClick={() => setMode(entry)}>{MODES[entry].label}</button>,
                )}
              </div>
            </section>

            <section className="side-panel telemetry-panel">
              <div className="side-heading">
                <h2>Live Telemetry</h2>
                <span className="health" style={{ '--health': color } as CSSProperties} role="status">{sample.health}</span>
              </div>
              <div className="metric">
                <div className="metric-label"><Icon name="wave" /> RMS VIBRATION</div>
                <div className="metric-value">{sample.vibration.toFixed(2)} <small>mm/s</small></div>
                <Sparkline values={history.map((point) => point.vibration)} min={0} max={7.8} color={color} id="vibration-fill" />
              </div>
              <div className="metric">
                <div className="metric-label"><Icon name="heat" /> BEARING TEMPERATURE</div>
                <div className="metric-value">{sample.temperature.toFixed(1)} <small>°C</small></div>
                <Sparkline values={history.map((point) => point.temperature)} min={33} max={83} color="#77adf6" id="thermal-fill" />
              </div>
              <div className="telemetry-footer"><span>{label}</span><span>{mode === 'misalignment' ? `2× · ${(rpm / 30).toFixed(1)} Hz` : `${formatRpm(sample.rpm)} RPM`}</span></div>
              <div className="exports">
                Export · {history.length} samples
                {(['csv', 'json'] as const).map(format =>
                  <button key={format} type="button" onClick={() => download(history, mode, rpm, format)}>
                    {format.toUpperCase()}
                  </button>,
                )}
              </div>
            </section>
          </aside>
        </div>
        <footer className="footer"><span>ERIM Team · Rotary Drive Twin</span><span>Simulation data</span></footer>
      </main>
    </div>
  )
}

createRoot(document.getElementById('root')!).render(<App />)
