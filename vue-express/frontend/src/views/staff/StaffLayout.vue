<script setup>
// Πλευρικό μενού για προσωπικό και ομάδα (στο κινητό γίνεται οριζόντια λίστα πάνω).
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { t, lp, pick } from '@/i18n';
import { staff, logout } from '@/composables/useStaff';

const route = useRoute();
const router = useRouter();
const isOps = computed(() => staff.me?.role === 'ops');
const links = computed(() => {
  const l = [];
  if (isOps.value) {
    l.push(
      { to: lp('/ops'), label: t('ops.overview'), exact: true },
      { to: lp('/ops/qr'), label: t('ops.qr') },
      { to: lp('/ops/review'), label: t('ops.review') },
      { to: lp('/ops/institutions'), label: t('ops.institutions') },
      { to: lp('/ops/demo'), label: t('ops.demo') },
    );
  }
  l.push({ to: lp('/staff'), label: t('staff.incidents'), exact: true }, { to: lp('/staff/places'), label: t('staff.places') });
  if (['inst_admin', 'ops'].includes(staff.me?.role)) l.push({ to: lp('/staff/settings'), label: t('staff.settings') });
  return l;
});
const isCurrent = (l) => (l.exact ? route.path === l.to : route.path.startsWith(l.to));

async function out() {
  await logout();
  router.push(lp('/staff/login'));
}
</script>

<template>
  <div class="staff">
    <aside class="side no-print">
      <p class="who">
        <strong>{{ staff.me?.name }}</strong><br />
        <span class="muted">{{ t(`staff.roles.${staff.me?.role}`) }}<template v-if="staff.me?.institution"> · {{ pick(staff.me.institution.short) }}</template></span>
      </p>
      <nav :aria-label="isOps ? t('ops.nav') : t('staff.nav')">
        <ul class="plain">
          <li v-for="l in links" :key="l.to">
            <RouterLink :to="l.to" :aria-current="isCurrent(l) ? 'page' : undefined" class="side-link">{{ l.label }}</RouterLink>
          </li>
        </ul>
      </nav>
      <div class="side-foot">
        <RouterLink :to="lp('/')">{{ t('staff.public') }}</RouterLink>
        <button type="button" class="btn btn-small" @click="out">{{ t('staff.logout') }}</button>
      </div>
    </aside>
    <div class="staff-main">
      <RouterView />
    </div>
  </div>
</template>

<style scoped>
.staff { max-width: 80rem; margin: 0 auto; padding: 1rem; display: grid; grid-template-columns: minmax(0, 1fr); gap: 1rem; }
.side { border: 1px solid var(--border-soft); border-radius: 0.75rem; padding: 0.75rem; background: var(--surface); }
.who { margin-bottom: 0.5rem; }
.side ul { display: flex; flex-wrap: wrap; gap: 0.25rem; }
.side-link { display: block; padding: 0.55rem 0.75rem; border-radius: 0.5rem; text-decoration: none; font-weight: 700; min-height: 2.75rem; }
.side-link[aria-current='page'] { background: var(--primary); color: var(--primary-text); }
.side-foot { display: flex; flex-wrap: wrap; gap: 0.75rem; align-items: center; justify-content: space-between; margin-top: 0.75rem; }
.staff-main { min-width: 0; }
@media (min-width: 60rem) {
  .staff { grid-template-columns: 15rem minmax(0, 1fr); align-items: start; }
  .side { position: sticky; top: 1rem; }
  .side ul { display: block; }
}
@media print { .staff { display: block; padding: 0; } }
</style>
