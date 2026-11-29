<script setup>
// Ορισμός κωδικού από πρόσκληση ή «Ξεχάσατε τον κωδικό;».
import { onMounted, ref } from 'vue';
import { useRoute } from 'vue-router';
import { get, post } from '@/api/client';
import { t, lp } from '@/i18n';
import { usePageTitle, announce } from '@/composables/core';

const route = useRoute();
const info = ref(null);
const invalid = ref(false);
const password = ref('');
const error = ref(null);
const done = ref(false);

usePageTitle(() => t('staff.resetTitle'));
onMounted(async () => {
  try {
    info.value = await get(`/staff/password/token/${route.params.token}`);
  } catch {
    invalid.value = true;
  }
});

async function save() {
  error.value = null;
  try {
    await post('/staff/password/reset', { token: route.params.token, password: password.value });
    done.value = true;
    announce(t('staff.resetDone'));
  } catch (e) {
    error.value = e;
    announce(t(e.data?.fields?.password || e.code), 'assertive');
  }
}
</script>

<template>
  <div class="container narrow">
    <h1>{{ t('staff.resetTitle') }}</h1>
    <p v-if="invalid" class="callout callout-warn">{{ t('errors.linkExpired') }}</p>
    <template v-else-if="done">
      <p role="status" class="callout callout-ok">{{ t('staff.resetDone') }}</p>
      <RouterLink class="btn btn-primary" :to="lp('/staff/login')">{{ t('staff.login') }}</RouterLink>
    </template>
    <form v-else-if="info" novalidate @submit.prevent="save">
      <p>{{ info.name }} · {{ info.email }}</p>
      <input type="email" :value="info.email" autocomplete="username" class="sr-only" tabindex="-1" aria-hidden="true" readonly />
      <div class="field">
        <label for="field-password">{{ t('staff.newPassword') }}</label>
        <input
          id="field-password"
          v-model="password"
          type="password"
          autocomplete="new-password"
          minlength="10"
          :aria-invalid="error ? 'true' : undefined"
          :aria-describedby="error ? 'pw-error' : undefined"
        />
        <p v-if="error" id="pw-error" class="field-error">{{ t(error.data?.fields?.password || error.code) }}</p>
      </div>
      <div class="actions">
        <button type="submit" class="btn btn-primary btn-block">{{ t('common.save') }}</button>
      </div>
    </form>
  </div>
</template>

<style scoped>
.narrow { max-width: 28rem; }
</style>
