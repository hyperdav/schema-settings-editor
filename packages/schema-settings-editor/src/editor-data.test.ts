import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { buildFieldDefs } from './field-def.js';
import { addTableRow, hydrateField, removeTableRow, serializeField } from './editor-data.js';
import type { FieldDef, SettingsEditorSchema } from './types.js';

const fixturesDir = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../../../fixtures',
);

function loadFixture<T>(name: string): T {
  return JSON.parse(readFileSync(path.join(fixturesDir, name), 'utf8')) as T;
}

function fieldFromFixture(fixture: {
  key: string;
  editorSchema: SettingsEditorSchema[string];
  constraints: { optionalListKeys: string[] };
  raw: unknown;
}): FieldDef {
  const schema: SettingsEditorSchema = { [fixture.key]: fixture.editorSchema };
  const [def] = buildFieldDefs(schema, fixture.constraints, [fixture.key], {
    [fixture.key]: fixture.key,
  });
  hydrateField(def, fixture.raw);
  return def;
}

describe('editor-data fixtures', () => {
  it('hydrates and serializes stringList', () => {
    const f = loadFixture<{
      key: string;
      raw: string[];
      editorSchema: SettingsEditorSchema[string];
      constraints: { optionalListKeys: string[] };
      serialized: string[];
      linesAfterHydrate: string;
    }>('stringList-shippingBoxSizes.json');

    const field = fieldFromFixture(f);
    expect(field.lines).toBe(f.linesAfterHydrate);
    const result = serializeField(field);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value).toEqual(f.serialized);
  });

  it('hydrates collection qualityOptions', () => {
    const f = loadFixture<{
      key: string;
      raw: { name: string; percentOff: number; sortOrder: number }[];
      editorSchema: SettingsEditorSchema[string];
      constraints: { optionalListKeys: string[] };
    }>('collection-qualityOptions.json');

    const field = fieldFromFixture(f);
    expect(field.rows?.length).toBe(2);
    const result = serializeField(field);
    expect(result.ok).toBe(true);
  });

  it('serializes properties table from row.value', () => {
    const f = loadFixture<{
      key: string;
      raw: Record<string, number>;
      editorSchema: SettingsEditorSchema[string];
      constraints: { optionalListKeys: string[] };
    }>('properties-platformBaselinesPercent.json');

    const field = fieldFromFixture(f);
    const ebay = field.rows?.find((r) => r.key === 'Ebay');
    expect(ebay).toBeDefined();
    if (ebay) ebay.value = 42;

    const result = serializeField(field);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect((result.value as Record<string, number>).Ebay).toBe(42);
      expect((result.value as Record<string, number>).Wholesale).toBe(80);
    }
  });

  it('new soft-delete row defaults active true so it is visible', () => {
    const field = fieldFromFixture({
      key: 'sourceFilters',
      raw: [],
      constraints: { optionalListKeys: [] },
      editorSchema: {
        editor: 'table',
        tableLayout: 'collection',
        softDelete: true,
        columns: [
          { property: 'filter', header: 'Filter', input: 'text' },
          { property: 'active', header: 'Active', input: 'boolean' },
        ],
      },
    });
    addTableRow(field);
    expect(field.rows).toHaveLength(1);
    expect(field.rows![0].active).toBe(true);
  });

  it('rejects non-numeric property values with a clear message', () => {
    const field = fieldFromFixture({
      key: 'platformPercent',
      raw: { retail: 100, wholesale: 80 },
      constraints: { optionalListKeys: [] },
      editorSchema: {
        editor: 'table',
        tableLayout: 'properties',
        properties: [
          { key: 'retail', header: 'Retail', input: 'number' },
          { key: 'wholesale', header: 'Wholesale', input: 'number' },
        ],
      },
    });
    const wholesale = field.rows?.find((r) => r.key === 'wholesale');
    if (wholesale) wholesale.value = 'abc';
    const result = serializeField(field);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toContain('Invalid number');
  });

  it('soft-deletes collection row with content', () => {
    const field = fieldFromFixture({
      key: 'sourceFilters',
      raw: [{ filter: 'keep', active: true }],
      constraints: { optionalListKeys: [] },
      editorSchema: {
        editor: 'table',
        tableLayout: 'collection',
        softDelete: true,
        columns: [
          { property: 'filter', header: 'Filter', input: 'text' },
          { property: 'active', header: 'Active', input: 'boolean' },
        ],
      },
    });
    field.rows!.push({ filter: 'gone', active: true });
    removeTableRow(field, 1);
    expect(field.rows![1].active).toBe(false);
    const result = serializeField(field);
    expect(result.ok).toBe(true);
    if (result.ok) {
      const arr = result.value as { filter: string; active?: boolean }[];
      expect(arr.some((r) => r.filter === 'gone' && r.active === false)).toBe(true);
    }
  });

  it('serializes locations with slugFromValue key strategy', () => {
    const f = loadFixture<{
      key: string;
      editorSchema: SettingsEditorSchema[string];
      constraints: { optionalListKeys: string[] };
      serializeInput: { rows: Record<string, unknown>[] };
      serializeExpected: Record<string, unknown>[];
      rowKeyStrategy: 'slugFromValue';
    }>('collection-locations.json');

    const field = fieldFromFixture({
      key: f.key,
      editorSchema: f.editorSchema,
      constraints: f.constraints,
      raw: [],
    });
    field.rows = f.serializeInput.rows as FieldDef['rows'];

    const result = serializeField(field, { rowKeyStrategy: f.rowKeyStrategy });
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value).toEqual(f.serializeExpected);
  });
});
