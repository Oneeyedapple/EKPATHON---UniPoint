<script setup>
// Δήλωση προσβασιμότητας, με τη δομή του ευρωπαϊκού υποδείγματος (Εκτελεστική Απόφαση (ΕΕ) 2018/1523):
// πρότυπο, κατάσταση συμμόρφωσης, μη προσβάσιμο περιεχόμενο, πώς ελέγχθηκε, επικοινωνία, ημερομηνία.
import { t, tm } from '@/i18n';
import { usePageTitle } from '@/composables/core';

const CONTACT = 'team@unipoint.gr';
usePageTitle(() => t('accessibility.title'));
const parts = (text) => text.split('{email}');
</script>

<template>
  <h1>{{ t('accessibility.title') }}</h1>
  <p class="lead">{{ t('accessibility.lead') }}</p>
  <section v-for="(s, i) in tm('accessibility.sections')" :key="i" :aria-labelledby="`a11y-s${i}`" class="statement-part">
    <h2 :id="`a11y-s${i}`">{{ s.h }}</h2>
    <p v-for="(p, j) in s.p || []" :key="j">
      <template v-if="p.includes('{email}')">{{ parts(p)[0] }}<a :href="`mailto:${CONTACT}`">{{ CONTACT }}</a>{{ parts(p)[1] }}</template>
      <template v-else>{{ p }}</template>
    </p>
    <ul v-if="s.items">
      <li v-for="(it, j) in s.items" :key="j">{{ it }}</li>
    </ul>
  </section>
  <p class="muted updated">{{ t('accessibility.updated') }}</p>
</template>

<style scoped>
.statement-part { max-width: 72ch; }
.statement-part h2 { font-size: var(--fs-lg); margin: var(--space-6) 0 var(--space-2); }
.statement-part ul { padding-left: 1.2rem; }
.statement-part li { margin-bottom: var(--space-2); }
.updated { margin-top: var(--space-6); }
</style>
