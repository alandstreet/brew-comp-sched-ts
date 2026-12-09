<template>
  <div class="picker" @focusout="onFocusOut">
    <span v-if="!editing" class="nowrap" tabindex="0" role="button" :aria-label="`Style: ${label || 'none'}. Change`" style="cursor: pointer" @click="start" @keydown.enter.prevent="start" @keydown.space.prevent="start">
      <span class="swatch" :class="{ none: !colour }" :style="colour ? { background: colour } : undefined"></span>
      <template v-if="current"><span class="code">{{ current.code }}</span><span class="muted">{{ current.name }}</span></template>
      <span v-else class="faint">{{ placeholder }}</span>
    </span>
    <template v-else>
      <input
        ref="input"
        v-model="query"
        class="inline"
        role="combobox"
        aria-autocomplete="list"
        :aria-expanded="true"
        :aria-controls="listId"
        :aria-activedescendant="options.length ? `${listId}-${active}` : undefined"
        :placeholder="placeholder"
        @keydown.down.prevent="move(1)"
        @keydown.up.prevent="move(-1)"
        @keydown.enter.prevent="choose(options[active])"
        @keydown.esc.prevent="stop"
        @input="active = 0"
      />
      <ul :id="listId" role="listbox">
        <li
          v-for="(o, i) in options"
          :id="`${listId}-${i}`"
          :key="o.code"
          role="option"
          :aria-selected="i === active"
          @mousedown.prevent="choose(o)"
          @mousemove="active = i"
        >
          <span class="swatch" :class="{ none: !o.colour }" :style="o.colour ? { background: o.colour } : undefined"></span>
          <span class="code">{{ o.code }}</span>{{ o.name }}<span class="cat">{{ o.cat }}</span>
        </li>
        <li v-if="options.length === 0" class="empty">No matching style</li>
      </ul>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, ref } from 'vue';
import { bjcpStyles } from 'src/data/bjcp';
import { aabcCategoryFor } from 'src/data/aabc';
import { styleColour } from 'src/data/srm';

const props = withDefaults(defineProps<{ modelValue: string; placeholder?: string }>(), { placeholder: 'Style…' });
const emit = defineEmits<{ 'update:modelValue': [code: string] }>();

let uid = 0;
const listId = `style-list-${++uid}-${Math.random().toString(36).slice(2, 7)}`;
const editing = ref(false);
const query = ref('');
const active = ref(0);
const input = ref<HTMLInputElement | null>(null);

const all = bjcpStyles.map((s) => {
  const c = aabcCategoryFor(s.code);
  return {
    code: s.code,
    name: s.name,
    colour: styleColour(s.code),
    cat: c ? `AABC ${c.no} ${c.name}` : '',
    haystack: `${s.code} ${s.name} ${s.category} ${c?.name ?? ''}`.toLowerCase(),
  };
});
const current = computed(() => all.find((o) => o.code === props.modelValue));
const label = computed(() => (current.value ? `${current.value.code} ${current.value.name}` : props.modelValue));
const colour = computed(() => (props.modelValue ? styleColour(props.modelValue) : null));
const options = computed(() => {
  const words = query.value.toLowerCase().split(/\s+/).filter(Boolean);
  return words.length ? all.filter((o) => words.every((w) => o.haystack.includes(w))) : all;
});

async function start() {
  editing.value = true;
  query.value = '';
  active.value = Math.max(0, all.findIndex((o) => o.code === props.modelValue));
  await nextTick();
  input.value?.focus();
  document.getElementById(`${listId}-${active.value}`)?.scrollIntoView({ block: 'center' });
}

function stop() {
  editing.value = false;
}

function move(d: number) {
  if (!options.value.length) return;
  active.value = (active.value + d + options.value.length) % options.value.length;
  document.getElementById(`${listId}-${active.value}`)?.scrollIntoView({ block: 'nearest' });
}

function choose(o: (typeof all)[number] | undefined) {
  if (!o) return;
  emit('update:modelValue', o.code);
  stop();
}

function onFocusOut(e: FocusEvent) {
  // Only the search input leaving closes the list (the text being replaced by the input also
  // fires focusout, and must not close it).
  if (!editing.value || e.target !== input.value) return;
  const next = e.relatedTarget as Node | null;
  if (!next || !(e.currentTarget as HTMLElement).contains(next)) stop();
}

defineExpose({ start });
</script>
