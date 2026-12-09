<template>
  <q-dialog :model-value="modelValue" @update:model-value="emit('update:modelValue', $event)">
    <q-card style="min-width: min(500px, 90vw); max-width: 700px">
      <q-card-section class="row items-center bg-negative text-white">
        <q-icon name="error" size="sm" class="q-mr-sm" />
        <span class="text-h6">{{ title }}</span>
      </q-card-section>

      <q-card-section>
        <div class="text-body1 q-mb-md">{{ message }}</div>
        <q-list v-if="diagnostics.length" bordered separator>
          <q-item v-for="(item, i) in diagnostics" :key="i" class="q-py-sm">
            <q-item-section avatar>
              <q-icon :name="iconFor(item)" :color="colorFor(item)" />
            </q-item-section>
            <q-item-section>
              <q-item-label class="text-body2">{{ item }}</q-item-label>
            </q-item-section>
          </q-item>
        </q-list>
      </q-card-section>

      <q-card-actions align="right">
        <q-btn flat label="Close" color="primary" v-close-popup />
      </q-card-actions>
    </q-card>
  </q-dialog>
</template>

<script setup lang="ts">
withDefaults(
  defineProps<{ modelValue: boolean; message: string; diagnostics: string[]; title?: string }>(),
  { title: 'Scheduling Failed' }
);
const emit = defineEmits<{ 'update:modelValue': [value: boolean] }>();

const iconFor = (item: string) => (item.startsWith('CONFLICT') ? 'cancel' : item.startsWith('NOTE') ? 'info' : 'summarize');
const colorFor = (item: string) => (item.startsWith('CONFLICT') ? 'negative' : item.startsWith('NOTE') ? 'warning' : 'grey');
</script>
