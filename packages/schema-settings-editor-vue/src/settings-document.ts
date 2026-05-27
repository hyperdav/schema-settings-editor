import type { InjectionKey, Ref } from 'vue';
import type { FieldDef } from '@hyperdav/schema-settings-editor';
import type { SettingsEditorMessage } from './settings-editor-messages';

export interface SettingsDocument {
  loading: Ref<boolean>;
  saving: Ref<boolean>;
  fields: Ref<FieldDef[]>;
  rawSettings: Ref<Record<string, unknown>>;
  fieldFor: (key: string) => FieldDef | undefined;
  load: () => Promise<void>;
  /** Serialize one key, merge into full document, PUT. Returns false on validation/API error. */
  saveSetting: (key: string) => Promise<boolean>;
  /** Serialize all keys and PUT (legacy save-all). */
  saveAll: () => Promise<boolean>;
  isDirty: (key: string) => boolean;
  /** Reset dirty baseline for a key from current field state (after host discard). */
  clearDirty: (key: string) => void;
  /** Re-hydrate a key from last persisted `rawSettings` (host confirmed leave without save). */
  discardSetting: (key: string) => void;
  rowKeyStrategyFor: (field: FieldDef) => 'slugFromValue' | 'none';
  postMessage: (
    kind: SettingsEditorMessage['kind'],
    text: string,
    source?: SettingsEditorMessage['source'],
  ) => SettingsEditorMessage;
  /** Subscribe to messages (e.g. editor banners). Returns unsubscribe. */
  onMessage: (handler: (message: SettingsEditorMessage) => void) => () => void;
}

export const settingsDocumentKey: InjectionKey<SettingsDocument> = Symbol('settingsDocument');
