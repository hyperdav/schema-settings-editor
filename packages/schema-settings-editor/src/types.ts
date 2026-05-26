export type ColumnInput =
  | 'text'
  | 'number'
  | 'boolean'
  | 'color'
  | 'date'
  | 'time'
  | 'datetime';

export interface SettingsColumnSchema {
  property: string;
  header: string;
  input: ColumnInput;
}

export interface SettingsPropertySchema {
  key: string;
  header: string;
  input: ColumnInput;
}

export interface SettingsKeyEditorSchema {
  editor: 'stringList' | 'table' | 'json' | string;
  tableLayout?: 'collection' | 'properties';
  columns?: SettingsColumnSchema[];
  properties?: SettingsPropertySchema[];
  sortable?: boolean;
  softDelete?: boolean;
  hideKeyColumn?: boolean;
  /** @deprecated Prefer nestedProperty + nestedEditor ({ editor: 'stringList' }). */
  nestedStringListProperty?: string;
  /** Row property edited in the sub-dialog (one level only). */
  nestedProperty?: string;
  /** Editor schema for nestedProperty (must not define further nesting). */
  nestedEditor?: SettingsKeyEditorSchema;
  allowAddRow?: boolean;
  minListCount?: number;
}

export type SettingsEditorSchema = Record<string, SettingsKeyEditorSchema>;

export interface SettingsConstraints {
  optionalListKeys?: string[];
}

export interface SettingsGetResponse {
  settings: Record<string, unknown>;
  editorSchema: SettingsEditorSchema;
  constraints: SettingsConstraints;
}

export type RowKeyStrategy = 'slugFromValue' | 'none';

export interface EditorDataOptions {
  rowKeyStrategy?: RowKeyStrategy;
}

export interface FieldDef extends SettingsKeyEditorSchema {
  key: string;
  label: string;
  note?: string;
  columnHeaders?: Record<string, string>;
  minListCount: number;
  allowHardDelete?: boolean;
  _useJsonFallback?: boolean;
  _forceJsonEditor?: boolean;
  jsonText?: string;
  lines?: string;
  rows?: TableRow[];
  hideInactive?: boolean;
}

export type TableRow = Record<string, unknown> & {
  key?: string;
  value?: unknown;
  _isPlaceholder?: boolean;
  _displayLabel?: string;
  _inputType?: ColumnInput;
  active?: boolean;
  sortOrder?: number;
};

export type SerializeResult =
  | { ok: true; value: unknown }
  | { ok: false; message: string };
