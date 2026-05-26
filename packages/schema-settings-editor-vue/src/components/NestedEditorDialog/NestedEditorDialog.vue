<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import {
  addTableRow,
  buildNestedFieldDef,
  effectiveEditor,
  hydrateField,
  readNestedValue,
  removeTableRow,
  serializeField,
  writeNestedValue,
  type FieldDef,
  type NestedEditorConfig,
  type TableRow,
} from '@hyperdav/schema-settings-editor';
import FieldEditorBody from '../FieldEditorBody/FieldEditorBody.vue';

const props = defineProps<{
  open: boolean;
  title: string;
  row: TableRow | null;
  nestedConfig: NestedEditorConfig;
}>();

const emit = defineEmits<{
  close: [];
  save: [];
}>();

const nestedField = ref<FieldDef | null>(null);
const saveError = ref('');

const showHideInactive = computed(() => {
  const f = nestedField.value;
  return !!f?.softDelete && f.editor === 'table' && effectiveEditor(f) !== 'json';
});

const inactiveCount = computed(() => {
  const rows = nestedField.value?.rows ?? [];
  return rows.filter((r) => r.active === false).length;
});

const hideInactive = computed({
  get: () => nestedField.value?.hideInactive !== false,
  set: (v: boolean) => {
    const f = nestedField.value;
    if (f) f.hideInactive = v;
  },
});

const dialogHint = computed(() => {
  const s = props.nestedConfig.schema;
  if (s.editor === 'stringList') {
    return 'One item per line (saved as a JSON string array on this row).';
  }
  if (s.editor === 'table' && s.tableLayout === 'properties') {
    return 'Fixed key/value fields for this row (saved on the parent collection row).';
  }
  if (s.editor === 'table' && s.tableLayout === 'collection') {
    return 'Table rows are saved on the parent collection row when you click Save.';
  }
  return '';
});

function loadNestedField() {
  if (!props.row) {
    nestedField.value = null;
    return;
  }
  const field = buildNestedFieldDef(
    props.title,
    props.nestedConfig.property,
    props.nestedConfig.schema,
  );
  hydrateField(field, readNestedValue(props.row, props.nestedConfig));
  nestedField.value = field;
  saveError.value = '';
}

watch(
  () => [props.open, props.row, props.nestedConfig] as const,
  ([open]) => {
    if (open) loadNestedField();
  },
  { immediate: true },
);

function onBackdropClick(e: MouseEvent) {
  if (e.target === e.currentTarget) emit('close');
}

function onSave() {
  const field = nestedField.value;
  if (!field || !props.row) return;
  const result = serializeField(field);
  if (!result.ok) {
    saveError.value = result.message;
    return;
  }
  writeNestedValue(props.row, props.nestedConfig, result.value);
  emit('save');
  emit('close');
}

function onAddRow() {
  const f = nestedField.value;
  if (f) addTableRow(f);
}

function onRemoveRow(index: number) {
  const f = nestedField.value;
  if (f) removeTableRow(f, index);
}
</script>

<template>
  <div
    v-if="open && nestedField"
    class="sse-dialog-backdrop"
    role="presentation"
    @click="onBackdropClick"
  >
    <div
      class="sse-dialog sse-dialog--nested-editor"
      role="dialog"
      aria-modal="true"
      :aria-label="title"
      @click.stop
    >
      <header class="sse-dialog-header">
        <h3 class="sse-dialog-title">{{ title }}</h3>
        <div class="sse-dialog-header-actions">
          <label v-if="showHideInactive" class="sse-hide-inactive">
            <span class="sse-hide-inactive-label">Hide inactive ({{ inactiveCount }})</span>
            <input v-model="hideInactive" type="checkbox" />
          </label>
          <button type="button" class="sse-btn sse-btn--ghost sse-dialog-close" @click="emit('close')">
            Close
          </button>
        </div>
      </header>
      <p v-if="dialogHint" class="sse-dialog-hint">{{ dialogHint }}</p>
      <p v-if="saveError" class="sse-error sse-dialog-error">{{ saveError }}</p>
      <div class="sse-dialog-editor">
        <FieldEditorBody
          :field="nestedField"
          disable-nested-editor
          in-dialog
          @add-row="onAddRow"
          @remove-row="onRemoveRow"
        />
      </div>
      <footer class="sse-dialog-actions">
        <button type="button" class="sse-btn sse-btn--secondary" @click="emit('close')">
          Cancel
        </button>
        <button type="button" class="sse-btn sse-btn--primary" @click="onSave">Save</button>
      </footer>
    </div>
  </div>
</template>
