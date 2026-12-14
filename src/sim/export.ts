import { SAMPLE_INTERVAL } from './telemetry'
import type { Mode, Sample } from './telemetry'

export type Format = 'json' | 'csv'

export function serialize(history: Sample[], mode: Mode, rpm: number, format: Format) {
  const parameters = { active_mode: mode, active_rpm: rpm, interval_s: SAMPLE_INTERVAL }
  const samples = history.map(point => ({
    time_s: Number(point.time.toFixed(6)),
    mode: point.mode,
    rpm: point.rpm,
    rms_mm_s: point.vibration,
    bearing_temp_c: point.temperature,
    health: point.health,
    order_2_rms_mm_s: point.secondOrderRms,
    order_2_velocity_mm_s: point.secondOrderVelocity,
  }))
  if (format === 'json') return JSON.stringify({ synthetic: true, parameters, samples }, null, 2)

  // All values are numeric or fixed enum tokens, including historical modes.
  const rows = samples.map(sample => ({ ...parameters, ...sample }))
  if (!rows.length) return ''
  return [Object.keys(rows[0]).join(','), ...rows.map(row => Object.values(row).join(','))].join('\r\n')
}

export function download(history: Sample[], mode: Mode, rpm: number, format: Format) {
  const type = format === 'json' ? 'application/json' : 'text/csv'
  const blob = new Blob([serialize(history, mode, rpm, format)], { type })
  const link = document.createElement('a')
  link.href = URL.createObjectURL(blob)
  link.download = `synthetic-telemetry.${format}`
  link.click()
  window.setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
