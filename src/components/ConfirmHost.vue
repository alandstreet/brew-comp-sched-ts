<template>
  <dialog ref="el" @cancel.prevent="settleConfirm(false)">
    <h2>{{ confirmState.title }}</h2>
    <p style="margin: 0; max-width: 460px">{{ confirmState.message }}</p>
    <div class="buttons">
      <button class="btn" @click="settleConfirm(false)">Cancel</button>
      <button ref="ok" class="btn primary" :style="confirmState.danger ? 'background: var(--bad); border-color: var(--bad)' : ''" @click="settleConfirm(true)">
        {{ confirmState.okLabel }}
      </button>
    </div>
  </dialog>
</template>

<script setup lang="ts">
import { nextTick, ref, watch } from 'vue';
import { confirmState, settleConfirm } from 'src/composables/confirm';

const el = ref<HTMLDialogElement | null>(null);
const ok = ref<HTMLButtonElement | null>(null);

watch(
  () => confirmState.open,
  async (open) => {
    if (!el.value) return;
    if (open && !el.value.open) {
      el.value.showModal();
      await nextTick();
      ok.value?.focus();
    } else if (!open && el.value.open) {
      el.value.close();
    }
  }
);
</script>
