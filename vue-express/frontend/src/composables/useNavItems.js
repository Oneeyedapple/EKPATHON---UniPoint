// Οι πέντε δημόσιες ενότητες: ΜΙΑ πηγή για την πλοήγηση του υπολογιστή, την κάτω μπάρα
// του κινητού και το υποσέλιδο, ώστε να μένουν πάντα ίδιες και στην ίδια σειρά.
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { lp } from '@/i18n';

export function useNavItems() {
  const route = useRoute();
  const items = computed(() => [
    { id: 'report', to: lp('/'), icon: 'report' },
    { id: 'map', to: lp('/map'), icon: 'map' },
    { id: 'list', to: lp('/list'), icon: 'list' },
    { id: 'index', to: lp('/index'), icon: 'index' },
    { id: 'help', to: lp('/help'), icon: 'help' },
  ]);
  const active = computed(() => route.meta.tab);
  return { items, active };
}
