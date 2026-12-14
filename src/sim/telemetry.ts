export const MIN_RPM = 600
export const MAX_RPM = 3600
export const DEFAULT_RPM = 1800
export const SAMPLE_INTERVAL = 0.12
export const HISTORY_LENGTH = 64

export const MODES = {
  normal: { label: 'Nominal', vibration: 0, heat: 0, harmonic: 0.25, motion: 0.0015 },
  imbalance: { label: 'Shaft Imbalance', vibration: 2.3, heat: 4, harmonic: 0.55, motion: 0.014 },
  wear: { label: 'Bearing Wear', vibration: 3.7, heat: 19, harmonic: 0.75, motion: 0.012 },
  misalignment: { label: 'Shaft Misalignment', vibration: 1.3, heat: 12, harmonic: 0.65, motion: 0.019 },
} as const

export type Mode = keyof typeof MODES
export type Health = 'NOMINAL' | 'ELEVATED' | 'ALERT'
export type Sample = {
  time: number
  mode: Mode
  rpm: number
  vibration: number
  temperature: number
  health: Health
  secondOrderRms: number
  secondOrderVelocity: number
}

export const HEALTH_COLORS: Record<Health, string> = {
  NOMINAL: '#5ce4b0',
  ELEVATED: '#ffbe63',
  ALERT: '#ff708e',
}

export function clampRpm(rpm: number): number {
  return Number.isFinite(rpm) ? Math.min(MAX_RPM, Math.max(MIN_RPM, rpm)) : DEFAULT_RPM
}

export function sampleTelemetry(mode: Mode, requestedRpm: number, elapsed: number): Sample {
  const rpm = clampRpm(requestedRpm)
  const time = Number.isFinite(elapsed) ? elapsed : 0
  const load = (rpm - MIN_RPM) / (MAX_RPM - MIN_RPM)
  const profile = MODES[mode]
  const phase = time * (1.8 + load * 2)
  const waves = 0.67 * Math.sin(phase) + 0.33 * Math.sin(phase * 3.17 + 0.7)
  const background = 0.64 + 0.99 * load + profile.vibration * (0.58 + load * 0.79)
    + profile.harmonic * waves
  // Combine independent RMS components analytically. The trend cadence is
  // too slow to estimate a shaft harmonic from the sampled waveform.
  const secondOrderRms = mode === 'misalignment' ? 1.8 + 2.7 * load : 0
  const secondOrderVelocity = Math.SQRT2 * secondOrderRms * Math.sin(4 * Math.PI * rpm / 60 * time)
  const vibration = Math.hypot(background, secondOrderRms)
  const temperature = 36 + 20 * load + profile.heat * (0.65 + 0.55 * load)
    + (1 + profile.heat * 0.08) * Math.sin(0.43 * time)
  const health = vibration >= 4.5 || temperature >= 70
    ? 'ALERT'
    : vibration >= 2.3 || temperature >= 58 ? 'ELEVATED' : 'NOMINAL'

  return { time, mode, rpm, vibration, temperature, health, secondOrderRms, secondOrderVelocity }
}

export const SENSORS = ['Drive Motor', 'Coupling', 'DE Bearing', 'Pump Volute'] as const

export function sensorReadings({ mode, vibration, temperature, secondOrderRms }: Sample) {
  const offset = mode === 'misalignment'
  return {
    'Drive Motor': { vibration: vibration * 0.71, temperature: temperature - 2 },
    Coupling: {
      vibration: Math.hypot(vibration * 0.84, secondOrderRms * 1.25),
      temperature: temperature + (offset ? 13 : -4),
    },
    'DE Bearing': { vibration, temperature },
    'Pump Volute': { vibration: vibration * 0.56, temperature: temperature - 6 },
  }
}

export function initialHistory(mode: Mode, rpm: number, elapsed = 0): Sample[] {
  return Array.from({ length: HISTORY_LENGTH }, (_, index) =>
    sampleTelemetry(mode, rpm, elapsed + (index + 1 - HISTORY_LENGTH) * SAMPLE_INTERVAL),
  )
}
