(() => {
  const dialog = document.getElementById('response-detail-dialog');
  const experimentData = {
    pkd: 'response-details-pkd.json',
    candidate: 'response-details-candidate.json',
    threshold: 'response-details-threshold.json',
    conflict: 'response-details-conflict.json',
  };
  const cache = new Map();
  const title = document.getElementById('response-detail-title');
  const context = document.getElementById('response-detail-context');
  const status = document.getElementById('response-detail-status');
  const content = document.getElementById('response-detail-content');
  const list = document.getElementById('response-list-content');
  const listTable = document.getElementById('response-list-table');
  const back = document.getElementById('response-list-back');
  const metrics = document.getElementById('response-detail-metrics');
  const reason = document.getElementById('response-detail-reason');
  const raw = document.getElementById('response-detail-raw');
  let requestId = 0;
  let activeList = null;

  function load(task) {
    if (!cache.has(task)) {
      const url = new URL(`data/${experimentData[task]}`, location.href);
      url.searchParams.set('v', '2');
      const request = fetch(url).then(response => {
        if (!response.ok) throw new Error(`Response details returned HTTP ${response.status}`);
        return response.json();
      }).catch(error => {
        cache.delete(task);
        throw error;
      });
      cache.set(task, request);
    }
    return cache.get(task);
  }

  function render(details) {
    title.textContent = details.title;
    context.textContent = details.context;
    const facts = details.metrics.map(([label, value]) => {
      const item = document.createElement('div');
      const term = document.createElement('dt');
      const definition = document.createElement('dd');
      term.textContent = label;
      definition.textContent = value;
      item.append(term, definition);
      return item;
    });
    metrics.replaceChildren(...facts);
    reason.textContent = details.reason;
    raw.textContent = details.raw;
    status.textContent = '';
    content.hidden = false;
  }

  function tableCell(row, value, tag = 'td') {
    const cell = document.createElement(tag);
    if (tag === 'th') cell.scope = 'col';
    if (typeof value === 'string') cell.textContent = value;
    else cell.append(value);
    row.append(cell);
  }

  function renderList(task, match, entries, label, description) {
    const numeric = task === 'pkd' && match === 'answered';
    const candidate = task === 'candidate';
    const reference = numeric ? '실측 pKd' : '실측 Kd';
    const columns = ['사례', '회차', reference];
    if (candidate) columns.push('후보 Kd');
    columns.push(numeric ? '예측 pKd' : '모델 응답');
    if (numeric) columns.push('절대 오차');
    if (match === 'held') columns.push('판단 이유');
    const head = listTable.tHead.rows[0];
    head.replaceChildren();
    for (const column of columns) tableCell(head, column, 'th');

    const body = document.createDocumentFragment();
    for (const [key, details] of entries) {
      const [, , , , repeat] = key.split(':');
      const values = Object.fromEntries(details.metrics);
      const row = document.createElement('tr');
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'response-detail-trigger';
      button.dataset.responseKey = key;
      button.dataset.responseTask = task;
      button.setAttribute('aria-haspopup', 'dialog');
      button.textContent = values['모델 응답'];
      button.title = `${details.subject} ${repeat}회차 원문 보기`;
      tableCell(row, details.subject);
      tableCell(row, repeat);
      tableCell(row, values[numeric ? '실측 Kd를 pKd로 환산' : '실측 Kd']);
      if (candidate) tableCell(row, values['제시한 후보 Kd']);
      tableCell(row, button);
      if (numeric) tableCell(row, values['pKd 절대 오차']);
      if (match === 'held') tableCell(row, details.reason);
      body.append(row);
    }
    listTable.tBodies[0].replaceChildren(body);
    activeList = { title: `${label} · ${entries.length}회`, context: description, scroll: 0, button: null };
    showList();
  }

  function showList() {
    title.textContent = activeList.title;
    context.textContent = activeList.context;
    status.textContent = '';
    content.hidden = true;
    back.hidden = true;
    list.hidden = false;
    dialog.scrollTop = activeList.scroll;
    activeList.button?.focus({ preventScroll: true });
  }

  back.addEventListener('click', showList);
  dialog.addEventListener('close', () => {
    activeList = null;
    requestId += 1;
  });

  document.addEventListener('click', async event => {
    const button = event.target.closest('button[data-response-key], button[data-response-group]');
    if (!button || !Object.hasOwn(experimentData, button.dataset.responseTask)) return;
    const id = ++requestId;
    const { responseTask, responseKey, responseGroup, listLabel, listContext, matchCount } = button.dataset;
    const fromList = !list.hidden && list.contains(button) && Boolean(activeList);
    if (fromList) {
      activeList.scroll = dialog.scrollTop;
      activeList.button = button;
    } else {
      activeList = null;
    }
    title.textContent = '상세 응답';
    context.textContent = '';
    status.textContent = '응답 기록을 불러오는 중…';
    content.hidden = true;
    list.hidden = true;
    back.hidden = true;
    if (!dialog.open) dialog.showModal();
    dialog.scrollTop = 0;
    try {
      const data = await load(responseTask);
      if (id !== requestId || !dialog.open) return;
      if (responseGroup) {
        const [model, arm, match, variant] = responseGroup.split(':');
        const entries = Object.entries(data).filter(([key, details]) => {
          const [keyModel, , keyVariant, keyArm] = key.split(':');
          return keyModel === model && keyArm === arm && (!variant || keyVariant === variant) && details.tags.includes(match);
        }).sort(([first], [second]) => {
          const [, aCase, aVariant, , aRepeat] = first.split(':');
          const [, bCase, bVariant, , bRepeat] = second.split(':');
          return aCase.localeCompare(bCase) || aVariant.localeCompare(bVariant) || Number(aRepeat) - Number(bRepeat);
        });
        if (entries.length !== Number(matchCount)) throw new Error('The response count does not match the result table');
        renderList(responseTask, match, entries, listLabel, listContext);
      } else {
        if (!Object.hasOwn(data, responseKey)) throw new Error('Response record is unavailable');
        render(data[responseKey]);
        if (fromList) {
          back.hidden = false;
          back.focus();
        }
      }
    } catch (error) {
      if (id !== requestId || !dialog.open) return;
      status.textContent = '응답 기록을 불러오지 못했어요. 창을 닫고 다시 열어주세요.';
      console.error(error);
    }
  });
})();
