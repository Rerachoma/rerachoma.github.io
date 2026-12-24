// ===== サイトの中身 =====
// 文章を変えるときは、ここの文字を書きかえる。
// のれんの版（index.html と noren/）と、黒い画面の版（shell/）の両方がこのファイルを読む。

// 作品・その他のファイル（start で開く PDF 風のページ）
const FILES = {
  "作品": [
    { name: "nixie.pdf", img: "images/card-nixie.webp",       date: "2026/12/12", url: "works/nixie.html",       title: "ニキシー管時計",                  tags: "KiCad, IN-14, 170 V",
      text: "ニキシー管6本を動かす基板を設計中。3.3 Vの信号で、170 Vがかかる管の数字を切り替えます。" },
    { name: "nixie-boost.pdf", img: "images/card-nixie-boost.webp", date: "2026/12/24", url: "works/nixie-boost.html", title: "ニキシー管用の昇圧回路（12 V → 170 V）", tags: "MAX1771, KiCad, USB PD",
      text: "ニキシー管を光らせる170 Vの電源を設計中。USB-Cの12 Vを、専用のICとコイルで上げます。" },
    { name: "boost.pdf", img: "images/card-boost.webp",       date: "2026/12/12", url: "works/boost.html",       title: "昇圧回路（5 V → 10 V）",          tags: "LTspice, 電源回路, ESP32-S3",
      text: "コイルに貯めたエネルギーで電圧を上げる回路。LTspiceで設計を確かめてから実際に組み、9.84 Vの出力を確認しました。" },
    { name: "level-shift.pdf", img: "images/card-shift.webp?v=3", date: "2026/12/14", url: "works/level-shift.html", title: "レベルシフト回路（3.3 V ⇔ 24 V）", tags: "LTspice, KiCad, TLP785",
      text: "人生初の電子回路制作。3.3 Vのマイコンと24 Vのシリンダーを、光で信号を渡すフォトカプラーでつなぐ回路。基板を設計し、実際に動かしました。" },
  ],
  "その他": [
    { name: "puzzles.pdf", img: "images/card-puzzle.webp", date: "2026/12/12", url: "works/puzzles.html", title: "自作謎解き",       tags: "謎解き, 全10問",
      text: "自分で考えて作った謎解き「毎日謎解き」の1〜10日目です。ぜひ挑戦してみてください。" },
    { name: "videos.pdf", img: "images/card-video.webp",  date: "2026/12/14", url: "works/videos.html",  title: "過去に作った動画", tags: "動画, 料理",
      text: "タルトタタンを作りたかったです。" },
  ],
};

// 製作中（工程が終わったら done: true にする。割合と棒は自動で変わる）
const WIP = {
  title: "ニキシー管時計",
  steps: [
    { name: "回路図", done: true },
    { name: "上段の基板の配線", done: true },
    { name: "下段の基板", done: false },
    { name: "部品の実装", done: false },
    { name: "プログラム", done: false },
    { name: "組み立て", done: false },
  ],
  text: "上段に続いて、昇圧回路やマイコンをのせる下段の基板も、配線がひと通りできました。次は、部品をのせて170 Vが出るかを確かめます。",
};

// 製作記録（新しいものを上に足す）
const LOG = [
  ["2026-12-21", "下段の基板の配線がひと通りできた", "ニキシー管用の170 Vを作る昇圧回路と、USB-Cの電源、マイコンをのせる基板です。"],
  ["2026-12-12", "ニキシー管基板の配線が完了", "KiCadのチェックで、エラー0、未配線0になりました。"],
  ["2026-12-12", "このサイトを作り始めた", "ニキシー管と回路図をテーマに、自分の作品をまとめる場所を作りました。"],
  ["2026-10-04", "昇圧回路をシミュレーション", "LTspiceで、5 Vから約10.0 Vを作れることを確認しました。"],
  ["2026-10-04", "ニキシー管時計の基板設計を開始", "KiCadで、IN-14を6本使う時計の設計を始めました。"],
];

const SKILLS = ["Arduino / ESP32", "KiCad", "LTspice"];

const ABOUT = [
  "所属：電気通信大学／電通大deラボ",
  "",
  "小中高不登校から電通大に入りました。",
  "技術系に目覚めたのは大学3年からなので、遅れを取り戻すべく頑張っていきましょう！！",
  "",
  '<a href="https://note.com/rera_choma">つぶやき（note）</a>',
];

const CONTACT = [
  ["GitHub",  "https://github.com/Rerachoma"],
  ["X",       "https://x.com/rera_choma"],
  ["YouTube", "https://www.youtube.com/channel/UC1uvfmkrR9iApp3T-DoAY3Q"],
];
