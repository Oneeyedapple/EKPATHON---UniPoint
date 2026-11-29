<script setup>
// Ίδια φίλτρα για Χάρτη και Λίστα: κανονικά πεδία φόρμας με ετικέτες, συγχρονισμένα με το URL.
import { CATEGORIES } from '@unipoint/shared/constants';
import { t, pick } from '@/i18n';

defineProps({
  institutions: { type: Array, default: () => [] },
  withSort: Boolean,
});
const model = defineModel({ type: Object, required: true }); // { institution, category, level, sort }
</script>

<template>
  <fieldset class="filters">
    <legend>{{ t('filters.title') }}</legend>
    <div class="filter-grid">
      <div>
        <label for="f-inst">{{ t('filters.institution') }}</label>
        <select id="f-inst" v-model="model.institution">
          <option value="">{{ t('common.all') }}</option>
          <option v-for="i in institutions" :key="i.slug" :value="i.slug">{{ pick(i.short) }}</option>
        </select>
      </div>
      <div>
        <label for="f-cat">{{ t('filters.category') }}</label>
        <select id="f-cat" v-model="model.category">
          <option value="">{{ t('common.all') }}</option>
          <option v-for="c in CATEGORIES" :key="c" :value="c">{{ t(`categories.${c}.label`) }}</option>
        </select>
      </div>
      <div>
        <label for="f-level">{{ t('filters.status') }}</label>
        <select id="f-level" v-model="model.level">
          <option value="">{{ t('filters.anyStatus') }}</option>
          <option v-for="lv in ['1', '2', '3']" :key="lv" :value="lv">{{ t(`levels.${lv}.label`) }}</option>
        </select>
      </div>
      <div v-if="withSort">
        <label for="f-sort">{{ t('filters.sort') }}</label>
        <select id="f-sort" v-model="model.sort">
          <option value="newest">{{ t('filters.newest') }}</option>
          <option value="oldest">{{ t('filters.oldest') }}</option>
        </select>
      </div>
    </div>
  </fieldset>
</template>

<style scoped>
.filters { margin: 0.5rem 0 1rem; }
.filter-grid { display: grid; gap: 0.75rem; grid-template-columns: repeat(auto-fit, minmax(min(100%, 11rem), 1fr)); }
.filter-grid label { display: block; margin-bottom: 0.25rem; font-size: 0.95rem; }
</style>
