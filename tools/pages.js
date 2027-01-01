/* レーベル別ページ（label/○○/）と作品別ページ（works/0001/）を書き出す。build.js から呼ばれる。
   - 作品ページはシリーズごとに1ページ。巻数だけ違う本は同じページにまとめる（series.js）
   - 作品ページの番号は tools/page-ids.json に記録し、一度決めたアドレスは変えない（このファイルは消さないこと）
   - 新しいレーベルが増えたら下の LABEL_SLUGS に英字名を足す（なくても自動の名前で作られる） */
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const Series = require('./series.js');

const LABEL_SLUGS = {
  '電撃文庫': 'dengeki-bunko', '電撃の新文芸': 'dengeki-shinbungei', '富士見ファンタジア文庫': 'fantasia-bunko', '富士見ミステリー文庫': 'fujimi-mystery-bunko',
  'MF文庫J': 'mf-bunko-j', 'MFブックス': 'mf-books', '角川スニーカー文庫': 'sneaker-bunko', '角川ビーンズ文庫': 'beans-bunko', 'KADOKAWA単行本': 'kadokawa',
  'eb!ブックス': 'eb-books', 'ビーズログ文庫': 'bslog-bunko', 'ドラゴンノベルス': 'dragon-novels', 'GA文庫': 'ga-bunko', 'GAノベル': 'ga-novel', 'SB文庫': 'sb-bunko',
  'ガガガ文庫': 'gagaga-bunko', 'ガガガブックス': 'gagaga-books', 'ガガガブックスf': 'gagaga-books-f', 'オーバーラップ文庫': 'overlap-bunko', 'オーバーラップノベルス': 'overlap-novels',
  'オーバーラップノベルスf': 'overlap-novels-f', 'HJ文庫': 'hj-bunko', 'HJノベルス': 'hj-novels', 'ダッシュエックス文庫': 'dashx-bunko', 'Dノベル': 'd-novel', 'Dノベルf': 'd-novel-f',
  'TOブックス': 'to-books', 'Celicaノベルス': 'celica-novels', 'LEVINノベルス': 'levin-novels', 'アルファポリス': 'alphapolis', 'レジーナブックス': 'regina-books',
  'DREノベルス': 'dre-novels', 'ツギクルブックス': 'tsugikuru-books', '一迅社文庫アイリス': 'iris-bunko', 'アイリスNEO': 'iris-neo', '一迅社ノベルス': 'ichijinsha-novels',
  'ハガネ文庫': 'hagane-bunko', 'ヒーロー文庫': 'hero-bunko', 'モンスター文庫': 'monster-bunko', 'アース・スター文庫': 'earthstar-bunko', 'アース・スタールナ': 'earthstar-luna', 'アース・スター': 'earthstar',
  'マッグガーデン・ノベルズ': 'maggarden-novels', 'ジュエルブックス': 'jewel-books', 'GCN文庫': 'gcn-bunko', 'GCノベルズ': 'gc-novels', 'PASH!ブックス': 'pash-books', 'SQEXノベル': 'sqex-novel', 'ミアNOVELS': 'mia-novels'
};
const labelSlug = l => Object.hasOwn(LABEL_SLUGS, l) ? LABEL_SLUGS[l] : 'label-' + crypto.createHash('sha1').update(l).digest('hex').slice(0, 8);

module.exports = function buildPages({ ROOT, base, cfg, books, updated, amazonTag, Catalog, today }) {
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const json = o => JSON.stringify(o).replace(/</g, '\\u003c');
  const abs = p => (base || '/') + p;
  const dateText = s => { const p = s.split('-').map(Number); return p.length === 3 ? `${p[0]}年${p[1]}月${p[2]}日` : `${p[0]}年${p[1]}月（日は未定）`; };
  const monthText = s => { const p = s.split('-').map(Number); return `${p[0]}年${p[1]}月`; };
  const amazonUrl = a => 'https://www.amazon.co.jp/dp/' + a + (amazonTag ? '?tag=' + encodeURIComponent(amazonTag) : '');
  const amzRel = amazonTag ? 'noopener sponsored' : 'noopener';
  // ラノベの杜は出典として表示しない（main.js と同じ決まり）
  const officialOf = b => !b.source || /ranobe-mori\.net/.test(b.source.url || '') || /ラノベの(杜|森)/.test(b.source.name || '') ? null
    : { name: b.source.name, url: Catalog.safeUrl(b.source.url) };
  const write = (rel, text) => {  // 中身が変わったときだけ書き込む
    const f = path.join(ROOT, rel);
    if (fs.existsSync(f) && fs.readFileSync(f, 'utf8') === text) return;
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, text);
  };
  const byDate = (a, b) => a.date.localeCompare(b.date) || books.indexOf(a) - books.indexOf(b);
  const newest = list => list.map(b => b.added || '').sort().pop();

  // ---- 作品（シリーズ）にまとめる
  const real = books.filter(b => b.kind !== 'announcement');
  const works = new Map(), workOf = new Map(), info = new Map();
  for (const b of real) {
    const p = Series.parse(b.title), key = Series.keyOf(p.base);
    info.set(b, p);
    if (!works.has(key)) works.set(key, { key, name: p.base, books: [] });
    works.get(key).books.push(b);
    workOf.set(b, works.get(key));
  }

  // ---- 作品ページの番号。シリーズ名が同じか、同じISBN・ASINの本があれば前回の番号を引き継ぐ
  const idsFile = path.join(ROOT, 'tools/page-ids.json');
  const ids = fs.existsSync(idsFile) ? JSON.parse(fs.readFileSync(idsFile, 'utf8')) : [];
  const codesOf = b => [b.isbn, b.asin, b.amazonAsin].filter(Boolean);
  const used = new Set();
  const adopt = (w, rec) => { w.id = rec.id; used.add(rec.id); rec.key = w.key; rec.codes = [...new Set([...(rec.codes || []), ...w.books.flatMap(codesOf)])]; };
  for (const w of works.values()) { const r = ids.find(x => x.key === w.key); if (r) adopt(w, r); }
  for (const w of works.values()) {
    if (w.id) continue;
    const codes = w.books.flatMap(codesOf);
    const r = ids.find(x => !used.has(x.id) && (x.codes || []).some(c => codes.includes(c)));
    if (r) adopt(w, r);
  }
  let next = ids.reduce((m, x) => Math.max(m, Number(x.id)), 0);
  for (const w of works.values()) {
    if (w.id) continue;
    const r = { id: String(++next).padStart(4, '0'), key: w.key };
    ids.push(r); adopt(w, r);
  }
  write('tools/page-ids.json', '[\n' + ids.map(x => JSON.stringify({ id: x.id, key: x.key, codes: x.codes })).join(',\n') + '\n]\n');

  const labels = new Map();
  for (const b of real) { if (!labels.has(b.label)) labels.set(b.label, []); labels.get(b.label).push(b); }
  const labelList = [...labels.entries()].sort((a, b) => b[1].length - a[1].length);

  // ---- 共通の枠（すべて label/○○/ と works/○○/ の2階層下に置く）
  const R = '../../';
  const page = ({ url, title, desc, crumbs, ld, body, robots }) => `<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
${base ? `<link rel="canonical" href="${esc(abs(url))}">\n` : ''}<meta name="robots" content="${robots || 'index,follow,max-image-preview:large'}">
<meta name="theme-color" content="#ff6a00">
<link rel="icon" href="${R}favicon.ico" sizes="any">
<link rel="icon" type="image/png" sizes="32x32" href="${R}assets/favicon-32.png">
<link rel="apple-touch-icon" href="${R}assets/apple-touch-icon.png">
<meta property="og:type" content="website">
<meta property="og:site_name" content="${esc(cfg.siteName)}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:locale" content="ja_JP">
${base ? `<meta property="og:url" content="${esc(abs(url))}">\n<meta property="og:image" content="${esc(abs('assets/ogp.jpg'))}">\n` : ''}<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">${json([{ '@context': 'https://schema.org', '@type': 'BreadcrumbList',
    itemListElement: crumbs.map(([name, u], i) => ({ '@type': 'ListItem', position: i + 1, name, item: abs(u) })) }, ...ld])}</script>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Oswald:wght@500;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${R}css/style.css">
</head>
<body>

<header class="site-header">
  <div class="inner">
    <a class="logo" href="${R}"><img src="${R}assets/logo.png" alt="エンター！" width="180" height="60"></a>
    <button id="menu-toggle" class="menu-toggle" aria-label="メニューを開く" aria-expanded="false" aria-controls="gnav"><span></span><span></span><span></span></button>
    <nav id="gnav" class="gnav">
      <a href="${R}#news"><span>NEWS</span>新刊速報</a>
      <a href="${R}#reserve"><span>RESERVE</span>予約受付中</a>
      <a href="${R}#onsale"><span>ON SALE</span>発売中</a>
      <a href="${R}#label-pages"><span>LABELS</span>レーベル別</a>
    </nav>
  </div>
</header>

<main class="sub-main">
  <div class="inner">
    <nav class="crumbs" aria-label="現在の位置"><ol>${crumbs.map(([name, u], i) => i === crumbs.length - 1
      ? `<li aria-current="page">${esc(name)}</li>` : `<li><a href="${R}${esc(u)}">${esc(name)}</a></li>`).join('')}</ol></nav>
${body}
    <p class="sub-note">発売日や内容は変更になる場合があります。最新・正確な情報は各公式ページをご確認ください。（サイト最終更新：${esc(updated.replace(/-/g, '.'))}）</p>
  </div>
</main>

<footer class="site-footer">
  <div class="inner">
    <p class="f-logo"><img src="${R}assets/logo-transparent.png" alt="エンター！" width="240" height="80" loading="lazy"></p>
    <p class="f-catch">最新情報をみんなにお届け！</p>
    <p class="f-links"><a href="${R}privacy.html">プライバシーポリシー</a><a href="${R}contact.html">お問い合わせ</a></p>
    <p class="copy">&copy; 2026 エンター</p>
  </div>
</footer>

<script src="${R}js/catalog.js"></script>
<script src="${R}js/page.js"></script>
</body>
</html>
`;
  // 発売状態の印。書き出した後に日付が変わっても、js/page.js が日本時間で直す
  const badge = b => {
    const s = Catalog.statusOf(b, today);
    const rsv = Catalog.asinOf(b) && b.reservationConfirmed === true ? '1' : '';
    const [cls, text] = { onsale: ['onsale', '発売中'], reserve: ['reserve', '予約受付中'], news: ['soon', '発売予定'] }[s];
    return `<span class="badge ${cls}" data-date="${esc(b.date)}" data-rsv="${rsv}">${text}</span>`;
  };
  const row = b => `
            <li class="news-item">
          ${badge(b)}
          <span class="news-main"><a class="news-title" href="${R}works/${workOf.get(b).id}/">${esc(b.title)}</a></span>${b.note ? `<p class="book-note">${esc(b.note)}</p>` : ''}
        </li>`;
  // 同じ発売日の本は、発売日を見出しに1回だけ書いてまとめる（1つのレーベルの本だけを渡すこと）
  const rows = list => {
    const days = new Map();
    list.forEach(b => { if (!days.has(b.date)) days.set(b.date, []); days.get(b.date).push(b); });
    return [...days].map(([d, l]) => `
        <li class="news-group"><div class="date-head"><time datetime="${esc(d)}">${esc(dateText(d))}</time>${l.length > 1 ? `<span class="dh-count">${l.length}冊</span>` : ''}</div>
          <ul class="news-sub has-badge">${l.map(row).join('')}
          </ul>
        </li>`).join('');
  };
  const bookLd = b => ({ '@type': 'Book', name: b.title, inLanguage: 'ja', genre: 'ライトノベル',
    ...(b.date.length === 10 ? { datePublished: b.date } : {}), ...(b.isbn ? { isbn: b.isbn } : {}) });
  const urls = [];

  // ---- レーベル別ページ
  for (const [label, list] of labelList) {
    const url = `label/${labelSlug(label)}/`;
    const months = new Map();
    [...list].sort(byDate).forEach(b => { const k = b.date.slice(0, 7); if (!months.has(k)) months.set(k, []); months.get(k).push(b); });
    const ms = [...months.entries()].sort((a, b) => b[0].localeCompare(a[0]));  // 新しい月が先頭
    const range = ms.length > 1 ? `${monthText(ms[ms.length - 1][0])}〜${monthText(ms[0][0])}` : monthText(ms[0][0]);
    const sources = [...new Map(list.map(officialOf).filter(Boolean).map(s => [s.name.replace(/（.*?）/g, ''), new URL(s.url).origin + '/'])).entries()];
    const body = `
    <section class="sub-head">
      <p class="sub-en">LABEL</p>
      <h1 class="sub-ttl">${esc(label)}の新刊・発売日一覧</h1>
      <p class="sub-lead">${esc(label)}から${esc(range)}に発売されるライトノベルの新刊${list.length}冊を、発売月ごとにまとめています。タイトルを押すと、発売日・ISBN・予約状況のページへ移動します。</p>
      ${ms.length > 1 ? `<ul class="month-nav">${ms.map(([k, l]) => `<li><a href="#m${k}">${esc(monthText(k))}<b>${l.length}冊</b></a></li>`).join('')}</ul>` : ''}
    </section>
${ms.map(([k, l]) => `    <section class="sub-sec" id="m${k}">
      <h2 class="sub-h2">${esc(monthText(k))}の${esc(label)}新刊<span>${l.length}冊</span></h2>
      <ul class="news-list">${rows(l)}
      </ul>
    </section>`).join('\n')}
${sources.length ? `    <p class="sub-src">情報ソース：${sources.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener">${esc(n)}</a>`).join('、')}</p>\n` : ''}    <section class="sub-sec">
      <h2 class="sub-h2">ほかのレーベルの新刊</h2>
      <ul class="label-links">${labelList.filter(([l]) => l !== label).map(([l, x]) => `<li><a href="${R}label/${labelSlug(l)}/">${esc(l)}<b>${x.length}</b></a></li>`).join('')}</ul>
    </section>`;
    const sorted = ms.flatMap(([, l]) => l);
    write(url + 'index.html', page({ url, title: `${label}の新刊・発売日一覧（${range}）｜${cfg.siteName}`,
      desc: `${label}の新刊ライトノベルの発売日一覧です。${ms.slice(0, 3).map(([k, l]) => `${monthText(k)}は${l.length}冊`).join('、')}。『${sorted[0].title}』など、発売日・ISBN・Amazonの予約状況をまとめています。`,
      crumbs: [['ホーム', ''], [`${label}の新刊`, url]],
      ld: [{ '@context': 'https://schema.org', '@type': 'ItemList', name: `${label}の新刊・発売日一覧`, numberOfItems: sorted.length,
        itemListElement: [...new Set(sorted.map(b => workOf.get(b)))].map((w, i) => ({ '@type': 'ListItem', position: i + 1, name: w.name, url: abs(`works/${w.id}/`) })) }],
      body }));
    urls.push([url, newest(list)]);
  }

  // ---- 作品別ページ
  for (const w of works.values()) {
    const url = `works/${w.id}/`;
    const list = [...w.books].sort(byDate).reverse();  // 新しい巻が先頭
    const top = list[0], p = info.get(top);
    const volText = b => { const v = info.get(b); return /^\d+$/.test(v.vol) ? `${v.vol}巻${v.part ? `（${v.part}）` : ''}` : v.vol; };
    const vols = [...new Set(list.map(volText).filter(Boolean))];
    const heading = p.vol ? w.name : top.title;
    const lead = `${top.label}『${top.title}』の発売日は${dateText(top.date)}です。`;
    const same = labels.get(top.label).filter(b => workOf.get(b) !== w && b.date.slice(0, 7) === top.date.slice(0, 7)).sort(byDate);
    const lslug = `label/${labelSlug(top.label)}/`;
    const body = `
    <section class="sub-head">
      <p class="sub-en">TITLE</p>
      <h1 class="sub-ttl">${esc(heading)}</h1>
      <p class="sub-lead">${esc(lead)}</p>
    </section>
    <section class="sub-sec">
      <h2 class="sub-h2">発売日・予約情報${list.length > 1 ? `<span>${list.length}冊</span>` : ''}</h2>
${list.map(b => {
      const asin = Catalog.asinOf(b), off = officialOf(b), others = b.label !== top.label ? `label/${labelSlug(b.label)}/` : lslug;
      return `      <article class="work-card">
        <div class="work-head">${badge(b)}<h3>${esc(b.title)}</h3></div>
        <dl class="work-info">
          <div><dt>発売日</dt><dd><time datetime="${esc(b.date)}">${esc(dateText(b.date))}</time></dd></div>
          <div><dt>レーベル</dt><dd><a href="${R}${others}">${esc(b.label)}</a></dd></div>
${volText(b) ? `          <div><dt>巻数</dt><dd>${esc(volText(b))}</dd></div>\n` : ''}${b.isbn ? `          <div><dt>ISBN</dt><dd>${esc(b.isbn)}</dd></div>\n` : ''}        </dl>
${b.note ? `        <p class="book-note">${esc(b.note)}</p>\n` : ''}${asin || off ? `        <p class="work-links">${asin ? `<a class="amz-btn" href="${esc(amazonUrl(asin))}" target="_blank" rel="${amzRel}">Amazonで見る</a>` : ''}${off ? `<a class="off-btn" href="${esc(off.url)}" target="_blank" rel="noopener">${esc(off.name)}</a>` : ''}</p>\n` : ''}      </article>`;
    }).join('\n')}
    </section>
${same.length ? `    <section class="sub-sec">
      <h2 class="sub-h2">同じ月に出る${esc(top.label)}の新刊<span>${esc(monthText(top.date))}</span></h2>
      <ul class="news-list">${rows(same.slice(0, 12))}
      </ul>
    </section>\n` : ''}    <p class="sub-more"><a href="${R}${lslug}">${esc(top.label)}の新刊をすべて見る</a></p>`;
    write(url + 'index.html', page({ url,
      title: `${heading}${vols.length ? ` ${vols.join('・')}` : ''}の発売日・予約情報｜${cfg.siteName}`,
      desc: `${lead}${list.length > 1 ? `掲載中：${vols.join('・')}。` : ''}${top.isbn ? `ISBNは${top.isbn}。` : ''}Amazonの予約状況や公式ページ、同じ月に出る${top.label}の新刊もまとめています。`,
      crumbs: [['ホーム', ''], [`${top.label}の新刊`, lslug], [heading, url]],
      ld: list.map(b => ({ '@context': 'https://schema.org', ...bookLd(b), url: abs(url) })), body }));
    urls.push([url, newest(list)]);
  }

  // ---- データから消えた作品・レーベルのページは、検索に出さない案内ページに置きかえる
  const live = new Set(urls.map(([u]) => u));
  let retired = 0;
  for (const dir of ['label', 'works']) for (const name of fs.existsSync(path.join(ROOT, dir)) ? fs.readdirSync(path.join(ROOT, dir)) : []) {
    const url = `${dir}/${name}/`;
    if (live.has(url) || !fs.existsSync(path.join(ROOT, url, 'index.html'))) continue;
    retired++;
    write(url + 'index.html', page({ url, robots: 'noindex,follow', title: `掲載を終了しました｜${cfg.siteName}`, desc: 'このページの掲載は終了しました。',
      crumbs: [['ホーム', ''], ['掲載終了', url]], ld: [],
      body: `    <section class="sub-head"><h1 class="sub-ttl">このページの掲載は終了しました</h1><p class="sub-lead"><a href="${R}">エンターのトップページ</a>から最新の新刊情報をご覧ください。</p></section>` }));
  }

  return { urls, retired, labelCount: labels.size, workCount: works.size,
    labelLinks: labelList.map(([l, x]) => `\n        <li><a href="label/${labelSlug(l)}/">${esc(l)}<b>${x.length}</b></a></li>`).join('') + '\n      ' };
};
module.exports.LABEL_SLUGS = LABEL_SLUGS;
