// v-scroll-region="label": δίχτυ ασφαλείας για περιοχές με οριζόντια κύλιση (π.χ. πίνακες).
// Όταν το περιεχόμενο ΔΕΝ χωράει, η περιοχή γίνεται εστιάσιμη (tabindex=0) με ρόλο region και όνομα,
// ώστε να κυλά και με τα βέλη του πληκτρολογίου (WCAG 2.1.1, axe «scrollable-region-focusable»).
// Όταν χωράει, δεν μπαίνει περιττή στάση στο Tab.
function update(el, label) {
  const scrolls = el.scrollWidth > el.clientWidth + 1;
  if (scrolls) {
    el.setAttribute('tabindex', '0');
    el.setAttribute('role', 'region');
    el.setAttribute('aria-label', label);
  } else {
    el.removeAttribute('tabindex');
    el.removeAttribute('role');
    el.removeAttribute('aria-label');
  }
}

export const vScrollRegion = {
  mounted(el, { value }) {
    el._srLabel = value;
    el._srObserver = new ResizeObserver(() => update(el, el._srLabel));
    el._srObserver.observe(el);
    if (el.firstElementChild) el._srObserver.observe(el.firstElementChild);
    update(el, value);
  },
  updated(el, { value }) {
    el._srLabel = value;
    update(el, value);
  },
  unmounted(el) {
    el._srObserver?.disconnect();
  },
};
