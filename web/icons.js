const icon = (() => {
  const paths = {
    mail:'M4 4h16q2 0 2 2v12q0 2-2 2H4q-2 0-2-2V6q0-2 2-2ZM3 6l9 7 9-7M3 18l6-6m12 6-6-6',
    swap:'M3 7h17l-4-4M21 17H4l4 4',
    butterfly:'M12 10C9 5 2 1 2 5c0 4 1 7 5 8-5 2-4 8 0 7 3 0 5-5 5-8 0 3 2 8 5 8 4 1 5-5 0-7 4-1 5-4 5-8 0-4-7 0-10 5Zm0 0q0-5-3-7m3 7q0-5 3-7',
    pin:'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z M15 10a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
    down:'m6 9 6 6 6-6',next:'m9 6 6 6-6 6',back:'m15 6-6 6 6 6',
    book:'M12 6C9 4 5 4 2 4.5V19q5-1 10 1 5-2 10-1V4.5C19 4 15 4 12 6v14',
    audio:'M3 9h4l5-4v14l-5-4H3Z M16 8a6 6 0 0 1 0 8 M19 5a10 10 0 0 1 0 14',
    silent:'M3 9h4l5-4v14l-5-4H3Z M16 10l5 5m0-5-5 5',
    open:'M8.5 4H4v4.5M15.5 4H20v4.5m0 7V20h-4.5m-7 0H4v-4.5',
    shrink:'M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5',
    help:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M9 9a3 3 0 1 1 5 2.24c-1.26 1.08-2 1.3-2 2.76m0 3v.25',
    meter:'M8 4H3v4m13-4h5v4m0 8v4h-5M3 16v4h5m8-8a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
    plus:'M5 12h14M12 5v14',minus:'M5 12h14',
    focus:'M9 3H5Q3 3 3 5v4M15 3h4q2 0 2 2v4M3 15v4q0 2 2 2h4m6 0h4q2 0 2-2v-4M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
    waves:'M2 10v4m4-7v10m4-14v18m4-13v8m4-11v14m4-9v4',
    image:'M4 3.5h16a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2ZM2 17l5-5 4 4 5-6 6 7M10 8a1.5 1.5 0 1 1-3 0 1.5 1.5 0 1 1 3 0',
    drag:'M2 12h20m-10-10v20M5 9l-3 3 3 3m14-6 3 3-3 3M9 5l3-3 3 3M9 19l3 3 3-3',
    mouse:'M5 9a7 7 0 0 1 14 0v6a7 7 0 0 1-14 0V9ZM12 6v4',
    pointer:'M4 3l6 17 2.8-7.2L20 10 4 3ZM14 14l6 6',
    close:'M5 5l14 14M5 19 19 5',check:'m4 12 5 5L20 6',
    restore:'M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4M12 16V3m-5 5 5-5 5 5',
    search:'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
    download:'M3 15v4a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-4M12 3v12m-5-5 5 5 5-5',
    trash:'M3 6h18M9 6V3h6v3M5 6l1 15h12l1-15M10 10v7m4-7v7',
    wing:'M3 19c6-2 7-8 8-11 1-3 6-4 11-5-3 3-4 5-5 8l-5 2 3 1c-3 4-7 4-12 5ZM2 11h4M4 7h4',
    gyro:'M12 2a4.5 10 0 1 0 .01 0ZM2 12a10 4.5 0 1 0 0-.01ZM10 12a2 2 0 1 0 4 0 2 2 0 1 0-4 0Z',
    feed:'M4 4h16q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V6q0-2 2-2ZM8 21h8M6 14l4-5 4 4 2-2 3 3M16 7h.1',
    camera:'M4 7h3l2-3h6l2 3h3a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2ZM16 13a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
    leaf:'M5 19C-2 9 14 6 20 3c0 13-4 18-15 16ZM3 21l10-10'
  };
  function svg(name) {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="'+paths[name]+'"/></svg>';
  }
  document.querySelectorAll('[data-icon]').forEach(el=>el.innerHTML=svg(el.dataset.icon));
  return svg;
})();
