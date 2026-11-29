<script setup>
// Ίδια φίλτρα για Χάρτη και Λίστα: κανονικά πεδία φόρμας με ετικέτες, συγχρονισμένα με το URL.
import { computed } from 'vue';
import { CATEGORIES } from '@unipoint/shared/constants';
import { t, pick } from '@/i18n';
import UiSelect from '@/components/ui/UiSelect.vue';

const props = defineProps({
  institutions: { type: Array, default: () => [] },
  withSort: Boolean,
});
const model = defineModel({ type: Object, required: true }); // { institution, category, level, sort }

const instOptions = computed(() => [
  { value: '', label: t('common.all') },
  ...props.institutions.map((i) => ({ value: i.slug, label: pick(i.short) })),
]);
const catOptions = computed(() => [{ value: '', label: t('common.all') }, ...CATEGORIES.map((c) => ({ value: c, label: t(`categories.${c}.label`) }))]);
const levelOptions = computed(() => [
  { value: '', label: t('filters.anyStatus') },
  ...['1', '2', '3'].map((lv) => ({ value: lv, label: t(`levels.${lv}.label`) })),
]);
const sortOptions = computed(() => [
  { value: 'newest', label: t('filters.newest') },
  { value: 'oldest', label: t('filters.oldest') },
]);
</script>

<template>
  <fieldset class="filters">
    <legend>{{ t('filters.title') }}</legend>
    <div class="filter-grid">
      <UiSelect id="f-inst" v-model="model.institution" :label="t('filters.institution')" :options="instOptions" />
      <UiSelect id="f-cat" v-model="model.category" :label="t('filters.category')" :options="catOptions" />
      <UiSelect id="f-level" v-model="model.level" :label="t('filters.status')" :options="levelOptions" />
      <UiSelect v-if="withSort" id="f-sort" v-model="model.sort" :label="t('filters.sort')" :options="sortOptions" />
    </div>
  </fieldset>
</template>

<style scoped>
.filters {
  margin: var(--space-3) 0 var(--space-5);
  padding: var(--space-4) var(--space-5) var(--space-5);
  border: 1px solid var(--border-soft);
  border-radius: var(--radius-lg);
  background: var(--surface);
  box-shadow: var(--shadow-sm);
}
.filters legend {
  float: left;
  width: 100%;
  margin: 0 0 var(--space-3);
  padding: 0;
  color: var(--text-2);
  font-size: var(--fs-xs);
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
}
.filter-grid { clear: both; display: grid; gap: var(--space-3) var(--space-4); grid-template-columns: repeat(auto-fit, minmax(min(100%, 14.5rem), 1fr)); }
</style>
