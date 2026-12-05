import { describe, expect, it } from 'vitest'
import {
  clampRpm, DEFAULT_RPM, HISTORY_LENGTH, initialHistory, MAX_RPM, MIN_RPM, MODES,
  SAMPLE_INTERVAL, sampleTelemetry,
} from './telemetry'
import type { Mode } from './telemetry'

describe('synthetic telemetry', () => {
  it('clamps RPM and falls back on non-finite inputs', () => {
    expect(clampRpm(-1)).toBe(MIN_RPM)
    expect(clampRpm(100_000)).toBe(MAX_RPM)
    expect(clampRpm(2222)).toBe(2222)
    expect(clampRpm(NaN)).toBe(DEFAULT_RPM)
    expect(clampRpm(Infinity)).toBe(DEFAULT_RPM)
    expect(sampleTelemetry('normal', 1800, NaN)).toEqual(sampleTelemetry('normal', 1800, 0))
  })

  it('keeps the signals bounded over the supported operating range', () => {
    for (const mode of Object.keys(MODES) as Mode[]) {
      for (const rpm of [MIN_RPM, DEFAULT_RPM, MAX_RPM]) {
        for (let time = 0; time <= 30; time += SAMPLE_INTERVAL) {
          const reading = sampleTelemetry(mode, rpm, time)
          expect(reading.rpm).toBe(rpm)
          expect(reading.vibration).toBeGreaterThan(0)
          expect(reading.vibration).toBeLessThan(7.8)
          expect(reading.temperature).toBeGreaterThan(33)
          expect(reading.temperature).toBeLessThan(83)
        }
      }
    }
  })

  it('raises vibration and temperature in each injected fault mode', () => {
    const baseline = sampleTelemetry('normal', DEFAULT_RPM, 3)
    for (const mode of ['imbalance', 'wear', 'misalignment'] as const) {
      const fault = sampleTelemetry(mode, DEFAULT_RPM, 3)
      expect(fault.vibration).toBeGreaterThan(baseline.vibration)
      expect(fault.temperature).toBeGreaterThan(baseline.temperature)
    }
    expect(baseline.health).toBe('NOMINAL')
    expect(sampleTelemetry('imbalance', DEFAULT_RPM, 3).health).toBe('ELEVATED')
    expect(sampleTelemetry('wear', MAX_RPM, 3).health).toBe('ALERT')
  })

  it('is deterministic and returns a rolling history ending at the requested time', () => {
    const history = initialHistory('wear', DEFAULT_RPM, 5)
    expect(history).toEqual(initialHistory('wear', DEFAULT_RPM, 5))
    expect(history).toHaveLength(HISTORY_LENGTH)
    expect(history.at(-1)).toEqual(sampleTelemetry('wear', DEFAULT_RPM, 5))
    expect(history.at(-2)).toEqual(sampleTelemetry('wear', DEFAULT_RPM, 5 - SAMPLE_INTERVAL))
    expect(history[0]).not.toEqual(history.at(-1))
  })
})
