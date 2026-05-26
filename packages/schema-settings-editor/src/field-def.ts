import type {
  FieldDef,
  SettingsConstraints,
  SettingsEditorSchema,
  SettingsKeyEditorSchema,
} from './types.js';

export function minListCountForKey(
  key: string,
  schemaEntry: SettingsKeyEditorSchema | undefined,
  constraints: SettingsConstraints | undefined,
): number {
  if (schemaEntry?.minListCount != null) return schemaEntry.minListCount;
  if (constraints?.optionalListKeys?.includes(key)) return 0;
  return 1;
}

export function applyCollectionFlags(def: FieldDef): void {
  if (def.tableLayout === 'collection') {
    def.allowHardDelete = !def.softDelete;
    if (def.allowAddRow == null) def.allowAddRow = true;
  }
  if (def.tableLayout === 'properties') {
    def.allowAddRow = false;
    def.allowHardDelete = false;
  }
}

export function buildFieldDefs(
  editorSchema: SettingsEditorSchema,
  constraints: SettingsConstraints | undefined,
  keys: string[],
  labels: Record<string, string> = {},
  navMeta: Record<string, { note?: string; columnHeaders?: Record<string, string> }> = {},
): FieldDef[] {
  return keys.map((key) => {
    const entry = editorSchema[key];
    const meta = navMeta[key];

    if (!entry) {
      const def: FieldDef = {
        key,
        label: labels[key] ?? key,
        editor: 'json',
        minListCount: 0,
      };
      if (meta?.note) def.note = meta.note;
      return def;
    }

    const def: FieldDef = {
      key,
      label: labels[key] ?? key,
      ...entry,
      minListCount: minListCountForKey(key, entry, constraints),
    };

    applyCollectionFlags(def);
    if (meta?.note) def.note = meta.note;
    if (meta?.columnHeaders) def.columnHeaders = meta.columnHeaders;
    return def;
  });
}
