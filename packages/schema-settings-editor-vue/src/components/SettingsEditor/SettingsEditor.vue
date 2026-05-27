<script setup lang="ts">
import { computed, inject, onBeforeUnmount, ref, watch } from 'vue';
import {
  addTableRow,
  effectiveEditor,
  removeTableRow,
  setForceJsonEditor,
} from '@hyperdav/schema-settings-editor';
import type { SettingsEditorMessage } from '../../settings-editor-messages';
import { settingsDocumentKey, type SettingsDocument } from '../../settings-document';
import FieldEditorBody from '../FieldEditorBody/FieldEditorBody.vue';
import StatusBanner from '../StatusBanner/StatusBanner.vue';

const props = withDefaults(
  defineProps<{
    settingKey: string;
    /** Shared document state; defaults to `provide(settingsDocumentKey)` from parent */
    settingsDocument?: SettingsDocument;
    panelWidth?: string;
    editorHeight?: string;
    fixedPanel?: boolean;
    useDefaultTheme?: boolean;
    showBanners?: boolean;
  }>(),
  {
    useDefaultTheme: true,
    showBanners: true,
  },
);

const emit = defineEmits<{
  message: [message: SettingsEditorMessage];
  'dirty-change': [key: string, dirty: boolean];
}>();

const doc = (() => {
  const resolved = props.settingsDocument ?? inject(settingsDocumentKey);
  if (!resolved) {
    throw new Error(
      'SettingsEditor requires settingsDocument prop or provide(settingsDocumentKey) from a parent',
    );
  }
  return resolved;
})();

const fixedPanel = computed(() => props.fixedPanel ?? !!props.editorHeight);

const editorStyle = computed(() => {
  const style: Record<string, string> = {};
  if (props.panelWidth) style['--sse-panel-width'] = props.panelWidth;
  if (props.editorHeight) style['--sse-editor-height'] = props.editorHeight;
  return style;
});

const bannerMessage = ref<SettingsEditorMessage | null>(null);

function onDocumentMessage(message: SettingsEditorMessage) {
  emit('message', message);
  if (props.showBanners) {
    bannerMessage.value = message;
  }
}

const unsubscribeMessages = doc.onMessage(onDocumentMessage);

onBeforeUnmount(() => {
  unsubscribeMessages();
});

function clearBanner() {
  bannerMessage.value = null;
}

const loading = computed(() => doc.loading.value);
const saving = computed(() => doc.saving.value);

const activeField = computed(() => doc.fieldFor(props.settingKey));

const useJson = computed(() => {
  const f = activeField.value;
  return f ? effectiveEditor(f) === 'json' : false;
});

const jsonFallback = computed(() => !!activeField.value?._useJsonFallback);

const forceJsonEditor = computed(() => !!activeField.value?._forceJsonEditor);

const schemaMissingJson = computed(() => {
  const f = activeField.value;
  return !!f && f.editor === 'json' && !jsonFallback.value && !forceJsonEditor.value;
});

function onJsonViewToggle(enabled: boolean) {
  const f = activeField.value;
  if (!f || jsonFallback.value) return;
  const result = setForceJsonEditor(f, enabled, doc.rawSettings.value[f.key]);
  if (!result.ok) {
    doc.postMessage('error', result.message, 'jsonToggle');
    return;
  }
  clearBanner();
}

const showHideInactive = computed(() => {
  const f = activeField.value;
  return !!f?.softDelete && f.editor === 'table' && !useJson.value;
});

const inactiveCount = computed(() => {
  const rows = activeField.value?.rows ?? [];
  return rows.filter((r) => r.active === false).length;
});

const hideInactive = computed({
  get: () => activeField.value?.hideInactive !== false,
  set: (v: boolean) => {
    const f = activeField.value;
    if (f) f.hideInactive = v;
  },
});

function onAddRow() {
  const f = activeField.value;
  if (f) addTableRow(f);
}

function onRemoveRow(index: number) {
  const f = activeField.value;
  if (f) removeTableRow(f, index);
}

async function save() {
  clearBanner();
  const ok = await doc.saveSetting(props.settingKey);
  if (ok) emitDirtyState();
}

function emitDirtyState() {
  emit('dirty-change', props.settingKey, doc.isDirty(props.settingKey));
}

watch(
  () => props.settingKey,
  () => {
    clearBanner();
    emitDirtyState();
  },
);

watch(
  () => activeField.value,
  () => {
    emitDirtyState();
  },
  { deep: true },
);
</script>

<template>
  <div
    class="sse-settings-editor"
    :class="{
      'sse--no-theme': !useDefaultTheme,
      'sse-settings-editor--fixed': fixedPanel,
    }"
    :style="editorStyle"
  >
    <div v-if="showBanners && bannerMessage" class="sse-page-banner">
      <StatusBanner
        :kind="bannerMessage.kind"
        :text="bannerMessage.text"
        @dismiss="clearBanner"
      />
    </div>
    <section class="sse-editor" :class="{ 'sse-editor--fixed': fixedPanel }">
      <div v-if="loading" class="sse-editor-body sse-editor-body--centered">
        <p class="sse-status">Loading settings…</p>
      </div>
      <div v-else-if="!activeField" class="sse-editor-body sse-editor-body--centered">
        <p class="sse-status">No field selected.</p>
      </div>
      <template v-else>
        <header class="sse-editor-header">
          <div class="sse-editor-header-top">
            <h2 class="sse-editor-title">{{ activeField.label }}</h2>
            <label v-if="showHideInactive" class="sse-hide-inactive sse-editor-header-actions">
              <span class="sse-hide-inactive-label">Hide inactive ({{ inactiveCount }})</span>
              <span class="sse-editor-header-checkbox-slot">
                <input v-model="hideInactive" type="checkbox" />
              </span>
            </label>
          </div>
          <p v-if="activeField.note" class="sse-note">{{ activeField.note }}</p>
        </header>

        <div class="sse-editor-body">
          <template v-if="schemaMissingJson">
            <p class="sse-note sse-json-fallback-note">
              No editor schema returned for this key (often a stale demo API). Restart
              <code>SettingsEditor.Demo.Api</code> and refresh.
            </p>
          </template>
          <FieldEditorBody
            v-else
            :field="activeField"
            @add-row="onAddRow"
            @remove-row="onRemoveRow"
          />
        </div>

        <footer class="sse-actions">
          <div class="sse-actions-end">
            <label
              v-if="!jsonFallback"
              class="sse-json-view-toggle"
              :title="forceJsonEditor ? 'Switch to structured editor' : 'Edit raw JSON for this setting'"
            >
              <input
                type="checkbox"
                :checked="forceJsonEditor"
                :disabled="saving"
                @change="onJsonViewToggle(($event.target as HTMLInputElement).checked)"
              />
              <span>JSON view</span>
            </label>
            <button
              type="button"
              class="sse-btn sse-btn--primary sse-actions-save"
              :disabled="saving"
              @click="save"
            >
              {{ saving ? 'Saving…' : 'Save' }}
            </button>
          </div>
        </footer>
      </template>
    </section>
  </div>
</template>

<style src="../../styles/settings-editor.layout.css"></style>
<style src="../../styles/settings-editor.theme.css"></style>
