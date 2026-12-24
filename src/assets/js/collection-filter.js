// Keep every entry available when scripts are disabled.
(function () {
  'use strict';
  function mount() {
    const tools = document.querySelector('[data-filter-tools]');
    if (!tools || !tools.hidden) return;
    const input = tools.querySelector('input');
    const status = tools.querySelector('[data-filter-status]');
    const rows = document.querySelectorAll('[data-entry-list] > li');
    function filter() {
      const query = input.value.trim().toLowerCase();
      let count = 0;
      for (const row of rows) {
        row.hidden = !row.textContent.toLowerCase().includes(query);
        if (!row.hidden) count++;
      }
      status.textContent = !query
        ? ''
        : count
          ? count + (count === 1 ? ' result' : ' results')
          : 'No matches. Try another search.';
    }
    tools.hidden = false;
    input.addEventListener('input', filter);
    filter();
  }
  window.PageLifecycle.onReady(mount);
  window.PageLifecycle.onPageLoaded(mount);
})();
