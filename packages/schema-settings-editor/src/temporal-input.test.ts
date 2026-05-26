import { describe, expect, it } from 'vitest';
import {
  isValidTemporalValue,
  normalizeTemporalStored,
  toTemporalInputValue,
} from './temporal-input.js';

describe('temporal-input', () => {
  it('formats date and datetime for native inputs', () => {
    expect(toTemporalInputValue('2026-06-01', 'date')).toBe('2026-06-01');
    expect(toTemporalInputValue('2026-06-01T14:30:00', 'datetime')).toBe('2026-06-01T14:30');
    expect(toTemporalInputValue('14:30:00', 'time')).toBe('14:30');
  });

  it('validates temporal strings', () => {
    expect(isValidTemporalValue('2026-06-01', 'date')).toBe(true);
    expect(isValidTemporalValue('14:30', 'time')).toBe(true);
    expect(isValidTemporalValue('2026-06-01T09:00', 'datetime')).toBe(true);
    expect(isValidTemporalValue('not-a-date', 'date')).toBe(false);
  });

  it('normalizes time to include seconds on save', () => {
    expect(normalizeTemporalStored('10:30', 'time')).toBe('10:30:00');
    expect(normalizeTemporalStored('2026-06-01', 'date')).toBe('2026-06-01');
  });
});
