<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import Draggable from 'vuedraggable';
import {
  getNestedEditorConfig,
  nestedColumnLabel,
  nestedItemCount,
  rewriteSortOrder,
  type FieldDef,
  type TableRow,
} from '@hyperdav/schema-settings-editor';
import CollectionCellInput from '../CollectionCellInput/CollectionCellInput.vue';
import NestedEditorDialog from '../NestedEditorDialog/NestedEditorDialog.vue';
import PropertyCellInput from '../PropertyCellInput/PropertyCellInput.vue';

const props = withDefaults(
  defineProps<{
    field: FieldDef;
    /** Prevents opening a nested sub-dialog (used inside NestedEditorDialog). */
    disableNestedEditor?: boolean;
    /** Table is rendered inside NestedEditorDialog (sticky header + theme). */
    inDialog?: boolean;
  }>(),
  { disableNestedEditor: false, inDialog: false },
);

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

const isSortable = computed(
  () => !isProperties.value && !!props.field.sortable && visibleRows.value.length > 0,
);

const nestedConfig = computed(() =>
  props.disableNestedEditor ? null : getNestedEditorConfig(props.field),
);

const nestedColumnHeader = computed(() => {
  const cfg = nestedConfig.value;
  if (!cfg) return 'List';
  return nestedColumnLabel(cfg.property, cfg.schema);
});

/** Match inventory settingsEditorWidget: no Remove when rows use soft-delete (Active column). */
const showDeleteColumn = computed(
  () => !props.field.softDelete && props.field.allowHardDelete !== false,
);

const displayColumns = computed(() =>
  (props.field.columns ?? []).map((c) => ({
    key: c.property,
    header: columnHeader(c.property, c.header),
    input: c.input,
  })),
);

const dialogOpen = ref(false);
const dialogRow = ref<TableRow | null>(null);
const dialogTitle = ref('Edit list');

function columnHeader(property: string, schemaHeader: string): string {
  const override = props.field.columnHeaders?.[property];
  return override ?? schemaHeader;
}

function cellValue(row: TableRow, colKey: string) {
  return row[colKey];
}

function setCell(row: TableRow, colKey: string, value: unknown) {
  row[colKey] = value;
}

function setPropertyValue(row: TableRow, value: unknown) {
  row.value = value;
}

function nestedCount(row: TableRow): number {
  const cfg = nestedConfig.value;
  if (!cfg) return 0;
  return nestedItemCount(row[cfg.property], cfg.schema);
}

function openNestedDialog(row: TableRow, visibleIndex: number) {
  const label = cellValue(row, 'value') ?? cellValue(row, 'name') ?? `Row ${visibleIndex + 1}`;
  dialogTitle.value = `Edit ${nestedColumnHeader.value} — ${String(label).trim() || 'row'}`;
  dialogRow.value = row;
  dialogOpen.value = true;
}

function removeVisibleRow(visibleIndex: number) {
  const row = visibleRows.value[visibleIndex];
  const actualIndex = row != null ? allRows.value.indexOf(row) : visibleIndex;
  emit('remove-row', actualIndex >= 0 ? actualIndex : visibleIndex);
}

function allRowIndex(row: TableRow): number {
  return allRows.value.indexOf(row);
}

function rowSortKey(row: TableRow): string | number {
  const i = allRowIndex(row);
  return i >= 0 ? i : `row-${String(row.name ?? row.value ?? row.key ?? '')}`;
}

/** Mutable list for vuedraggable (:list splices in place) */
const sortableRows = ref<TableRow[]>([]);

/** Keep vuedraggable list in sync when rows or hide-inactive filter changes. */
function refreshSortableRows() {
  sortableRows.value = visibleRows.value.slice();
}

watch(visibleRows, refreshSortableRows, { deep: true, immediate: true });

function isRowVisibleInTable(row: TableRow): boolean {
  if (props.field.softDelete && hideInactive.value) {
    return row.active !== false;
  }
  return true;
}

function syncVisibleRowOrder(reordered: TableRow[]) {
  const rows = props.field.rows;
  if (!rows) return;
  let vi = 0;
  for (let i = 0; i < rows.length; i += 1) {
    if (isRowVisibleInTable(rows[i])) {
      rows[i] = reordered[vi];
      vi += 1;
    }
  }
}

function onSortableEnd() {
  syncVisibleRowOrder(sortableRows.value);
  rewriteSortOrder(props.field);
}
</script>

<template>
  <div class="sse-table-editor" :class="{ 'sse-table-editor--in-dialog': inDialog }">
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
              <PropertyCellInput
                :row="row"
                :input-type="row._inputType ?? 'text'"
                @update="setPropertyValue(row, $event)"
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
            <th v-if="isSortable" class="sse-cell-drag" aria-label="Reorder" />
            <th v-for="col in displayColumns" :key="col.key">{{ col.header }}</th>
            <th v-if="nestedConfig" class="sse-cell-nested">{{ nestedColumnHeader }}</th>
            <th v-if="showDeleteColumn" class="sse-cell-actions" aria-hidden="true" />
          </tr>
        </thead>
        <Draggable
          v-if="isSortable"
          :list="sortableRows"
          tag="tbody"
          :item-key="rowSortKey"
          handle=".sse-drag-handle"
          @end="onSortableEnd"
        >
          <template #item="{ element: row, index }">
            <tr class="sse-table-row">
              <td class="sse-cell-drag">
                <span
                  class="sse-drag-handle"
                  title="Drag to reorder"
                  aria-label="Drag to reorder row"
                >⋮⋮</span>
              </td>
              <td v-for="col in displayColumns" :key="col.key">
                <CollectionCellInput
                  :row="row"
                  :col-key="col.key"
                  :input="col.input"
                  :header="col.header"
                  @update="setCell(row, col.key, $event)"
                />
              </td>
              <td v-if="nestedConfig" class="sse-cell-nested">
                <span class="sse-nested-count">{{ nestedCount(row) }} items</span>
                <button
                  type="button"
                  class="sse-btn sse-btn--secondary sse-nested-edit"
                  @click="openNestedDialog(row, index)"
                >
                  Edit ({{ nestedCount(row) }})
                </button>
              </td>
              <td v-if="showDeleteColumn" class="sse-cell-actions">
                <button type="button" class="sse-btn sse-btn--ghost" @click="removeVisibleRow(index)">
                  Remove
                </button>
              </td>
            </tr>
          </template>
        </Draggable>
        <tbody v-else>
          <tr
            v-for="(row, index) in visibleRows"
            :key="rowSortKey(row)"
            class="sse-table-row"
          >
            <td v-for="col in displayColumns" :key="col.key">
              <CollectionCellInput
                :row="row"
                :col-key="col.key"
                :input="col.input"
                :header="col.header"
                @update="setCell(row, col.key, $event)"
              />
            </td>
            <td v-if="nestedConfig" class="sse-cell-nested">
              <span class="sse-nested-count">{{ nestedCount(row) }} items</span>
              <button
                type="button"
                class="sse-btn sse-btn--secondary sse-nested-edit"
                @click="openNestedDialog(row, index)"
              >
                Edit ({{ nestedCount(row) }})
              </button>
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

    <NestedEditorDialog
      v-if="nestedConfig"
      :open="dialogOpen"
      :title="dialogTitle"
      :row="dialogRow"
      :nested-config="nestedConfig"
      @close="dialogOpen = false"
    />
  </div>
</template>
