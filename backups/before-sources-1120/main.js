/* エンター 表示用スクリプト（基本的に編集不要。本の追加は data.js で） */

(function () {
  const { parseDate, asinOf, statusOf, safeUrl } = Catalog;

  function amazonUrl(asin) {
    return "https://www.amazon.co.jp/dp/" + asin + (AMAZON_TAG ? "?tag=" + encodeURIComponent(AMAZON_TAG) : "");
  }

  function coverUrl(asin) {
    return "https://images-na.ssl-images-amazon.com/images/P/" + asin + ".09.LZZZZZZZ.jpg";
  }

  function dateText(s) {
    const p = s.split("-").map(Number);
    return p.length === 3 ? `${p[0]}年${p[1]}月${p[2]}日` : `${p[0]}年${p[1]}月 予定`;
  }


  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  /* ---------- 新刊速報：タイトル＋情報ソースのリンク ---------- */
  function newsItem(b) {
    const check = b.check ? `<a class="src sub" href="${esc(safeUrl(b.check.url))}" target="_blank" rel="noopener">裏付け：${esc(b.check.name)}</a>` : "";
    return `
      <li class="news-item" data-label="${esc(b.label)}">
        <time datetime="${esc(b.date)}">${esc(dateText(b.date))}</time>
        <span class="label-tag">${esc(b.label)}</span>
        <a class="news-title" href="${esc(safeUrl(b.source.url))}" target="_blank" rel="noopener">${esc(b.title)}</a>
        <span class="srcs"><a class="src" href="${esc(safeUrl(b.source.url))}" target="_blank" rel="noopener">情報ソース：${esc(b.source.name)}</a>${check}</span>${b.note ? `<p class="book-note">${esc(b.note)}</p>` : ""}
      </li>`;
  }

  /* ---------- Amazon商品プレビューカード ---------- */
  function amazonCard(b, status) {
    const asin = asinOf(b);
    const url = asin ? amazonUrl(asin) : safeUrl(b.source.url);
    const badge = status === "onsale" ? '<span class="badge onsale">発売中</span>' : '<span class="badge reserve">予約受付中</span>';
    return `
      <article class="amz-card" data-label="${esc(b.label)}">
        <a class="amz-cover${asin ? "" : " noimg"}" aria-label="${esc(b.title)}の詳細" href="${esc(url)}" target="_blank" rel="noopener sponsored">
          ${asin ? `<img src="${coverUrl(asin)}" alt="${esc(b.title)}" loading="lazy"
               onload="if(this.naturalWidth<=1){this.parentNode.classList.add('noimg')}"
               onerror="this.parentNode.classList.add('noimg')">` : ""}
          <span class="noimg-text">${esc(b.label)}</span>
        </a>
        <div class="amz-body">
          ${badge}
          <p class="amz-label">${esc(b.label)}</p>
          <h3 class="amz-title"><a href="${esc(url)}" target="_blank" rel="noopener sponsored">${esc(b.title)}</a></h3>
          <p class="amz-date">発売日：${esc(dateText(b.date))}</p>
          ${b.note ? `<p class="book-note">${esc(b.note)}</p>` : ""}
          <div class="amz-foot">
            <span class="amz-domain"><span class="amz-logo">${asin ? "amazon.co.jp" : "公式・情報元"}</span></span>
            <a class="amz-btn" href="${esc(url)}" target="_blank" rel="noopener sponsored">${asin ? "Amazonで見る" : "詳細を見る"}</a>
          </div>
          <a class="src mini" href="${esc(safeUrl(b.source.url))}" target="_blank" rel="noopener">情報ソース：${esc(b.source.name)}</a>
        </div>
      </article>`;
  }

  /* ---------- レーベルアイコン（新着は点滅・押すとそのレーベルだけ表示） ---------- */
  let selectedLabel = "";
  function renderLabels() {
    const today = Catalog.todayJst();
    const days = typeof NEW_DAYS === "number" ? NEW_DAYS : 7;
    const info = new Map();
    BOOKS.forEach(b => {
      const x = info.get(b.label) || { count: 0, fresh: 0 };
      x.count++;
      if (Catalog.isNew(b, today, days)) x.fresh++;
      info.set(b.label, x);
    });
    const list = [...info.entries()].sort((a, b) => (b[1].fresh > 0) - (a[1].fresh > 0));
    const freshCount = list.filter(([, x]) => x.fresh).length;
    const allBtn = `
      <li class="label-icon label-all${selectedLabel ? "" : " is-selected"}">
        <button type="button" class="li-btn" data-l="" aria-pressed="${!selectedLabel}">
          <span class="li-mark">ALL</span><span class="li-name">すべて表示</span>
        </button>
      </li>`;
    document.getElementById("label-icons").innerHTML = allBtn + list.map(([label, x]) => `
      <li class="label-icon${x.fresh ? " is-new" : ""}${label === selectedLabel ? " is-selected" : ""}">
        <button type="button" class="li-btn" data-l="${esc(label)}" aria-pressed="${label === selectedLabel}"
                title="${esc(label)}（${x.count}件${x.fresh ? "・新着" + x.fresh + "件" : ""}）">
          <span class="li-mark">${esc(Catalog.labelShort(label))}</span>
          <span class="li-name">${esc(label)}</span>
          ${x.fresh ? `<span class="li-new">NEW ${x.fresh}</span>` : ""}
        </button>
      </li>`).join("");
    const freshText = freshCount ? `${freshCount}レーベルに新着情報があります（${days}日以内に掲載・更新）` : "現在、新着情報のあるレーベルはありません";
    document.getElementById("label-notice").textContent = selectedLabel
      ? `「${selectedLabel}」だけを表示中（${info.get(selectedLabel)?.count || 0}件）。もう一度押すか「ALL」ですべて表示に戻ります。`
      : freshText + "。アイコンを押すとそのレーベルだけ表示します。";
  }
  function render() {
    const groups = { news: [], reserve: [], onsale: [] };
    BOOKS.filter(b => !selectedLabel || b.label === selectedLabel).forEach(b => groups[statusOf(b)].push(b));
    const key = b => parseDate(b.date)?.d.getTime() || 0;
    groups.news.sort((a,b) => key(a)-key(b));
    groups.reserve.sort((a,b) => key(a)-key(b));
    groups.onsale.sort((a,b) => key(b)-key(a));
    document.getElementById("news-list").innerHTML = groups.news.map(newsItem).join("") || '<li class="empty">該当する新刊速報はありません。</li>';
    for (const status of ["reserve", "onsale"]) {
      document.getElementById(status + "-grid").innerHTML = groups[status].map(b => amazonCard(b, status)).join("") || '<p class="empty">該当する作品はありません。</p>';
    }
    for (const status of Object.keys(groups)) document.getElementById("count-" + status).textContent = groups[status].length;
    renderLabels();
  }
  document.getElementById("label-icons").addEventListener("click", e => {
    const btn = e.target.closest(".li-btn");
    if (!btn) return;
    const l = btn.dataset.l;
    selectedLabel = (l && l !== selectedLabel) ? l : "";
    render();
    // 押したアイコンにフォーカスを戻す（キーボード操作用）
    const again = [...document.querySelectorAll(".li-btn")].find(x => x.dataset.l === selectedLabel);
    if (again) again.focus();
  });
  document.getElementById("updated").textContent = SITE_UPDATED.replace(/-/g, ".");
  render();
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
