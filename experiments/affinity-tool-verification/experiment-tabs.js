(() => {
  const tabList = document.querySelector('[data-result-tabs="condition"]');
  const tabs = [...tabList.querySelectorAll('a')];
  const panels = tabs.map(tab => document.getElementById(tab.hash.slice(1)));
  if (panels.some(panel => !panel)) return;

  const experimentResults = [
    { panelId: 'estimate', comparisonId: 'pkd-repeat-comparison' },
    { panelId: 'judgment', comparisonId: 'candidate-repeat-comparison' },
    { panelId: 'tool-pilot', comparisonId: 'threshold-repeat-comparison' },
    { panelId: 'conflict', comparisonId: 'conflict-results' },
  ];
  const conditionLabels = { 'tu-hidden': 'Kd 가림', 'tu-shown': 'Kd 제공' };
  const conditionEvidence = {
    'no-tool': '공통 입력만 모델에 전달.',
    structure: '모델이 요청하면 포켓 탐지·도킹·자세 검사 결과를 전달.',
    tooluniverse: '같은 조회 기록에서 실측 Kd를 가리거나 제공한 응답을 비교.',
  };
  const cardTemplate = document.getElementById('condition-result-card');

  function projectTable(source, conditions) {
    const table = source.cloneNode(false);
    const head = source.tHead.cloneNode(true);
    const modelOnly = conditions.length === 1;
    table.classList.add('condition-model-table');
    if (modelOnly) {
      head.rows[0].deleteCell(0);
      table.classList.add('condition-model-only');
    }
    table.append(head);
    const body = table.createTBody();
    conditions.forEach(condition => {
      const row = source.querySelector(`tbody tr[data-result-condition="${condition}"]`).cloneNode(true);
      if (modelOnly) {
        row.deleteCell(0);
      } else {
        const heading = row.cells[0];
        const detail = heading.querySelector('small');
        heading.textContent = conditionLabels[condition];
        if (detail) heading.append(detail);
      }
      body.append(row);
    });
    return table;
  }

  function addResultNotes(source, content, condition) {
    const takeaways = document.createElement('ul');
    takeaways.className = 'repeat-takeaways';
    source.querySelectorAll('[data-condition-result-note]').forEach(note => {
      if (!['all', condition].includes(note.dataset.conditionResultNote)) return;
      if (note.matches('li')) takeaways.append(note.cloneNode(true));
      else content.append(note.cloneNode(true));
    });
    if (takeaways.children.length) content.append(takeaways);
  }

  function scopeMethodIds(method, cardId) {
    [method, ...method.querySelectorAll('[id]')].forEach(element => {
      element.id = `${cardId}-${element.id}`;
    });
    method.querySelectorAll('[aria-labelledby]').forEach(element => {
      element.setAttribute('aria-labelledby', `${cardId}-${element.getAttribute('aria-labelledby')}`);
    });
  }

  function addMethod(card, source, conditions, condition) {
    const method = source.cloneNode(true);
    method.classList.remove('experiment-area');
    method.removeAttribute('aria-labelledby');
    method.querySelector('.experiment-area-title').remove();
    const prompt = method.querySelector('.experiment-prompts');
    card.querySelector('.condition-records').before(prompt);

    const evidence = conditionEvidence[condition];
    if (evidence) {
      method.querySelector('.repeat-method-flow li:nth-child(2) span').textContent = evidence;
      const step = method.querySelector('[data-condition-method-step]');
      if (step) step.textContent = evidence;
    }
    const evidenceGrid = method.querySelector('.estimate-evidence-grid');
    if (evidenceGrid) {
      evidenceGrid.querySelectorAll('[data-method-evidence]').forEach(block => {
        if (block.dataset.methodEvidence !== condition) block.remove();
      });
      if (!evidenceGrid.children.length) {
        evidenceGrid.previousElementSibling.remove();
        evidenceGrid.remove();
      }
    }
    const sourceNote = method.querySelector('[data-paper-source-note]');
    if (sourceNote && condition !== 'tooluniverse') {
      sourceNote.textContent = condition === 'structure'
        ? 'DOI는 질문에 포함. 모델이 요청하면 구조 근거를 전달.'
        : '이 조건에서 모델에 준 논문 정보는 질문에 포함한 DOI.';
    }

    const example = method.querySelector('.repeat-example');
    const exampleRows = example.querySelectorAll('[data-example-condition]');
    exampleRows.forEach(row => {
      if (!conditions.includes(row.dataset.exampleCondition)) row.remove();
    });
    if (exampleRows.length && !example.tBodies[0].rows.length) {
      method.querySelector('#' + example.getAttribute('aria-labelledby')).remove();
      example.remove();
    }
    scopeMethodIds(method, card.id);
    card.querySelector('.condition-method').append(method);
  }

  function addRecords(card, source, conditions) {
    const details = card.querySelector('.condition-records');
    details.addEventListener('toggle', () => {
      if (!details.open || details.querySelector('.repeat-records')) return;
      const records = source.cloneNode(true);
      records.removeAttribute('id');
      if (conditions[0] !== 'conflict') {
        records.querySelectorAll('.repeat-run-group').forEach(group => {
          const scroll = group.querySelector(':scope > .pilot-table-scroll');
          const answer = scroll?.querySelector('[data-response-key]');
          if (!answer) return;
          const arm = answer.dataset.responseKey.split(':')[3];
          if (!conditions.includes(arm)) group.remove();
          else if (conditions.length === 1) group.replaceWith(scroll);
        });
      }
      details.append(records);
    });
  }

  function createResultCard({ panelId, comparisonId }, conditions, conditionPanel) {
    const panel = document.getElementById(panelId);
    const source = document.getElementById(comparisonId);
    const card = cardTemplate.content.firstElementChild.cloneNode(true);
    const condition = conditionPanel.id.slice('condition-'.length);
    card.id = `${conditionPanel.id}-${panelId}`;
    const title = panel.querySelector('.section-title');
    const method = panel.querySelector('.comparison-setup');
    card.querySelector('h3').textContent = title.textContent;
    card.querySelector('.condition-result-question').textContent = method.querySelector('.method figcaption').textContent;
    const content = card.querySelector('.condition-result-content');
    if (condition === 'structure' && panelId === 'judgment') {
      content.append(source.querySelector('[data-structure-summary]').cloneNode(true));
    } else {
      const table = source.querySelector('.repeat-overview');
      const isConflict = panelId === 'conflict';
      if (isConflict) {
        const scroll = table.parentElement.cloneNode(false);
        scroll.append(table.cloneNode(true));
        content.append(scroll);
      } else {
        content.append(projectTable(table, conditions));
      }
    }
    addResultNotes(source, content, condition);
    addMethod(card, method, conditions, condition);
    addRecords(card, panel.querySelector('.repeat-records'), conditions);
    return card;
  }

  document.querySelectorAll('[data-condition-results]').forEach(container => {
    const conditions = container.dataset.conditionResults.split(' ');
    const sources = experimentResults.filter(result => (result.panelId === 'conflict') === (conditions[0] === 'conflict'));
    container.append(...sources.map(source => createResultCard(source, conditions, container.parentElement)));
  });

  document.getElementById('experiment-source-material').hidden = true;
  tabList.hidden = false;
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

  function visibleAnchor(anchor) {
    const target = document.getElementById(anchor) ?? document.getElementById(anchor.replace(/^tab-/, ''));
    const source = target?.closest('[data-experiment-panel]');
    if (!source) return target;

    // Old experiment links open the corresponding card in the condition view.
    const conditionId = source.id === 'conflict' ? 'condition-conflict' : 'condition-no-tool';
    const card = document.getElementById(`${conditionId}-${source.id}`);
    if (target.closest('.comparison-setup')) {
      return document.getElementById(`${card.id}-${target.id}`) ?? card.querySelector('.condition-method');
    }
    if (target.closest('.experiment-records')) return card.querySelector('.condition-records');
    if (target.closest('.experiment-comparison')) return card.querySelector('.condition-result-content');
    return card;
  }

  let selected = 0;
  let pendingScroll = 0;

  function update() {
    let anchor = '';
    try {
      anchor = decodeURIComponent(location.hash.slice(1));
    } catch {
      // A malformed fragment can fall back to the default view.
    }
    if (appendixAnchors.has(anchor)) {
      const appendix = new URL('early-no-tool.html', location.href);
      appendix.hash = anchor === 'tab-tooluniverse-flow' ? 'tooluniverse-flow' : anchor;
      location.replace(appendix.href);
      return;
    }

    const target = visibleAnchor(anchor);
    const panel = target?.closest('[data-condition-panel]');
    if (panel) selected = panels.indexOf(panel);
    else if (!anchor) selected = 0;
    tabs.forEach((tab, index) => {
      const active = index === selected;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      panels[index].hidden = !active;
    });

    cancelAnimationFrame(pendingScroll);
    if (panel) {
      for (let item = target.closest('details'); item; item = item.parentElement.closest('details')) {
        item.open = true;
      }
      pendingScroll = requestAnimationFrame(() => {
        if (target === panel) {
          window.scrollTo(0, 0);
        } else {
          target.scrollIntoView({ block: 'start' });
        }
      });
    }
  }

  function activate(link) {
    if (location.hash !== link.hash) {
      // Keep a shareable tab URL without the browser's fragment jump.
      history.pushState(null, '', link.hash);
    }
    update();
  }

  tabList.addEventListener('click', event => {
    const link = event.target.closest('[role="tab"]');
    if (!tabs.includes(link) || event.defaultPrevented || event.button !== 0
      || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    activate(link);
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
