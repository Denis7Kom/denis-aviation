(() => {
  if (!('serviceWorker' in navigator)) return;
  // Resolve from the script shared by root and nested directory pages.
  const worker = new URL('./sw.js', document.currentScript.src);
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(worker).catch((error) => {
      console.warn('Offline support could not be started:', error);
    });
  });
})();
