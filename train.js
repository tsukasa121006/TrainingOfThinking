// Train Thinking ページ（通勤中の思考記録）
const TrainPage = (() => {
  const { $, escapeHtml, todayValue, formatDate, newId, sortNewestFirst, colorMapFor, toast } = Util;
  const STORE = 'entries';
  const form = $('entry-form');
  const fields = {
    id: $('entry-id'), date: $('date'), theme: $('theme'),
    from: $('from'), to: $('to'), thoughts: $('thoughts'), insight: $('insight'),
  };
  let entries = [];
  let colorMap = new Map();

  // ---------- 駅の入力（テキスト＋ドロップリスト） ----------
  function setupStationCombo(input, select) {
    select.add(new Option('駅を選択', ''));
    STATIONS.forEach((name) => select.add(new Option(name, name)));
    select.addEventListener('change', () => {
      if (select.value) input.value = select.value;
      select.value = '';
      updateStationCount();
    });
    input.addEventListener('input', updateStationCount);
  }

  // 両方が駅リストにある場合だけ駅数を返す（それ以外は null）
  function stationCount(from, to) {
    const a = STATIONS.indexOf((from || '').trim());
    const b = STATIONS.indexOf((to || '').trim());
    return a >= 0 && b >= 0 && a !== b ? Math.abs(a - b) : null;
  }

  function updateStationCount() {
    const n = stationCount(fields.from.value, fields.to.value);
    $('station-count').textContent = n ? `（${n}駅分）` : '';
  }

  setupStationCombo(fields.from, $('from-select'));
  setupStationCombo(fields.to, $('to-select'));

  // ---------- フォーム ----------
  function resetForm() {
    form.reset();
    fields.id.value = '';
    fields.date.value = todayValue();
    $('form-title').textContent = '新しい記録';
    $('save-btn').textContent = '保存';
    $('cancel-btn').hidden = true;
    updateStationCount();
  }

  function loadIntoForm(entry) {
    fields.id.value = entry.id;
    fields.date.value = (entry.date || '').slice(0, 10);
    fields.theme.value = entry.theme;
    fields.from.value = entry.from || '';
    fields.to.value = entry.to || '';
    fields.thoughts.value = entry.thoughts || '';
    fields.insight.value = entry.insight || '';
    $('form-title').textContent = '記録を編集';
    $('save-btn').textContent = '更新';
    $('cancel-btn').hidden = false;
    updateStationCount();
    form.scrollIntoView({ behavior: 'smooth' });
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const now = new Date().toISOString();
    const existing = entries.find((x) => x.id === fields.id.value);
    const entry = {
      id: fields.id.value || newId(),
      date: fields.date.value,
      theme: fields.theme.value.trim(),
      from: fields.from.value.trim(),
      to: fields.to.value.trim(),
      thoughts: fields.thoughts.value,
      insight: fields.insight.value.trim(),
      createdAt: existing ? existing.createdAt : now,
      updatedAt: now,
    };
    await DB.put(STORE, entry);
    toast(existing ? '更新しました' : '保存しました');
    resetForm();
    await refresh();
  });

  $('cancel-btn').addEventListener('click', resetForm);

  // ---------- 一覧 ----------
  function render() {
    const q = $('search').value.trim().toLowerCase();
    const filtered = entries.filter((e) => !q ||
      [e.theme, e.thoughts, e.insight, e.from, e.to].some((v) => (v || '').toLowerCase().includes(q)));

    $('count').textContent = `（${entries.length}件）`;
    $('empty').hidden = filtered.length > 0;
    $('empty').textContent = entries.length ? '該当する記録がありません。' : 'まだ記録がありません。';

    $('list').innerHTML = filtered.map((e) => {
      const route = e.from || e.to ? `${escapeHtml(e.from)} ～ ${escapeHtml(e.to)}` : '';
      const count = stationCount(e.from, e.to);
      return `
        <li class="entry note-${colorMap.get(e.id) || 'blue'}" data-id="${escapeHtml(e.id)}">
          <div class="entry-meta">
            <span class="entry-date">${escapeHtml(formatDate(e.date))}</span>
            ${route ? `<span class="route">${route}</span>` : ''}
            ${count ? `<span class="route-count">${count}駅分</span>` : ''}
          </div>
          <h3 class="entry-theme">${escapeHtml(e.theme)}</h3>
          ${e.thoughts ? `<p class="entry-body">${escapeHtml(e.thoughts)}</p>` : ''}
          ${e.insight ? `<p class="entry-insight">${escapeHtml(e.insight)}</p>` : ''}
          <div class="entry-actions">
            <button type="button" class="btn small" data-action="edit">編集</button>
            <button type="button" class="btn small danger" data-action="delete">削除</button>
          </div>
        </li>`;
    }).join('');
  }

  $('list').addEventListener('click', async (ev) => {
    const btn = ev.target.closest('button[data-action]');
    if (!btn) return;
    const id = btn.closest('.entry').dataset.id;
    const entry = entries.find((x) => x.id === id);
    if (!entry) return;
    if (btn.dataset.action === 'edit') {
      loadIntoForm(entry);
    } else if (confirm(`「${entry.theme}」を削除しますか？`)) {
      await DB.remove(STORE, id);
      if (fields.id.value === id) resetForm();
      toast('削除しました');
      await refresh();
    }
  });

  $('search').addEventListener('input', render);

  async function refresh() {
    entries = sortNewestFirst(await DB.getAll(STORE));
    colorMap = colorMapFor(entries);
    render();
  }

  resetForm();
  refresh();

  return { refresh };
})();
