(() => {
  const tabList = document.querySelector('[data-experiment-tabs]');
  if (!tabList) return;
  const tabs = [...tabList.querySelectorAll('a')];
  const panels = tabs.map(tab => document.getElementById(tab.hash.slice(1)));
  if (panels.some(panel => !panel)) return;

  tabList.setAttribute('role', 'tablist');
  tabs.forEach((tab, index) => {
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', panels[index].id);
    panels[index].setAttribute('role', 'tabpanel');
    panels[index].setAttribute('aria-labelledby', tab.id);
  });

  const appendixAnchors = new Set(['candidate-example', 'estimate-baseline', 'estimate-metric', 'judgment-baseline', 'judgment-confidence', 'judgment-note', 'repeat-estimate', 'repeat-judgment',
    'tooluniverse-flow', 'tooluniverse-flow-title', 'tab-tooluniverse-flow',
    'estimate-cases', 'estimate-masked', 'estimate-masked-cases', 'estimate-masked-title', 'judgment-cases', 'pilot-masked', 'pilot-masked-cases', 'pilot-masked-title', 'pilot-v2-02', 'pilot-v2-03', 'pilot-v2-05', 'pilot-v2-06', 'pilot-v2-14', 'pilot-v2-15', 'tool-pilot-cases']);

  let selected = 0;
  let pendingScroll = 0;

  function update() {
    let target;
    try {
      const anchor = decodeURIComponent(location.hash.slice(1));
      if (appendixAnchors.has(anchor)) {
        const appendix = new URL('early-no-tool.html', location.href);
        appendix.hash = anchor === 'tab-tooluniverse-flow' ? 'tooluniverse-flow' : anchor;
        location.replace(appendix.href);
        return;
      }
      target = document.getElementById(anchor);
    } catch {
      target = null;
    }
    const panel = target?.closest('[data-experiment-panel]');
    selected = panel ? panels.indexOf(panel) : target?.id === 'overview' ? selected : 0;
    tabs.forEach((tab, index) => {
      const active = index === selected;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      panels[index].hidden = !active;
    });
    cancelAnimationFrame(pendingScroll);
    if (panel) {
      pendingScroll = requestAnimationFrame(() => {
        if (target === panel) {
          window.scrollTo(0, 0);
        } else {
          target.scrollIntoView({ block: 'start' });
        }
      });
    }
  }

  function activate(tab) {
    if (location.hash !== tab.hash) {
      // Keep a shareable tab URL without the browser's fragment jump.
      history.pushState(null, '', tab.hash);
    }
    update();
  }

  tabList.addEventListener('click', event => {
    const tab = event.target.closest('[role="tab"]');
    if (!tabs.includes(tab) || event.defaultPrevented || event.button !== 0
      || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    activate(tab);
  });

  tabList.addEventListener('keydown', event => {
    const index = tabs.indexOf(event.target);
    if (index === -1) return;
    let next;
    if (event.key === 'ArrowRight') next = (index + 1) % tabs.length;
    if (event.key === 'ArrowLeft') next = (index - 1 + tabs.length) % tabs.length;
    if (event.key === 'Home') next = 0;
    if (event.key === 'End') next = tabs.length - 1;
    if (next === undefined) return;
    event.preventDefault();
    tabs[next].focus({ preventScroll: true });
    activate(tabs[next]);
  });
  window.addEventListener('hashchange', update);
  update();
})();
