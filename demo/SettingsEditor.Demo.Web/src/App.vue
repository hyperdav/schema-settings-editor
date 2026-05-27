<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import type { SettingsGetResponse } from '@hyperdav/schema-settings-editor';
import { SettingsPage } from '@hyperdav/schema-settings-editor-vue';

const apiOk = ref<boolean | null>(null);
const activeKey = ref('tags');
const useDefaultTheme = ref(true);
/** Title, scenario blurb, dirty lab, API banner — editor stays visible. */
const showDemoDebugPanels = ref(true);
/** Fill remaining viewport (pinned footer). Off = panel height follows content. */
const fillViewportHeight = ref(false);

/** Dirty-state lab — mirrors inventory nav guard pattern. */
const blockNavWhenDirty = ref(true);
const logDirtyChanges = ref(false);
const dirtyByKey = ref<Record<string, boolean>>({});
const dirtyLeaveTarget = ref('shippingBoxSizes');
const settingsPageRef = ref<{ discardSetting: (key: string) => void } | null>(null);

const activeTabDirty = computed(() => !!dirtyByKey.value[activeKey.value]);

const dirtyKeyList = computed(() =>
  keys.filter((k) => dirtyByKey.value[k]),
);

function onDirtyChange(key: string, dirty: boolean) {
  dirtyByKey.value = { ...dirtyByKey.value, [key]: dirty };
  if (logDirtyChanges.value) {
    console.log('[sse dirty-change]', key, dirty);
  }
}

function requestActiveKey(next: string): boolean {
  if (next === activeKey.value) return true;
  const leaving = activeKey.value;
  if (blockNavWhenDirty.value && dirtyByKey.value[leaving]) {
    if (
      !confirm(
        `Discard unsaved changes to "${labels[leaving] ?? leaving}"?`,
      )
    ) {
      return false;
    }
    settingsPageRef.value?.discardSetting(leaving);
    onDirtyChange(leaving, false);
  }
  activeKey.value = next;
  return true;
}

const guardedActiveKey = computed({
  get: () => activeKey.value,
  set: (next: string) => {
    requestActiveKey(next);
  },
});

function tryLeaveTab() {
  const idx = keys.indexOf(activeKey.value);
  const next = keys[(idx + 1) % keys.length] ?? keys[0];
  requestActiveKey(next);
}

function tryLeaveToSelected() {
  requestActiveKey(dirtyLeaveTarget.value);
}

const keys = [
  'tags',
  'shippingBoxSizes',
  'sourceFilters',
  'qualityOptions',
  'consignors',
  'madeInUsaOverrides',
  'platformPercent',
  'platformBaselinesPercent',
  'itemTypes',
  'scheduleSlots',
  'uiSettings',
  'locations',
];

const labels: Record<string, string> = {
  tags: 'Tags',
  shippingBoxSizes: 'Shipping box sizes',
  sourceFilters: 'Source filters',
  qualityOptions: 'Quality options',
  consignors: 'Consignors',
  madeInUsaOverrides: 'Made in USA overrides',
  platformPercent: 'Platform % (minimal)',
  platformBaselinesPercent: 'Platform baselines %',
  itemTypes: 'Item types',
  scheduleSlots: 'Schedule slots',
  uiSettings: 'UI settings',
  locations: 'Locations',
};

const notes: Record<string, string> = {
  qualityOptions:
    'Drag rows to set dropdown order. % Off is applied to pricing calculations.',
  consignors:
    'Host can override column labels via `columnHeaders`. Use Edit on Fee tiers for a nested sortable table (sub-dialog).',
  platformBaselinesPercent:
    'Inventory key `platformBaselinesPercent` — fixed Ebay / Wholesale / Bulk percentages.',
  locations: 'Location key is derived from the name on save. Use Edit (N) for bin/racks per row.',
};

/** Per-key column header overrides (schema headers remain defaults). */
const columnHeaders: Record<string, Record<string, string>> = {
  consignors: {
    salesPercent: 'Consignor share %',
    color: 'Label color',
  },
};

const rowKeyStrategies: Record<string, 'slugFromValue' | 'none'> = {
  locations: 'slugFromValue',
};

/** Demo scenarios — what each nav tab exercises. */
const scenarios: Record<
  string,
  { title: string; tags: string[]; description: string }
> = {
  tags: {
    title: 'String list',
    tags: ['stringList', 'optionalList'],
    description:
      'One value per line. `optionalListKeys` allows an empty list (Tags).',
  },
  sourceFilters: {
    title: 'Collection table + soft delete',
    tags: ['table', 'collection', 'softDelete', 'minListCount'],
    description:
      'Rows use an Active column to deactivate (no Remove button). Header: Hide inactive (count).',
  },
  shippingBoxSizes: {
    title: 'String list (required)',
    tags: ['stringList', 'minListCount'],
    description: 'Same editor as Tags but `minListCount` is 1 — list cannot be empty on save.',
  },
  qualityOptions: {
    title: 'Sortable collection',
    tags: ['table', 'collection', 'sortable', 'number'],
    description: 'Drag the handle column to reorder rows; `sortOrder` is rewritten on save.',
  },
  consignors: {
    title: 'Rich collection + nested table dialog',
    tags: [
      'table',
      'collection',
      'nestedEditor',
      'text',
      'color',
      'number',
      'boolean',
      'softDelete',
      'sortable',
      'columnHeaders',
    ],
    description:
      'Parent grid plus Fee tiers sub-dialog (sortable collection with % and Active). Nested editors reuse the same controls as top-level settings; no dialog inside a dialog.',
  },
  madeInUsaOverrides: {
    title: 'Collection (optional empty)',
    tags: ['table', 'collection', 'hardDelete'],
    description: 'May save an empty table (`optionalListKeys`). Hard delete with Remove column.',
  },
  uiSettings: {
    title: 'Properties (boolean)',
    tags: ['table', 'properties', 'boolean'],
    description: 'Single-row properties object — fixed keys from schema, no add row.',
  },
  platformPercent: {
    title: 'Properties table (object)',
    tags: ['table', 'properties', 'numbers'],
    description:
      'Fixed key/value rows (Retail, Wholesale). No add row or hard delete.',
  },
  platformBaselinesPercent: {
    title: 'Properties (inventory shape)',
    tags: ['table', 'properties', 'numbers', 'fixture'],
    description:
      'Same layout as inventory `platformBaselinesPercent` (Ebay, Wholesale, Bulk). Vitest: `fixtures/properties-platformBaselinesPercent.json`.',
  },
  itemTypes: {
    title: 'Sortable single-column collection',
    tags: ['table', 'collection', 'sortable', 'text'],
    description: 'Minimal sortable list — one text column, drag handle, `sortOrder` on save.',
  },
  scheduleSlots: {
    title: 'Date / time / datetime columns',
    tags: ['table', 'collection', 'date', 'time', 'datetime', 'sortable'],
    description:
      'Native date, time, and datetime-local inputs per row. Stored as ISO-style strings (time saves with seconds).',
  },
  locations: {
    title: 'Collection + nested string list',
    tags: ['table', 'collection', 'nestedStringList', 'hideKeyColumn', 'slugFromValue'],
    description:
      'Location name only in the grid; key slugified on save. Bin/racks via Edit (N) dialog (one line per rack).',
  },
};

const activeScenario = computed(() => scenarios[activeKey.value]);

async function fetchSettings(): Promise<SettingsGetResponse> {
  const res = await fetch('/api/v1/settings');
  if (!res.ok) throw new Error(`GET failed: ${res.status}`);
  return res.json();
}

async function saveSettings(settings: Record<string, unknown>): Promise<void> {
  const res = await fetch('/api/v1/settings', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(settings),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `PUT failed: ${res.status}`);
  }
}

onMounted(async () => {
  try {
    const res = await fetch('/api/v1/settings');
    apiOk.value = res.ok;
  } catch {
    apiOk.value = false;
  }
});
</script>

<template>
  <div
    class="demo-app"
    :class="{
      'demo-app--minimal': !showDemoDebugPanels,
      'demo-app--panel-fill': fillViewportHeight,
    }"
  >
    <div class="demo-controls">
      <label
        class="demo-control-toggle"
        title="Header, test scenario, dirty lab, and API warning"
      >
        <input v-model="showDemoDebugPanels" type="checkbox" />
        <span>Demo & debug panels</span>
      </label>
      <label
        class="demo-control-toggle"
        title="Package default theme vs layout-only (host styles sse-* classes)"
      >
        <input v-model="useDefaultTheme" type="checkbox" />
        <span>Default package styles</span>
      </label>
      <label
        class="demo-control-toggle"
        title="Fill remaining viewport and pin footer; off = panel height follows content"
      >
        <input v-model="fillViewportHeight" type="checkbox" />
        <span>Fill viewport height</span>
      </label>
      <label
        class="demo-control-toggle"
        title="Confirm before leaving a tab with unsaved edits (inventory-style)"
      >
        <input v-model="blockNavWhenDirty" type="checkbox" />
        <span>Block nav when dirty</span>
      </label>
      <label
        class="demo-control-toggle"
        title="Log dirty-change events to the browser console"
      >
        <input v-model="logDirtyChanges" type="checkbox" />
        <span>Log dirty changes</span>
      </label>
    </div>

    <template v-if="showDemoDebugPanels">
    <section class="demo-dirty-lab" aria-label="Dirty state test controls">
      <div class="demo-dirty-lab-head">
        <span class="demo-dirty-lab-kicker">Dirty lab</span>
        <span
          class="demo-dirty-pill"
          :class="activeTabDirty ? 'demo-dirty-pill--yes' : 'demo-dirty-pill--no'"
        >
          {{ activeTabDirty ? 'Active tab: dirty' : 'Active tab: clean' }}
        </span>
      </div>
      <p class="demo-dirty-lab-hint">
        Edit the current setting, then use <strong>Try leave tab</strong> or the package nav.
        With <strong>Block nav when dirty</strong> on, confirm discards edits and restores the last
        saved value; cancel keeps you on the tab.
      </p>
      <div class="demo-dirty-lab-actions">
        <button type="button" class="demo-dirty-btn" @click="tryLeaveTab">
          Try leave tab (next)
        </button>
        <label class="demo-dirty-goto">
          <span class="demo-dirty-goto-label">Try go to</span>
          <select v-model="dirtyLeaveTarget" class="demo-dirty-select">
            <option v-for="key in keys" :key="key" :value="key">
              {{ labels[key] ?? key }}
            </option>
          </select>
          <button type="button" class="demo-dirty-btn" @click="tryLeaveToSelected">
            Go
          </button>
        </label>
      </div>
      <p v-if="dirtyKeyList.length" class="demo-dirty-keys">
        Dirty keys:
        <code v-for="key in dirtyKeyList" :key="key" class="demo-dirty-key">{{ key }}</code>
      </p>
      <p v-else class="demo-dirty-keys demo-dirty-keys--none">No dirty keys</p>
    </section>

      <header class="demo-header">
        <h1>Schema Settings Editor</h1>
        <p class="demo-subtitle">Demo · Vue 3 + <code>SettingsEditor.Demo.Api</code></p>
        <p v-if="!useDefaultTheme" class="demo-theme-hint">
          Layout only — no package theme. Style <code>.sse-*</code> classes in your app CSS.
          <template v-if="fillViewportHeight">
            Host example: <code>.demo-editor-host--fill .sse--no-theme</code> below.
          </template>
        </p>
      </header>

    <p v-if="apiOk === false" class="demo-banner demo-banner--warn">
      API not reachable. Start the API, then refresh:
      <code>dotnet run --project demo/SettingsEditor.Demo.Api</code>
      or <code>bash scripts/run-demo.sh</code>
    </p>

    <section v-if="activeScenario" class="demo-scenario">
      <div class="demo-scenario-head">
        <span class="demo-scenario-kicker">Test scenario</span>
        <h2 class="demo-scenario-title">{{ activeScenario.title }}</h2>
      </div>
      <ul class="demo-scenario-tags" aria-label="Editor features">
        <li v-for="tag in activeScenario.tags" :key="tag">{{ tag }}</li>
      </ul>
      <p class="demo-scenario-desc">{{ activeScenario.description }}</p>
      <p class="demo-scenario-key">
        Key: <code>{{ activeKey }}</code>
      </p>
    </section>
    </template>

    <div class="demo-editor-host" :class="{ 'demo-editor-host--fill': fillViewportHeight }">
      <SettingsPage
        ref="settingsPageRef"
        v-model:active-key="guardedActiveKey"
        :keys="keys"
        @dirty-change="onDirtyChange"
        :labels="labels"
        panel-width="100%"
        :fixed-panel="fillViewportHeight"
        :layout-height="fillViewportHeight ? '100%' : undefined"
        :editor-height="fillViewportHeight ? '100%' : undefined"
        :use-default-theme="useDefaultTheme"
        :fetch-settings="fetchSettings"
        :save-settings="saveSettings"
        :notes="notes"
        :column-headers="columnHeaders"
        :row-key-strategies="rowKeyStrategies"
      />
    </div>
  </div>
</template>

<style>
/*
 * Viewport fill: see packages/README.md § "Viewport fill (fixed panel) — do not break".
 * Fill checkbox → fixed-panel + 100% heights + .demo-editor-host--fill (no ResizeObserver).
 */
html,
body {
  height: 100%;
  margin: 0;
}

#app {
  display: flex;
  flex-direction: column;
  box-sizing: border-box;
  height: 100dvh;
  max-height: 100dvh;
  min-height: 0;
  margin: 0;
}

.demo-app {
  display: flex;
  flex: 1 1 auto;
  flex-direction: column;
  box-sizing: border-box;
  min-height: 0;
  margin: 0;
  padding: 1.25rem 1.25rem 1rem;
  overflow: auto;
  font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  font-size: 14px;
  color: #1a1d26;
  background: #e8ebf0;
}

/* Fill on: no page scroll; editor host eats remaining viewport */
.demo-app--panel-fill {
  overflow: hidden;
}

.demo-app--minimal {
  padding: 0.5rem 0.75rem 0.5rem;
}

.demo-controls {
  display: flex;
  flex-shrink: 0;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-end;
  gap: 1rem 1.25rem;
  margin: 0 0 0.75rem;
}

.demo-app--minimal .demo-controls {
  margin-bottom: 0.5rem;
}

.demo-control-toggle {
  display: inline-flex;
  align-items: center;
  gap: 0.5rem;
  margin: 0;
  font-size: 0.8125rem;
  font-weight: 500;
  color: #5c6578;
  cursor: pointer;
  user-select: none;
  white-space: nowrap;
}

.demo-control-toggle input {
  margin: 0;
  accent-color: #4f46e5;
}

.demo-dirty-lab {
  flex-shrink: 0;
  margin: 0 0 0.75rem;
  padding: 0.75rem 1rem;
  background: #fff;
  border: 1px solid #e2e6ef;
  border-radius: 8px;
  box-shadow: 0 1px 2px rgba(15, 23, 42, 0.05);
}

.demo-dirty-lab-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 0.75rem;
}

.demo-dirty-lab-kicker {
  font-size: 0.6875rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #5c6578;
}

.demo-dirty-pill {
  padding: 0.2rem 0.55rem;
  font-size: 0.75rem;
  font-weight: 600;
  border-radius: 999px;
}

.demo-dirty-pill--no {
  color: #15803d;
  background: #f0fdf4;
  border: 1px solid #bbf7d0;
}

.demo-dirty-pill--yes {
  color: #b45309;
  background: #fffbeb;
  border: 1px solid #fcd34d;
}

.demo-dirty-lab-hint {
  margin: 0.5rem 0 0;
  font-size: 0.8125rem;
  color: #5c6578;
  line-height: 1.45;
}

.demo-dirty-lab-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem 0.75rem;
  margin-top: 0.65rem;
}

.demo-dirty-btn {
  margin: 0;
  padding: 0.35rem 0.75rem;
  font: inherit;
  font-size: 0.8125rem;
  font-weight: 500;
  color: #1a1d26;
  cursor: pointer;
  background: #f4f5f7;
  border: 1px solid #c8ceda;
  border-radius: 6px;
}

.demo-dirty-btn:hover {
  background: #eef2ff;
  border-color: #a5b4fc;
}

.demo-dirty-goto {
  display: inline-flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.35rem 0.5rem;
  margin: 0;
  font-size: 0.8125rem;
}

.demo-dirty-goto-label {
  color: #5c6578;
  font-weight: 500;
}

.demo-dirty-select {
  margin: 0;
  padding: 0.3rem 0.5rem;
  font: inherit;
  font-size: 0.8125rem;
  border: 1px solid #c8ceda;
  border-radius: 6px;
}

.demo-dirty-keys {
  margin: 0.5rem 0 0;
  font-size: 0.8125rem;
  color: #5c6578;
}

.demo-dirty-keys--none {
  font-style: italic;
}

.demo-dirty-key {
  margin: 0 0.15rem 0 0.35rem;
  padding: 0.1em 0.35em;
  font-size: 0.75rem;
  background: #fffbeb;
  border: 1px solid #fcd34d;
  border-radius: 4px;
}

.demo-header {
  flex-shrink: 0;
  margin: 0 0 1rem;
}

.demo-header h1 {
  margin: 0;
  font-size: 1.5rem;
  font-weight: 650;
  letter-spacing: -0.02em;
}

.demo-subtitle {
  margin: 0.35rem 0 0;
  color: #5c6578;
  font-size: 0.875rem;
}

.demo-theme-hint {
  margin: 0.5rem 0 0;
  padding: 0.5rem 0.75rem;
  font-size: 0.8125rem;
  color: #5c6578;
  background: #fff;
  border: 1px dashed #c8ceda;
  border-radius: 6px;
}

.demo-theme-hint code {
  font-size: 0.8125rem;
}

.demo-subtitle code {
  font-size: 0.8125rem;
  padding: 0.1em 0.35em;
  background: rgba(255, 255, 255, 0.7);
  border-radius: 4px;
}

.demo-banner {
  flex-shrink: 0;
  margin: 0 0 1rem;
  padding: 0.75rem 1rem;
  border-radius: 8px;
  line-height: 1.5;
  font-size: 0.875rem;
}

.demo-banner--warn {
  background: #fffbeb;
  border: 1px solid #fcd34d;
  color: #92400e;
}

.demo-banner code {
  display: block;
  margin-top: 0.5rem;
  padding: 0.35rem 0.5rem;
  font-size: 0.8125rem;
  background: #fff;
  border-radius: 4px;
}

.demo-scenario {
  flex-shrink: 0;
  margin: 0 0 1rem;
  padding: 1rem 1.25rem;
  background: #fff;
  border: 1px solid #e2e6ef;
  border-radius: 8px;
  box-shadow: 0 1px 3px rgba(15, 23, 42, 0.06);
}

.demo-scenario-kicker {
  display: block;
  font-size: 0.6875rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #4f46e5;
}

.demo-scenario-title {
  margin: 0.2rem 0 0;
  font-size: 1.0625rem;
  font-weight: 600;
}

.demo-scenario-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 0.35rem;
  margin: 0.65rem 0 0;
  padding: 0;
  list-style: none;
}

.demo-scenario-tags li {
  padding: 0.15rem 0.5rem;
  font-size: 0.75rem;
  font-weight: 500;
  color: #4338ca;
  background: #eef2ff;
  border-radius: 4px;
}

.demo-scenario-desc {
  margin: 0.65rem 0 0;
  color: #5c6578;
  font-size: 0.875rem;
  line-height: 1.5;
}

.demo-scenario-key {
  margin: 0.5rem 0 0;
  font-size: 0.8125rem;
  color: #5c6578;
}

.demo-scenario-key code {
  font-size: 0.8125rem;
  padding: 0.1em 0.35em;
  background: #f4f5f7;
  border-radius: 4px;
}

/* Off: only as tall as the settings UI */
.demo-editor-host {
  display: block;
  flex: 0 0 auto;
  width: 100%;
}

/* On: flex child fills viewport below chrome */
.demo-editor-host--fill {
  display: flex;
  flex: 1 1 0;
  flex-direction: column;
  min-height: 0;
  overflow: hidden;
}

.demo-editor-host--fill > .sse-settings-page,
.demo-editor-host--fill > .sse-settings-editor {
  flex: 1 1 0;
  width: 100%;
  min-height: 0;
  height: 100%;
  overflow: hidden;
}

/* Host / external CSS example when layout-only + fill */
.demo-editor-host--fill > .sse-settings-page.sse--no-theme,
.demo-editor-host--fill > .sse-settings-editor.sse--no-theme {
  --sse-layout-height: 100%;
  --sse-editor-height: 100%;
}

.demo-editor-host--fill > .sse-settings-page.sse--no-theme .sse-editor.sse-editor--fixed,
.demo-editor-host--fill > .sse-settings-editor.sse--no-theme .sse-editor.sse-editor--fixed {
  flex: 1 1 0;
  min-height: 0;
  min-width: 0;
  height: auto;
  max-height: none;
}
</style>
