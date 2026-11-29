<script setup>
import { t } from '@/i18n';
defineProps({ status: { type: String, required: true }, withLabel: { type: Boolean, default: false } });
</script>

<template>
  <span class="tag"><span v-if="withLabel" class="sr-only">{{ t('place.officialLabel') }}: </span>{{ t(`status.${status}.label`) }}</span>
</template>
