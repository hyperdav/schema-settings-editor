import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { buildFieldDefs } from './field-def.js';
import {
  addTableRow,
  applyNestedStringListLines,
  getNestedEditorConfig,
  hydrateField,
  nestedStringListToLines,
  removeTableRow,
  rewriteSortOrder,
  serializeField,
  serializeNestedValue,
} from './editor-data.js';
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

  it('hydrates and serializes qualityOptions collection', () => {
    const f = loadFixture<{
      key: string;
      raw: { name: string; percentOff: number; sortOrder: number }[];
      editorSchema: SettingsEditorSchema[string];
      constraints: { optionalListKeys: string[] };
    }>('collection-qualityOptions.json');

    const field = fieldFromFixture(f);
    expect(field.rows?.length).toBe(2);
    expect(field.rows?.[0].name).toBe('Like New');

    const result = serializeField(field);
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.value).toEqual(f.raw);
    }
  });

  it('rewriteSortOrder updates sortOrder after row reorder', () => {
    const field = fieldFromFixture({
      key: 'qualityOptions',
      editorSchema: {
        editor: 'table',
        tableLayout: 'collection',
        sortable: true,
        columns: [
          { property: 'name', header: 'Name', input: 'text' },
          { property: 'percentOff', header: '% Off', input: 'number' },
        ],
      },
      constraints: { optionalListKeys: [] },
      raw: [
        { name: 'A', percentOff: 1, sortOrder: 0 },
        { name: 'B', percentOff: 2, sortOrder: 1 },
      ],
    });
    const rows = field.rows!;
    rows.push(rows.shift()!);
    rewriteSortOrder(field);
    expect(rows[0].sortOrder).toBe(0);
    expect(rows[1].sortOrder).toBe(1);
    expect(rows[0].name).toBe('B');
  });

  it('nested string list dialog helpers round-trip binRacks', () => {
    const row: Record<string, unknown> = { value: 'Warehouse A', binRacks: ['A1', 'A2'] };
    expect(nestedStringListToLines(row, 'binRacks')).toBe('A1\nA2');
    applyNestedStringListLines(row, 'binRacks', 'R1\n\nR2\n');
    expect(row.binRacks).toEqual(['R1', 'R2']);
  });

  it('serializes properties uiSettings', () => {
    const f = loadFixture<{
      key: string;
      raw: Record<string, unknown>;
      editorSchema: SettingsEditorSchema[string];
      constraints: { optionalListKeys: string[] };
      serialized: Record<string, unknown>;
    }>('properties-uiSettings.json');

    const field = fieldFromFixture(f);
    field.rows![0].value = true;
    const result = serializeField(field);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value).toEqual(f.serialized);
  });

  it('hydrates and serializes optional stringList tags', () => {
    const f = loadFixture<{
      key: string;
      raw: string[];
      editorSchema: SettingsEditorSchema[string];
      constraints: { optionalListKeys: string[] };
      serialized: string[];
      linesAfterHydrate: string;
    }>('stringList-tags.json');

    const field = fieldFromFixture(f);
    expect(field.lines).toBe(f.linesAfterHydrate);
    field.lines = `${f.linesAfterHydrate}\nnew`;
    const result = serializeField(field);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value).toEqual(f.serialized);
  });

  it('serializes sourceFilters collection fixture', () => {
    const f = loadFixture<{
      key: string;
      raw: { filter: string; active: boolean }[];
      editorSchema: SettingsEditorSchema[string];
      constraints: { optionalListKeys: string[] };
      serialized: { filter: string; active: boolean }[];
    }>('collection-sourceFilters.json');

    const field = fieldFromFixture(f);
    const result = serializeField(field);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value).toEqual(f.serialized);
  });

  it('serializes consignors collection with color and percent', () => {
    const f = loadFixture<{
      key: string;
      raw: Record<string, unknown>[];
      editorSchema: SettingsEditorSchema[string];
      constraints: { optionalListKeys: string[] };
      serialized: Record<string, unknown>[];
      mutate: { rowIndex: number; color: string; salesPercent: number };
    }>('collection-consignors.json');

    const field = fieldFromFixture(f);
    const row = field.rows![f.mutate.rowIndex];
    row.color = f.mutate.color;
    row.salesPercent = f.mutate.salesPercent;
    const result = serializeField(field);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value).toEqual(f.serialized);
  });

  it('applies navMeta note and columnHeaders in buildFieldDefs', () => {
    const schema: SettingsEditorSchema = {
      consignors: {
        editor: 'table',
        tableLayout: 'collection',
        columns: [
          { property: 'name', header: 'Name', input: 'text' },
          { property: 'color', header: 'Color', input: 'color' },
        ],
      },
    };
    const [def] = buildFieldDefs(
      schema,
      { optionalListKeys: [] },
      ['consignors'],
      { consignors: 'Consignors' },
      {
        consignors: {
          note: 'Help text',
          columnHeaders: { color: 'Label color' },
        },
      },
    );
    expect(def.note).toBe('Help text');
    expect(def.columnHeaders?.color).toBe('Label color');
  });

  it('resolves nestedStringListProperty as stringList nested editor', () => {
    const field = fieldFromFixture({
      key: 'locations',
      raw: [],
      constraints: { optionalListKeys: [] },
      editorSchema: {
        editor: 'table',
        tableLayout: 'collection',
        nestedStringListProperty: 'binRacks',
        columns: [{ property: 'value', header: 'Location', input: 'text' }],
      },
    });
    const cfg = getNestedEditorConfig(field);
    expect(cfg?.property).toBe('binRacks');
    expect(cfg?.schema.editor).toBe('stringList');
  });

  it('serializes nested collection feeTiers on a parent row', () => {
    const f = loadFixture<{
      parentEditorSchema: SettingsEditorSchema[string];
      row: Record<string, unknown>;
      mutate: { feeTiers: Record<string, unknown>[] };
      serializedFeeTiers: Record<string, unknown>[];
    }>('nested-collection-feeTiers.json');

    const field = fieldFromFixture({
      key: 'consignors',
      raw: [f.row],
      constraints: { optionalListKeys: [] },
      editorSchema: f.parentEditorSchema,
    });
    const cfg = getNestedEditorConfig(field);
    expect(cfg).toBeTruthy();
    const row = field.rows![0];
    row.feeTiers = f.mutate.feeTiers;

    const result = serializeField(field);
    expect(result.ok).toBe(true);
    if (result.ok) {
      const out = result.value as { feeTiers: unknown[] }[];
      expect(out[0].feeTiers).toEqual(f.serializedFeeTiers);
    }

    const nestedOnly = serializeNestedValue('Consignors', cfg!, f.mutate.feeTiers);
    expect(nestedOnly.ok).toBe(true);
    if (nestedOnly.ok) expect(nestedOnly.value).toEqual(f.serializedFeeTiers);
  });

  it('serializes scheduleSlots with date, time, and datetime columns', () => {
    const f = loadFixture<{
      key: string;
      raw: Record<string, unknown>[];
      editorSchema: SettingsEditorSchema[string];
      constraints: { optionalListKeys: string[] };
      serialized: Record<string, unknown>[];
      mutate: {
        rowIndex: number;
        eventDate: string;
        startTime: string;
        startsAt: string;
      };
    }>('collection-scheduleSlots.json');

    const field = fieldFromFixture(f);
    const row = field.rows![f.mutate.rowIndex];
    row.eventDate = f.mutate.eventDate;
    row.startTime = f.mutate.startTime;
    row.startsAt = f.mutate.startsAt;

    const result = serializeField(field);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.value).toEqual(f.serialized);
  });

  it('rejects invalid date values', () => {
    const field = fieldFromFixture({
      key: 'scheduleSlots',
      raw: [{ title: 'X', eventDate: 'bad', startTime: '', startsAt: '' }],
      constraints: { optionalListKeys: [] },
      editorSchema: {
        editor: 'table',
        tableLayout: 'collection',
        columns: [{ property: 'eventDate', header: 'Date', input: 'date' }],
      },
    });
    const result = serializeField(field);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.message).toContain('Invalid date');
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
