<script setup lang="ts">
defineProps<{
  modelValue?: string;
  label?: string;
  note?: string;
}>();

const emit = defineEmits<{
  'update:modelValue': [value: string];
}>();

function onInput(e: Event) {
  emit('update:modelValue', (e.target as HTMLTextAreaElement).value);
}
</script>

<template>
  <div class="sse-string-list">
    <label v-if="label" class="sse-label">{{ label }}</label>
    <p v-if="note" class="sse-note">{{ note }}</p>
    <textarea
      class="sse-textarea"
      :value="modelValue"
      rows="10"
      placeholder="One value per line"
      @input="onInput"
    />
  </div>
</template>
