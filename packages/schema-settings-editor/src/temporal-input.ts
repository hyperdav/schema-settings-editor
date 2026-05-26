import type { ColumnInput } from './types.js';

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^\d{2}:\d{2}(:\d{2})?$/;
const DATETIME_LOCAL_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/** Value for &lt;input type="date|time|datetime-local"&gt;. */
export function toTemporalInputValue(
  value: unknown,
  input: 'date' | 'time' | 'datetime',
): string {
  if (value === null || value === undefined || value === '') return '';
  const s = String(value).trim();
  if (!s) return '';

  if (input === 'date') {
    if (DATE_RE.test(s)) return s;
    if (s.includes('T')) return s.slice(0, 10);
    const d = new Date(s);
    if (!Number.isNaN(d.getTime())) {
      return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
    }
    return s.length >= 10 ? s.slice(0, 10) : s;
  }

  if (input === 'time') {
    const m = s.match(/^(\d{2}):(\d{2})/);
    if (m) return `${m[1]}:${m[2]}`;
    return s;
  }

  if (DATETIME_LOCAL_RE.test(s)) return s;
  if (s.includes('T')) {
    const d = new Date(s);
    if (!Number.isNaN(d.getTime())) {
      return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}T${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
    }
    const local = s.replace(/Z$/i, '').slice(0, 16);
    if (DATETIME_LOCAL_RE.test(local)) return local;
  }
  return s;
}

export function isValidTemporalValue(value: string, input: 'date' | 'time' | 'datetime'): boolean {
  if (input === 'date') return DATE_RE.test(value);
  if (input === 'time') return TIME_RE.test(value);
  return DATETIME_LOCAL_RE.test(value);
}

/** Normalize stored JSON string for date / time / datetime columns. */
export function normalizeTemporalStored(
  value: string,
  input: 'date' | 'time' | 'datetime',
): string {
  if (input === 'time' && /^\d{2}:\d{2}$/.test(value)) return `${value}:00`;
  return value;
}

export function columnValueHasContent(
  input: ColumnInput,
  value: unknown,
): boolean {
  if (value === null || value === undefined) return false;
  if (input === 'boolean') return value === true;
  if (input === 'number') {
    return value !== '' && !Number.isNaN(Number(value));
  }
  if (input === 'date' || input === 'time' || input === 'datetime') {
    return String(value).trim() !== '';
  }
  if (input === 'color') {
    const s = String(value).trim();
    return /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(s);
  }
  return String(value).trim() !== '';
}
