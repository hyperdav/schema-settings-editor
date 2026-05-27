<script setup lang="ts">
const props = withDefaults(
  defineProps<{
    keys: string[];
    labels?: Record<string, string>;
    modelValue: string;
  }>(),
  {
    labels: () => ({}),
  },
);

const emit = defineEmits<{
  'update:modelValue': [key: string];
}>();
</script>

<template>
  <nav class="sse-nav">
    <button
      v-for="key in keys"
      :key="key"
      type="button"
      :class="{ active: key === modelValue }"
      @click="emit('update:modelValue', key)"
    >
      {{ labels[key] ?? key }}
    </button>
  </nav>
</template>
