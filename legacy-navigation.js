(() => {
  const links = JSON.parse(document.getElementById('legacy-links').textContent);
  function visitLegacyLink() {
    let hash;
    try {
      hash = decodeURIComponent(location.hash.slice(1));
    } catch {
      return;
    }
    if (!Object.hasOwn(links, hash)) return;
    const target = new URL(links[hash], location.href);
    target.search = location.search;
    target.hash = location.hash;
    location.replace(target);
  }
  visitLegacyLink();
  window.addEventListener('hashchange', visitLegacyLink);
})();
