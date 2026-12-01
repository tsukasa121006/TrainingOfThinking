(() => {
  const $ = (id) => document.getElementById(id);
  const form = $('entry-form');
  const fields = {
    id: $('entry-id'), date: $('date'), theme: $('theme'),
    from: $('from'), to: $('to'), thoughts: $('thoughts'), insight: $('insight'),
  };
  let entries = [];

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

  // ---------- 日時 ----------
  // 日付は "YYYY-MM-DD" で保存（以前の "YYYY-MM-DDTHH:MM" 形式も先頭10文字で扱える）
  function todayValue() {
    const d = new Date();
    const p = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
  }
  function formatDate(value) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(value || '');
    if (!m) return value || '';
    const w = '日月火水木金土'[new Date(+m[1], m[2] - 1, +m[3]).getDay()];
    return `${m[1]}/${m[2]}/${m[3]}(${w})`;
  }

  // カードの色：作成順に6色を順番に割り当てる（新しく追加しても既存の色は変わらない）
  const NOTE_COLORS = ['blue', 'pink', 'yellow', 'green', 'purple', 'orange'];
  let colorMap = new Map();
  function buildColorMap() {
    const byCreated = [...entries].sort((a, b) =>
      (a.createdAt || '').localeCompare(b.createdAt || '') || String(a.id).localeCompare(String(b.id)));
    colorMap = new Map(byCreated.map((e, i) => [e.id, NOTE_COLORS[i % NOTE_COLORS.length]]));
  }
  const noteColor = (id) => colorMap.get(id) || NOTE_COLORS[0];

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
      id: fields.id.value || (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random()),
      date: fields.date.value,
      theme: fields.theme.value.trim(),
      from: fields.from.value.trim(),
      to: fields.to.value.trim(),
      thoughts: fields.thoughts.value,
      insight: fields.insight.value.trim(),
      createdAt: existing ? existing.createdAt : now,
      updatedAt: now,
    };
    await DB.put(entry);
    toast(existing ? '更新しました' : '保存しました');
    resetForm();
    await refresh();
  });

  $('cancel-btn').addEventListener('click', resetForm);

  // ---------- 一覧 ----------
  function escapeHtml(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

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
        <li class="entry note-${noteColor(e.id)}" data-id="${escapeHtml(e.id)}">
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
      await DB.remove(id);
      if (fields.id.value === id) resetForm();
      toast('削除しました');
      await refresh();
    }
  });

  $('search').addEventListener('input', render);

  async function refresh() {
    entries = (await DB.getAll()).sort((a, b) =>
      (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || ''));
    buildColorMap();
    render();
  }

  // ---------- バックアップ ----------
  $('export-btn').addEventListener('click', () => {
    const data = JSON.stringify({ app: 'thinking-training', version: 1, exportedAt: new Date().toISOString(), entries }, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const a = document.createElement('a');
    const d = new Date();
    const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    a.href = URL.createObjectURL(blob);
    a.download = `thinking-training-${stamp}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  });

  $('import-btn').addEventListener('click', () => $('import-file').click());
  $('import-file').addEventListener('change', async (ev) => {
    const file = ev.target.files[0];
    ev.target.value = '';
    if (!file) return;
    try {
      const json = JSON.parse(await file.text());
      const list = Array.isArray(json) ? json : json.entries;
      if (!Array.isArray(list)) throw new Error('形式が正しくありません');
      const valid = list.filter((e) => e && e.id && e.theme);
      if (!confirm(`${valid.length}件の記録を読み込みます。同じ記録は上書きされます。よろしいですか？`)) return;
      await DB.putMany(valid);
      await refresh();
      toast(`${valid.length}件読み込みました`);
    } catch (err) {
      alert('読み込みに失敗しました：' + err.message);
    }
  });

  // ---------- データ保護（永続化の依頼） ----------
  async function requestPersist() {
    const el = $('persist-status');
    if (!navigator.storage || !navigator.storage.persist) {
      el.textContent = '';
      return;
    }
    let persisted = await navigator.storage.persisted();
    if (!persisted) persisted = await navigator.storage.persist();
    el.textContent = persisted
      ? '✅ データ保護：有効（ブラウザが自動で消すことはありません）'
      : '⚠️ データ保護：未許可（ホーム画面に追加すると許可されやすくなります）';
  }

  // ---------- トースト ----------
  let toastTimer;
  function toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 2000);
  }

  // ---------- 起動 ----------
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
  resetForm();
  refresh();
  requestPersist();
})();
