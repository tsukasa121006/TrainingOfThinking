// Daily Reflection ページ（1日の振り返り＋タイマー）
const ReflectionPage = (() => {
  const { $, escapeHtml, todayValue, formatDate, newId, sortNewestFirst, colorMapFor, toast } = Util;
  const STORE = 'reflections';
  const MIN_MINUTES = 1;
  const MAX_MINUTES = 60;
  const DEFAULT_MINUTES = 1;

  // =========================================================
  // タイマー
  // =========================================================
  const timer = {
    minutes: DEFAULT_MINUTES, // 設定時間（分）… 記録と一緒に保存される
    remainingMs: DEFAULT_MINUTES * 60000,
    endAt: 0,                 // 動作中の終了予定時刻（画面を離れても正確に計算できるように）
    running: false,
    finished: false,
    tick: null,
    wakeLock: null,
  };

  const fmt = (ms) => {
    const total = Math.ceil(Math.max(0, ms) / 1000);
    return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
  };

  function renderTimer() {
    $('timer-display').textContent = timer.finished ? 'TIME UP' : fmt(timer.remainingMs);
    $('timer-display').classList.toggle('time-up', timer.finished);
    $('timer-display').classList.toggle('running', timer.running);
    $('timer-minutes').textContent = timer.minutes;
    $('timer-minus').disabled = timer.running || timer.minutes <= MIN_MINUTES;
    $('timer-plus').disabled = timer.running || timer.minutes >= MAX_MINUTES;
    const startBtn = $('timer-start');
    if (timer.running) startBtn.textContent = '一時停止';
    else if (timer.finished) startBtn.textContent = 'もう一度';
    else if (timer.remainingMs < timer.minutes * 60000) startBtn.textContent = '再開';
    else startBtn.textContent = '開始';
  }

  function setMinutes(min) {
    timer.minutes = Math.min(MAX_MINUTES, Math.max(MIN_MINUTES, min));
    resetTimer();
  }

  function resetTimer() {
    stopTicking();
    timer.running = false;
    timer.finished = false;
    timer.remainingMs = timer.minutes * 60000;
    renderTimer();
  }

  function startTimer() {
    if (timer.finished) {
      timer.finished = false;
      timer.remainingMs = timer.minutes * 60000;
    }
    timer.running = true;
    timer.endAt = Date.now() + timer.remainingMs;
    timer.tick = setInterval(update, 250);
    keepScreenOn(true);
    renderTimer();
  }

  function pauseTimer() {
    timer.remainingMs = Math.max(0, timer.endAt - Date.now());
    timer.running = false;
    stopTicking();
    renderTimer();
  }

  function update() {
    if (!timer.running) return;
    timer.remainingMs = timer.endAt - Date.now();
    if (timer.remainingMs <= 0) {
      timer.remainingMs = 0;
      timer.running = false;
      timer.finished = true; // 終了は画面表示のみで知らせる
      stopTicking();
    }
    renderTimer();
  }

  function stopTicking() {
    clearInterval(timer.tick);
    timer.tick = null;
    keepScreenOn(false);
  }

  // タイマー動作中は画面が自動で消えないようにする（対応ブラウザのみ）
  async function keepScreenOn(on) {
    try {
      if (on && 'wakeLock' in navigator && !timer.wakeLock) {
        timer.wakeLock = await navigator.wakeLock.request('screen');
        timer.wakeLock.addEventListener('release', () => { timer.wakeLock = null; });
      } else if (!on && timer.wakeLock) {
        await timer.wakeLock.release();
        timer.wakeLock = null;
      }
    } catch { /* 使えない環境では何もしない */ }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && timer.running) {
      update();
      keepScreenOn(true);
    }
  });

  $('timer-minus').addEventListener('click', () => setMinutes(timer.minutes - 1));
  $('timer-plus').addEventListener('click', () => setMinutes(timer.minutes + 1));
  $('timer-start').addEventListener('click', () => (timer.running ? pauseTimer() : startTimer()));
  $('timer-reset').addEventListener('click', resetTimer);

  // =========================================================
  // 振り返りの記録
  // =========================================================
  const form = $('r-form');
  const fields = {
    id: $('r-id'), date: $('r-date'),
    good: $('r-good'), goodMemo: $('r-good-memo'),
    bad: $('r-bad'), badMemo: $('r-bad-memo'),
  };
  let reflections = [];
  let colorMap = new Map();

  function resetForm() {
    form.reset();
    fields.id.value = '';
    fields.date.value = todayValue();
    $('r-form-title').textContent = '今日の振り返り';
    $('r-save').textContent = '保存';
    $('r-cancel').hidden = true;
  }

  function loadIntoForm(r) {
    fields.id.value = r.id;
    fields.date.value = (r.date || '').slice(0, 10);
    fields.good.value = r.good || '';
    fields.goodMemo.value = r.goodMemo || '';
    fields.bad.value = r.bad || '';
    fields.badMemo.value = r.badMemo || '';
    if (!timer.running && r.minutes) setMinutes(r.minutes);
    $('r-form-title').textContent = '振り返りを編集';
    $('r-save').textContent = '更新';
    $('r-cancel').hidden = false;
    $('timer-card').scrollIntoView({ behavior: 'smooth' });
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const values = {
      good: fields.good.value.trim(),
      goodMemo: fields.goodMemo.value,
      bad: fields.bad.value.trim(),
      badMemo: fields.badMemo.value,
    };
    if (!Object.values(values).some((v) => v.trim())) {
      alert('良かった点・反省点・メモのどれか1つは書いてください。');
      return;
    }
    const now = new Date().toISOString();
    const existing = reflections.find((x) => x.id === fields.id.value);
    const record = {
      id: fields.id.value || newId(),
      date: fields.date.value,
      minutes: timer.minutes, // タイマーの設定時間
      ...values,
      createdAt: existing ? existing.createdAt : now,
      updatedAt: now,
    };
    await DB.put(STORE, record);
    toast(existing ? '更新しました' : '保存しました');
    resetForm();
    await refresh();
  });

  $('r-cancel').addEventListener('click', resetForm);

  function section(kind, label, title, memo) {
    if (!title && !memo) return '';
    return `
      <div class="ref-section ref-${kind}">
        <span class="ref-label">${label}</span>
        ${title ? `<h3 class="ref-title">${escapeHtml(title)}</h3>` : ''}
        ${memo ? `<p class="entry-body">${escapeHtml(memo)}</p>` : ''}
      </div>`;
  }

  function render() {
    const q = $('r-search').value.trim().toLowerCase();
    const filtered = reflections.filter((r) => !q ||
      [r.good, r.goodMemo, r.bad, r.badMemo].some((v) => (v || '').toLowerCase().includes(q)));

    $('r-count').textContent = `（${reflections.length}件）`;
    $('r-empty').hidden = filtered.length > 0;
    $('r-empty').textContent = reflections.length ? '該当する記録がありません。' : 'まだ記録がありません。';

    $('r-list').innerHTML = filtered.map((r) => `
      <li class="entry note-${colorMap.get(r.id) || 'blue'}" data-id="${escapeHtml(r.id)}">
        <div class="entry-meta">
          <span class="entry-date">${escapeHtml(formatDate(r.date))}</span>
          ${r.minutes ? `<span class="route-count">TIMER ${r.minutes}分</span>` : ''}
        </div>
        ${section('good', '良かった点', r.good, r.goodMemo)}
        ${section('bad', '反省点', r.bad, r.badMemo)}
        <div class="entry-actions">
          <button type="button" class="btn small" data-action="edit">編集</button>
          <button type="button" class="btn small danger" data-action="delete">削除</button>
        </div>
      </li>`).join('');
  }

  $('r-list').addEventListener('click', async (ev) => {
    const btn = ev.target.closest('button[data-action]');
    if (!btn) return;
    const id = btn.closest('.entry').dataset.id;
    const r = reflections.find((x) => x.id === id);
    if (!r) return;
    if (btn.dataset.action === 'edit') {
      loadIntoForm(r);
    } else if (confirm(`${formatDate(r.date)} の振り返りを削除しますか？`)) {
      await DB.remove(STORE, id);
      if (fields.id.value === id) resetForm();
      toast('削除しました');
      await refresh();
    }
  });

  $('r-search').addEventListener('input', render);

  async function refresh() {
    reflections = sortNewestFirst(await DB.getAll(STORE));
    colorMap = colorMapFor(reflections);
    render();
  }

  resetTimer();
  resetForm();
  refresh();

  return { refresh };
})();
