<script setup lang="ts">
import { computed } from 'vue';
import { effectiveEditor, type FieldDef } from '@hyperdav/schema-settings-editor';
import StringListEditor from '../StringListEditor/StringListEditor.vue';
import TableEditor from '../TableEditor/TableEditor.vue';

const props = defineProps<{
  field: FieldDef;
  /** When true, table rows cannot open a nested sub-dialog (one level only). */
  disableNestedEditor?: boolean;
  /** Nested sub-dialog editor (applies dialog table chrome). */
  inDialog?: boolean;
}>();

const emit = defineEmits<{
  'add-row': [];
  'remove-row': [index: number];
}>();

const useJson = computed(() => effectiveEditor(props.field) === 'json');
const jsonFallback = computed(() => !!props.field._useJsonFallback);
</script>

<template>
  <StringListEditor
    v-if="field.editor === 'stringList' && !useJson"
    v-model="field.lines"
  />
  <TableEditor
    v-else-if="field.editor === 'table' && !useJson"
    :field="field"
    :disable-nested-editor="disableNestedEditor"
    :in-dialog="inDialog"
    @add-row="emit('add-row')"
    @remove-row="emit('remove-row', $event)"
  />
  <div v-else class="sse-json">
    <p v-if="jsonFallback" class="sse-note sse-json-fallback-note">
      Showing JSON because the stored value does not match the schema editor shape.
    </p>
    <textarea v-model="field.jsonText" rows="12" class="sse-textarea" />
  </div>
</template>
