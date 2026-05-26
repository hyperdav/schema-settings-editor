import { applyCollectionFlags } from './field-def.js';
import { columnValueHasContent } from './temporal-input.js';
import type { FieldDef, SettingsKeyEditorSchema, TableRow } from './types.js';

export type NestedEditorConfig = {
  property: string;
  schema: SettingsKeyEditorSchema;
};

/** Schema for nested sub-editors — no further nesting. */
export function stripNestedSchema(
  schema: SettingsKeyEditorSchema,
): SettingsKeyEditorSchema {
  const copy = { ...schema };
  delete (copy as FieldDef).nestedProperty;
  delete (copy as FieldDef).nestedEditor;
  delete (copy as FieldDef).nestedStringListProperty;
  return copy;
}

export function getNestedEditorConfig(field: FieldDef): NestedEditorConfig | null {
  if (field.nestedProperty && field.nestedEditor) {
    return {
      property: field.nestedProperty,
      schema: stripNestedSchema(field.nestedEditor),
    };
  }
  if (field.nestedStringListProperty) {
    return {
      property: field.nestedStringListProperty,
      schema: { editor: 'stringList', minListCount: 0 },
    };
  }
  return null;
}

export function hasNestedEditor(field: FieldDef): boolean {
  return getNestedEditorConfig(field) != null;
}

export function buildNestedFieldDef(
  parentLabel: string,
  nestedProp: string,
  nestedSchema: SettingsKeyEditorSchema,
): FieldDef {
  const def: FieldDef = {
    key: `__nested_${nestedProp}`,
    label: parentLabel,
    ...stripNestedSchema(nestedSchema),
    minListCount: nestedSchema.minListCount ?? 0,
  };
  applyCollectionFlags(def);
  return def;
}

export function defaultNestedRaw(schema: SettingsKeyEditorSchema): unknown {
  if (schema.editor === 'stringList') return [];
  if (schema.editor === 'table' && schema.tableLayout === 'properties') return {};
  if (schema.editor === 'table' && schema.tableLayout === 'collection') return [];
  return null;
}

function normalizeNestedStringList(row: TableRow, nestedProp: string): void {
  if (!nestedProp || !row) return;
  if (!Array.isArray(row[nestedProp])) {
    row[nestedProp] = [];
    return;
  }
  row[nestedProp] = (row[nestedProp] as unknown[]).map((x) =>
    typeof x === 'string' ? x : String(x),
  );
}

export function nestedValueHasContent(
  value: unknown,
  schema: SettingsKeyEditorSchema,
): boolean {
  if (value === undefined || value === null) return false;
  if (schema.editor === 'stringList') {
    return (
      Array.isArray(value) &&
      value.some((x) => x != null && String(x).trim() !== '')
    );
  }
  if (schema.editor === 'table' && schema.tableLayout === 'properties') {
    if (typeof value !== 'object' || Array.isArray(value)) return false;
    return Object.values(value as Record<string, unknown>).some(
      (v) => v !== '' && v !== null && v !== undefined,
    );
  }
  if (schema.editor === 'table' && schema.tableLayout === 'collection') {
    if (!Array.isArray(value) || !value.length) return false;
    const columns = schema.columns ?? [];
    return value.some((item) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) return false;
      const row = item as TableRow;
      if (schema.softDelete && row.active === false) return true;
      return columns.some((col) => columnValueHasContent(col.input, row[col.property]));
    });
  }
  return false;
}

export function nestedItemCount(
  value: unknown,
  schema: SettingsKeyEditorSchema,
): number {
  if (schema.editor === 'stringList') {
    if (!Array.isArray(value)) return 0;
    return value.filter((x) => x != null && String(x).trim() !== '').length;
  }
  if (schema.editor === 'table' && schema.tableLayout === 'collection') {
    if (!Array.isArray(value)) return 0;
    return value.length;
  }
  if (schema.editor === 'table' && schema.tableLayout === 'properties') {
    return nestedValueHasContent(value, schema) ? 1 : 0;
  }
  return 0;
}

export function nestedColumnLabel(
  property: string,
  schema: SettingsKeyEditorSchema,
): string {
  if (schema.editor === 'stringList') {
    if (property === 'binRacks') return 'Bin / racks';
    return property
      .replace(/([A-Z])/g, ' $1')
      .replace(/^./, (s) => s.toUpperCase())
      .trim();
  }
  if (schema.editor === 'table' && schema.tableLayout === 'properties') {
    return 'Details';
  }
  if (schema.editor === 'table' && schema.tableLayout === 'collection') {
    return 'Items';
  }
  return property;
}

export function readNestedValue(row: TableRow, config: NestedEditorConfig): unknown {
  const raw = row[config.property];
  if (config.schema.editor === 'stringList') {
    normalizeNestedStringList(row, config.property);
    return row[config.property];
  }
  return raw ?? defaultNestedRaw(config.schema);
}

export function writeNestedValue(
  row: TableRow,
  config: NestedEditorConfig,
  value: unknown,
): void {
  row[config.property] = value as TableRow[string];
}
