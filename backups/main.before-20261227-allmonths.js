/* エンター 表示用スクリプト（基本的に編集不要。本の追加は data.js で） */

(function () {
  const { parseDate, asinOf, statusOf, safeUrl } = Catalog;

  function amazonUrl(asin) {
    return "https://www.amazon.co.jp/dp/" + asin + (AMAZON_TAG ? "?tag=" + encodeURIComponent(AMAZON_TAG) : "");
  }

  // アフィリエイト（AMAZON_TAG）を使うときだけ広告リンクの印（sponsored）を付ける
  const AMZ_REL = AMAZON_TAG ? "noopener sponsored" : "noopener";

  function dateText(s) {
    const p = s.split("-").map(Number);
    return p.length === 3 ? `${p[0]}年${p[1]}月${p[2]}日` : `${p[0]}年${p[1]}月 予定`;
  }


  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  /* ---------- 情報ソース（ラノベの杜は表示しない） ---------- */
  function isHiddenSource(src) {
    return !src || /ranobe-mori\.net/.test(src.url || "") || /ラノベの(杜|森)/.test(src.name || "");
  }

  /* ---------- 同じレーベル・同じ発売日の本をまとめる（発売日とレーベル名は見出しに1回だけ書く） ---------- */
  function groupBooks(books) {
    const map = new Map();
    books.forEach(b => { const k = b.date + "|" + b.label; if (!map.has(k)) map.set(k, []); map.get(k).push(b); });
    return [...map.values()];
  }
  function groupHead(list) {
    const b = list[0];
    return `<div class="date-head"><time datetime="${esc(b.date)}">${esc(dateText(b.date))}</time><span class="label-tag">${esc(b.label)}</span>${list.length > 1 ? `<span class="dh-count">${list.length}冊</span>` : ""}</div>`;
  }
  function newsGroup(list, folded) {
    return `
      <li class="news-group${folded ? " nf-more" : ""}">${groupHead(list)}
        <ul class="news-sub">${list.map(newsItem).join("")}</ul>
      </li>`;
  }
  function cardGroups(books, status) {
    return groupBooks(books).map(list => `<div class="card-group">${groupHead(list)}
        <div class="amz-grid">${list.map(b => amazonCard(b, status)).join("")}</div></div>`).join("");
  }

  /* ---------- 新刊速報：タイトル（公式ページへのリンク） ---------- */
  function newsItem(b) {
    const asin = asinOf(b);
    const href = !isHiddenSource(b.source) ? safeUrl(b.source.url) : (asin ? amazonUrl(asin) : "");
    const title = href
      ? `<a class="news-title" href="${esc(href)}" target="_blank" rel="noopener">${esc(b.title)}</a>`
      : `<span class="news-title">${esc(b.title)}</span>`;
    return `
      <li class="news-item" data-label="${esc(b.label)}">
        <span class="news-main">${title}${statusOf(b) === "reserve" && asin ? ` <a class="news-rsv" href="${esc(amazonUrl(asin))}" target="_blank" rel="${AMZ_REL}">Amazon予約受付中</a>` : ""}</span>${b.note ? `<p class="book-note">${esc(b.note)}</p>` : ""}
      </li>`;
  }

  /* ---------- 作品カード（表紙画像は使わず、レーベル名の枠を表示） ---------- */
  function amazonCard(b, status) {
    const asin = asinOf(b);
    const official = isHiddenSource(b.source) ? "" : safeUrl(b.source.url);
    const url = asin ? amazonUrl(asin) : (official || "#news");
    const rel = asin ? AMZ_REL : "noopener";
    const badge = status === "onsale" ? '<span class="badge onsale">発売中</span>' : '<span class="badge reserve">予約受付中</span>';
    const left = asin && official
      ? `<a class="amz-domain" href="${esc(official)}" target="_blank" rel="noopener"><span class="amz-logo">公式ページ</span>で詳しく見る</a>`
      : `<span class="amz-domain"><span class="amz-logo">${asin ? "amazon.co.jp" : "公式・情報元"}</span></span>`;
    return `
      <article class="amz-card" data-label="${esc(b.label)}">
        <a class="amz-cover noimg" aria-label="${esc(b.title)}の詳細" href="${esc(url)}" target="_blank" rel="${rel}">
          <span class="noimg-text">${esc(b.label)}</span>
        </a>
        <div class="amz-body">
          ${badge}
          <h3 class="amz-title"><a href="${esc(url)}" target="_blank" rel="${rel}">${esc(b.title)}</a></h3>
          ${b.isbn ? `<p class="amz-date">ISBN：${esc(b.isbn)}</p>` : ""}
          ${b.note ? `<p class="book-note">${esc(b.note)}</p>` : ""}
          <div class="amz-foot">
            ${left}
            <a class="amz-btn" href="${esc(url)}" target="_blank" rel="${rel}">${asin ? "Amazonで見る" : "詳細を見る"}</a>
          </div>
        </div>
      </article>`;
  }

  /* ---------- 新刊速報：先頭のレーベルだけ表示し、残りはボタンで開く ---------- */
  // 創刊したレーベルは、書いた日まで新刊速報にまだ発売されていない全部の月を出す（その日を過ぎたら通常どおり最新の月だけ）
  const LAUNCH_LABELS = { "ミアNOVELS": "2027-02-12" };
  const TOP_LABELS = 4;   // 新刊速報に最初から出すレーベル数。レーベル欄の「NEW」もこの数まで
  let newsOpen = false;   // 折りたたんだ新刊速報を開いているか
  let newsMore = 0;       // 折りたたんでいるレーベル数
  function applyNewsFold() {
    const btn = document.getElementById("news-toggle");
    if (!btn) return;
    document.getElementById("news-list").classList.toggle("is-open", newsOpen);
    btn.hidden = newsMore === 0;
    btn.setAttribute("aria-expanded", String(newsOpen));
    btn.textContent = newsOpen ? "▲ 新刊速報を閉じる" : `▼ 他のレーベルの新刊速報を表示（${newsMore}レーベル）`;
  }

  /* ---------- レーベルアイコン（押すとそのレーベルだけ表示・1行目以降は折りたたむ） ---------- */
  let selectedLabel = "";
  let labelsOpen = false;  // 折りたたんだレーベルを開いているか
  // 最初の1行だけ表示し、2行目以降は「他のレーベルを表示」で開く（1行に入る数は画面幅で変わる）
  function applyFold() {
    const ul = document.getElementById("label-icons");
    const btn = document.getElementById("label-toggle");
    if (!ul || !btn) return;
    const items = [...ul.querySelectorAll(".label-icon")];
    items.forEach(li => { li.hidden = false; });
    if (!items.length) { btn.hidden = true; return; }
    const top = items[0].offsetTop;
    const extra = items.filter(li => li.offsetTop > top + 4);
    // 選んでいるレーベルが2行目以降にあるときは開いたままにする
    if (selectedLabel && extra.some(li => li.classList.contains("is-selected"))) labelsOpen = true;
    extra.forEach(li => { li.hidden = !labelsOpen; });
    btn.hidden = extra.length === 0;
    btn.setAttribute("aria-expanded", String(labelsOpen));
    btn.textContent = labelsOpen ? "▲ 閉じる" : `▼ 他のレーベルを表示（${extra.length}）`;
  }
  function renderLabels() {
    const today = Catalog.todayJst();
    const days = typeof NEW_DAYS === "number" ? NEW_DAYS : 10;
    const info = new Map();
    BOOKS.forEach(b => {
      const x = info.get(b.label) || { count: 0, fresh: 0, latest: "", latestCount: 0 };
      x.count++;
      if (b.added && b.added > x.latest) { x.latest = b.added; x.latestCount = 0; }  // そのレーベルで一番新しく情報を載せた日
      if (b.added && b.added === x.latest) x.latestCount++;
      if (Catalog.isNew(b, today, days)) x.fresh++;
      info.set(b.label, x);
    });
    // 新刊情報が発表された（載せた）日が新しいレーベルを先頭に。同じ日ならその日に載せた冊数の多い順（新刊速報と同じ決まり）
    const list = [...info.entries()].sort((a, b) =>
      b[1].latest.localeCompare(a[1].latest) || b[1].latestCount - a[1].latestCount || a[0].localeCompare(b[0]));
    // 「NEW」の印は、新着のあるレーベルのうち新しい順に TOP_LABELS まで
    const marked = new Set(list.filter(([, x]) => x.fresh).slice(0, TOP_LABELS).map(([l]) => l));
    list.forEach(([l, x]) => { if (!marked.has(l)) x.fresh = 0; });
    const freshCount = list.filter(([, x]) => x.fresh).length;
    document.getElementById("label-icons").innerHTML = list.map(([label, x]) => `
      <li class="label-icon${x.fresh ? " is-new" : ""}${label === selectedLabel ? " is-selected" : ""}">
        <button type="button" class="li-btn" data-l="${esc(label)}" aria-pressed="${label === selectedLabel}"
                title="${esc(label)}（${x.count}件${x.fresh ? "・新着" + x.fresh + "件" : ""}）">
          <span class="li-mark">${esc(Catalog.labelShort(label))}</span>
          <span class="li-name">${esc(label)}</span>
          ${x.fresh ? `<span class="li-new">NEW ${x.fresh}</span>` : ""}
        </button>
      </li>`).join("");
    applyFold();
    const freshText = freshCount ? `最新の${freshCount}レーベルに新着情報があります（NEWの印）` : "現在、新着情報のあるレーベルはありません";
    document.getElementById("label-notice").textContent = selectedLabel
      ? `「${selectedLabel}」だけを表示中（${info.get(selectedLabel)?.count || 0}件）。同じアイコンをもう一度押すと、すべての表示に戻ります。`
      : freshText + "。アイコンを押すとそのレーベルだけ表示します。";
  }
  function renderSources(books) {
    const map = new Map();
    books.forEach(b => {
      if (isHiddenSource(b.source)) return;
      const m = /^https:\/\/[^\/?#]+/.exec(safeUrl(b.source.url));
      if (!m) return;
      const origin = m[0] + "/";
      const name = b.source.name.replace(/（.*?）/g, "");
      const x = map.get(name) || { url: origin, count: 0, labels: new Set() };
      x.count++; x.labels.add(b.label); map.set(name, x);
    });
    const list = [...map.entries()].sort((a, b) => b[1].count - a[1].count);
    document.getElementById("source-list").innerHTML = list.map(([name, x]) => `
      <li><a href="${esc(x.url)}" target="_blank" rel="noopener">${esc(name)}</a>
        <span class="src-meta">${x.count}件／${esc([...x.labels].join("・"))}</span></li>`).join("")
      || '<li class="empty">表示中の作品に掲載できる情報ソースはありません。</li>';
  }
  /* ---------- 新刊速報・予約受付中・発売中の切り替えボタン ---------- */
  const TABS = ["news", "reserve", "onsale"];
  let currentTab = "news";
  let tabCounts = {};     // それぞれの一覧に今出ている冊数
  function showTab(name) {
    if (!TABS.includes(name)) return;
    currentTab = name;
    document.body.setAttribute("data-tab", name);
    document.querySelectorAll(".tab").forEach(t => {
      const on = t.dataset.tabTo === name;
      t.setAttribute("aria-selected", String(on));
      t.tabIndex = on ? 0 : -1;
    });
  }
  function scrollToTab(smooth) {
    const panel = document.getElementById(currentTab);
    if (!panel || !panel.scrollIntoView) return;
    const reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    panel.scrollIntoView({ behavior: smooth && !reduce ? "smooth" : "instant", block: "start" });
  }
  function hashTab() {
    const name = window.location ? window.location.hash.slice(1) : "";
    return TABS.includes(name) ? name : "";
  }
  function render() {
    const groups = { news: [], reserve: [], onsale: [] };
    BOOKS.filter(b => !selectedLabel || b.label === selectedLabel).forEach(b => {
      const st = statusOf(b);
      groups[st].push(b);
      // 新刊速報には、予約が始まった本も含めて「まだ発売されていない本」を載せる
      if (st === "reserve") groups.news.push(b);
    });
    // ただしレーベルごとに、いちばん新しく発表された発売月の分だけ残す（次の月の速報が出たら前の月は外す）
    const latestMonth = {};
    groups.news.forEach(b => { const mo = b.date.slice(0, 7); if (!latestMonth[b.label] || mo > latestMonth[b.label]) latestMonth[b.label] = mo; });
    const todayStr = Catalog.todayJst();
    groups.news = groups.news.filter(b => b.date.slice(0, 7) === latestMonth[b.label] || (LAUNCH_LABELS[b.label] && todayStr <= LAUNCH_LABELS[b.label]));
    const key = b => parseDate(b.date)?.d.getTime() || 0;
    // 新刊速報は、新刊情報を載せた日（added）が新しいレーベルほど上。同じ日なら新しく載せた冊数の多い順。同じレーベルの中は発売日順
    const labelNews = {};
    groups.news.forEach(b => {
      const x = labelNews[b.label] || (labelNews[b.label] = { latest: "", count: 0 }), d = b.added || "";
      if (d > x.latest) { x.latest = d; x.count = 0; }
      if (d === x.latest) x.count++;
    });
    groups.news.sort((a, b) => {
      const x = labelNews[a.label], y = labelNews[b.label];
      return y.latest.localeCompare(x.latest) || y.count - x.count || a.label.localeCompare(b.label) || key(a) - key(b);
    });
    groups.reserve.sort((a,b) => key(a)-key(b));
    groups.onsale.sort((a,b) => key(b)-key(a));
    const newsLabels = [...new Set(groups.news.map(b => b.label))];
    const topLabels = new Set(newsLabels.slice(0, TOP_LABELS));
    newsMore = newsLabels.length - topLabels.size;
    const newsHtml = groupBooks(groups.news).map(list => newsGroup(list, !topLabels.has(list[0].label))).join("");
    document.getElementById("news-list").innerHTML = newsHtml || '<li class="empty">該当する新刊速報はありません。</li>';
    for (const status of ["reserve", "onsale"]) {
      const books = groups[status];
      const empty = '<p class="empty">該当する作品はありません。</p>';
      let html;
      if (status === "reserve") {
        // 予約受付中は発売月ごとに区切る（2か月以上あるときだけ見出しを付ける）
        const months = new Map();
        books.forEach(b => { const k = b.date.slice(0, 7); if (!months.has(k)) months.set(k, []); months.get(k).push(b); });
        html = months.size < 2
          ? cardGroups(books, status)
          : [...months.entries()].sort((a, b) => b[0].localeCompare(a[0])).map(([k, list]) => {  // 発売月の新しい順（遅い月が先頭）
              const [y, mo] = k.split("-").map(Number);
              return `<section class="month-block" aria-label="${y}年${mo}月発売">
          <h3 class="month-sep"><span class="ms-month"><b>${mo}</b>月発売</span><span class="ms-year">${y}</span><span class="ms-count">${list.length}冊</span></h3>
          ${cardGroups(list, status)}
        </section>`;
            }).join("");
      } else {
        html = cardGroups(books, status);
      }
      document.getElementById(status + "-grid").innerHTML = html || empty;
    }
    for (const status of Object.keys(groups)) {
      const el = document.getElementById("count-" + status);  // 件数表示は廃止。要素があるときだけ更新
      if (el) el.textContent = groups[status].length;
      tabCounts[status] = groups[status].length;
    }
    applyNewsFold();
    renderLabels();
    renderSources(BOOKS.filter(b => !selectedLabel || b.label === selectedLabel));
  }
  document.getElementById("label-icons").addEventListener("click", e => {
    const btn = e.target.closest(".li-btn");
    if (!btn) return;
    const l = btn.dataset.l;
    selectedLabel = (l && l !== selectedLabel) ? l : "";
    render();
    // 選んだレーベルの本が今の一覧に1冊もないときは、本のある一覧に切り替える
    if (selectedLabel && !tabCounts[currentTab]) showTab(TABS.find(t => tabCounts[t]) || currentTab);
    // 押したら一覧の先頭まで移動
    scrollToTab(true);
  });
  document.getElementById("updated").textContent = SITE_UPDATED.replace(/-/g, ".");
  render();
  showTab(hashTab() || "news");
  const tabButtons = [...document.querySelectorAll(".tab")];
  function pickTab(name) {
    showTab(name);
    // アドレスにも残す（再読み込みしても同じ一覧を開くため）
    if (window.history && window.history.replaceState) window.history.replaceState(null, "", "#" + name);
    // 一覧の途中まで読み進めていたときだけ、切り替えた一覧の先頭に戻す
    const wrap = document.querySelector(".tabs-wrap");
    const bar = document.querySelector(".tabs");
    if (wrap && bar && bar.getBoundingClientRect().top > wrap.getBoundingClientRect().top + 1) scrollToTab(false);
  }
  tabButtons.forEach((btn, i) => {
    btn.addEventListener("click", () => pickTab(btn.dataset.tabTo));
    btn.addEventListener("keydown", e => {
      const n = tabButtons.length;
      const to = { ArrowRight: (i + 1) % n, ArrowLeft: (i + n - 1) % n, Home: 0, End: n - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      pickTab(tabButtons[to].dataset.tabTo);
      tabButtons[to].focus({ preventScroll: true });
    });
  });
  // 上のメニューなど「#reserve」のようなリンクを押したときも一覧を切り替える（移動はブラウザに任せる）
  document.querySelectorAll('a[href^="#"]').forEach(a => a.addEventListener("click", () => showTab(a.getAttribute("href").slice(1))));
  window.addEventListener && window.addEventListener("hashchange", () => {
    const name = hashTab();
    if (name && name !== currentTab) { showTab(name); scrollToTab(false); }
  });
  const labelToggle = document.getElementById("label-toggle");
  if (labelToggle) labelToggle.addEventListener("click", () => { labelsOpen = !labelsOpen; applyFold(); });
  const newsToggle = document.getElementById("news-toggle");
  if (newsToggle) newsToggle.addEventListener("click", () => {
    newsOpen = !newsOpen;
    applyNewsFold();
    // 閉じると一覧が短くなるので、折りたたみの始まり（開くボタンの位置）に戻す
    if (!newsOpen && newsToggle.scrollIntoView) newsToggle.scrollIntoView({ behavior: "instant", block: "center" });
  });
  let foldTimer = null;
  // スマホではスクロールでアドレスバーが出入りするたびに resize が起きるので、横幅が変わったときだけ折りたたみを計算し直す
  let foldWidth = window.innerWidth;
  window.addEventListener && window.addEventListener("resize", () => {
    if (window.innerWidth === foldWidth) return;
    foldWidth = window.innerWidth;
    clearTimeout(foldTimer); foldTimer = setTimeout(applyFold, 150);
  });
  // ページを開いたまま日付が変わっても日本時間の発売状態を更新。
  let renderedDay = Catalog.todayJst();
  function refreshDay() {
    const day = Catalog.todayJst();
    if (day !== renderedDay) { renderedDay = day; render(); }
  }
  setInterval(refreshDay, 60000);
  document.addEventListener("visibilitychange", refreshDay);
  const tg = document.getElementById("menu-toggle");
  function setMenu(open) {
    document.body.classList.toggle("menu-open", open);
    tg.setAttribute("aria-expanded", String(open));
    tg.setAttribute("aria-label", open ? "メニューを閉じる" : "メニューを開く");
  }
  tg.addEventListener("click", () => setMenu(tg.getAttribute("aria-expanded") !== "true"));
  document.querySelectorAll(".gnav a").forEach(a => a.addEventListener("click", () => setMenu(false)));
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && tg.getAttribute("aria-expanded") === "true") { setMenu(false); tg.focus(); }
  });
  window.matchMedia("(max-width:820px)").addEventListener("change", () => setMenu(false));
})();
