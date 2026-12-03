// アプリ全体：タブ切り替え・バックアップ・データ保護・起動
(() => {
  const { $, toast } = Util;

  // ---------- タブ切り替え ----------
  const PAGES = {
    train: { el: $('page-train'), sub: 'THINK ON THE MOVE // COMMUTE.LOG' },
    reflection: { el: $('page-reflection'), sub: 'LOOK BACK, LEVEL UP // REFLECTION.LOG' },
  };
  const TAB_KEY = 'ttt.tab';

  function showPage(name, { scroll = true } = {}) {
    if (!PAGES[name]) name = 'train';
    Object.entries(PAGES).forEach(([key, page]) => { page.el.hidden = key !== name; });
    document.querySelectorAll('.tab').forEach((t) => {
      const on = t.dataset.page === name;
      t.classList.toggle('active', on);
      t.setAttribute('aria-selected', on);
    });
    $('header-sub').textContent = PAGES[name].sub;
    try { localStorage.setItem(TAB_KEY, name); } catch { /* 保存できなくても動作に影響なし */ }
    if (scroll) window.scrollTo({ top: 0 });
  }

  document.querySelectorAll('.tab').forEach((t) =>
    t.addEventListener('click', () => showPage(t.dataset.page)));

  let lastTab = 'train';
  try { lastTab = localStorage.getItem(TAB_KEY) || 'train'; } catch { /* 無視 */ }
  showPage(lastTab, { scroll: false });

  // ---------- バックアップ（両ページの記録をまとめて） ----------
  $('export-btn').addEventListener('click', async () => {
    const data = JSON.stringify({
      app: 'thinking-training',
      version: 2,
      exportedAt: new Date().toISOString(),
      entries: await DB.getAll('entries'),
      reflections: await DB.getAll('reflections'),
    }, null, 2);
    const blob = new Blob([data], { type: 'application/json' });
    const a = document.createElement('a');
    const d = new Date();
    const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, '0')}${String(d.getDate()).padStart(2, '0')}`;
    a.href = URL.createObjectURL(blob);
    a.download = `to-think-training-${stamp}.json`;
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
      // 以前の形式（配列だけ／entries だけ）にも対応
      const entries = (Array.isArray(json) ? json : json.entries || []).filter((e) => e && e.id && e.theme);
      const reflections = (Array.isArray(json) ? [] : json.reflections || []).filter((r) => r && r.id && r.date);
      if (!entries.length && !reflections.length) throw new Error('記録が見つかりません');
      if (!confirm(`Train Thinking ${entries.length}件、Daily Reflection ${reflections.length}件を読み込みます。\n同じ記録は上書きされます。よろしいですか？`)) return;
      if (entries.length) await DB.putMany('entries', entries);
      if (reflections.length) await DB.putMany('reflections', reflections);
      await Promise.all([TrainPage.refresh(), ReflectionPage.refresh()]);
      toast(`${entries.length + reflections.length}件読み込みました`);
    } catch (err) {
      alert('読み込みに失敗しました：' + err.message);
    }
  });

  // ---------- データ保護（永続化の依頼） ----------
  async function requestPersist() {
    const el = $('persist-status');
    if (!navigator.storage || !navigator.storage.persist) return;
    let persisted = await navigator.storage.persisted();
    if (!persisted) persisted = await navigator.storage.persist();
    el.textContent = persisted
      ? '✅ データ保護：有効（ブラウザが自動で消すことはありません）'
      : '⚠️ データ保護：未許可（ホーム画面に追加すると許可されやすくなります）';
  }

  // ---------- 起動 ----------
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
  requestPersist();
})();
