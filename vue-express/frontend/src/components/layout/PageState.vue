<script setup>
// Κάθε οθόνη έχει τρεις καταστάσεις: φόρτωση, κενή, σφάλμα (με «Δοκιμή ξανά»).
import { t } from '@/i18n';
defineProps({
  loading: Boolean,
  error: { type: Object, default: null },
  empty: Boolean,
  emptyText: { type: String, default: '' },
});
defineEmits(['retry']);
</script>

<template>
  <div v-if="loading" class="state muted" role="status">{{ t('common.loading') }}</div>
  <div v-else-if="error" class="callout callout-danger" role="alert">
    <p><strong>{{ t('common.errorTitle') }}.</strong> {{ t(error.code || 'errors.server') }}</p>
    <button type="button" class="btn" @click="$emit('retry')">{{ t('common.retry') }}</button>
  </div>
  <p v-else-if="empty" class="callout">{{ emptyText }}</p>
  <slot v-else />
</template>

<style scoped>
.state { padding: 1rem 0; }
</style>
