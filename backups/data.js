/* ============================================================
   エンター 新刊データ
   ------------------------------------------------------------
   ここに本を1冊ずつ追加・編集するだけでサイトが更新されます。

   ■ 項目の説明
   title    : タイトル
   label    : レーベル名
   date     : 発売日（"2026-12-07" の形式。日が未定なら "2027-01" でもOK）
   source   : 情報ソース（公式ページなど） { name: "表示名", url: "URL" }
   check    : 裏付けに使ったページ（ラノベの森など）※なくてもOK
   isbn     : ISBN（13桁）。Amazonで予約が始まったら入れる
   asin     : ISBNがない電子版などはAmazonのASIN（B0から始まる記号）

   ■ 表示のルール（自動で切り替わります）
   ・isbn / asin なし           → 「新刊速報」 タイトル＋情報ソースのリンク
   ・isbn / asin あり＆発売前   → 「予約受付中」 Amazon商品カード付き
   ・isbn / asin あり＆発売日以降 → 「発売中」 Amazon商品カード付き
   ============================================================ */

const SITE_UPDATED = "2026-11-17";

/* Amazonアソシエイトのトラッキングタグ（取得したら入れる。例："enter-22"） */
const AMAZON_TAG = "";

const BOOKS = [
  /* ---------- 電撃文庫 2026年11月（KADOKAWA公式） ---------- */
  { title: "ソードアート・オンライン プログレッシブ10", label: "電撃文庫", date: "2026-11-10",
    source: { name: "KADOKAWA公式", url: "https://www.kadokawa.co.jp/product/322603000284/" },
    isbn: "9784049523010" },
  { title: "組織の宿敵と結婚したらめちゃ甘い5", label: "電撃文庫", date: "2026-11-10",
    source: { name: "KADOKAWA公式", url: "https://www.kadokawa.co.jp/product/322607000383/" },
    isbn: "9784049524833" },
  { title: "ドリフテッド I ～ジョン・スミスの江戸漂流奇譚～", label: "電撃文庫", date: "2026-11-10",
    source: { name: "KADOKAWA公式", url: "https://www.kadokawa.co.jp/product/322606000121/" },
    isbn: "9784049524369" },
  { title: "ストライク・ザ・ブラッド APPEND6", label: "電撃文庫", date: "2026-11-10",
    source: { name: "KADOKAWA公式", url: "https://www.kadokawa.co.jp/product/322603000312/" },
    isbn: "9784049523157" },
  { title: "聖女と暴食3", label: "電撃文庫", date: "2026-11-10",
    source: { name: "KADOKAWA公式", url: "https://www.kadokawa.co.jp/product/322603000310/" },
    isbn: "9784049523140" },
  { title: "好きだった子をメイドにしたら、俺の部屋でこっそりナニかしている4", label: "電撃文庫", date: "2026-11-10",
    source: { name: "KADOKAWA公式", url: "https://www.kadokawa.co.jp/product/322606000117/" } },
  { title: "全知全能の王、御言葉が勘違いされる2 ～友達が欲しくて学院に入っただけなのに、世界中で非常事態が宣言されてしまった～", label: "電撃文庫", date: "2026-11-10",
    source: { name: "KADOKAWA公式", url: "https://www.kadokawa.co.jp/product/322603000300/" } },
  { title: "最後の勇者の職(ジョブ)探し！", label: "電撃文庫", date: "2026-11",
    source: { name: "KADOKAWA公式", url: "https://www.kadokawa.co.jp/product/322603000272/" } },
  { title: "【求ム】貞操逆転世界の婚活ヒトオスVTuber【清楚系】", label: "電撃文庫", date: "2026-11",
    source: { name: "KADOKAWA公式", url: "https://www.kadokawa.co.jp/product/322408000576/" } },
  { title: "金より重い恋はないっ！", label: "電撃文庫", date: "2026-11",
    source: { name: "電撃文庫公式", url: "https://dengekibunko.jp/product/newrelease-bunko.html" } },
  { title: "ブラック・ブレット 新世界秩序01 神を目指した者たち", label: "電撃文庫", date: "2026-11",
    source: { name: "KADOKAWA公式", url: "https://www.kadokawa.co.jp/product/322003000192/" } },
  { title: "ブラック・ブレット 新世界秩序02 VS神算鬼謀の狙撃兵", label: "電撃文庫", date: "2026-11",
    source: { name: "KADOKAWA公式", url: "https://www.kadokawa.co.jp/product/322003000193/" } },

  /* ---------- アルファポリス 2026年12月（ラノベの森） ---------- */
  { title: "処刑された死に戻りの第六王子は故国を捨て、隣国のギロチン皇女と復讐を誓う 3", label: "アルファポリス", date: "2026-12-07",
    source: { name: "ラノベの森", url: "https://ranobe-mori.net/" }, asin: "443438600X" },
  { title: "聖人様は自重せずに四度目の人生を楽しみます！ ですので、拝まないでもらえます？", label: "アルファポリス", date: "2026-12-07",
    source: { name: "ラノベの森", url: "https://ranobe-mori.net/" }, asin: "4434387707" },
  { title: "ヒロインは始まる前に退場していました", label: "アルファポリス", date: "2026-12-07",
    source: { name: "ラノベの森", url: "https://ranobe-mori.net/" }, asin: "4434389424" },
  { title: "再生の賢者: 水聖の魔女の弟子", label: "アルファポリス", date: "2026-12-07",
    source: { name: "ラノベの森", url: "https://ranobe-mori.net/" }, asin: "4434389440" },
  { title: "ただのおっさんが民宿（※ダンジョン付き）を始めたら。", label: "アルファポリス", date: "2026-12-07",
    source: { name: "ラノベの森", url: "https://ranobe-mori.net/" }, asin: "4434389459" },
  { title: "元荷物持ち、《模倣》スキルで《無敵の大魔導師》になっちゃいました。", label: "アルファポリス", date: "2026-12-07",
    source: { name: "ラノベの森", url: "https://ranobe-mori.net/" }, asin: "4434389467" },
  { title: "異世界転移は草原スタート!? 3 勇者はお城でVIP待遇、俺は草原でサバイバル", label: "アルファポリス", date: "2026-12-07",
    source: { name: "ラノベの森", url: "https://ranobe-mori.net/" }, asin: "4434389483" },
  { title: "追放された最強令嬢は、新たな人生を自由に生きる 5", label: "アルファポリス", date: "2026-12-07",
    source: { name: "ラノベの森", url: "https://ranobe-mori.net/" }, asin: "4434389491" },

  /* ---------- 2027年1月 ---------- */
  { title: "悪役令嬢の流儀 ～至高の悪女、裏社会から世界を変える～", label: "DREノベルス", date: "2027-01-08",
    source: { name: "DREノベルス公式", url: "https://drecom-media.jp/drenovels/product/235" },
    check: { name: "ラノベの森", url: "https://ranobe-mori.net/" } },
  { title: "美男美女ばかりの教室でNo.1になるペアの選びかた 2", label: "GA文庫", date: "2027-01-15",
    source: { name: "ラノベの森", url: "https://ranobe-mori.net/" }, asin: "4815626588" },
  { title: "家事代行のアルバイトを始めたら学園一の美少女の家族に気に入られちゃいました。 7", label: "GA文庫", date: "2027-01-15",
    source: { name: "ラノベの森", url: "https://ranobe-mori.net/" }, asin: "4815643172" },
  { title: "異世界ではじめるキャンピングカー生活", label: "GAノベル", date: "2027-01-15",
    source: { name: "ラノベの森", url: "https://ranobe-mori.net/" }, asin: "4815639868" },
  { title: "俺の切り札は光らない", label: "GAノベル", date: "2027-01-15",
    source: { name: "ラノベの森", url: "https://ranobe-mori.net/" }, asin: "481564148X" },
  { title: "近所のガキ達相手に師匠面して千年後、久しぶりに戻ったら色々荒れてた", label: "GAノベル", date: "2027-01-15",
    source: { name: "ラノベの森", url: "https://ranobe-mori.net/" }, asin: "4815646864" },
  { title: "流行りのVRMMOで闇医者ロールプレイしてたら人気配信者に晒されました", label: "GAノベル", date: "2027-01-15",
    source: { name: "ラノベの森", url: "https://ranobe-mori.net/" }, asin: "4815644209" },
  { title: "もし、社畜が異世界の第三王子に転生したら", label: "GAノベル", date: "2027-01-15",
    source: { name: "ラノベの森", url: "https://ranobe-mori.net/" }, asin: "4815643296" },
  { title: "転生先が無法都市だったけど、無口な修理屋やってたら何故か怖がられてる件 02", label: "GAノベル", date: "2027-01-15",
    source: { name: "ラノベの森", url: "https://ranobe-mori.net/" }, asin: "4815646171" },
  { title: "転生第八王子の幸せ家族計画 3", label: "GAノベル", date: "2027-01-15",
    source: { name: "ラノベの森", url: "https://ranobe-mori.net/" }, asin: "4815635641" },
  { title: "臨死と、嬰児の穢染をめぐる調査について", label: "SB文庫", date: "2027-01-28",
    source: { name: "ラノベの森", url: "https://ranobe-mori.net/" }, asin: "4815644616" },
  { title: "さよならの先で、君とまた出会えたら", label: "SB文庫", date: "2027-01-28",
    source: { name: "ラノベの森", url: "https://ranobe-mori.net/" }, asin: "481564165X" },
  { title: "SQEXノベル 2027年1月刊ラインナップ", label: "SQEXノベル", date: "2027-01",
    source: { name: "ラノベの森", url: "https://ranobe-mori.net/news/2026/11_031354.php" } },
  { title: "アース・スターノベル／アース・スター文庫 2027年1月刊ラインナップ", label: "アース・スター", date: "2027-01",
    source: { name: "ラノベの森", url: "https://ranobe-mori.net/news/2026/11_031353.php" } },
  { title: "ノーチェブックス 2026年12月刊ラインナップ", label: "ノーチェブックス", date: "2026-12",
    source: { name: "ラノベの森", url: "https://ranobe-mori.net/news/2026/11_031337.php" } },

  /* ---------- 2027年2月 ---------- */
  { title: "公爵令嬢フローラの選択 ～搾取される人生はお終いです。最愛の双子と魔石探知スキルで祖国をぶっ倒します！～", label: "ツギクルブックス", date: "2027-02-10",
    source: { name: "ラノベの森", url: "https://ranobe-mori.net/" }, asin: "4815648379" },
  { title: "追放された黒剣士は白聖女と辺境でのんびり暮らしたい 2", label: "ツギクルブックス", date: "2027-02-10",
    source: { name: "ラノベの森", url: "https://ranobe-mori.net/" }, asin: "4815644268" },
  { title: "転生処理ミスで貧乏貴族にされたけど、錬金術で無双します！ 2 ～もふもふとお金を稼いで家を救います～", label: "ツギクルブックス", date: "2027-02-10",
    source: { name: "ラノベの森", url: "https://ranobe-mori.net/" }, asin: "4815647720" },
  { title: "無能と追放された結界術師、氷の辺境伯令嬢に拾われる", label: "ツギクルブックス", date: "2027-02-10",
    source: { name: "ラノベの森", url: "https://ranobe-mori.net/" }, asin: "4815647739" },
  { title: "騎士の夫に隠し子がいたので離婚して全力で逃げ切ります 2 ～今更執着されても強力な味方がいますので！～", label: "ツギクルブックス", date: "2027-02-10",
    source: { name: "ラノベの森", url: "https://ranobe-mori.net/" }, asin: "481564487X" },
  { title: "追放された最弱テイマー、能力『ブリーダー』に目覚め規格外の神獣たちと英雄になる", label: "ツギクルブックス", date: "2027-02-10",
    source: { name: "ラノベの森", url: "https://ranobe-mori.net/" }, asin: "4815646945" },
  { title: "新レーベル「ミアNOVELS」創刊", label: "ミアNOVELS", date: "2027-02",
    source: { name: "ラノベの森", url: "https://ranobe-mori.net/news/2026/11_031340.php" } },
  { title: "新レーベル「eb!ブックス」創刊", label: "eb!ブックス", date: "2027-02",
    source: { name: "ラノベの森", url: "https://ranobe-mori.net/news/2026/11_031339.php" } },
];
