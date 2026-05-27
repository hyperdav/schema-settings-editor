<script setup lang="ts">
import { computed, provide, ref, watch } from 'vue';
import type { SettingsGetResponse } from '@hyperdav/schema-settings-editor';
import type { SettingsEditorMessage } from '../../settings-editor-messages';
import { settingsDocumentKey } from '../../settings-document';
import { useSettingsDocument } from '../../useSettingsDocument';
import SettingsEditor from '../SettingsEditor/SettingsEditor.vue';
import SettingsNav from '../SettingsNav/SettingsNav.vue';

const props = withDefaults(
  defineProps<{
    keys: string[];
    labels?: Record<string, string>;
    activeKey?: string;
    panelWidth?: string;
    editorHeight?: string;
    layoutHeight?: string;
    fixedPanel?: boolean;
    useDefaultTheme?: boolean;
    showBanners?: boolean;
    fetchSettings: () => Promise<SettingsGetResponse>;
    saveSettings: (settings: Record<string, unknown>) => Promise<void>;
    rowKeyStrategy?: 'slugFromValue' | 'none';
    rowKeyStrategies?: Record<string, 'slugFromValue' | 'none'>;
    notes?: Record<string, string>;
    columnHeaders?: Record<string, Record<string, string>>;
  }>(),
  {
    labels: () => ({}),
    rowKeyStrategy: 'none',
    useDefaultTheme: true,
    showBanners: true,
  },
);

const emit = defineEmits<{
  'update:activeKey': [key: string];
  message: [message: SettingsEditorMessage];
  'dirty-change': [key: string, dirty: boolean];
}>();

const internalActiveKey = ref(props.activeKey ?? props.keys[0] ?? '');

const activeKey = computed({
  get: () => props.activeKey ?? internalActiveKey.value,
  set: (key: string) => {
    internalActiveKey.value = key;
    emit('update:activeKey', key);
  },
});

const fixedPanel = computed(() => props.fixedPanel ?? !!props.editorHeight);

const pageStyle = computed(() => {
  const style: Record<string, string> = {};
  if (props.panelWidth) style['--sse-panel-width'] = props.panelWidth;
  if (props.layoutHeight) {
    style['--sse-layout-height'] = props.layoutHeight;
    style.height = props.layoutHeight;
  }
  if (props.editorHeight) style['--sse-editor-height'] = props.editorHeight;
  return style;
});

const settingsDocument = useSettingsDocument({
  keys: () => props.keys,
  labels: () => props.labels,
  notes: () => props.notes,
  columnHeaders: () => props.columnHeaders,
  fetchSettings: props.fetchSettings,
  saveSettings: props.saveSettings,
  rowKeyStrategy: () => props.rowKeyStrategy,
  rowKeyStrategies: () => props.rowKeyStrategies,
});

provide(settingsDocumentKey, settingsDocument);

function discardSetting(key: string) {
  settingsDocument.discardSetting(key);
  emit('dirty-change', key, settingsDocument.isDirty(key));
}

defineExpose({
  discardSetting,
  isDirty: (key: string) => settingsDocument.isDirty(key),
});

watch(
  () => props.activeKey,
  (key) => {
    if (key != null) internalActiveKey.value = key;
  },
);
</script>

<template>
  <div
    class="sse-settings-page"
    :class="{
      'sse--no-theme': !useDefaultTheme,
      'sse-settings-page--fixed': fixedPanel,
    }"
    :style="pageStyle"
  >
    <div class="sse-settings-page-body">
      <SettingsNav v-model="activeKey" :keys="keys" :labels="labels" />
      <SettingsEditor
        :setting-key="activeKey"
        :settings-document="settingsDocument"
        :panel-width="panelWidth"
        :editor-height="editorHeight"
        :fixed-panel="fixedPanel"
        :use-default-theme="useDefaultTheme"
        :show-banners="showBanners"
        @message="(message) => emit('message', message)"
        @dirty-change="(key, dirty) => emit('dirty-change', key, dirty)"
      />
    </div>
  </div>
</template>

<style src="../../styles/settings-editor.layout.css"></style>
<style src="../../styles/settings-editor.theme.css"></style>
