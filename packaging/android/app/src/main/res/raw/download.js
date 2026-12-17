// WebView does not handle <a download> for local Blob URLs. Keep the Blob in
// the renderer and transfer one bounded slice per acknowledgement from Android.
(() => {
  document.getElementById('fullscreen').hidden = true;
  window.addEventListener('message', event => {
    if (event.data !== 'feather-trail:downloads' || event.ports.length !== 1) return;
    const port = event.ports[0];
    let pending = false, file, position = 0;
    document.addEventListener('click', async event => {
      const link = event.target.closest('a[download]');
      if (!link) return;
      event.preventDefault();
      if (pending) return;
      if (!link.href.startsWith('blob:' + location.origin + '/') &&
          !link.href.startsWith('data:image/jpeg;base64,')) return;
      try {
        pending = true;
        file = await (await fetch(link.href)).blob();
        position = 0;
        port.postMessage('save:' + link.download);
      } catch {
        port.postMessage('failed');
      }
    }, true);
    port.onmessage = async ({data}) => {
      if (data !== 'next') { file = null; pending = false; return; }
      if (position === file.size) { port.postMessage('done'); return; }
      const slice = file.slice(position, position + 192 * 1024);
      position += slice.size;
      const reader = new FileReader();
      reader.onload = () => port.postMessage(reader.result.split(',')[1]);
      reader.onerror = () => port.postMessage('failed');
      reader.readAsDataURL(slice);
    };
  }, {once: true});
})();
