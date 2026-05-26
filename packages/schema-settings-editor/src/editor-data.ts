import { formatLabel } from './format.js';
import {
  buildNestedFieldDef,
  defaultNestedRaw,
  getNestedEditorConfig,
  hasNestedEditor,
  nestedValueHasContent,
  type NestedEditorConfig,
} from './nested-editor.js';
import {
  columnValueHasContent,
  isValidTemporalValue,
  normalizeTemporalStored,
} from './temporal-input.js';
import type {
  EditorDataOptions,
  FieldDef,
  RowKeyStrategy,
  SerializeResult,
  SettingsColumnSchema,
  TableRow,
} from './types.js';

export { getNestedEditorConfig, hasNestedEditor, buildNestedFieldDef } from './nested-editor.js';
export type { NestedEditorConfig } from './nested-editor.js';

export function serializeNestedValue(
  parentLabel: string,
  config: NestedEditorConfig,
  raw: unknown,
): SerializeResult {
  const field = buildNestedFieldDef(parentLabel, config.property, config.schema);
  hydrateField(field, raw);
  const result = serializeField(field);
  if (!result.ok) {
    return { ok: false, message: `${result.message} (${parentLabel})` };
  }
  return result;
}

function inferLocationKeyFromValue(value: unknown, existingKey?: string): string {
  const ex = existingKey != null ? String(existingKey).trim() : '';
  if (ex) return ex;
  const v = String(value ?? '').trim();
  if (!v) return '';
  return v.replace(/[^a-zA-Z0-9]+/g, '');
}

function inferRowKey(
  strategy: RowKeyStrategy | undefined,
  value: unknown,
  existingKey?: string,
): string {
  if (strategy === 'slugFromValue') return inferLocationKeyFromValue(value, existingKey);
  return existingKey != null ? String(existingKey).trim() : '';
}

function useJsonFallback(field: FieldDef, raw: unknown, emptyWhenNull: boolean): void {
  field._useJsonFallback = true;
  if (emptyWhenNull && (raw === undefined || raw === null)) {
    field.jsonText = '';
  } else {
    field.jsonText = JSON.stringify(raw, null, 2);
  }
}

function emptyRow(columns: SettingsColumnSchema[]): TableRow {
  const row: TableRow = {};
  for (const col of columns) {
    row[col.property] = col.input === 'boolean' ? false : '';
  }
  return row;
}

function defaultColumnValue(input: string): unknown {
  if (input === 'boolean') return false;
  if (input === 'number') return '';
  return '';
}

/** Ensure each schema column exists on the row; extra keys (e.g. sortOrder, id) are allowed. */
function normalizeCollectionRow(row: TableRow, columns: SettingsColumnSchema[]): TableRow {
  const out = { ...row };
  for (const col of columns) {
    if (!Object.prototype.hasOwnProperty.call(out, col.property)) {
      out[col.property] = defaultColumnValue(col.input);
    }
  }
  return out;
}

function collectionRowsFitSchema(rows: TableRow[], columns: SettingsColumnSchema[]): boolean {
  if (!columns.length) return false;
  return rows.every((row) => {
    if (!row || typeof row !== 'object' || Array.isArray(row)) return false;
    return columns.every((col) => Object.prototype.hasOwnProperty.call(row, col.property));
  });
}

function rowHasColumnContent(field: FieldDef, row: TableRow): boolean {
  if (!field.columns || !row) return false;
  return field.columns.some((col) =>
    columnValueHasContent(col.input, row[col.property]),
  );
}

function tableRowKeeps(field: FieldDef, row: TableRow): boolean {
  if (!row || typeof row !== 'object') return false;
  if (field.softDelete && row.active === false) return true;
  if (rowHasColumnContent(field, row)) return true;
  const nested = getNestedEditorConfig(field);
  if (nested && nestedValueHasContent(row[nested.property], nested.schema)) return true;
  return false;
}

function emptyTableRow(field: FieldDef): TableRow {
  const row = emptyRow(field.columns ?? []);
  const nested = getNestedEditorConfig(field);
  if (nested) {
    row[nested.property] = defaultNestedRaw(nested.schema) as TableRow[string];
  }
  if (field.hideKeyColumn) row.key = '';
  // New rows must be visible when soft-delete + hideInactive (active defaults false in schema)
  if (field.softDelete) row.active = true;
  return row;
}

function normalizeNestedStringList(row: TableRow, nestedProp?: string): void {
  if (!nestedProp || !row) return;
  if (!Array.isArray(row[nestedProp])) {
    row[nestedProp] = [];
    return;
  }
  row[nestedProp] = (row[nestedProp] as unknown[]).map((x) =>
    typeof x === 'string' ? x : String(x),
  );
}

/** Lines for nested string-list sub-editor (one item per line). */
export function nestedStringListToLines(row: TableRow, nestedProp: string): string {
  if (!nestedProp || !row) return '';
  normalizeNestedStringList(row, nestedProp);
  const arr = row[nestedProp] as string[];
  return arr.join('\n');
}

/** Apply string-list textarea back onto a row. */
export function applyNestedStringListLines(
  row: TableRow,
  nestedProp: string,
  text: string,
): void {
  if (!nestedProp || !row) return;
  row[nestedProp] = text
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.length > 0);
}

function isPlaceholderRow(row: TableRow): boolean {
  return !!(row && row._isPlaceholder);
}

function stripPlaceholders(rows: TableRow[]): TableRow[] {
  return rows.filter((r) => !isPlaceholderRow(r));
}

function defaultPropertyValue(input: string): string | number | boolean {
  if (input === 'boolean') return false;
  if (input === 'number') return 0;
  return '';
}

function serializeColumnValue(
  col: { input: string; header: string },
  value: unknown,
  fieldLabel: string,
  requireNumber: boolean,
  numberLabelPrep = 'in',
): SerializeResult {
  if (col.input === 'text') {
    return { ok: true, value: value == null ? '' : String(value) };
  }
  if (col.input === 'boolean') {
    return { ok: true, value: !!value };
  }
  if (col.input === 'number') {
    if (
      requireNumber &&
      (value === '' ||
        value === null ||
        value === undefined ||
        (typeof value === 'string' && value.trim() === ''))
    ) {
      return {
        ok: false,
        message: `Missing number ${numberLabelPrep} "${col.header}" (${fieldLabel})`,
      };
    }
    const n = Number(value);
    if (Number.isNaN(n)) {
      return {
        ok: false,
        message: `Invalid number ${numberLabelPrep} "${col.header}" (${fieldLabel})`,
      };
    }
    return { ok: true, value: n };
  }
  if (col.input === 'date' || col.input === 'time' || col.input === 'datetime') {
    const s = value == null ? '' : String(value).trim();
    if (!s) return { ok: true, value: '' };
    if (!isValidTemporalValue(s, col.input)) {
      const label =
        col.input === 'date' ? 'date' : col.input === 'time' ? 'time' : 'date/time';
      return {
        ok: false,
        message: `Invalid ${label} ${numberLabelPrep} "${col.header}" (${fieldLabel})`,
      };
    }
    return { ok: true, value: normalizeTemporalStored(s, col.input) };
  }
  if (col.input === 'color') {
    return { ok: true, value: value == null ? '' : String(value) };
  }
  return { ok: true, value };
}

function hydratePropertiesTable(field: FieldDef, raw: unknown): void {
  if (raw === undefined || raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    useJsonFallback(field, raw, true);
    return;
  }
  const props = field.properties;
  if (!props?.length) {
    useJsonFallback(field, raw, false);
    return;
  }
  const rawObj = raw as Record<string, unknown>;
  field.rows = props.map((prop) => {
    const value = Object.prototype.hasOwnProperty.call(rawObj, prop.key)
      ? rawObj[prop.key]
      : defaultPropertyValue(prop.input);
    return {
      key: prop.key,
      value,
      _displayLabel: prop.header || formatLabel(prop.key),
      _inputType: prop.input || 'text',
    };
  });
}

function hydrateCollectionTable(field: FieldDef, raw: unknown): void {
  if (field.softDelete) field.hideInactive = true;
  if (raw === undefined || raw === null) {
    field.rows = [];
    return;
  }
  const nested = getNestedEditorConfig(field);
  if (nested) {
    if (!Array.isArray(raw)) {
      useJsonFallback(field, raw, false);
      return;
    }
    const { property: nestedProp, schema: nestedSchema } = nested;
    field.rows = raw.map((item) => {
      const row = { ...(item as TableRow) };
      if (nestedSchema.editor === 'stringList') {
        normalizeNestedStringList(row, nestedProp);
      } else if (row[nestedProp] === undefined || row[nestedProp] === null) {
        row[nestedProp] = defaultNestedRaw(nestedSchema);
      }
      if (field.hideKeyColumn && row.key == null) row.key = '';
      return row;
    });
    return;
  }
  if (!Array.isArray(raw)) {
    useJsonFallback(field, raw, false);
    return;
  }
  if (!raw.length) {
    field.rows = [];
    return;
  }
  if (!raw.every((row) => row && typeof row === 'object' && !Array.isArray(row))) {
    useJsonFallback(field, raw, false);
    return;
  }
  const columns = field.columns ?? [];
  const copied = raw.map((r) => ({ ...(r as TableRow) }));
  if (collectionRowsFitSchema(copied, columns)) {
    field.rows = copied.map((row) => normalizeCollectionRow(row, columns));
  } else {
    const normalized = copied.map((row) => normalizeCollectionRow(row, columns));
    if (!collectionRowsFitSchema(normalized, columns)) {
      useJsonFallback(field, raw, false);
      return;
    }
    field.rows = normalized;
  }
  if (field.sortable) {
    field.rows.sort((a, b) => (Number(a.sortOrder) || 0) - (Number(b.sortOrder) || 0));
  }
}

function serializePropertiesTable(field: FieldDef): SerializeResult {
  const outKv: Record<string, unknown> = {};
  const labelKv = field.label;
  for (const kr of field.rows ?? []) {
    if (!kr || kr.key == null || kr.key === '') continue;
    const kv = kr.value;
    const inputType = kr._inputType || 'text';
    const propCol = {
      input: inputType,
      header: kr._displayLabel ?? String(kr.key),
    };
    if (inputType === 'number') {
      const typed = serializeColumnValue(propCol, kv, labelKv, true, 'for');
      if (!typed.ok) return typed;
      outKv[String(kr.key)] = typed.value;
      continue;
    }
    if (kv === '' || kv === null || kv === undefined) {
      if (inputType !== 'boolean') {
        return {
          ok: false,
          message: `Missing value for "${kr._displayLabel ?? kr.key}" (${labelKv})`,
        };
      }
    }
    const typed = serializeColumnValue(propCol, kv, labelKv, false, 'for');
    if (!typed.ok) return typed;
    outKv[String(kr.key)] = typed.value;
  }
  return { ok: true, value: outKv };
}

function serializeCollectionRow(
  field: FieldDef,
  row: TableRow,
  options: EditorDataOptions,
): SerializeResult {
  const obj: TableRow = {};
  const requireNumber = !hasNestedEditor(field);
  for (const col of field.columns ?? []) {
    const cell = serializeColumnValue(col, row[col.property], field.label, requireNumber);
    if (!cell.ok) return cell;
    obj[col.property] = cell.value;
  }
  if (field.hideKeyColumn) {
    const valLt = String(obj.value == null ? row.value : obj.value).trim();
    obj.value = valLt;
    obj.key = inferRowKey(options.rowKeyStrategy, valLt, row.key as string | undefined);
  }
  const nested = getNestedEditorConfig(field);
  if (nested) {
    const serialized = serializeNestedValue(field.label, nested, row[nested.property]);
    if (!serialized.ok) return serialized;
    obj[nested.property] = serialized.value;
  }
  if (field.sortable && row.sortOrder != null) {
    obj.sortOrder = Number(row.sortOrder);
  }
  if (field.softDelete && row.active === false) {
    obj.active = false;
  }
  return { ok: true, value: obj };
}

function serializeCollectionTable(
  field: FieldDef,
  options: EditorDataOptions,
): SerializeResult {
  let rows = stripPlaceholders(field.rows ?? []);

  if (field.sortable && !hasNestedEditor(field)) {
    rewriteSortOrder(field);
    rows = stripPlaceholders(field.rows ?? []);
  }

  const out: unknown[] = [];
  for (const row of rows) {
    if (!tableRowKeeps(field, row)) continue;
    if (field.softDelete && row.active === false && !hasNestedEditor(field)) {
      out.push({ ...row });
      continue;
    }
    const serialized = serializeCollectionRow(field, row, options);
    if (!serialized.ok) return serialized;
    out.push(serialized.value);
  }
  const minCount = field.minListCount ?? 0;
  if (minCount > 0 && out.length === 0) {
    return { ok: false, message: `${field.label} must have at least one row.` };
  }
  return { ok: true, value: out };
}

export function effectiveEditor(field: FieldDef): string {
  if (field._forceJsonEditor || field._useJsonFallback) return 'json';
  return field.editor;
}

/** Populate jsonText from serialized field state or stored raw value. */
export function syncFieldToJsonText(field: FieldDef, existingRaw?: unknown): void {
  if (field._useJsonFallback || field._forceJsonEditor) {
    if (field.jsonText == null || field.jsonText === '') {
      field.jsonText =
        existingRaw === undefined || existingRaw === null
          ? ''
          : JSON.stringify(existingRaw, null, 2);
    }
    return;
  }
  const r = serializeField(field);
  if (r.ok) {
    field.jsonText = JSON.stringify(r.value, null, 2);
  }
}

/** Toggle structured editor vs JSON for a single field (demo / admin JSON mode). */
export function setForceJsonEditor(
  field: FieldDef,
  enabled: boolean,
  rawFromStore?: unknown,
): SerializeResult | { ok: true } {
  if (enabled) {
    syncFieldToJsonText(field, rawFromStore);
    field._forceJsonEditor = true;
    return { ok: true };
  }
  if (!field._forceJsonEditor) {
    return { ok: true };
  }
  try {
    const value = JSON.parse(field.jsonText ?? '');
    field._forceJsonEditor = false;
    hydrateField(field, value);
    return { ok: true };
  } catch {
    return { ok: false, message: `Invalid JSON for: ${field.label}` };
  }
}

export function hydrateField(field: FieldDef, raw: unknown): void {
  delete field._useJsonFallback;
  delete field._forceJsonEditor;
  delete field.jsonText;
  delete field.lines;
  delete field.rows;
  delete field.hideInactive;

  if (field.editor === 'json') {
    field.jsonText = raw === undefined || raw === null ? '' : JSON.stringify(raw, null, 2);
    return;
  }

  if (field.editor === 'stringList') {
    if (raw === undefined || raw === null) {
      field.lines = '';
      return;
    }
    if (Array.isArray(raw) && raw.every((x) => typeof x === 'string')) {
      field.lines = raw.join('\n');
      return;
    }
    useJsonFallback(field, raw, false);
    return;
  }

  if (field.editor === 'table' && field.tableLayout === 'properties') {
    hydratePropertiesTable(field, raw);
    return;
  }

  if (field.editor === 'table' && field.tableLayout === 'collection') {
    hydrateCollectionTable(field, raw);
  }
}

export function serializeField(field: FieldDef, options: EditorDataOptions = {}): SerializeResult {
  if (field._forceJsonEditor || field._useJsonFallback || field.editor === 'json') {
    try {
      return { ok: true, value: JSON.parse(field.jsonText ?? '') };
    } catch {
      return { ok: false, message: `Invalid JSON for: ${field.label}` };
    }
  }

  if (field.editor === 'stringList') {
    const text = field.lines == null ? '' : String(field.lines);
    const arr = text
      .split('\n')
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
    const listMin = field.minListCount ?? 0;
    if (listMin > 0 && arr.length === 0) {
      return { ok: false, message: `${field.label} must have at least one entry.` };
    }
    return { ok: true, value: arr };
  }

  if (field.editor === 'table' && field.tableLayout === 'properties') {
    return serializePropertiesTable(field);
  }

  if (field.editor === 'table' && field.tableLayout === 'collection') {
    return serializeCollectionTable(field, options);
  }

  return { ok: false, message: `Unknown editor for: ${field.label}` };
}

export function rewriteSortOrder(field: FieldDef): void {
  if (!field.sortable || !Array.isArray(field.rows)) return;
  let i = 0;
  for (const row of field.rows) {
    if (!isPlaceholderRow(row)) {
      row.sortOrder = i;
      i += 1;
    }
  }
}

export function addTableRow(field: FieldDef): void {
  if (!field.columns || field.allowAddRow === false) return;
  if (!Array.isArray(field.rows)) field.rows = [];
  field.rows.push(emptyTableRow(field));
}

export function removeTableRow(field: FieldDef, index: number): void {
  if (!Array.isArray(field.rows)) return;
  const row = field.rows[index];
  if (!row) return;
  if (field.softDelete && !isPlaceholderRow(row)) {
    // Empty/new rows: drop entirely; rows with content: soft-delete (hidden when hideInactive)
    if (!tableRowKeeps(field, row)) {
      field.rows.splice(index, 1);
      return;
    }
    row.active = false;
    return;
  }
  field.rows.splice(index, 1);
}
