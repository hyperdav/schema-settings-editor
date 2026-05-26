<script setup lang="ts">
import type { SettingsEditorMessageKind } from '../../settings-editor-messages';

defineProps<{
  kind: SettingsEditorMessageKind;
  text: string;
}>();

defineEmits<{
  dismiss: [];
}>();
</script>

<template>
  <div class="sse-banner" :class="`sse-banner--${kind}`" role="alert">
    <p class="sse-banner-text">{{ text }}</p>
    <button type="button" class="sse-banner-dismiss" aria-label="Dismiss" @click="$emit('dismiss')">
      ×
    </button>
  </div>
</template>
