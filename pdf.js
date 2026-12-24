// ===== PDF ビューア風の帯：ページ番号と拡大縮小 =====
(function () {
  const pages = [...document.querySelectorAll("main > section")];
  const cur = document.querySelector(".viewer-bar .cur");
  document.querySelector(".viewer-bar .total").textContent = pages.length;

  // 画面の上から3割の位置にある紙を「今のページ」とする
  function update() {
    const line = innerHeight * 0.3;
    let now = 0;
    pages.forEach((p, i) => { if (p.getBoundingClientRect().top < line) now = i; });
    cur.textContent = now + 1;
  }
  update();
  addEventListener("scroll", update, { passive: true });

  // 拡大縮小（50%〜200%）。選んだ倍率は次のページでも使う
  const levels = [0.5, 0.67, 0.8, 0.9, 1, 1.1, 1.25, 1.5, 1.75, 2];
  const label = document.querySelector(".zoom .zv");
  let k = levels.indexOf(Number(sessionStorage.getItem("pdfZoom")));
  if (k < 0) k = levels.indexOf(1);
  function apply() {
    document.documentElement.style.setProperty("--z", levels[k]);
    label.textContent = Math.round(levels[k] * 100) + "%";
    sessionStorage.setItem("pdfZoom", levels[k]);
    update();
  }
  document.querySelectorAll(".zoom button").forEach(b => b.addEventListener("click", function () {
    k = Math.min(levels.length - 1, Math.max(0, k + Number(b.dataset.z)));
    apply();
  }));
  apply();
})();

// ===== 「戻る」の行き先：黒い画面の版から来た人は、その版へ戻す =====
try {
  if (sessionStorage.getItem("home") === "shell") {
    document.querySelectorAll('a[href^="../index.html"]').forEach(a => a.setAttribute("href", a.getAttribute("href").replace("../", "../shell/")));
  }
} catch {}
