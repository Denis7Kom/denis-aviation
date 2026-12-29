// The form and the earlier requests share the page (DA-FR-256). The address says where the visitor
// came from: the form belongs to «Рейсы», the list with the chat to «Кабинет».
(() => {
  function light() {
    const query = new URLSearchParams(location.search);
    const form = location.hash === '#new-request' || (query.has('type') && !location.hash);
    const flights = document.querySelector('.nav-links [data-place="flights"]');
    const cabinet = document.querySelector('.nav-cabinet');
    (form ? flights : cabinet)?.setAttribute('aria-current', 'page');
    (form ? cabinet : flights)?.removeAttribute('aria-current');
  }
  light();
  addEventListener('hashchange', light);
})();
