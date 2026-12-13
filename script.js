// ===== ニキシー管時計 =====
// 1秒ごとに今の時刻を読んで、6本の管の数字を書き換える

function setDigit(id, value) {
  const el = document.getElementById(id);
  if (el.textContent !== value) {
    el.textContent = value;
    // 数字が変わった瞬間だけ少し明るくする（点灯した感じを出す）
    el.classList.remove("flash");
    void el.offsetWidth;          // アニメーションをやり直すためのおまじない
    el.classList.add("flash");
  }
}

function updateClock() {
  const now = new Date();
  const hh = String(now.getHours()).padStart(2, "0");    // 例: 9 → "09"
  const mm = String(now.getMinutes()).padStart(2, "0");
  const ss = String(now.getSeconds()).padStart(2, "0");

  setDigit("h1", hh[0]); setDigit("h2", hh[1]);
  setDigit("m1", mm[0]); setDigit("m2", mm[1]);
  setDigit("s1", ss[0]); setDigit("s2", ss[1]);
}

// ===== 進み具合の表示を作る =====
// 工程の一覧（.steps）のうち、class="done" が付いた割合から、数字と棒を作る
document.querySelectorAll(".progress").forEach(function (box) {
  const steps = box.parentElement.querySelectorAll(".steps li");
  const done  = box.parentElement.querySelectorAll(".steps li.done");
  const percent = steps.length ? Math.round(done.length / steps.length * 100) : 0;
  box.innerHTML = `<span class="percent">${percent}<small>%</small></span>
                   <span class="bar"><span style="width: ${percent}%"></span></span>`;
});

if (document.querySelector(".nixie-clock")) {
  updateClock();                    // 最初に1回表示
  setInterval(updateClock, 1000);   // その後は1秒ごと
}

// ===== 記事のページの右上：更新日をニキシー管で表示する =====
// 「2026.12.12」のような文字を、数字は管、「.」はドットに置きかえる
document.querySelectorAll(".nixie-date").forEach(function (box) {
  const text = box.textContent.trim();
  box.setAttribute("role", "img");
  box.setAttribute("aria-label", text);        // 読み上げソフト用
  box.innerHTML = [...text].map(function (c) {
    if (c === ".") return '<span class="dot"></span>';
    return `<span class="tube"><span class="digit">${c}</span></span>`;
  }).join("");
});

// ===== 時計の管ごとに、ちらつくタイミングをずらす（全部同時だと不自然なので） =====
document.querySelectorAll(".nixie-clock .digit, .nixie-date .digit").forEach(function (digit) {
  digit.style.animationDelay = (-Math.random() * 7).toFixed(2) + "s";
});

// ここから下の { } の中は、トップページだけで動かす
if (document.querySelector(".clock-stage")) {
  // ===== スクロールに合わせて時計を右上へ動かす =====
  // 一番上では大きく中央に、下へスクロールするほど小さくなりながら右上へ寄り、
  // 右上に着いたらそのまま固定される（一番上に戻っても右上のまま。ページを開き直すと大きく戻る）
  const clock = document.querySelector(".nixie-clock");
  const stage = document.querySelector(".clock-stage");   // 出発点（中央）
  const dock  = document.querySelector(".clock-dock");    // 到着点（右上）
  let from, to;
  const hero = document.querySelector(".hero");
  let docked = false;      // 一度でも右上に着いたら true になる

  // 出発点と到着点の、位置と文字の大きさを測る
  function measure() {
    const a = stage.getBoundingClientRect();
    const b = dock.getBoundingClientRect();
    from = { x: a.left, y: a.top + window.scrollY, size: parseFloat(getComputedStyle(stage).fontSize) };
    to   = { x: b.left, y: b.top,                  size: parseFloat(getComputedStyle(dock).fontSize) };
    moveClock();
  }

  function moveClock() {
    // p は進み具合。0 = 中央で大きい、1 = 右上で小さい
    let p = Math.min(Math.max(window.scrollY / (from.y - to.y), 0), 1);
    if (p === 1 && !docked) {
      docked = true;
      hero.classList.add("docked");   // 名前を、時計が抜けた場所の中央へ動かす
    }
    if (docked) p = 1;     // 着いた後は、上に戻っても右上のまま
    const mix = (a, b) => a + (b - a) * p;     // a から b までの、p の割合だけ進んだ値

    clock.style.fontSize = mix(from.size, to.size) + "px";
    clock.style.transform = `translate(${mix(from.x, to.x)}px, ${mix(from.y, to.y)}px)`;
  }

  clock.classList.add("moving");
  measure();

  // ===== 時計が右上に着いた後、トップの高さを縮める =====
  // スクロール中に高さを変えると引っかかるので、必ずスクロールが止まってから縮める
  const plate = document.querySelector("main");
  const header = document.querySelector(".site-header");
  let lastY = window.scrollY;
  let goingUp = false;
  let stopTimer;

  function shrinkHero() {
    if (!docked || hero.classList.contains("compact")) return;

    if (hero.getBoundingClientRect().bottom <= header.offsetHeight) {
      // トップが画面の外にあるとき：見えないうちに縮め、読んでいる場所がずれないように戻す
      const before = plate.getBoundingClientRect().top;
      hero.classList.add("compact");
      window.scrollBy({ top: plate.getBoundingClientRect().top - before, behavior: "instant" });
    } else if (goingUp) {
      // トップが見えているとき：上に戻って止まったら、なめらかに縮める
      document.documentElement.style.overflowAnchor = "none";   // 縮む間、ブラウザに位置を補正させない
      hero.classList.add("smooth", "compact");
      setTimeout(() => { document.documentElement.style.overflowAnchor = ""; }, 700);
    }
  }

  window.addEventListener("scroll", function () {
    goingUp = window.scrollY < lastY;
    lastY = window.scrollY;
    clearTimeout(stopTimer);
    stopTimer = setTimeout(shrinkHero, 250);   // 0.25秒スクロールがなければ、止まったとみなす
  }, { passive: true });

  window.addEventListener("scroll", moveClock, { passive: true });
  window.addEventListener("resize", measure);
  window.addEventListener("load", measure);    // 文字や画像を読み込んだ後にもう一度測る

  // ===== 今見ている項目を、上のメニューで光らせる =====
  const links = document.querySelectorAll("nav a");
  const sections = [...links].map(a => document.querySelector(a.hash));
  function lightMenu() {
    const line = window.innerHeight * 0.4;        // 画面の上から4割の位置にある項目を「今」とする
    let now = sections.findLastIndex(s => s.getBoundingClientRect().top < line);
    const atBottom = window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4;
    if (atBottom) now = sections.length - 1;
    links.forEach((a, i) => a.classList.toggle("now", i === now));
  }
  lightMenu();
  window.addEventListener("scroll", lightMenu, { passive: true });
}

// ===== 見出しの番号：点滅するタイミングを1つずつずらす =====
document.querySelectorAll("h2 .nums .digit").forEach(function (digit) {
  digit.style.animationDelay = (-Math.random() * 5).toFixed(2) + "s";
});

// ===== 製作記録：新しいものだけ表示して、残りはボタンで開く =====
const LOG_COUNT = 2;                   // 最初に表示する件数
const oldLogs = [...document.querySelectorAll(".log > li")].slice(LOG_COUNT);
if (oldLogs.length) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "more-log";
  function setOpen(open) {
    oldLogs.forEach(li => li.hidden = !open);
    button.setAttribute("aria-expanded", open);
    button.textContent = open ? "閉じる" : `もっと見る（あと${oldLogs.length}件）`;
  }
  button.addEventListener("click", function () {
    const open = button.getAttribute("aria-expanded") !== "true";
    setOpen(open);
    if (!open) document.querySelector("#log").scrollIntoView();   // 閉じたら見出しの位置に戻る
  });
  setOpen(false);
  document.querySelector(".log").after(button);
}

// ===== カードを横に並べて、終わりなくゆっくり流す =====
// 同じカードの列を左右にも置いておき、1列分進んだら、見た目を変えずに真ん中の列へ戻す。
// HTML にカードを増やすだけで、自動で列に加わる
const FLOW_SPEED = 24;                 // 流れる速さ（1秒に進むドット数）。0 にすると流れない
const FLOW_WAIT = 2500;                // 手で動かした後、また流れ始めるまでの時間（ミリ秒）
const MIDDLE = 5;                      // 左右に足す列の数（本物のカードは真ん中の列）
document.querySelectorAll(".cards").forEach(function (box) {
  const cards = [...box.children];
  if (cards.length < 2) return;

  function copies() {
    return cards.map(function (card) {
      const copy = card.cloneNode(true);
      copy.setAttribute("aria-hidden", "true");                       // 読み上げでは本物だけを読む
      copy.querySelectorAll("a").forEach(a => a.tabIndex = -1);
      return copy;
    });
  }
  for (let i = 0; i < MIDDLE; i++) {
    box.prepend(...copies());
    box.append(...copies());
  }

  const step = () => box.children[1].offsetLeft - box.children[0].offsetLeft;   // カード1枚分の長さ
  const row  = () => step() * cards.length;                                     // 1列分の長さ
  const jump = x => box.scrollTo({ left: x, behavior: "instant" });
  const wrap = x => MIDDLE * row() + x % row();                                 // 真ん中の列の同じ場所
  jump(MIDDLE * row());

  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;   // 「動きを減らす」設定の人には流さない
  let touching = false, hover = false, drag = null;
  let waitUntil = 0;                   // この時刻までは流さない
  let pos = null;                      // 流している間の位置（小数まで覚えておく）
  let place = MIDDLE * cards.length;   // 今の位置（カード何枚分か）
  let width = box.clientWidth, last = 0, frame = 0;

  const wait = () => { waitUntil = performance.now() + FLOW_WAIT; pos = null; };

  function tick(time) {
    frame = requestAnimationFrame(tick);
    const dt = Math.min(time - last, 100) / 1000;
    last = time;
    if (touching || drag || performance.now() < waitUntil) return;
    if (pos === null) {                // 手の動きが止まったので、真ん中の列に戻す
      pos = wrap(box.scrollLeft);
      if (Math.abs(pos - box.scrollLeft) > 1) jump(pos);
    }
    if (!calm && !hover && !box.querySelector(":focus-visible")) {
      pos = wrap(pos + FLOW_SPEED * dt);
      jump(pos);
    }
    place = pos / step();
  }
  // 画面に見えているときだけ動かす
  new IntersectionObserver(function (entries) {
    cancelAnimationFrame(frame);
    if (entries[entries.length - 1].isIntersecting) { last = performance.now(); frame = requestAnimationFrame(tick); }
  }).observe(box);

  // 指やホイールで動かされたら、しばらく流すのをやめる
  box.addEventListener("scroll", function () {
    if (pos === null || Math.abs(box.scrollLeft - pos) > 2) wait();
  });
  box.addEventListener("touchstart", function () {
    touching = true;
    pos = null;
    jump(wrap(box.scrollLeft));        // 続けてスワイプしても端に着かないように、触るたびに真ん中の列へ戻す
  }, { passive: true });
  ["touchend", "touchcancel"].forEach(t => box.addEventListener(t, function () { touching = false; wait(); }));

  // マウスを乗せている間は止める（読みやすく、押しやすくするため）
  box.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") hover = true; });
  box.addEventListener("pointerleave", () => hover = false);

  // マウスでもつかんで動かせるようにする
  box.addEventListener("dragstart", e => e.preventDefault());
  box.addEventListener("pointerdown", function (e) {
    if (e.pointerType === "mouse" && e.button === 0) drag = { x: e.clientX, left: box.scrollLeft, moved: false, v: 0, px: e.clientX, pt: e.timeStamp };
  });
  addEventListener("pointermove", function (e) {
    if (!drag) return;
    if (!drag.moved && Math.abs(e.clientX - drag.x) < 6) return;       // 少しのずれは、ただのクリックとみなす
    drag.moved = true;
    box.classList.add("dragging");
    if (e.timeStamp > drag.pt) drag.v = (e.clientX - drag.px) / (e.timeStamp - drag.pt);
    drag.px = e.clientX; drag.pt = e.timeStamp;
    jump(drag.left - (e.clientX - drag.x));
  });
  ["pointerup", "pointercancel"].forEach(t => addEventListener(t, function (e) {
    if (!drag) return;
    const { moved, v, pt } = drag;
    drag = null;
    if (!moved) return;
    wait();
    if (!calm && e.timeStamp - pt < 80) box.scrollBy({ left: -v * 250, behavior: "smooth" });   // 離した勢いで少し進む
    setTimeout(() => box.classList.remove("dragging"), 0);             // 動かした後に、リンクが開かないようにする
  }));

  // 画面の幅が変わったら、同じカードの位置に合わせ直す
  new ResizeObserver(function () {
    if (box.clientWidth !== width) { width = box.clientWidth; pos = null; jump(place * step()); }
  }).observe(box);
});

// ===== 波形のグラフ：マウスや指を乗せた時刻の電圧を表示する =====
document.querySelectorAll("svg.wave").forEach(function (svg) {
  const points = svg.dataset.points.split(";").map(p => p.split(",").map(Number));   // [時間 ms, 電圧 V]
  const cursor = svg.querySelector(".cursor");
  const [line, dot, box, text] = cursor.children;

  svg.addEventListener("pointermove", function (e) {
    const r = svg.getBoundingClientRect();
    const ms = ((e.clientX - r.left) / r.width * 800 - 70) / 6.9;
    const near = points.reduce((a, b) => Math.abs(b[0] - ms) < Math.abs(a[0] - ms) ? b : a);
    const x = 70 + near[0] * 6.9, y = 390 - near[1] * 28;
    line.setAttribute("x1", x); line.setAttribute("x2", x);
    dot.setAttribute("cx", x);  dot.setAttribute("cy", y);
    const bx = x > 560 ? x - 162 : x + 12;        // 右端では左側に出す
    box.setAttribute("x", bx);       box.setAttribute("y", 330);
    text.setAttribute("x", bx + 12); text.setAttribute("y", 353);
    text.textContent = `${near[0].toFixed(1)} ms  ${near[1].toFixed(2)} V`;
    cursor.setAttribute("visibility", "visible");
  });
  svg.addEventListener("pointerleave", () => cursor.setAttribute("visibility", "hidden"));
});

// ===== 謎解きの答え合わせ =====
// 入力した文字はどこにも送らず、このページの中だけで確かめる。
// 正解した問題は、見ている人のブラウザに記録しておく（localStorage）
const quizzes = document.querySelectorAll(".quiz");
if (quizzes.length) {
  const score = document.querySelector(".score");
  let solved = [];
  try { solved = JSON.parse(localStorage.getItem("solved")) || []; } catch (e) {}
  if (!Array.isArray(solved)) solved = [];

  // 全角と半角、大文字と小文字、カタカナとひらがなの違いをなくす
  function normalize(text) {
    return text.normalize("NFKC").toLowerCase()
      .replace(/[ァ-ヶ]/g, c => String.fromCharCode(c.charCodeAt(0) - 0x60))
      .replace(/[\s、。，,．.・/／]+/g, "");      // 空白や句読点は無視する
  }

  // 文字を、元に戻せない英数字に変換する
  async function toHash(text) {
    const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
    return [...new Uint8Array(bytes)].map(b => b.toString(16).padStart(2, "0")).join("").slice(0, 24);
  }

  function show(form, ok, message) {
    form.parentElement.classList.toggle("solved", ok);
    form.classList.toggle("wrong", !ok);
    form.querySelector(".result").textContent = message;
  }

  function showScore() {
    const count = [...quizzes].filter(f => solved.includes(f.dataset.day)).length;
    score.hidden = false;
    score.textContent = count === quizzes.length ? `全問正解！ ${count} / ${quizzes.length}` : `正解 ${count} / ${quizzes.length}`;
  }

  quizzes.forEach(function (form) {
    const input = form.querySelector("input");
    if (solved.includes(form.dataset.day)) show(form, true, "正解済み！");

    form.addEventListener("submit", async function (e) {
      e.preventDefault();              // ページが切り替わらないようにする
      const answer = normalize(input.value);
      if (!answer) return show(form, false, "答えを入力してください");
      const hash = await toHash(`nazo${form.dataset.day}:${answer}`);
      if (!form.dataset.answer.split(" ").includes(hash)) return show(form, false, "ちがいます。もう一度考えてみてください");
      show(form, true, "正解！");
      if (!solved.includes(form.dataset.day)) solved.push(form.dataset.day);
      try { localStorage.setItem("solved", JSON.stringify(solved)); } catch (e) {}
      showScore();
    });
  });
  showScore();
}
