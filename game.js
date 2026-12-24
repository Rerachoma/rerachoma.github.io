// ===== 上の「+」で開くゲーム（ブロック崩し） =====
// ブロックの並びは、トップのロゴ（index.html の LOGO）をそのまま使う。
(() => {
  // ----- 調整するところ -----
  const LIVES = 3;           // ボールの数
  const SPEED = 0.62;        // ボールの速さ（1秒に、盤の高さの何倍進むか）
  const FASTER = 1.15;       // 全部消すたびに、速さが何倍になるか
  const COLOR = { block: "#f2f2f2", ball: "#f9f1a5", bar: "#61d6d6" };

  const $ = id => document.getElementById(id);
  const main = $("screen"), footer = document.querySelector("footer"), preview = document.querySelector(".preview");
  const game = $("game"), canvas = $("board"), ctx = canvas.getContext("2d");
  const shellTab = $("tab-shell"), gameTab = $("tab-game"), plus = $("plus"), cover = $("cover");
  const keysHelp = document.querySelector(".status .keys"), where = document.querySelector(".status .where");
  const shellHelp = keysHelp.innerHTML;

  let W, H, size, blocks, bar, ball, speed, held = {}, hold = 0;    // hold：打ち出すまでの待ち時間
  let score, lives, round, state = "off", last = 0, shellScroll = 0;
  let best = 0;
  try { best = Number(localStorage.getItem("block-best")) || 0; } catch {}

  // ----- タブの切りかえ -----
  function showGame() {
    if (!game.hidden) return;
    shellScroll = scrollY;
    gameTab.hidden = false;
    game.hidden = false;
    main.hidden = footer.hidden = true;
    preview.classList.remove("on");
    shellTab.classList.remove("on");
    gameTab.classList.add("on");
    keysHelp.innerHTML = "<b>マウス / ← →</b> 動かす　<b>Space</b> 一時停止　<b>Esc</b> 戻る";
    where.hidden = true;
    scrollTo(0, 0);
    if (state === "off") reset();
    fit();
    cover.focus();
  }
  function showShell() {
    if (game.hidden) return;
    pause();
    game.hidden = true;
    main.hidden = footer.hidden = false;
    gameTab.classList.remove("on");
    shellTab.classList.add("on");
    keysHelp.innerHTML = shellHelp;
    where.hidden = false;
    scrollTo(0, shellScroll);
    main.querySelector(".menu button")?.focus({ preventScroll: true });
  }
  function closeGame() {
    showShell();
    gameTab.hidden = true;
    state = "off";
  }

  // ----- ゲームの中身 -----
  function reset() {
    const tall = innerHeight > innerWidth;        // スマホの縦画面では縦長の盤にする
    W = tall ? 360 : 900;
    H = tall ? 480 : 520;
    score = 0;
    lives = LIVES;
    round = 1;
    bar = { x: W / 2, y: H - 24, w: tall ? 76 : 120, h: 9 };
    ball = { r: tall ? 5 : 7 };
    setBlocks(tall);
    serve();
    state = "ready";
    say("ブロック崩し", "", "はじめる");
    showScore();
  }
  function setBlocks(tall) {
    // 縦画面では、RERA と CHOMA の2段に分ける
    const parts = tall ? [[0, 23], [24, 53]] : [[0, 53]];
    size = tall ? 11 : 15;
    blocks = [];
    let top = tall ? 44 : 60;
    parts.forEach(([from, to]) => {
      const left = (W - (to - from) * size) / 2;
      LOGO.forEach((row, y) => [...row.slice(from, to)].forEach((c, x) => {
        if (c !== " ") blocks.push({ x: left + x * size, y: top + y * size, w: size - 1.5, h: size - 1.5 });
      }));
      top += (LOGO.length + 2) * size;
    });
  }
  function serve() {
    speed = H * SPEED * FASTER ** (round - 1);
    const a = (Math.random() - 0.5) * 0.9;
    ball.vx = Math.sin(a) * speed;
    ball.vy = -Math.cos(a) * speed;
    hold = 0.6;
    stick();
  }
  function stick() { ball.x = bar.x; ball.y = bar.y - ball.r - 1; }
  function start() {
    if (state === "over") reset();
    state = "play";
    cover.hidden = true;
    last = performance.now();
    requestAnimationFrame(loop);
  }
  function pause() {
    held = {};
    if (state !== "play") return;
    state = "pause";
    say("一時停止中", "", "つづける");
  }
  function over() {
    state = "over";
    const record = score > best;
    if (record) {
      best = score;
      try { localStorage.setItem("block-best", best); } catch {}
    }
    showScore();
    say("ゲームオーバー", `${score}個 消しました${record ? "（最高記録）" : ""}`, "もう一度");
  }
  function say(title, text, button) {
    cover.querySelector(".g-title").textContent = title;
    cover.querySelector(".g-text").textContent = text;
    cover.querySelector(".g-go").textContent = `[ ${button} ]`;
    cover.hidden = false;
    if (!game.hidden) cover.focus();
  }
  function showScore() {
    $("score").textContent = score;
    $("lives").textContent = lives;
    $("best").textContent = best;
  }
  function moveBar(x) { bar.x = Math.max(bar.w / 2, Math.min(W - bar.w / 2, x)); }

  function update(dt) {
    moveBar(bar.x + ((held.right ? 1 : 0) - (held.left ? 1 : 0)) * W * 0.9 * dt);
    if (hold > 0) { hold -= dt; stick(); return; }
    // すり抜けないように、ボールを少しずつ進める
    const n = Math.ceil(speed * dt / (ball.r * 0.6));
    for (let i = 0; i < n; i++) {
      ball.x += ball.vx * dt / n;
      ball.y += ball.vy * dt / n;
      if (ball.x < ball.r) { ball.x = ball.r; ball.vx = Math.abs(ball.vx); }
      if (ball.x > W - ball.r) { ball.x = W - ball.r; ball.vx = -Math.abs(ball.vx); }
      if (ball.y < ball.r) { ball.y = ball.r; ball.vy = Math.abs(ball.vy); }
      if (ball.y > H + ball.r) {
        lives--;
        showScore();
        return lives ? serve() : over();
      }
      hitBar();
      hitBlock();
      if (!blocks.length) {
        round++;
        setBlocks(H > W);
        return serve();
      }
    }
  }
  function hitBar() {
    if (ball.vy < 0 || ball.y + ball.r < bar.y || ball.y > bar.y + bar.h) return;
    const off = (ball.x - bar.x) / (bar.w / 2 + ball.r);
    if (Math.abs(off) > 1) return;
    const a = off * 1.05;                         // バーの端に当たるほど、横に飛ぶ
    ball.vx = Math.sin(a) * speed;
    ball.vy = -Math.cos(a) * speed;
    ball.y = bar.y - ball.r;
  }
  function hitBlock() {
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      const dx = ball.x - Math.max(b.x, Math.min(b.x + b.w, ball.x));
      const dy = ball.y - Math.max(b.y, Math.min(b.y + b.h, ball.y));
      if (dx * dx + dy * dy > ball.r * ball.r) continue;
      blocks.splice(i, 1);
      score++;
      showScore();
      if (Math.abs(dx) > Math.abs(dy)) ball.vx = Math.sign(dx) * Math.abs(ball.vx);
      else ball.vy = dy ? Math.sign(dy) * Math.abs(ball.vy) : -ball.vy;
      return;
    }
  }
  function loop(t) {
    if (state !== "play") return;
    update(Math.min(0.04, Math.max(0, t - last) / 1000));
    last = t;
    draw();
    requestAnimationFrame(loop);
  }

  // ----- 絵をかく -----
  function fit() {
    const w = game.clientWidth - 2, h = innerHeight - 40 - 28 - 76;
    const k = Math.max(0.4, Math.min(1.6, w / W, h / H)), dpr = devicePixelRatio || 1;
    canvas.style.width = W * k + "px";
    canvas.style.height = H * k + "px";
    canvas.width = Math.round(W * k * dpr);
    canvas.height = Math.round(H * k * dpr);
    ctx.setTransform(k * dpr, 0, 0, k * dpr, 0, 0);
    draw();
  }
  function draw() {
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = COLOR.block;
    blocks.forEach(b => ctx.fillRect(b.x, b.y, b.w, b.h));
    ctx.fillStyle = COLOR.bar;
    ctx.fillRect(bar.x - bar.w / 2, bar.y, bar.w, bar.h);
    ctx.fillStyle = COLOR.ball;
    ctx.beginPath();
    ctx.arc(ball.x, ball.y, ball.r, 0, 7);
    ctx.fill();
  }

  // ----- 操作 -----
  plus.addEventListener("click", showGame);
  shellTab.addEventListener("click", showShell);
  gameTab.querySelector(".name").addEventListener("click", showGame);
  gameTab.querySelector(".close").addEventListener("click", closeGame);
  cover.addEventListener("click", start);

  const KEYS = { arrowleft: "left", a: "left", arrowright: "right", d: "right" };
  addEventListener("keydown", e => {
    if (game.hidden || e.ctrlKey || e.altKey || e.metaKey) return;
    const k = e.key.toLowerCase();
    if (KEYS[k]) { e.preventDefault(); held[KEYS[k]] = true; }
    else if (k === "escape") showShell();
    else if (k === " " && state === "play") { e.preventDefault(); if (!e.repeat) pause(); }
  });
  addEventListener("keyup", e => { delete held[KEYS[e.key.toLowerCase()]]; });

  // マウスや指の位置にバーを合わせる
  ["pointerdown", "pointermove"].forEach(n => game.addEventListener(n, e => {
    if (state !== "play") return;
    const r = canvas.getBoundingClientRect();
    moveBar((e.clientX - r.left) / r.width * W);
  }));

  addEventListener("resize", () => { if (!game.hidden) fit(); });
  addEventListener("blur", pause);
  document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
})();
