<script setup lang="ts">
import {
  toTemporalInputValue,
  type ColumnInput,
  type TableRow,
} from '@hyperdav/schema-settings-editor';

const props = defineProps<{
  row: TableRow;
  colKey: string;
  input: ColumnInput;
  header: string;
}>();

const emit = defineEmits<{
  update: [value: unknown];
}>();

function cellValue(): unknown {
  return props.row[props.colKey];
}

function isValidHexColor(value: unknown): boolean {
  return (
    value != null && /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(String(value).trim())
  );
}

function colorPickerValue(): string {
  const v = cellValue();
  return isValidHexColor(v) ? String(v).trim() : '#ffffff';
}

function onColorPickerInput(e: Event) {
  emit('update', (e.target as HTMLInputElement).value);
}
</script>

<template>
  <input
    v-if="input === 'text'"
    type="text"
    :value="cellValue() as string"
    @input="emit('update', ($event.target as HTMLInputElement).value)"
  />
  <input
    v-else-if="input === 'number'"
    type="text"
    inputmode="decimal"
    :value="cellValue() as string"
    @input="emit('update', ($event.target as HTMLInputElement).value)"
  />
  <input
    v-else-if="input === 'boolean'"
    type="checkbox"
    :checked="!!cellValue()"
    @change="emit('update', ($event.target as HTMLInputElement).checked)"
  />
  <input
    v-else-if="input === 'date'"
    type="date"
    class="sse-input-temporal"
    :value="toTemporalInputValue(cellValue(), 'date')"
    @input="emit('update', ($event.target as HTMLInputElement).value)"
  />
  <input
    v-else-if="input === 'time'"
    type="time"
    class="sse-input-temporal"
    :value="toTemporalInputValue(cellValue(), 'time')"
    @input="emit('update', ($event.target as HTMLInputElement).value)"
  />
  <input
    v-else-if="input === 'datetime'"
    type="datetime-local"
    class="sse-input-temporal"
    :value="toTemporalInputValue(cellValue(), 'datetime')"
    @input="emit('update', ($event.target as HTMLInputElement).value)"
  />
  <div v-else-if="input === 'color'" class="sse-color-cell">
    <input
      type="color"
      class="sse-color-swatch"
      :value="colorPickerValue()"
      :title="`Pick ${header}`"
      @input="onColorPickerInput"
    />
    <input
      type="text"
      class="sse-color-hex"
      :value="cellValue() as string"
      placeholder="#RRGGBB"
      spellcheck="false"
      @input="emit('update', ($event.target as HTMLInputElement).value)"
    />
  </div>
</template>
