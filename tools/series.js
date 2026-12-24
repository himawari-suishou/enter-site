/* タイトルから「シリーズ名」と「巻数」を取り出す（作品別ページ用）。
   巻数がはっきり読み取れないときは、まとめずにタイトル全体を1作品として扱う。 */
const KANJI = '〇一二三四五六七八九';
function kanjiNum(s) {
  const m = /^([二三四五六七八九])?(十)?([一二三四五六七八九])?$/.exec(s);
  if (!m || !s) return null;
  if (!m[2]) return s.length === 1 ? KANJI.indexOf(s) : null;
  return (m[1] ? KANJI.indexOf(m[1]) : 1) * 10 + (m[3] ? KANJI.indexOf(m[3]) : 0);
}
const PART = '(?:\\s*[〈<(]?([上中下])[〉>)]?(?=$|[\\s~―－—]))?';
const END = '(?=$|[\\s~―－—(〈<])';
const RULES = [
  new RegExp(`(?<=[^\\d.:])\\s*[(・]?(\\d{1,3})\\)?${PART}${END}`, 'u'),        // 7 / ７ / (2) / ・1 / 03〈上〉
  new RegExp(`\\s([IVXL]{1,7})${PART}${END}`, 'u'),                              // II / XLVI
  new RegExp(`(?:\\s|~)([一二三四五六七八九十]{1,3})${PART}${END}`, 'u')          // 二十 / 七
];
function parse(title) {
  // 全角の数字・空白・〜をそろえる（文字数が変わらない範囲だけ。表示名は元の文字のまま使う）
  const t = [...title].map(ch => ch === '～' || ch === '〜' ? '~' : ch === '　' ? ' ' : ch === '（' ? '(' : ch === '）' ? ')' :
    /[０-９]/.test(ch) ? String.fromCharCode(ch.charCodeAt(0) - 0xFEE0) : ch).join('');
  for (const re of RULES) {
    const m = re.exec(t);
    if (!m || m.index < 2) continue;
    let vol = m[1], base = title.slice(0, m.index + (m[0][0] === '~' ? 1 : 0)).trim();
    if (/^[一二三四五六七八九十]+$/.test(vol)) { const n = kanjiNum(vol); if (n === null) continue; vol = String(n); }
    if (/^\d+$/.test(vol)) vol = String(Number(vol));
    base = base.replace(/\s*エピソード$/, '') || base;
    return { base, vol, part: m[2] || '' };
  }
  return { base: title.trim(), vol: '', part: '' };
}
const keyOf = base => base.normalize('NFKC').toLowerCase().replace(/[\s~〜・、。,.!?!?「」『』―－—-]/g, '');
module.exports = { parse, keyOf };
