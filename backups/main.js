/* エンター 表示用スクリプト（基本的に編集不要。本の追加は data.js で） */

(function () {
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  /* ISBN13 → ISBN10（＝Amazonの商品番号ASIN） */
  function isbn13to10(isbn13) {
    const core = String(isbn13).replace(/-/g, "").slice(3, 12);
    let sum = 0;
    for (let i = 0; i < 9; i++) sum += (10 - i) * Number(core[i]);
    const c = (11 - (sum % 11)) % 11;
    return core + (c === 10 ? "X" : String(c));
  }

  function asinOf(b) {
    if (b.asin) return b.asin;
    if (b.isbn) return isbn13to10(b.isbn);
    return null;
  }

  function amazonUrl(asin) {
    return "https://www.amazon.co.jp/dp/" + asin + (AMAZON_TAG ? "?tag=" + AMAZON_TAG : "");
  }

  function coverUrl(asin) {
    return "https://images-na.ssl-images-amazon.com/images/P/" + asin + ".09.LZZZZZZZ.jpg";
  }

  /* "2026-11-10" / "2026-11" を日付に */
  function parseDate(s) {
    const p = s.split("-").map(Number);
    if (p.length === 3) return { d: new Date(p[0], p[1] - 1, p[2]), exact: true };
    return { d: new Date(p[0], p[1] - 1, 1), exact: false };
  }

  function dateText(s) {
    const p = s.split("-").map(Number);
    return p.length === 3 ? `${p[0]}年${p[1]}月${p[2]}日` : `${p[0]}年${p[1]}月 予定`;
  }

  function statusOf(b) {
    const asin = asinOf(b);
    if (!asin) return "news";
    const { d, exact } = parseDate(b.date);
    if (exact && d <= today) return "onsale";
    return "reserve";
  }

  function esc(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  }

  /* ---------- 新刊速報：タイトル＋情報ソースのリンク ---------- */
  function newsItem(b) {
    const check = b.check ? `<a class="src sub" href="${esc(b.check.url)}" target="_blank" rel="noopener">裏付け：${esc(b.check.name)}</a>` : "";
    return `
      <li class="news-item" data-label="${esc(b.label)}">
        <time>${esc(dateText(b.date))}</time>
        <span class="label-tag">${esc(b.label)}</span>
        <a class="news-title" href="${esc(b.source.url)}" target="_blank" rel="noopener">${esc(b.title)}</a>
        <span class="srcs"><a class="src" href="${esc(b.source.url)}" target="_blank" rel="noopener">情報ソース：${esc(b.source.name)}</a>${check}</span>
      </li>`;
  }

  /* ---------- Amazon商品プレビューカード ---------- */
  function amazonCard(b, status) {
    const asin = asinOf(b);
    const url = amazonUrl(asin);
    const badge = status === "onsale" ? '<span class="badge onsale">発売中</span>' : '<span class="badge reserve">予約受付中</span>';
    return `
      <article class="amz-card" data-label="${esc(b.label)}">
        <a class="amz-cover" href="${url}" target="_blank" rel="noopener sponsored">
          <img src="${coverUrl(asin)}" alt="${esc(b.title)}" loading="lazy"
               onload="if(this.naturalWidth<=1){this.parentNode.classList.add('noimg')}"
               onerror="this.parentNode.classList.add('noimg')">
          <span class="noimg-text">${esc(b.label)}</span>
        </a>
        <div class="amz-body">
          ${badge}
          <p class="amz-label">${esc(b.label)}</p>
          <h3 class="amz-title"><a href="${url}" target="_blank" rel="noopener sponsored">${esc(b.title)}</a></h3>
          <p class="amz-date">発売日：${esc(dateText(b.date))}</p>
          <div class="amz-foot">
            <span class="amz-domain"><span class="amz-logo">amazon.co.jp</span></span>
            <a class="amz-btn" href="${url}" target="_blank" rel="noopener sponsored">Amazonで見る</a>
          </div>
          <a class="src mini" href="${esc(b.source.url)}" target="_blank" rel="noopener">情報ソース：${esc(b.source.name)}</a>
        </div>
      </article>`;
  }

  const groups = { news: [], reserve: [], onsale: [] };
  BOOKS.forEach((b) => groups[statusOf(b)].push(b));

  const byDateAsc = (a, b) => parseDate(a.date).d - parseDate(b.date).d;
  const byDateDesc = (a, b) => parseDate(b.date).d - parseDate(a.date).d;
  groups.news.sort(byDateAsc);
  groups.reserve.sort(byDateAsc);
  groups.onsale.sort(byDateDesc);

  document.getElementById("news-list").innerHTML = groups.news.map(newsItem).join("") || '<li class="empty">現在、速報はありません</li>';
  document.getElementById("reserve-grid").innerHTML = groups.reserve.map((b) => amazonCard(b, "reserve")).join("");
  document.getElementById("onsale-grid").innerHTML = groups.onsale.map((b) => amazonCard(b, "onsale")).join("");

  document.getElementById("count-news").textContent = groups.news.length;
  document.getElementById("count-reserve").textContent = groups.reserve.length;
  document.getElementById("count-onsale").textContent = groups.onsale.length;
  document.getElementById("updated").textContent = SITE_UPDATED.replace(/-/g, ".");

  /* ---------- レーベル絞り込み ---------- */
  const labels = [...new Set(BOOKS.map((b) => b.label))];
  const filter = document.getElementById("label-filter");
  filter.innerHTML = ['<button class="chip active" data-l="">すべて</button>']
    .concat(labels.map((l) => `<button class="chip" data-l="${esc(l)}">${esc(l)}</button>`))
    .join("");
  filter.addEventListener("click", (e) => {
    const btn = e.target.closest(".chip");
    if (!btn) return;
    filter.querySelectorAll(".chip").forEach((c) => c.classList.toggle("active", c === btn));
    const l = btn.dataset.l;
    document.querySelectorAll("[data-label]").forEach((el) => {
      if (el.classList.contains("chip")) return;
      el.style.display = !l || el.dataset.label === l ? "" : "none";
    });
  });

  /* ---------- スマホ用メニュー ---------- */
  const tg = document.getElementById("menu-toggle");
  tg.addEventListener("click", () => document.body.classList.toggle("menu-open"));
  document.querySelectorAll(".gnav a").forEach((a) => a.addEventListener("click", () => document.body.classList.remove("menu-open")));
})();
