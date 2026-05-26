<script setup lang="ts">
import { toTemporalInputValue, type ColumnInput, type TableRow } from '@hyperdav/schema-settings-editor';

const props = defineProps<{
  row: TableRow;
  inputType: ColumnInput;
}>();

const emit = defineEmits<{
  update: [value: unknown];
}>();

function formatPropertyNumber(value: unknown): string {
  if (value === '' || value === null || value === undefined) return '';
  return String(value);
}
</script>

<template>
  <input
    v-if="inputType === 'text'"
    type="text"
    :value="row.value as string"
    @input="emit('update', ($event.target as HTMLInputElement).value)"
  />
  <input
    v-else-if="inputType === 'number'"
    type="text"
    inputmode="decimal"
    :value="formatPropertyNumber(row.value)"
    @input="emit('update', ($event.target as HTMLInputElement).value)"
  />
  <input
    v-else-if="inputType === 'boolean'"
    type="checkbox"
    :checked="!!row.value"
    @change="emit('update', ($event.target as HTMLInputElement).checked)"
  />
  <input
    v-else-if="inputType === 'date'"
    type="date"
    class="sse-input-temporal"
    :value="toTemporalInputValue(row.value, 'date')"
    @input="emit('update', ($event.target as HTMLInputElement).value)"
  />
  <input
    v-else-if="inputType === 'time'"
    type="time"
    class="sse-input-temporal"
    :value="toTemporalInputValue(row.value, 'time')"
    @input="emit('update', ($event.target as HTMLInputElement).value)"
  />
  <input
    v-else-if="inputType === 'datetime'"
    type="datetime-local"
    class="sse-input-temporal"
    :value="toTemporalInputValue(row.value, 'datetime')"
    @input="emit('update', ($event.target as HTMLInputElement).value)"
  />
</template>
