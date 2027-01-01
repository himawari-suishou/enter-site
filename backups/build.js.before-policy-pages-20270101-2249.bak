/* エンター 書き出しスクリプト（SEO用）
   使い方：enter フォルダで  node tools/build.js
   - 新刊速報・予約受付中・発売中・レーベル・情報ソースの一覧を index.html に書き込む
     （検索エンジンやSNSがJavaScriptなしでも中身を読めるようにするため）
   - <head> の説明文・SNS表示・構造化データを作る
   - レーベル別ページ（label/）と作品別ページ（works/）を作る（中身は tools/pages.js）
   - robots.txt と（siteUrl があれば）sitemap.xml を作る
   data.js を更新したら毎回実行してください。 */
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const ROOT = path.join(__dirname, '..');
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const cfg = JSON.parse(read('site.config.json'));
const base = (cfg.siteUrl || '').replace(/\/?$/, cfg.siteUrl ? '/' : '');
const Catalog = require(path.join(ROOT, 'js/catalog.js'));

// ---- main.js を仮のページで動かし、表示されるHTMLをそのまま取り出す
const els = new Map();
const el = id => {
  if (!els.has(id)) els.set(id, { innerHTML: '', textContent: '', hidden: false, attrs: {}, classList: { toggle() {}, contains() { return false; } },
    addEventListener() {}, setAttribute(k, v) { this.attrs[k] = v; }, getAttribute(k) { return this.attrs[k]; }, querySelectorAll() { return []; }, focus() {} });
  return els.get(id);
};
const ctx = vm.createContext({ Catalog, console,
  document: { getElementById: el, body: el('body'), querySelectorAll() { return []; }, addEventListener() {} },
  window: { matchMedia() { return { addEventListener() {}, matches: false }; } }, setInterval() {}, setTimeout() {}, clearTimeout() {} });
vm.runInContext(read('js/data.js') + '\n;globalThis.__BOOKS=BOOKS;globalThis.__UPDATED=SITE_UPDATED;globalThis.__TAG=AMAZON_TAG;\n' + read('js/main.js'), ctx);

let html = read('index.html');
const fill = (id, content) => {
  const re = new RegExp(`(<!--BUILD:${id}-->)[\\s\\S]*?(<!--/BUILD:${id}-->)`);
  if (!re.test(html)) throw new Error('index.html に書き出し位置がありません: ' + id);
  html = html.replace(re, `$1${content}$2`);
};
for (const id of ['news-list', 'reserve-grid', 'onsale-grid', 'label-icons', 'source-list']) fill(id, el(id).innerHTML);
for (const id of ['label-notice', 'updated']) fill(id, el(id).textContent.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])));

// ---- <head>：説明文・正規URL・SNS表示・構造化データ
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const abs = p => base ? base + p.replace(/^\//, '') : p;
const today = Catalog.todayJst();
const books = ctx.__BOOKS;
const upcoming = books.filter(b => Catalog.statusOf(b, today) !== 'onsale' && b.kind !== 'announcement')
  .sort((a, b) => a.date.localeCompare(b.date)).slice(0, 100);
const ld = [
  { '@context': 'https://schema.org', '@type': 'WebSite', name: cfg.siteName, alternateName: 'エンター！', description: cfg.description, inLanguage: 'ja', ...(base ? { url: base } : {}) },
  { '@context': 'https://schema.org', '@type': 'ItemList', name: 'ライトノベル新刊・発売予定一覧', numberOfItems: upcoming.length,
    itemListElement: upcoming.map((b, i) => {
      const asin = Catalog.asinOf(b);
      const book = { '@type': 'Book', name: b.title, genre: 'ライトノベル', inLanguage: 'ja',
        ...(b.date.length === 10 ? { datePublished: b.date } : {}),
        ...(b.isbn ? { isbn: b.isbn } : {}),
        ...(asin ? { url: 'https://www.amazon.co.jp/dp/' + asin } : {}) };
      return { '@type': 'ListItem', position: i + 1, item: book };
    }) }
];
const head = [
  `<title>${esc(cfg.title)}</title>`,
  `<meta name="description" content="${esc(cfg.description)}">`,
  base ? `<link rel="canonical" href="${esc(base)}">` : '<!-- 正規URL：site.config.json の siteUrl を入れると出力されます -->',
  `<meta name="robots" content="index,follow,max-image-preview:large">`,
  `<meta name="theme-color" content="#ff6a00">`,
  `<link rel="icon" href="favicon.ico" sizes="any">`,
  `<link rel="icon" type="image/png" sizes="32x32" href="assets/favicon-32.png">`,
  `<link rel="apple-touch-icon" href="assets/apple-touch-icon.png">`,
  `<meta property="og:type" content="website">`,
  `<meta property="og:site_name" content="${esc(cfg.siteName)}">`,
  `<meta property="og:title" content="${esc(cfg.title)}">`,
  `<meta property="og:description" content="${esc(cfg.description)}">`,
  `<meta property="og:locale" content="ja_JP">`,
  base ? `<meta property="og:url" content="${esc(base)}">` : '',
  `<meta property="og:image" content="${esc(abs('assets/ogp.jpg'))}">`,
  `<meta property="og:image:width" content="1200">`,
  `<meta property="og:image:height" content="630">`,
  `<meta name="twitter:card" content="summary_large_image">`,
  `<meta name="twitter:title" content="${esc(cfg.title)}">`,
  `<meta name="twitter:description" content="${esc(cfg.description)}">`,
  `<meta name="twitter:image" content="${esc(abs('assets/ogp.jpg'))}">`,
  `<link rel="preload" as="image" href="assets/hero-parade.webp" type="image/webp">`,
  `<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`
].filter(Boolean).join('\n');
html = html.replace(/<!--BUILD:head-->[\s\S]*?<!--\/BUILD:head-->/, `<!--BUILD:head-->\n${head}\n<!--/BUILD:head-->`);
const pages = require('./pages.js')({ ROOT, base, cfg, books, updated: ctx.__UPDATED, amazonTag: ctx.__TAG, Catalog, today });
fill('label-pages', pages.labelLinks);
fs.writeFileSync(path.join(ROOT, 'index.html'), html);

// ---- robots.txt / sitemap.xml
fs.writeFileSync(path.join(ROOT, 'robots.txt'), `User-agent: *\nAllow: /\nDisallow: /backups/\nDisallow: /tests/\nDisallow: /tools/\nDisallow: /素材/\n${base ? `\nSitemap: ${base}sitemap.xml\n` : ''}`);
if (base) {
  fs.writeFileSync(path.join(ROOT, 'sitemap.xml'),
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${esc(base)}</loc><lastmod>${ctx.__UPDATED}</lastmod><changefreq>daily</changefreq><priority>1.0</priority></url>\n${pages.urls.map(([u, d]) => `  <url><loc>${esc(base + u)}</loc>${d ? `<lastmod>${d}</lastmod>` : ''}</url>\n`).join('')}</urlset>\n`);
}
console.log(`書き出し完了：新刊速報 ${el('count-news').textContent || '-'}件 / 予約受付中 ${el('count-reserve').textContent || '-'}件 / 発売中 ${el('count-onsale').textContent || '-'}件 / 構造化データ ${upcoming.length}冊` +
  ` / レーベル別 ${pages.labelCount}ページ / 作品別 ${pages.workCount}ページ${pages.retired ? ` / 掲載終了 ${pages.retired}ページ` : ''}` +
  (base ? ` / サイトマップ ${pages.urls.length + 1}件` : ' / ※siteUrl未設定のため正規URL・サイトマップは未作成'));
