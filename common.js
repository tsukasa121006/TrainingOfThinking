// 両方のページで使う部品
const Util = (() => {
  const $ = (id) => document.getElementById(id);

  function escapeHtml(s) {
    return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }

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

  const newId = () => (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random());

  // 新しい順（日付 → 作成日時）
  const sortNewestFirst = (list) => list.sort((a, b) =>
    (b.date || '').localeCompare(a.date || '') || (b.createdAt || '').localeCompare(a.createdAt || ''));

  // カードの色：作成順に6色を順番に割り当てる（新しく追加しても既存の色は変わらない）
  const NOTE_COLORS = ['blue', 'pink', 'yellow', 'green', 'purple', 'orange'];
  function colorMapFor(list) {
    const byCreated = [...list].sort((a, b) =>
      (a.createdAt || '').localeCompare(b.createdAt || '') || String(a.id).localeCompare(String(b.id)));
    return new Map(byCreated.map((e, i) => [e.id, NOTE_COLORS[i % NOTE_COLORS.length]]));
  }

  let toastTimer;
  function toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.hidden = true; }, 2000);
  }

  return { $, escapeHtml, todayValue, formatDate, newId, sortNewestFirst, colorMapFor, toast };
})();
