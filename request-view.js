// The page of requests has two views (DA-FR-256): the form belongs to «Рейсы», the list with the
// chat belongs to «Кабинет». A guest sees the form in both.
(() => {
  const { body } = document;
  function show() {
    const query = new URLSearchParams(location.search);
    const form = location.hash === '#new-request' || (query.has('type') && !location.hash);
    body.dataset.view = form ? 'form' : 'list';
    for (const link of document.querySelectorAll('.request-views a'))
      if ((link.hash === '#new-request') === form) link.setAttribute('aria-current', 'true');
      else link.removeAttribute('aria-current');
    const flights = document.querySelector('.nav-links [data-place="flights"]');
    const cabinet = document.querySelector('.nav-cabinet');
    (form ? flights : cabinet)?.setAttribute('aria-current', 'page');
    (form ? cabinet : flights)?.removeAttribute('aria-current');
  }
  show();
  addEventListener('hashchange', () => {
    show();
    scrollTo({ top: 0, behavior: 'instant' });
  });
})();
