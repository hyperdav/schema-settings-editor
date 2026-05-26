export type SettingsEditorMessageKind = 'success' | 'error';

export type SettingsEditorMessageSource = 'load' | 'save' | 'serialize' | 'jsonToggle';

/** Emitted when the editor posts feedback (save, load, validation, etc.). */
export interface SettingsEditorMessage {
  id: string;
  kind: SettingsEditorMessageKind;
  text: string;
  source?: SettingsEditorMessageSource;
}
