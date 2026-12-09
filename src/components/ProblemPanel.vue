<template>
  <div class="problem" :class="{ note: kind === 'note' }" role="alert">
    <div class="head">{{ problem.head }}</div>
    <ul v-if="problem.details.length">
      <li v-for="(d, i) in problem.details" :key="i">{{ tidy(d) }}</li>
    </ul>
    <div class="fixes">
      <slot />
      <button class="link" style="color: var(--ink-3)" @click="emit('dismiss')">Dismiss</button>
    </div>
  </div>
</template>

<script setup lang="ts">
import type { Problem } from 'src/composables/useScheduling';

withDefaults(defineProps<{ problem: Problem; kind?: 'error' | 'note' }>(), { kind: 'error' });
const emit = defineEmits<{ dismiss: [] }>();

// The solver's diagnostics carry CONFLICT/NOTE prefixes for the old dialog's icons; the
// red/amber rule already says how serious the panel is.
const tidy = (s: string) => s.replace(/^(CONFLICT|NOTE):\s*/, '');
</script>
