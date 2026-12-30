import { useEffect, useRef, useState } from 'react'
import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { HEALTH_COLORS, MODES, SENSORS, sensorReadings } from '../sim/telemetry'
import type { Sample, Mode } from '../sim/telemetry'
import { buildSkid } from './skid'

const presets = {
  'Overview': [[5.0, 3.95, 7.35], [0, 0.74, 0]],
  'Drive End': [[-5.6, 2.9, 4.9], [-1.22, 1.09, 0]],
  'Bearing Focus': [[1.75, 2.75, 4.28], [0.38, 1.06, 0]],
  'Top Blueprint': [[0.02, 9.8, 0.25], [0, 0.65, 0]],
} as const

export const CAMERAS = Object.keys(presets) as CameraPreset[]
export type CameraPreset = keyof typeof presets

type Props = {
  rpm: number
  mode: Mode
  sample: Sample
  hotspots: boolean
  playing: boolean
  orbit: boolean
  wireframe: boolean
  preset: CameraPreset
  cameraRevision: number
}

export function Viewport(props: Props) {
  const host = useRef<HTMLDivElement>(null)
  const leaders = useRef<(SVGGElement | null)[]>([])
  const readings = sensorReadings(props.sample)
  const settings = useRef(props)
  const [failed, setFailed] = useState(false)
  useEffect(() => { settings.current = props }, [props])

  useEffect(() => {
    const element = host.current
    if (!element) return
    let renderer: T.WebGLRenderer
    try {
      renderer = new T.WebGLRenderer({ antialias: true, alpha: false })
    } catch {
      setFailed(true)
      return
    }

    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.6))
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = T.PCFShadowMap
    renderer.toneMapping = T.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.24
    element.append(renderer.domElement)

    const scene = new T.Scene()
    scene.background = new T.Color('#101923')
    scene.fog = new T.Fog('#101923', 10.5, 28)
    const camera = new T.PerspectiveCamera(33, 1, 0.08, 90)
    camera.position.set(...presets.Overview[0])
    const controls = new OrbitControls(camera, renderer.domElement)
    controls.target.set(...presets.Overview[1])
    controls.enableDamping = true
    controls.dampingFactor = 0.09
    controls.autoRotateSpeed = 0.5
    controls.minDistance = 3
    controls.maxDistance = 21
    controls.maxPolarAngle = Math.PI * 0.48
    controls.update()

    scene.add(new T.HemisphereLight('#d7e8ff', '#334656', 2.25))
    const key = new T.DirectionalLight('#e4f2ff', 3.3)
    key.position.set(-3, 7, 5)
    key.castShadow = true
    key.shadow.mapSize.set(1024, 1024)
    Object.assign(key.shadow.camera, { left: -5, right: 5, top: 5, bottom: -5, near: 0.5, far: 20 })
    key.shadow.normalBias = 0.018
    key.shadow.bias = -0.0002
    scene.add(key)
    const rim = new T.DirectionalLight('#83f5db', 2.0)
    rim.position.set(1.5, 5, -5)
    scene.add(rim)
    const fill = new T.DirectionalLight('#94b8ff', 1.45)
    fill.position.set(5, 3.2, 2)
    scene.add(fill)

    const skid = buildSkid(scene)
    const anchors = [
      new T.Vector3(-2.4, 1.88, 0.08),
      new T.Vector3(-0.91, 0, 0),
      new T.Vector3(0, 1.39, 0.36),
      new T.Vector3(2.18, 1.45, 0.5),
    ]
    const parents = [scene, skid.shaft, skid.bearings[0], scene]
    const point = new T.Vector3()
    const resize = () => {
      const { clientWidth: width, clientHeight: height } = element
      if (!width || !height) return
      camera.aspect = width / height
      camera.fov = camera.aspect < 1.25 ? Math.min(55, 33 * 1.25 / camera.aspect) : 33
      camera.updateProjectionMatrix()
      renderer.setSize(width, height, false)
    }
    const observer = new ResizeObserver(resize)
    observer.observe(element)
    resize()

    let last = performance.now()
    let elapsed = 0
    let phase = 0
    let speed = settings.current.rpm
    let vibration = 0
    let revision = settings.current.cameraRevision
    let wireframe = false
    const nextPosition = new T.Vector3()
    const nextTarget = new T.Vector3()
    const startPosition = new T.Spherical()
    const endPosition = new T.Spherical()
    const orbitPosition = new T.Spherical()
    const startTarget = new T.Vector3()
    let remaining = 0
    const interrupt = () => { remaining = 0 }
    controls.addEventListener('start', interrupt)

    renderer.setAnimationLoop((now) => {
      const dt = Math.min(0.05, Math.max(0, (now - last) / 1000))
      last = now
      const state = settings.current
      if (state.playing) {
        elapsed += dt
        speed = T.MathUtils.damp(speed, state.rpm, 4.5, dt)
        phase = (phase + speed * Math.PI * dt / 30) % (Math.PI * 2)
        vibration = T.MathUtils.damp(vibration, MODES[state.mode].motion * speed / 1800, 8, dt)
      }
      const color = HEALTH_COLORS[state.sample.health]
      const misaligned = state.mode === 'misalignment'
      skid.coupling.emissive.set(misaligned ? '#ff621e' : '#000000')
      skid.coupling.emissiveIntensity = 1.2 + 0.3 * Math.sin(elapsed * 4)
      const motionPhase = misaligned ? 2 * phase : phase
      const wobble = Math.sin(motionPhase) * vibration
      skid.shaft.rotation.x = phase
      skid.shaft.position.z = wobble
      skid.shaft.position.y = 1.11 + Math.cos(motionPhase) * vibration
      skid.bearings.forEach((bearing, index) => {
        bearing.rotation.x = wobble * (index === 0 ? 0.58 : 0.81)
        bearing.position.y = Math.cos(motionPhase + index * 1.4) * vibration * 0.43
        const pulse = 1.3 + (state.sample.health === 'NOMINAL' ? 0.45 : 1.05) * Math.sin(elapsed * 4 - index)
        skid.beacons[index].color.set(color)
        skid.beacons[index].emissive.set(color)
        skid.beacons[index].emissiveIntensity = pulse
        skid.halos[index].color.set(color)
        skid.halos[index].intensity = pulse * 1.3
      })
      if (state.wireframe !== wireframe) {
        wireframe = state.wireframe
        skid.setWireframe(wireframe)
      }

      if (state.cameraRevision !== revision) {
        revision = state.cameraRevision
        const [position, target] = presets[state.preset]
        nextPosition.set(position[0], position[1], position[2])
        nextTarget.set(target[0], target[1], target[2])
        startTarget.copy(controls.target)
        startPosition.setFromVector3(camera.position.clone().sub(startTarget))
        endPosition.setFromVector3(nextPosition.sub(nextTarget))
        const delta = T.MathUtils.euclideanModulo(endPosition.theta - startPosition.theta + Math.PI, 2 * Math.PI)
        endPosition.theta = startPosition.theta + delta - Math.PI
        const fit = Math.max(1, 0.95 / camera.aspect)
        endPosition.radius *= fit
        remaining = 0.85
      }
      if (remaining > 0) {
        remaining = Math.max(0, remaining - dt)
        const progress = 1 - (remaining / 0.85) ** 3
        controls.target.lerpVectors(startTarget, nextTarget, progress)
        orbitPosition.set(
          T.MathUtils.lerp(startPosition.radius, endPosition.radius, progress),
          T.MathUtils.lerp(startPosition.phi, endPosition.phi, progress),
          T.MathUtils.lerp(startPosition.theta, endPosition.theta, progress),
        )
        camera.position.setFromSpherical(orbitPosition).add(controls.target)
      }
      controls.autoRotate = state.orbit && remaining === 0
      controls.update(dt)
      renderer.render(scene, camera)
      if (state.hotspots) {
        const { clientWidth, clientHeight } = element
        anchors.forEach((anchor, i) => {
          const group = leaders.current[i]
          if (!group) return
          point.copy(anchor).applyMatrix4(parents[i].matrixWorld).project(camera)
          const x = (point.x + 1) * clientWidth / 2
          const y = (1 - point.y) * clientHeight / 2
          group.style.visibility = Math.max(Math.abs(point.x), Math.abs(point.y), Math.abs(point.z)) > 1 ? 'hidden' : 'visible'
          group.children[0].setAttribute('x2', String(x))
          group.children[0].setAttribute('y2', String(y))
          group.children[1].setAttribute('cx', String(x))
          group.children[1].setAttribute('cy', String(y))
        })
      }
    })

    return () => {
      renderer.setAnimationLoop(null)
      observer.disconnect()
      controls.dispose()
      const disposed = new Set<T.Material>()
      scene.traverse((object) => {
        if (object instanceof T.Mesh || object instanceof T.LineSegments) {
          object.geometry.dispose()
          for (const material of [object.material].flat()) {
            if (!disposed.has(material)) material.dispose()
            disposed.add(material)
          }
        }
      })
      key.shadow.dispose()
      renderer.dispose()
      renderer.domElement.remove()
    }
  }, [])

  return (
    <div className="scene" ref={host} role="img" aria-label="Interactive 3D model of a motor, coupling, two instrumented bearings and centrifugal pump mounted on a steel skid">
      {props.hotspots && !failed && <div className="hotspots">
        {SENSORS.map((sensor, i) => {
          const { vibration, temperature } = readings[sensor]
          const active = (sensor === 'Coupling' && props.mode === 'misalignment')
            || (sensor === 'DE Bearing' && props.mode === 'wear')
          const x = i < 2 ? '25%' : '75%'
          const y = i === 0 || i === 2 ? '12%' : '88%'
          return <div key={sensor} className={active ? 'active' : ''}>
            <svg aria-hidden="true">
              <g ref={node => { leaders.current[i] = node }}>
                <line x1={x} y1={y} x2={x} y2={y} stroke="currentColor" />
                <circle cx={x} cy={y} r="4" fill="currentColor" stroke="#101923" />
              </g>
            </svg>
            <div className="tag" style={{ left: x, top: y }}>
              <strong>{sensor}</strong>
              {vibration.toFixed(2)} mm/s · {temperature.toFixed(1)}°C
            </div>
          </div>
        })}
      </div>}
      {failed && <p className="scene-error">The 3D view requires WebGL. Telemetry controls are available.</p>}
    </div>
  )
}
