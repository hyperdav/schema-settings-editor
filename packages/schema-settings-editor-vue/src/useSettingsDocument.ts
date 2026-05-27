import { ref, watch, type MaybeRefOrGetter, toValue } from 'vue';
import {
  buildFieldDefs,
  hydrateField,
  serializeField,
  type FieldDef,
  type SettingsGetResponse,
} from '@hyperdav/schema-settings-editor';
import type {
  SettingsEditorMessage,
  SettingsEditorMessageKind,
  SettingsEditorMessageSource,
} from './settings-editor-messages';
import type { SettingsDocument } from './settings-document';

export interface UseSettingsDocumentOptions {
  keys: MaybeRefOrGetter<string[]>;
  labels?: MaybeRefOrGetter<Record<string, string>>;
  notes?: MaybeRefOrGetter<Record<string, string>>;
  columnHeaders?: MaybeRefOrGetter<Record<string, Record<string, string>>>;
  fetchSettings: () => Promise<SettingsGetResponse>;
  saveSettings: (settings: Record<string, unknown>) => Promise<void>;
  rowKeyStrategy?: MaybeRefOrGetter<'slugFromValue' | 'none'>;
  rowKeyStrategies?: MaybeRefOrGetter<Record<string, 'slugFromValue' | 'none'>>;
  onMessage?: (message: SettingsEditorMessage) => void;
}

function snapshotValue(value: unknown): string {
  return JSON.stringify(value);
}

function navMetaFromOptions(
  keys: string[],
  notes?: Record<string, string>,
  columnHeaders?: Record<string, Record<string, string>>,
): Record<string, { note?: string; columnHeaders?: Record<string, string> }> {
  const meta: Record<string, { note?: string; columnHeaders?: Record<string, string> }> = {};
  for (const key of keys) {
    const note = notes?.[key];
    const headers = columnHeaders?.[key];
    if (note || headers) {
      meta[key] = { ...(note ? { note } : {}), ...(headers ? { columnHeaders: headers } : {}) };
    }
  }
  return meta;
}

let nextMessageId = 0;

function createMessageId(): string {
  nextMessageId += 1;
  return `sse-msg-${nextMessageId}`;
}

export function useSettingsDocument(options: UseSettingsDocumentOptions): SettingsDocument {
  const loading = ref(true);
  const saving = ref(false);
  const fields = ref<FieldDef[]>([]);
  const rawSettings = ref<Record<string, unknown>>({});
  const savedSnapshots = ref<Record<string, string>>({});
  const messageHandlers = new Set<(message: SettingsEditorMessage) => void>();

  function rowKeyStrategyFor(field: FieldDef): 'slugFromValue' | 'none' {
    const strategies = toValue(options.rowKeyStrategies);
    const defaultStrategy = toValue(options.rowKeyStrategy) ?? 'none';
    return strategies?.[field.key] ?? defaultStrategy;
  }

  function fieldFor(key: string): FieldDef | undefined {
    return fields.value.find((f) => f.key === key);
  }

  function postMessage(
    kind: SettingsEditorMessageKind,
    text: string,
    source?: SettingsEditorMessageSource,
  ): SettingsEditorMessage {
    const message: SettingsEditorMessage = {
      id: createMessageId(),
      kind,
      text,
      ...(source ? { source } : {}),
    };
    options.onMessage?.(message);
    for (const handler of messageHandlers) {
      handler(message);
    }
    return message;
  }

  function onMessage(handler: (message: SettingsEditorMessage) => void): () => void {
    messageHandlers.add(handler);
    return () => {
      messageHandlers.delete(handler);
    };
  }

  function serializeFieldValue(field: FieldDef): { ok: true; value: unknown } | { ok: false } {
    const result = serializeField(field, { rowKeyStrategy: rowKeyStrategyFor(field) });
    if (!result.ok) return { ok: false };
    return { ok: true, value: result.value };
  }

  function updateSnapshot(key: string, field: FieldDef) {
    const result = serializeFieldValue(field);
    if (result.ok) {
      savedSnapshots.value = {
        ...savedSnapshots.value,
        [key]: snapshotValue(result.value),
      };
    }
  }

  function isDirty(key: string): boolean {
    const field = fieldFor(key);
    const snapshot = savedSnapshots.value[key];
    if (!field || snapshot === undefined) return false;
    const result = serializeFieldValue(field);
    if (!result.ok) return true;
    return snapshotValue(result.value) !== snapshot;
  }

  function clearDirty(key: string) {
    const field = fieldFor(key);
    if (field) updateSnapshot(key, field);
  }

  function discardSetting(key: string) {
    const field = fieldFor(key);
    if (!field) return;
    hydrateField(field, rawSettings.value[key]);
    updateSnapshot(key, field);
  }

  async function load() {
    loading.value = true;
    const keys = toValue(options.keys);
    const labels = toValue(options.labels) ?? {};
    const notes = toValue(options.notes);
    const columnHeaders = toValue(options.columnHeaders);
    try {
      const resp = await options.fetchSettings();
      rawSettings.value = resp.settings;
      fields.value = buildFieldDefs(
        resp.editorSchema,
        resp.constraints,
        keys,
        labels,
        navMetaFromOptions(keys, notes, columnHeaders),
      );
      const snapshots: Record<string, string> = {};
      for (const f of fields.value) {
        hydrateField(f, resp.settings[f.key]);
        const result = serializeFieldValue(f);
        if (result.ok) {
          snapshots[f.key] = snapshotValue(result.value);
        }
      }
      savedSnapshots.value = snapshots;
    } catch (e) {
      postMessage(
        'error',
        e instanceof Error ? e.message : 'Failed to load settings',
        'load',
      );
    } finally {
      loading.value = false;
    }
  }

  async function persistSettings(out: Record<string, unknown>): Promise<boolean> {
    try {
      await options.saveSettings(out);
      rawSettings.value = out;
      return true;
    } catch (e) {
      postMessage('error', e instanceof Error ? e.message : 'Save failed', 'save');
      return false;
    }
  }

  async function saveSetting(key: string): Promise<boolean> {
    const field = fieldFor(key);
    if (!field) return false;

    saving.value = true;
    const out: Record<string, unknown> = { ...rawSettings.value };
    const result = serializeField(field, { rowKeyStrategy: rowKeyStrategyFor(field) });
    if (!result.ok) {
      postMessage('error', result.message, 'serialize');
      saving.value = false;
      return false;
    }
    out[key] = result.value;

    const ok = await persistSettings(out);
    if (ok) {
      updateSnapshot(key, field);
      postMessage('success', 'Saved', 'save');
    }
    saving.value = false;
    return ok;
  }

  async function saveAll(): Promise<boolean> {
    saving.value = true;
    const out: Record<string, unknown> = { ...rawSettings.value };
    for (const f of fields.value) {
      const result = serializeField(f, { rowKeyStrategy: rowKeyStrategyFor(f) });
      if (!result.ok) {
        postMessage('error', result.message, 'serialize');
        saving.value = false;
        return false;
      }
      out[f.key] = result.value;
    }

    const ok = await persistSettings(out);
    if (ok) {
      for (const f of fields.value) {
        updateSnapshot(f.key, f);
      }
      postMessage('success', 'Saved', 'save');
    }
    saving.value = false;
    return ok;
  }

  watch(
    () => toValue(options.keys),
    () => {
      void load();
    },
    { immediate: true },
  );

  return {
    loading,
    saving,
    fields,
    rawSettings,
    fieldFor,
    load,
    saveSetting,
    saveAll,
    isDirty,
    clearDirty,
    discardSetting,
    rowKeyStrategyFor,
    postMessage,
    onMessage,
  };
}
