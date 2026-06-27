/* Guess Who's Couple — The Elevation Church Manchester */
(() => {
  "use strict";

  const COUNTDOWN_SECONDS = 15;

  // ---------- DOM ----------
  const $ = (id) => document.getElementById(id);
  const screens = {
    title: $("title-screen"),
    game: $("game-screen"),
    end: $("end-screen"),
  };
  const els = {
    startBtn: $("start-btn"),
    roundNum: $("round-num"),
    roundTotal: $("round-total"),
    photoFrame: $("photo-frame"),
    photo: $("photo"),
    photoCounter: $("photo-counter"),
    prompt: $("prompt"),
    countdown: $("countdown"),
    ringFg: $("ring-fg"),
    countNum: $("count-num"),
    reveal: $("reveal"),
    revealName: $("reveal-name"),
    actionBtn: $("action-btn"),
    prevBtn: $("prev-btn"),
    nextBtn: $("next-btn"),
    restartBtn: $("restart-btn"),
    playAgainBtn: $("play-again-btn"),
  };

  // ---------- State ----------
  let couples = [];
  let order = [];
  let idx = 0;          // index into order
  let phase = "ask";    // ask | revealed | gallery
  let photoPos = 0;     // current photo within couple
  let timer = null;
  let remaining = COUNTDOWN_SECONDS;
  let drumroll = null;

  const RING_LEN = 2 * Math.PI * 54;
  els.ringFg.style.strokeDasharray = RING_LEN;

  // ---------- Load couples (dynamic folder scan, manifest fallback) ----------
  const BASE_DIR = "family life couples";
  const IMG_RE = /\.(jpe?g|png|gif|webp)$/i;

  function cleanName(folder) {
    return folder.trim().replace(/\.+$/, "");
  }

  // Mirrors build_manifest.py ordering: a photo named "main" first, then "the…",
  // then fewer underscores, then A–Z.
  function imgSortKey(file) {
    const stem = file.replace(IMG_RE, "").toLowerCase();
    const lower = file.toLowerCase();
    const isMain = stem.startsWith("main") ? 0 : 1;
    const startsThe = lower.startsWith("the") ? 0 : 1;
    const underscores = (file.replace(IMG_RE, "").match(/_/g) || []).length;
    return [isMain, startsThe, underscores, lower];
  }
  function bySortKey(a, b) {
    const ka = imgSortKey(a), kb = imgSortKey(b);
    for (let i = 0; i < ka.length; i++) {
      if (ka[i] < kb[i]) return -1;
      if (ka[i] > kb[i]) return 1;
    }
    return 0;
  }

  async function listLinks(dirPath) {
    const res = await fetch(encodeURI(dirPath) + "/");
    if (!res.ok) throw new Error("listing unavailable");
    const html = await res.text();
    const doc = new DOMParser().parseFromString(html, "text/html");
    return [...doc.querySelectorAll("a")]
      .map((a) => a.getAttribute("href"))
      .filter(Boolean);
  }

  // Scan BASE_DIR for couple folders at runtime so new folders appear automatically.
  async function scanCouples() {
    const folderHrefs = (await listLinks(BASE_DIR)).filter(
      (h) => h.endsWith("/") && h !== "../" && h !== "./" && !h.startsWith("/")
    );
    const folders = folderHrefs
      .map((h) => decodeURIComponent(h.replace(/\/$/, "")))
      .sort((a, b) => a.localeCompare(b));

    const result = [];
    for (const folder of folders) {
      let fileHrefs;
      try {
        fileHrefs = await listLinks(`${BASE_DIR}/${folder}`);
      } catch (e) { continue; }
      const images = fileHrefs
        .filter((h) => !h.endsWith("/") && IMG_RE.test(h))
        .map((h) => decodeURIComponent(h))
        .filter((name) => !name.startsWith("."));
      if (!images.length) continue;
      images.sort(bySortKey);
      result.push({
        name: cleanName(folder),
        images: images.map((img) => `${BASE_DIR}/${folder}/${img}`),
      });
    }
    if (!result.length) throw new Error("no couple folders found");
    return result;
  }

  let loadingPromise = null;
  function loadCouples() {
    if (couples.length) return Promise.resolve(couples);
    if (loadingPromise) return loadingPromise;
    loadingPromise = (async () => {
      let result = [];
      try {
        result = await scanCouples();            // works locally (live folder listing)
      } catch (e) {
        try {                                     // GitHub Pages / static: use manifest
          const data = await (await fetch("manifest.json", { cache: "no-store" })).json();
          result = data.couples || [];
        } catch (e2) {
          result = [];
        }
      }
      couples = result;
      if (couples.length) els.roundTotal.textContent = couples.length;
      loadingPromise = null;                       // allow a retry if it came back empty
      return couples;
    })();
    return loadingPromise;
  }

  loadCouples();

  // ---------- Helpers ----------
  function showScreen(name) {
    Object.values(screens).forEach((s) => s.classList.remove("active"));
    screens[name].classList.add("active");
  }
  function shuffle(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
  function current() { return couples[order[idx]]; }
  function preload(srcs) { srcs.forEach((s) => { const im = new Image(); im.src = encodeURI(s); }); }

  // ---------- Game flow ----------
  async function startGame() {
    if (!couples.length) {
      els.startBtn.textContent = "Loading…";
      await loadCouples();
      els.startBtn.textContent = "Start the Game";
    }
    if (!couples.length) {
      alert("Could not load couples. Check your connection and try again.");
      return;
    }
    Sound.ensure();
    order = shuffle(couples.map((_, i) => i));
    idx = 0;
    showScreen("game");
    setupCouple();
  }

  function setupCouple() {
    clearTimer();
    Sound.stopDrumroll();
    phase = "ask";
    photoPos = 0;
    const c = current();
    els.roundNum.textContent = idx + 1;

    // preload this couple's other photos + next couple's first
    preload(c.images);
    const nxt = couples[order[idx + 1]];
    if (nxt) preload([nxt.images[0]]);

    els.photoFrame.classList.remove("revealed", "zoom");
    els.photoCounter.classList.remove("show");
    els.reveal.classList.remove("show");
    els.revealName.textContent = "";
    setPhoto(c.images[0]);

    els.prompt.textContent = "Who is this couple?";
    els.prompt.classList.remove("hide");
    requestAnimationFrame(() => els.prompt.classList.add("show"));

    els.actionBtn.textContent = "Reveal";
    Sound.whoosh();
    startCountdown();
  }

  // Single <img>; set its src synchronously so it ALWAYS matches the current
  // couple. Reassigning onload each call cancels any stale fade-in from a slow
  // previous load — no cross-couple mismatch even on a laggy connection.
  function setPhoto(src) {
    const url = encodeURI(src);
    if (els.photo.getAttribute("src") === url) {
      els.photoFrame.classList.remove("loading");
      els.photo.style.opacity = "1";
      return;
    }
    els.photo.style.opacity = "0";
    els.photoFrame.classList.add("loading");
    els.photo.onload = () => {
      els.photoFrame.classList.remove("loading");
      els.photo.style.opacity = "1";
    };
    els.photo.onerror = () => { els.photoFrame.classList.remove("loading"); };
    els.photo.src = url;
    if (els.photo.complete && els.photo.naturalWidth > 0) els.photo.onload();
  }

  function startCountdown() {
    els.countdown.classList.add("show");
    els.countdown.classList.remove("urgent");
    remaining = COUNTDOWN_SECONDS;
    updateRing();
    els.countNum.textContent = remaining;
    drumroll = Sound.startDrumroll(COUNTDOWN_SECONDS);
    timer = setInterval(() => {
      remaining--;
      els.countNum.textContent = Math.max(remaining, 0);
      updateRing();
      if (remaining <= 5) els.countdown.classList.add("urgent");
      if (remaining <= 5 && remaining > 0) Sound.tick();
      if (remaining <= 0) revealCouple();
    }, 1000);
  }

  function updateRing() {
    const frac = remaining / COUNTDOWN_SECONDS;
    els.ringFg.style.strokeDashoffset = RING_LEN * (1 - frac);
  }

  function clearTimer() {
    if (timer) { clearInterval(timer); timer = null; }
    els.countdown.classList.remove("show", "urgent");
  }

  function revealCouple() {
    if (phase !== "ask") return;
    phase = "revealed";
    clearTimer();
    Sound.stopDrumroll();
    Sound.crash();
    Sound.fanfare();

    els.prompt.classList.remove("show");
    els.prompt.classList.add("hide");

    const c = current();
    els.revealName.textContent = c.name;
    els.reveal.classList.add("show");
    els.photoFrame.classList.add("revealed", "flash", "zoom");
    setTimeout(() => els.photoFrame.classList.remove("flash"), 600);

    Confetti.celebrate();

    if (c.images.length > 1) {
      els.actionBtn.textContent = "More Photos ›";
      updatePhotoCounter();
    } else {
      els.actionBtn.textContent = "Next Couple ›";
    }
  }

  function updatePhotoCounter() {
    const c = current();
    els.photoCounter.textContent = `${photoPos + 1} / ${c.images.length}`;
    els.photoCounter.classList.add("show");
  }

  function nextPhoto() {
    const c = current();
    phase = "gallery";
    photoPos++;
    if (photoPos >= c.images.length) {
      els.actionBtn.textContent = "Next Couple ›";
      phase = "done";
      return;
    }
    setPhoto(c.images[photoPos]);
    els.photoFrame.classList.add("flash");
    setTimeout(() => els.photoFrame.classList.remove("flash"), 600);
    updatePhotoCounter();
    Confetti.burst(60);
    Sound.sparkle();
    if (photoPos >= c.images.length - 1) {
      els.actionBtn.textContent = "Next Couple ›";
    } else {
      els.actionBtn.textContent = "More Photos ›";
    }
  }

  function nextCouple() {
    if (idx + 1 >= order.length) { endGame(); return; }
    idx++;
    setupCouple();
  }

  function prevCouple() {
    if (idx === 0) return;
    idx--;
    setupCouple();
  }

  function endGame() {
    clearTimer();
    Sound.stopDrumroll();
    showScreen("end");
    Confetti.celebrate();
    Sound.fanfare();
  }

  // primary action button is context-sensitive
  function action() {
    if (phase === "ask") { revealCouple(); }
    else if (phase === "revealed") {
      const c = current();
      if (c.images.length > 1) nextPhoto(); else nextCouple();
    }
    else if (phase === "gallery") { nextPhoto(); }
    else if (phase === "done") { nextCouple(); }
  }

  // ---------- Events ----------
  els.startBtn.addEventListener("click", startGame);
  els.actionBtn.addEventListener("click", action);
  els.nextBtn.addEventListener("click", nextCouple);
  els.prevBtn.addEventListener("click", prevCouple);
  els.restartBtn.addEventListener("click", () => { clearTimer(); Sound.stopDrumroll(); showScreen("title"); });
  els.playAgainBtn.addEventListener("click", startGame);

  document.addEventListener("keydown", (e) => {
    if (e.key === "f" || e.key === "F") { toggleFullscreen(); return; }
    if (!screens.game.classList.contains("active")) {
      if (e.code === "Space" || e.key === "Enter") {
        if (screens.title.classList.contains("active")) startGame();
        else if (screens.end.classList.contains("active")) startGame();
      }
      return;
    }
    if (e.code === "Space" || e.key === "Enter") { e.preventDefault(); action(); }
    else if (e.key === "ArrowRight") { e.preventDefault(); action(); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); prevCouple(); }
  });

  function toggleFullscreen() {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.();
    else document.exitFullscreen?.();
  }

  // ====================================================================
  //  CONFETTI
  // ====================================================================
  const Confetti = (() => {
    const canvas = $("confetti");
    const ctx = canvas.getContext("2d");
    let particles = [];
    let running = false;
    const COLORS = ["#ffd87a", "#e8c66b", "#ffffff", "#1f6fb2", "#8fd14f", "#ff6b9d"];

    function resize() {
      canvas.width = window.innerWidth;
      canvas.height = window.innerHeight;
    }
    resize();
    window.addEventListener("resize", resize);

    function spawn(n, originX, originY, spread) {
      for (let i = 0; i < n; i++) {
        particles.push({
          x: originX, y: originY,
          vx: (Math.random() - 0.5) * spread,
          vy: Math.random() * -14 - 4,
          g: 0.28 + Math.random() * 0.2,
          size: 6 + Math.random() * 8,
          color: COLORS[(Math.random() * COLORS.length) | 0],
          rot: Math.random() * Math.PI,
          vr: (Math.random() - 0.5) * 0.3,
          life: 1,
          shape: Math.random() < 0.5 ? "rect" : "circ",
        });
      }
      if (!running) loop();
    }

    function burst(n = 80) {
      spawn(n, canvas.width / 2, canvas.height * 0.45, 18);
    }
    function celebrate() {
      spawn(120, canvas.width * 0.15, canvas.height * 0.3, 16);
      spawn(120, canvas.width * 0.85, canvas.height * 0.3, 16);
      spawn(100, canvas.width * 0.5, canvas.height * 0.2, 22);
      // gentle second wave
      setTimeout(() => spawn(80, canvas.width / 2, canvas.height * 0.35, 20), 350);
    }

    function loop() {
      running = true;
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      particles.forEach((p) => {
        p.vy += p.g;
        p.x += p.vx;
        p.y += p.vy;
        p.vx *= 0.99;
        p.rot += p.vr;
        if (p.y > canvas.height * 0.62) p.life -= 0.02;
        ctx.save();
        ctx.globalAlpha = Math.max(p.life, 0);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        if (p.shape === "rect") ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
        else { ctx.beginPath(); ctx.arc(0, 0, p.size / 2, 0, 7); ctx.fill(); }
        ctx.restore();
      });
      particles = particles.filter((p) => p.life > 0 && p.y < canvas.height + 40);
      if (particles.length) requestAnimationFrame(loop);
      else { ctx.clearRect(0, 0, canvas.width, canvas.height); running = false; }
    }

    return { burst, celebrate };
  })();

  // ====================================================================
  //  SOUND (disabled — game runs silent)
  // ====================================================================
  const Sound = {
    ensure() {},
    startDrumroll() { return null; },
    stopDrumroll() {},
    crash() {},
    fanfare() {},
    sparkle() {},
    tick() {},
    whoosh() {},
  };
})();
