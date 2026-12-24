/* レーベル別・作品別ページ用：発売状態の印を今日の日付（日本時間）に合わせる＋スマホのメニュー */
(function () {
  const today = Catalog.todayJst();
  document.querySelectorAll(".badge[data-date]").forEach(el => {
    const date = el.dataset.date;
    const [cls, text] = date.length === 10 && date <= today ? ["onsale", "発売中"]
      : el.dataset.rsv ? ["reserve", "予約受付中"] : ["soon", "発売予定"];
    el.className = "badge " + cls;
    el.textContent = text;
  });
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
})();
