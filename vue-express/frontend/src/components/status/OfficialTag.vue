<script setup>
// Επίσημη κατάσταση ως ετικέτα. Για το κοινό, «Ελήφθη» και «Το είδαμε» (γλώσσα του ιδρύματος)
// γίνονται «Στάλθηκε στο ίδρυμα» και «Το ίδρυμα το είδε»· τα κουμπιά του προσωπικού κρατούν το «Το είδαμε».
import { computed } from 'vue';
import { t } from '@/i18n';
import { PUBLIC_STATUS } from '@/utils/statusText';
const props = defineProps({ status: { type: String, required: true }, withLabel: { type: Boolean, default: false } });
const label = computed(() => t(PUBLIC_STATUS.includes(props.status) ? `status.${props.status}.public` : `status.${props.status}.label`));
</script>

<template>
  <span class="tag"><span v-if="withLabel" class="sr-only">{{ t('place.officialLabel') }}: </span>{{ label }}</span>
</template>
