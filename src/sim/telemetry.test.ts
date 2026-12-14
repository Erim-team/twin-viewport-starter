import { describe, expect, it } from 'vitest'
import {
  clampRpm, DEFAULT_RPM, HISTORY_LENGTH, initialHistory, MAX_RPM, MIN_RPM, MODES,
  SAMPLE_INTERVAL, sampleTelemetry, sensorReadings,
} from './telemetry'
import { serialize } from './export'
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

describe('shaft misalignment', () => {
  it('peaks twice per turn and scales with shaft speed', () => {
    for (const rpm of [MIN_RPM, DEFAULT_RPM, MAX_RPM]) {
      const turn = 60 / rpm
      const at = (turns: number) => sampleTelemetry('misalignment', rpm, turn * turns)
      const peak = Math.SQRT2 * at(0).secondOrderRms
      expect(peak).toBeGreaterThan(0)
      expect(at(0.125).secondOrderVelocity).toBeCloseTo(peak)
      expect(at(0.375).secondOrderVelocity).toBeCloseTo(-peak)
      expect(at(0.625).secondOrderVelocity).toBeCloseTo(peak)
      expect(sampleTelemetry('wear', rpm, 1).secondOrderRms).toBe(0)
    }
  })

  it('concentrates heat and vibration at the coupling', () => {
    const reading = sampleTelemetry('misalignment', DEFAULT_RPM, 0)
    expect(reading.health).toBe('ELEVATED')
    expect(sampleTelemetry('misalignment', MAX_RPM, 0).health).toBe('ALERT')
    const sensors = sensorReadings(reading)
    expect(sensors.Coupling.temperature).toBeGreaterThan(reading.temperature)
    expect(sensors.Coupling.vibration).toBeGreaterThan(reading.vibration)
    expect(sensors).toEqual(sensorReadings(sampleTelemetry('misalignment', DEFAULT_RPM, 0)))
  })
})

describe('telemetry downloads', () => {
  const history = initialHistory('normal', DEFAULT_RPM, 8)
  history.push(sampleTelemetry('wear', MAX_RPM, 8 + SAMPLE_INTERVAL))
  history.shift()

  it('distinguishes paused settings from the last recorded operating point', () => {
    const data = JSON.parse(serialize(history, 'misalignment', 900, 'json'))
    expect(data.synthetic).toBe(true)
    expect(data.parameters).toEqual({ active_mode: 'misalignment', active_rpm: 900, interval_s: SAMPLE_INTERVAL })
    expect(data.samples).toHaveLength(HISTORY_LENGTH)
    expect(data.samples.at(-1)).toMatchObject({ time_s: 8.12, mode: 'wear', rpm: MAX_RPM })
  })

  it('preserves sample order, units and active settings in CSV', () => {
    const [header, ...rows] = serialize(history, 'wear', MAX_RPM, 'csv').split('\r\n')
    expect(header).toContain('time_s,mode,rpm,rms_mm_s,bearing_temp_c,health')
    expect(rows).toHaveLength(HISTORY_LENGTH)
    expect(rows[0]).toContain(',normal,1800,')
    expect(rows.at(-1)?.split(',').slice(0, 6)).toEqual(['wear', '3600', '0.12', '8.12', 'wear', '3600'])
  })
})
