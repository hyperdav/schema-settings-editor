<script setup lang="ts">
import { computed } from 'vue';
import type { FieldDef, TableRow } from '@hyperdav/schema-settings-editor';

const props = defineProps<{
  field: FieldDef;
}>();

const emit = defineEmits<{
  'add-row': [];
  'remove-row': [index: number];
}>();

const isProperties = computed(() => props.field.tableLayout === 'properties');

const allRows = computed(() => props.field.rows ?? []);

const hideInactive = computed(() => props.field.hideInactive !== false);

const inactiveCount = computed(
  () => allRows.value.filter((r) => r.active === false).length,
);

const visibleRows = computed(() => {
  if (props.field.softDelete && hideInactive.value) {
    return allRows.value.filter((r) => r.active !== false);
  }
  return allRows.value;
});

const allowAddRow = computed(() => props.field.allowAddRow !== false);

/** Match inventory settingsEditorWidget: no Remove when rows use soft-delete (Active column). */
const showDeleteColumn = computed(
  () => !props.field.softDelete && props.field.allowHardDelete !== false,
);

const displayColumns = computed(() =>
  (props.field.columns ?? []).map((c) => ({
    key: c.property,
    header: c.header,
    input: c.input,
  })),
);

function cellValue(row: TableRow, colKey: string) {
  return row[colKey];
}

function setCell(row: TableRow, colKey: string, value: unknown) {
  row[colKey] = value;
}

function isValidHexColor(value: unknown): boolean {
  return (
    value != null && /^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(String(value).trim())
  );
}

function colorPickerValue(row: TableRow, colKey: string): string {
  const v = cellValue(row, colKey);
  return isValidHexColor(v) ? String(v).trim() : '#ffffff';
}

function onColorPickerInput(row: TableRow, colKey: string, e: Event) {
  setCell(row, colKey, (e.target as HTMLInputElement).value);
}

function formatPropertyNumber(value: unknown): string {
  if (value === '' || value === null || value === undefined) return '';
  return String(value);
}

function setPropertyValue(row: TableRow, value: unknown) {
  row.value = value;
}

function removeVisibleRow(visibleIndex: number) {
  const row = visibleRows.value[visibleIndex];
  const actualIndex = row != null ? allRows.value.indexOf(row) : visibleIndex;
  emit('remove-row', actualIndex >= 0 ? actualIndex : visibleIndex);
}
</script>

<template>
  <div class="sse-table-editor">
    <div v-if="isProperties && visibleRows.length" class="sse-table-wrap">
      <table class="sse-table sse-table--key-value">
        <thead>
          <tr>
            <th>Setting</th>
            <th>Value</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="row in visibleRows" :key="String(row.key)">
            <td class="sse-readonly">{{ row._displayLabel ?? row.key }}</td>
            <td>
              <input
                v-if="row._inputType === 'text'"
                type="text"
                :value="row.value as string"
                @input="setPropertyValue(row, ($event.target as HTMLInputElement).value)"
              />
              <input
                v-else-if="row._inputType === 'number'"
                type="text"
                inputmode="decimal"
                :value="formatPropertyNumber(row.value)"
                @input="setPropertyValue(row, ($event.target as HTMLInputElement).value)"
              />
              <input
                v-else-if="row._inputType === 'boolean'"
                type="checkbox"
                :checked="!!row.value"
                @change="setPropertyValue(row, ($event.target as HTMLInputElement).checked)"
              />
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div v-else-if="!isProperties && visibleRows.length" class="sse-table-wrap">
      <table class="sse-table sse-table--multi-control">
        <thead>
          <tr>
            <th v-for="col in displayColumns" :key="col.key">{{ col.header }}</th>
            <th v-if="showDeleteColumn" class="sse-cell-actions" aria-hidden="true" />
          </tr>
        </thead>
        <tbody>
          <tr v-for="(row, index) in visibleRows" :key="index">
            <td v-for="col in displayColumns" :key="col.key">
              <input
                v-if="col.input === 'text'"
                type="text"
                :value="cellValue(row, col.key) as string"
                @input="setCell(row, col.key, ($event.target as HTMLInputElement).value)"
              />
              <input
                v-else-if="col.input === 'number'"
                type="text"
                inputmode="decimal"
                :value="cellValue(row, col.key) as string"
                @input="setCell(row, col.key, ($event.target as HTMLInputElement).value)"
              />
              <input
                v-else-if="col.input === 'boolean'"
                type="checkbox"
                :checked="!!cellValue(row, col.key)"
                @change="setCell(row, col.key, ($event.target as HTMLInputElement).checked)"
              />
              <div v-else-if="col.input === 'color'" class="sse-color-cell">
                <input
                  type="color"
                  class="sse-color-swatch"
                  :value="colorPickerValue(row, col.key)"
                  :title="`Pick ${col.header}`"
                  @input="onColorPickerInput(row, col.key, $event)"
                />
                <input
                  type="text"
                  class="sse-color-hex"
                  :value="cellValue(row, col.key) as string"
                  placeholder="#RRGGBB"
                  spellcheck="false"
                  @input="setCell(row, col.key, ($event.target as HTMLInputElement).value)"
                />
              </div>
            </td>
            <td v-if="showDeleteColumn" class="sse-cell-actions">
              <button type="button" class="sse-btn sse-btn--ghost" @click="removeVisibleRow(index)">
                Remove
              </button>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <p
      v-else-if="!isProperties && allowAddRow && field.softDelete && inactiveCount > 0 && hideInactive"
      class="sse-status"
    >
      All rows are inactive. Uncheck “Hide inactive” or add a new row.
    </p>

    <button
      v-if="allowAddRow && !isProperties"
      type="button"
      class="sse-btn sse-btn--secondary sse-add"
      @click="emit('add-row')"
    >
      Add row
    </button>
  </div>
</template>
