<script setup>
// Ένδειξη κοινότητας: χρώμα + εικονίδιο διαφορετικού σχήματος + κείμενο. Ποτέ μόνο χρώμα.
import { computed } from 'vue';
import { LEVEL_STYLE } from '@unipoint/shared/status';
import { t } from '@/i18n';
import AppIcon from '@/components/AppIcon.vue';

const props = defineProps({ level: { type: Number, default: 0 } });
const style = computed(() => LEVEL_STYLE[props.level] ?? LEVEL_STYLE[0]);
</script>

<template>
  <span class="badge" :class="`tone-${style.tone}`">
    <AppIcon :name="style.icon" />
    <span>{{ t(`levels.${level}.label`) }}</span>
  </span>
</template>
