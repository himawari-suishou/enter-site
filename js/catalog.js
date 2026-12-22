/* 表示判定は日本時間。ISBNの有無と発売状態を分離する。 */
(function (root) {
  function todayJst(now = new Date()) {
    return new Intl.DateTimeFormat('sv-SE', { timeZone: 'Asia/Tokyo', year: 'numeric', month: '2-digit', day: '2-digit' }).format(now);
  }
  function parseDate(value) {
    if (!/^\d{4}-\d{2}(-\d{2})?$/.test(value || '')) return null;
    const [y, m, day] = value.split('-').map(Number);
    const d = new Date(Date.UTC(y, m - 1, day || 1));
    if (d.getUTCFullYear() !== y || d.getUTCMonth() !== m - 1 || d.getUTCDate() !== (day || 1)) return null;
    return { d, exact: day !== undefined };
  }
  function isbn13to10(value) {
    const isbn = String(value || '').replace(/[-\s]/g, '');
    if (!/^978\d{10}$/.test(isbn)) return null;
    if ([...isbn].reduce((s, n, i) => s + Number(n) * (i % 2 ? 3 : 1), 0) % 10) return null;
    const core = isbn.slice(3, 12);
    const check = (11 - [...core].reduce((s, n, i) => s + Number(n) * (10 - i), 0) % 11) % 11;
    return core + (check === 10 ? 'X' : check);
  }
  function asinOf(book) {
    if (book.amazonNone) return null;  // Amazonに商品ページがない
    if (/^[A-Z0-9]{10}$/.test(book.amazonAsin || '')) return book.amazonAsin;  // Amazonで直接見つけた番号
    if (/^[A-Z0-9]{10}$/.test(book.asin || '')) return book.asin;
    return isbn13to10(book.isbn);
  }
  function statusOf(book, today = todayJst()) {
    const date = parseDate(book.date);
    if (book.kind === 'announcement' || !date) return 'news';
    if (date.exact && book.date <= today) return 'onsale';
    // 商品番号だけでは予約受付を確認したことにはならない。
    return asinOf(book) && book.reservationConfirmed === true ? 'reserve' : 'news';
  }
  function safeUrl(value) {
    try { const u = new URL(value); return u.protocol === 'https:' ? u.href : '#'; } catch { return '#'; }
  }
  // 情報を載せた日（added）から days 日以内なら新着。
  function isNew(book, today = todayJst(), days = 10) {
    const a = parseDate(book.added), t = parseDate(today);
    if (!a || !a.exact || !t) return false;
    const diff = (t.d - a.d) / 86400000;
    return diff >= 0 && diff < days;
  }
  // レーベル名からアイコン用の短い表示名を作る。
  const SHORT = { '富士見ファンタジア文庫': '富士見F', '角川スニーカー文庫': 'スニーカー', '角川ビーンズ文庫': 'ビーンズ',
    '一迅社文庫アイリス': 'アイリス', 'KADOKAWA単行本': 'KADO KAWA', 'アース・スター': 'アース スター', 'ガガガブックスf': 'ガガガ f',
    'ガガガブックス': 'ガガガ BOOKS', 'GAノベル': 'GA ノベル', '電撃の新文芸': '電撃 新文芸', 'HJノベルス': 'HJ ノベルス', 'MFブックス': 'MF ブックス' };
  function labelShort(label) {
    if (SHORT[label]) return SHORT[label];
    const s = String(label).replace(/(文庫|ノベルス|ノベル|ブックス|の新文芸|単行本)$/u, '');
    return (s || String(label)).slice(0, 8);
  }
  const api = { todayJst, parseDate, isbn13to10, asinOf, statusOf, safeUrl, isNew, labelShort };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Catalog = api;
})(globalThis);
