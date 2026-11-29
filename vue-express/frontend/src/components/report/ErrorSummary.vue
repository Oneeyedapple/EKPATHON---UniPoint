<script setup>
// Σύνοψη λαθών πάνω από τη φόρμα. Κάθε λάθος είναι σύνδεσμος στο πεδίο.
import { computed, nextTick, ref, watch } from 'vue';
import { t } from '@/i18n';

const props = defineProps({ errors: { type: Object, default: () => ({}) }, params: { type: Object, default: () => ({}) } });
const list = computed(() => Object.entries(props.errors).filter(([, v]) => v));
const box = ref(null);

watch(list, async (l) => {
  if (l.length) {
    await nextTick();
    box.value?.focus();
  }
});

function go(field) {
  document.getElementById(`field-${field}`)?.focus();
}
</script>

<template>
  <div v-if="list.length" ref="box" class="callout-danger summary" role="alert" tabindex="-1">
    <h2 class="summary-title">{{ t('errors.summary', { n: list.length }) }}</h2>
    <ul>
      <li v-for="[field, key] in list" :key="field">
        <a :href="`#field-${field}`" @click.prevent="go(field)">{{ t(key, params) }}</a>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.summary { margin: 1rem 0; }
.summary-title { font-size: 1.05rem; margin: 0 0 0.3rem; }
.summary ul { margin: 0; padding-left: 1.2rem; }
</style>
