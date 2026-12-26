const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const c = require('../js/catalog.js');
const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync('js/data.js', 'utf8') + ';globalThis.books=BOOKS;', ctx);
test('発売日・予約確認・告知を別々に判定する', () => {
  assert.equal(c.statusOf({date:'2026-11-18'}, '2026-11-18'), 'onsale');
  assert.equal(c.statusOf({date:'2026-11-19',isbn:'9784049523010'}, '2026-11-18'), 'news');
  assert.equal(c.statusOf({date:'2026-11-19',isbn:'9784049523010',reservationConfirmed:true}, '2026-11-18'), 'reserve');
  assert.equal(c.statusOf({date:'2026-11'}, '2026-11-18'), 'news');
  assert.equal(c.statusOf({date:'2026-11-01',kind:'announcement'}, '2026-11-18'), 'news');
});
test('日本時間の午前0時に発売状態が切り替わる', () => {
  const b = {date:'2026-11-18',asin:'4049523019',reservationConfirmed:true};
  assert.equal(c.statusOf(b,c.todayJst(new Date('2026-11-17T14:59:59Z'))),'reserve');
  assert.equal(c.statusOf(b,c.todayJst(new Date('2026-11-17T15:00:00Z'))),'onsale');
});
test('ISBNの検証と変換、不正URL・日付の拒否', () => {
  assert.equal(c.isbn13to10('978-4-04-952301-0'),'4049523019');
  assert.equal(c.isbn13to10('9784049523011'),null);
  assert.equal(c.isbn13to10('9791234567896'),null);
  assert.equal(c.parseDate('2026-02-30'),null);
  assert.equal(c.parseDate('2026-13'),null);
  assert.equal(c.safeUrl('javascript:alert(1)'),'#');
});
test('全掲載データの形式・重複・延期情報を検証する', () => {
  const seen = new Set();
  for (const b of ctx.books) {
    assert.ok(c.parseDate(b.date),b.title);
    assert.notEqual(c.safeUrl(b.source.url),'#',b.title);
    if (b.isbn) assert.ok(c.isbn13to10(b.isbn),b.title);
    if (b.asin) assert.match(b.asin,/^[A-Z0-9]{10}$/);
    assert.ok(!seen.has(b.title),b.title); seen.add(b.title);
  }
  const delayed = ctx.books.find(b => b.title === '金より重い恋はないっ！');
  assert.equal(delayed.date,'2027-01-08');
  assert.equal(c.statusOf(delayed,'2026-11-18'),'reserve'); // Amazonで予約受付中を直接確認済み
  assert.equal(ctx.books.filter(b => c.statusOf(b,'2026-11-18') === 'onsale').length,87);
});
test('画面描画・レーベルアイコン・メニューを実行検証する', () => {
  const elements = new Map();
  function el(id) {
    if (!elements.has(id)) elements.set(id,{innerHTML:'',textContent:'',attrs:{},events:{},classList:{toggle(){}},addEventListener(k,v){this.events[k]=v;},setAttribute(k,v){this.attrs[k]=v;},getAttribute(k){return this.attrs[k];},querySelectorAll(){return [];},focus(){}});
    return elements.get(id);
  }
  const events={};
  const doc = {getElementById:el,body:el('body'),querySelectorAll(){return [];},addEventListener(k,v){events[k]=v;}};
  const context=vm.createContext({Catalog:{...c,todayJst:()=>'2026-11-27',statusOf:b=>c.statusOf(b,'2026-11-18')},document:doc,window:{matchMedia(){return {addEventListener(){}};}},setInterval(){}});
  vm.runInContext(fs.readFileSync('js/data.js','utf8')+fs.readFileSync('js/main.js','utf8'),context);
  assert.equal(el('count-onsale').textContent,87);
  assert.equal(el('count-reserve').textContent,232);
  assert.equal(el('count-news').textContent,188);
  // 予約受付中は発売月ごとに区切る・点滅はしない
  // 月の並びは遅い月が先頭（2月→1月→12月→11月）
  assert.match(el('reserve-grid').innerHTML, /<b>2<\/b>月発売[\s\S]*<b>1<\/b>月発売[\s\S]*<b>12<\/b>月発売[\s\S]*<b>11<\/b>月発売/);
  assert.doesNotMatch(fs.readFileSync('css/style.css','utf8'), /label-blink 1\.1s/);
  assert.doesNotMatch(fs.readFileSync('index.html','utf8'), /hero-stats|count-news/);
  const icons = el('label-icons').innerHTML;
  // 新刊情報が新しく載ったレーベルほど先頭。DREノベルス（11/18以前）は11/20に載せたLEVINより後ろ
  // 「すべて表示」アイコン・アイコン型の開閉ボタンはなし。1行目以降の折りたたみは index.html の開閉ボタン（label-toggle）で行う
  assert.doesNotMatch(icons, /label-all|>ALL<|li-more|is-folded/);
  assert.match(fs.readFileSync('index.html','utf8'), /id="label-toggle"[^>]*aria-controls="label-icons"/);
  assert.match(fs.readFileSync('js/main.js','utf8'), /function applyFold\(\)/);
  const order = [...icons.matchAll(/data-l="([^"]*)"/g)].map(x => x[1]).filter(Boolean);
  const latestOf = l => ctx.books.filter(b => b.label === l).map(b => b.added || '').sort().pop();
  order.forEach((l, i) => { if (i) assert.ok(latestOf(order[i - 1]) >= latestOf(l), order[i - 1] + ' → ' + l); });
  // 「NEW」の印は最新の4レーベルまで
  assert.ok((icons.match(/class="li-new"/g) || []).length <= 4);
  assert.equal((icons.match(/label-icon is-new/g) || []).length, (icons.match(/class="li-new"/g) || []).length);
  // 新刊速報は先頭の4レーベルだけ表示し、残りはボタンで開閉する
  const groupsOf = html => [...html.matchAll(/<li class="news-group( nf-more)?">[\s\S]*?class="label-tag">([^<]*)</g)];
  const shown = new Set(groupsOf(el('news-list').innerHTML).filter(m => !m[1]).map(m => m[2]));
  const folded = new Set(groupsOf(el('news-list').innerHTML).filter(m => m[1]).map(m => m[2]));
  assert.equal(shown.size, 4); assert.ok(folded.size > 0); for (const l of folded) assert.ok(!shown.has(l), l);
  assert.equal(el('news-toggle').hidden, false);
  el('news-toggle').events.click(); assert.equal(el('news-toggle').attrs['aria-expanded'], 'true');
  el('news-toggle').events.click(); assert.equal(el('news-toggle').attrs['aria-expanded'], 'false');
  assert.match(icons, /label-icon">\s*<button[^>]*data-l="DREノベルス"/);
  assert.match(el('label-notice').textContent, /レーベルに新着情報があります/);
  // アイコンを押すとそのレーベルだけ表示、もう一度押すと全件に戻る
  // 新刊速報には予約が始まった本も残し、「Amazon予約受付中」の印を付ける
  assert.equal((el('news-list').innerHTML.match(/class="news-rsv"/g)||[]).length, 81);
  assert.match(el('news-list').innerHTML, /異世界公務員[\s\S]*?Amazon予約受付中/);
  // レーベルごとに最新の発売月だけ（電撃文庫は2月刊が出たので12月刊は新刊速報から外れる）
  assert.doesNotMatch(el('news-list').innerHTML, /凡人転生の努力無双７/);
  // 情報ソースは下部にまとめ、ラノベの杜は出さない
  const allHtml = el('news-list').innerHTML + el('reserve-grid').innerHTML + el('onsale-grid').innerHTML + el('source-list').innerHTML;
  assert.doesNotMatch(allHtml, /ranobe-mori|ラノベの杜|情報ソース：/);
  assert.match(el('source-list').innerHTML, /KADOKAWA公式/);
  let scrolled = 0; el('news').scrollIntoView = () => { scrolled++; };
  const press = l => el('label-icons').events.click({target:{closest(sel){return sel==='.li-btn' ? {dataset:{l}} : null;}}});
  press('DREノベルス');
  assert.equal(scrolled, 1, 'アイコンを押したら新刊速報へ移動する');
  assert.match(el('source-list').innerHTML, /DREノベルス公式/);
  assert.doesNotMatch(el('source-list').innerHTML, /KADOKAWA公式/);
  assert.equal(el('count-news').textContent,3);
  assert.equal(el('count-onsale').textContent,1);
  assert.match(el('onsale-grid').innerHTML,/辺境のお菓子番/);
  assert.match(el('reserve-grid').innerHTML,/該当する作品はありません/);
  assert.match(el('news-list').innerHTML,/悪役令嬢の流儀/);
  assert.match(el('label-notice').textContent,/「DREノベルス」だけを表示中/);
  assert.match(el('label-icons').innerHTML,/is-selected[^"]*">\s*<button[^>]*data-l="DREノベルス"/);
  press('DREノベルス');
  assert.equal(el('count-news').textContent,188);
  press('電撃文庫'); press('電撃文庫');
  assert.equal(el('count-onsale').textContent,87);
  el('menu-toggle').events.click();
  assert.equal(el('menu-toggle').attrs['aria-expanded'],'true');
  events.keydown({key:'Escape'});
  assert.equal(el('menu-toggle').attrs['aria-expanded'],'false');
});

test('index.htmlが必要なスクリプトと表示枠をすべて読み込む', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  const order = ['js/data.js', 'js/catalog.js', 'js/main.js'].map(f => html.indexOf('src="' + f + '"'));
  order.forEach((i, k) => assert.ok(i > 0, ['data.js','catalog.js','main.js'][k] + ' が読み込まれていません'));
  assert.ok(order[0] < order[1] && order[1] < order[2], 'スクリプトの読み込み順が違います');
  for (const id of ['news-list','reserve-grid','onsale-grid','updated','label-icons','label-notice','source-list','menu-toggle'])
    assert.ok(html.includes('id="' + id + '"'), id + ' がありません');
});

test('新刊速報・予約受付中・発売中は切り替えボタンで表示する', () => {
  const html = fs.readFileSync('index.html', 'utf8'), css = fs.readFileSync('css/style.css', 'utf8');
  for (const id of ['news', 'reserve', 'onsale']) {
    assert.match(html, new RegExp('data-tab-to="' + id + '" aria-controls="' + id + '"'));
    assert.match(html, new RegExp('<section id="' + id + '" class="sec tab-panel"'));
    assert.ok(css.includes('body[data-tab="' + id + '"] #' + id), id + ' を表示する指定がありません');
  }
});

test('新着判定は掲載日から指定日数の間だけ', () => {
  const b = { added: '2026-11-20' };
  assert.equal(c.isNew(b, '2026-11-20', 7), true);
  assert.equal(c.isNew(b, '2026-11-26', 7), true);
  assert.equal(c.isNew(b, '2026-11-27', 7), false);
  assert.equal(c.isNew(b, '2026-11-19', 7), false);
  assert.equal(c.isNew({}, '2026-11-20', 7), false);
  assert.equal(c.labelShort('富士見ファンタジア文庫'), '富士見F');
});

test('Amazonの番号はAmazonで直接確認した結果を優先する', () => {
  assert.equal(c.asinOf({isbn:'9784049523010', amazonNone:true}), null);
  assert.equal(c.asinOf({isbn:'9784049523010', amazonAsin:'B0HP8R4ZVR'}), 'B0HP8R4ZVR');
  assert.equal(c.asinOf({isbn:'9784049523010'}), '4049523019');
  // 予約受付中はAmazonを直接確認したものだけ
  for (const b of ctx.books) if (b.reservationConfirmed) assert.match(b.amazonChecked || '', /^\d{4}-\d{2}-\d{2}$/, b.title);
});

test('新刊情報（NEW）は掲載後10日まで', () => {
  const ctx2 = vm.createContext({}); vm.runInContext(fs.readFileSync('js/data.js','utf8') + ';globalThis.n=NEW_DAYS;', ctx2);
  assert.equal(ctx2.n, 10);
  const b = { added: '2026-11-20' };
  assert.equal(c.isNew(b, '2026-11-29', ctx2.n), true);   // 10日目
  assert.equal(c.isNew(b, '2026-11-30', ctx2.n), false);  // 11日目
});

test('SEO：一覧がHTMLに書き出され、ページ情報と構造化データがある', () => {
  const html = fs.readFileSync('index.html', 'utf8');
  for (const id of ['head','news-list','reserve-grid','onsale-grid','label-icons','source-list','label-notice','updated'])
    assert.match(html, new RegExp(`<!--BUILD:${id}-->[\\s\\S]*?<!--/BUILD:${id}-->`), id + ' の書き出し位置');
  assert.ok((html.match(/class="news-item"/g) || []).length > 0, '新刊速報がHTMLに書き出されている');
  assert.ok((html.match(/class="amz-card"/g) || []).length > 0, 'Amazonカードが書き出されている');
  assert.match(html, /<meta name="description" content="[^"]{40,}">/);
  assert.match(html, /<meta property="og:image" content="[^"]*ogp\.jpg">/);
  const ld = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
  assert.equal(ld[0]['@type'], 'WebSite'); assert.equal(ld[1]['@type'], 'ItemList');
  assert.ok(fs.existsSync('robots.txt') && fs.existsSync('favicon.ico') && fs.existsSync('assets/ogp.jpg'));
});

test('シリーズ名と巻数をタイトルから取り出す', () => {
  const s = require('../tools/series.js');
  assert.deepEqual(s.parse('さようなら、家族の皆さま4～不要だと～'), { base: 'さようなら、家族の皆さま', vol: '4', part: '' });
  assert.deepEqual(s.parse('ブラック・ブレット 新世界秩序03 〈上〉　炎'), { base: 'ブラック・ブレット 新世界秩序', vol: '3', part: '上' });
  assert.equal(s.parse('茉莉花官吏伝 二十 復讐、是か非か').vol, '20');
  assert.equal(s.parse('45歳のおっさん、異世界召喚に巻き込まれる 4').base, '45歳のおっさん、異世界召喚に巻き込まれる');
  assert.equal(s.parse('愛する義兄と正体不明の5人のヒロイン').vol, '');
});

test('レーベル別・作品別ページ：全作品にページがあり、リンク切れ・重複・形式エラーがない', () => {
  const path = require('node:path');
  const base = JSON.parse(fs.readFileSync('site.config.json', 'utf8')).siteUrl;
  const locs = [...fs.readFileSync('sitemap.xml', 'utf8').matchAll(/<loc>([^<]*)<\/loc>/g)].map(m => m[1]);
  assert.equal(new Set(locs).size, locs.length);
  const titles = new Set(); let all = '';
  for (const loc of locs.slice(1)) {
    const f = loc.slice(base.length) + 'index.html', html = fs.readFileSync(f, 'utf8');
    all += html;
    assert.ok(html.includes(`<link rel="canonical" href="${loc}">`), f);
    const title = html.match(/<title>([^<]*)<\/title>/)[1];
    assert.ok(!titles.has(title), 'タイトル重複: ' + title); titles.add(title);
    JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1]);
    assert.doesNotMatch(html, /ranobe-mori|ラノベの杜/);
    for (const [, href] of html.matchAll(/(?:href|src)="(\.\.\/[^"#]*)/g)) {
      const t = path.join(path.dirname(f), href);
      assert.ok(fs.existsSync(href.endsWith('/') ? path.join(t, 'index.html') : t), f + ' → ' + href);
    }
  }
  const esc = s => s.replace(/[&<>"']/g, x => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[x]));
  for (const b of ctx.books) if (b.kind !== 'announcement') assert.ok(all.includes('<h3>' + esc(b.title) + '</h3>'), b.title);
  const top = fs.readFileSync('index.html', 'utf8');
  for (const [, href] of top.matchAll(/href="(label\/[^"]*)"/g)) assert.ok(fs.existsSync(href + 'index.html'), href);
});
