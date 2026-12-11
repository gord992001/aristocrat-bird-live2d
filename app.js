(async function () {
  const canvas = document.getElementById("live2d-canvas");
  const ctx = canvas.getContext("2d");
  const audio = new window.SongbirdAudio();

    if (window.LIVE2D_ASSETS) {
    document.querySelectorAll("img[data-asset]").forEach((img) => {
      const k = img.getAttribute("data-asset");
      if (window.LIVE2D_ASSETS[k]) img.src = window.LIVE2D_ASSETS[k];
    });
  }

  const resp = await fetch("rig_data.json");
  const rigData = await resp.json();

  const bird = new window.AristocratBirdLive2D(rigData);
  const bgBokeh = new Image();
  let bgLoaded = false;
  bgBokeh.onload = () => { bgLoaded = true; };
  bgBokeh.src = (window.LIVE2D_ASSETS && window.LIVE2D_ASSETS["assets/bg_bokeh.jpg"]) || "assets/bg_bokeh.jpg";

  await bird.loadAssets();

  let showSkeleton = false;
  let darkGrid = false;
  let autoAnimate = true;
  let explodeTarget = 0;
  let explodeCurrent = 0;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);
  let width = window.innerWidth;
  let height = window.innerHeight;

  let mouse = { x: 0, y: 0, down: false, active: false, lastPetMs: 0 };
  let activeTreat = null;
  let particles = [];
  let motes = [];

  for (let i = 0; i < 32; i++) {
    motes.push({
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      r: 1.2 + Math.random() * 2.8,
      vx: (Math.random() - 0.5) * 9,
      vy: -6 - Math.random() * 12,
      phase: Math.random() * Math.PI * 2,
    });
  }

  const toastEl = document.getElementById("toast");
  let toastTimer = null;
  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), 2300);
  }

  function getStageCenterX() {
    const sidebarOpen = document.body.classList.contains("sidebar-open") && width > 960;
    return sidebarOpen ? (width - 330) * 0.52 : width * 0.5;
  }

  function layoutStage() {
    const cx = getStageCenterX();
    const usableW = document.body.classList.contains("sidebar-open") && width > 960 ? width - 460 : width - 80;
    const baseScale = Math.min(usableW / 640, (height - 150) / 820, 0.86);
    const explodeZoom = 1.0 - explodeCurrent * 0.34;
    bird.scale = Math.max(0.28, baseScale * explodeZoom);
    bird.stageX = cx;
    bird.stageY = height * (0.76 - explodeCurrent * 0.11);
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    layoutStage();
  }
  window.addEventListener("resize", resize);
  resize();

  function spawnParticles(x, y, kind, count = 5) {
    for (let i = 0; i < count; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.6;
      const spd = 40 + Math.random() * 80;
      particles.push({
        x: x + (Math.random() - 0.5) * 32,
        y: y + (Math.random() - 0.5) * 18,
        vx: Math.cos(a) * spd,
        vy: Math.sin(a) * spd - 16,
        life: 1.0,
        decay: 0.72 + Math.random() * 0.4,
        size: 16 + Math.random() * 9,
        kind,
        rot: (Math.random() - 0.5) * 0.45,
      });
    }
  }

  function spawnTreat(type) {
    activeTreat = {
      type,
      x: getStageCenterX() - 120,
      y: height * 0.25,
      dragging: false,
    };
    bird.setExpression("sparkle", 3.0);
    showToast(type === "berry" ? "🫐 拖曳藍莓靠近小鳥鳥喙餵食吧！" : "🌻 拖曳瓜子靠近小鳥鳥喙餵食吧！");
  }

  function drawBackground(time) {
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (darkGrid) {
      ctx.fillStyle = "#111521";
      ctx.fillRect(0, 0, width, height);
      ctx.strokeStyle = "rgba(232, 196, 134, 0.08)";
      ctx.lineWidth = 1;
      for (let x = 0; x < width; x += 36) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, height); ctx.stroke();
      }
      for (let y = 0; y < height; y += 36) {
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(width, y); ctx.stroke();
      }
      const cx = getStageCenterX();
      const g = ctx.createRadialGradient(cx, height * 0.48, 30, cx, height * 0.48, 420);
      g.addColorStop(0, "rgba(232, 186, 108, 0.14)");
      g.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, width, height);
    } else if (bgLoaded) {
      // Cover-fit the reconstructed velvet sepia studio bokeh seamlessly!
      const imgRatio = bgBokeh.width / bgBokeh.height;
      const viewRatio = width / height;
      let dw, dh, dx, dy;
      if (viewRatio > imgRatio) {
        dw = width; dh = width / imgRatio; dx = 0; dy = (height - dh) * 0.5;
      } else {
        dh = height; dw = height * imgRatio; dx = (width - dw) * 0.5; dy = 0;
      }
      ctx.drawImage(bgBokeh, dx, dy, dw, dh);
      // Soft aristocratic portrait vignette
      const vig = ctx.createRadialGradient(getStageCenterX(), height * 0.48, height * 0.25, getStageCenterX(), height * 0.5, Math.max(width, height) * 0.75);
      vig.addColorStop(0, "rgba(0,0,0,0)");
      vig.addColorStop(1, "rgba(18, 10, 8, 0.42)");
      ctx.fillStyle = vig;
      ctx.fillRect(0, 0, width, height);
    }

    // Warm golden floating studio motes
    for (const m of motes) {
      const a = 0.22 + 0.24 * Math.sin(time * 2.0 + m.phase);
      ctx.fillStyle = `rgba(255, 228, 172, ${a})`;
      ctx.beginPath();
      ctx.arc(m.x, m.y, m.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawTreatAndParticles() {
    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (activeTreat) {
      ctx.save();
      ctx.translate(activeTreat.x, activeTreat.y + Math.sin(performance.now() * 0.006) * 4);
      ctx.shadowColor = "rgba(0,0,0,0.4)";
      ctx.shadowBlur = 12;
      ctx.font = "38px 'Segoe UI Emoji', 'Apple Color Emoji', sans-serif";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(activeTreat.type === "berry" ? "🫐" : "🌻", 0, 0);
      ctx.restore();
    }

    for (const p of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      if (p.kind === "crumb") {
        ctx.fillStyle = "#f4cb6e";
        ctx.beginPath();
        ctx.arc(0, 0, 4 * p.life, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === "note") {
        ctx.fillStyle = "#ffe69c";
        ctx.shadowColor = "rgba(255, 200, 90, 0.85)";
        ctx.shadowBlur = 10;
        ctx.font = `700 ${Math.round(p.size + 4)}px Georgia, serif`;
        ctx.fillText("♪", 0, 0);
      } else {
        const map = { heart: "💛", sparkle: "✨", zzz: "💤", crown: "👑" };
        ctx.font = `${Math.round(p.size)}px 'Segoe UI Emoji', 'Apple Color Emoji', sans-serif`;
        ctx.fillText(map[p.kind] || "✨", 0, 0);
      }
      ctx.restore();
    }
    ctx.restore();
  }

  // Pointer interactions
  function getPos(e) {
    const r = canvas.getBoundingClientRect();
    const cx = e.touches ? e.touches[0].clientX : e.clientX;
    const cy = e.touches ? e.touches[0].clientY : e.clientY;
    return { x: cx - r.left, y: cy - r.top };
  }

  function checkTreat() {
    if (!activeTreat) return;
    const bk = bird.getBeakScreenPos();
    const dist = Math.hypot(activeTreat.x - bk.x, activeTreat.y - bk.y);
    if (dist < 130 * bird.scale + 45) {
      bird.targetParams.ParamMouthOpenY = Math.max(bird.targetParams.ParamMouthOpenY, 0.8);
    }
    if (dist < 58 * bird.scale + 25) {
      const tx = activeTreat.x, ty = activeTreat.y;
      activeTreat = null;
      bird.triggerEat(1.0);
      bird.triggerFlap(0.7);
      audio.playCrunch();
      setTimeout(() => audio.playTone("pet"), 210);
      spawnParticles(tx, ty, "crumb", 8);
      spawnParticles(bk.x + 25, bk.y - 35, "sparkle", 6);
      showToast("😋 貴族小鳥優雅地享用完點心了！");
    }
  }

  function onDown(e) {
    const pos = getPos(e);
    mouse.x = pos.x; mouse.y = pos.y; mouse.down = true; mouse.active = true;

    if (activeTreat && Math.hypot(pos.x - activeTreat.x, pos.y - activeTreat.y) < 38) {
      activeTreat.dragging = true;
      return;
    }

    const zone = bird.hitTest(pos.x, pos.y);
    if (!zone) return;

    if (zone === "feather") {
      bird.triggerFeatherTap();
      audio.playTone("feather");
      spawnParticles(pos.x, pos.y, "sparkle", 6);
      showToast("🪶 輕撥帽羽！觸發彈簧物理晃動");
    } else if (zone === "head") {
      bird.triggerPet();
      bird.triggerChirp(0.35);
      audio.playTone("pet");
      spawnParticles(pos.x, pos.y - 20, "heart", 4);
    } else if (zone === "bow" || zone === "cape") {
      bird.triggerCapeSwish();
      bird.triggerChirp(0.28);
      audio.playTone("chirp");
      spawnParticles(pos.x, pos.y, "sparkle", 5);
    } else {
      bird.triggerFlap(1.1);
      bird.triggerChirp(0.38);
      bird.setExpression("surprised", 0.9);
      audio.playTone("feather");
      spawnParticles(pos.x, pos.y, "sparkle", 5);
    }
  }

  function onMove(e) {
    const pos = getPos(e);
    const d = Math.hypot(pos.x - mouse.x, pos.y - mouse.y);
    mouse.x = pos.x; mouse.y = pos.y; mouse.active = true;

    if (activeTreat && activeTreat.dragging) {
      activeTreat.x = pos.x; activeTreat.y = pos.y;
      checkTreat();
      return;
    }

    const zone = bird.hitTest(pos.x, pos.y);
    canvas.classList.toggle("interactive", !!zone);

    if (zone === "head" && mouse.down && d > 1.5) {
      bird.triggerPet();
      const now = performance.now();
      if (now - mouse.lastPetMs > 440) {
        mouse.lastPetMs = now;
        audio.playTone("pet");
        spawnParticles(pos.x, pos.y - 22, "heart", 2);
      }
    }
  }

  function onUp() {
    mouse.down = false;
    if (activeTreat) activeTreat.dragging = false;
  }

  canvas.addEventListener("mousedown", onDown);
  window.addEventListener("mousemove", onMove);
  window.addEventListener("mouseup", onUp);
  canvas.addEventListener("touchstart", onDown, { passive: true });
  window.addEventListener("touchmove", onMove, { passive: true });
  window.addEventListener("touchend", onUp);

  // Build Parameter Sliders
  const slidersEl = document.getElementById("param-sliders");
  const sliderRefs = {};
  for (const pDef of rigData.parameters) {
    const row = document.createElement("div");
    row.className = "param-item";
    const step = pDef.max - pDef.min > 5 ? "0.5" : "0.02";
    row.innerHTML = `
      <div class="param-head">
        <span class="param-name">${pDef.name}</span>
        <span class="param-val" id="val-${pDef.id}">${pDef.default}</span>
      </div>
      <input type="range" id="rng-${pDef.id}" min="${pDef.min}" max="${pDef.max}" step="${step}" value="${pDef.default}" />
    `;
    slidersEl.appendChild(row);
    const rng = row.querySelector("input");
    const valSpan = row.querySelector(".param-val");
    sliderRefs[pDef.id] = { rng, valSpan };
    rng.addEventListener("input", () => {
      const v = parseFloat(rng.value);
      valSpan.textContent = v.toFixed(step === "0.5" ? 1 : 2);
      bird.manualLock[pDef.id] = true;
      bird.targetParams[pDef.id] = v;
    });
  }

  // Build 16-Layer Inspector List
  const layerListEl = document.getElementById("layer-list");
  const layerCheckboxes = {};
  const coutureGroups = new Set(["cape", "bow", "beret", "feather"]);
  for (const lMeta of rigData.layers) {
    const isCouture = coutureGroups.has(lMeta.group);
    const row = document.createElement("div");
    row.className = "layer-row";
    row.innerHTML = `
      <label class="layer-row-left" style="cursor:pointer;flex:1;">
        <input type="checkbox" checked data-layer="${lMeta.id}" />
        <span>${lMeta.label}</span>
      </label>
      <span class="layer-badge ${isCouture ? "couture" : ""}">${isCouture ? "服飾" : lMeta.bone}</span>
    `;
    const chk = row.querySelector("input");
    layerCheckboxes[lMeta.id] = chk;
    chk.addEventListener("change", () => {
      if (bird.layers[lMeta.id]) bird.layers[lMeta.id].visible = chk.checked;
    });
    row.addEventListener("mouseenter", () => { bird.highlightedLayer = lMeta.id; });
    row.addEventListener("mouseleave", () => { bird.highlightedLayer = null; });
    layerListEl.appendChild(row);
  }

  function syncLayerCheckboxes() {
    for (const [id, chk] of Object.entries(layerCheckboxes)) {
      chk.checked = !!bird.layers[id]?.visible;
    }
  }

  // Wire Wardrobe Switcher
  document.querySelectorAll("[data-wardrobe]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-wardrobe]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const mode = btn.dataset.wardrobe;
      bird.setWardrobe(mode);
      syncLayerCheckboxes();
      const names = {
        full: "👑 已切換：維多利亞全套盛裝",
        beret: "🎩 已切換：只戴酒紅貝雷帽（可清楚看到翅膀拍動！）",
        cape: "🧥 已切換：只穿毛呢披風與蝴蝶結",
        bare: "🐦 已切換：自然原貌小鳥（完整露出原圖羽毛與雙翼）",
      };
      showToast(names[mode] || "");
      audio.playTone("chirp");
    });
  });

  // Top bar & Sidebar controls
  const btnSkeleton = document.getElementById("btn-skeleton");
  const chkSkeletonSync = document.getElementById("chk-skeleton-sync");
  function setSkeleton(flag) {
    showSkeleton = flag;
    btnSkeleton.classList.toggle("active", flag);
    chkSkeletonSync.checked = flag;
    if (flag) showToast("🦴 已開啟 Live2D 階層骨架（含帽羽與披風物理骨）");
  }
  btnSkeleton.addEventListener("click", () => setSkeleton(!showSkeleton));
  chkSkeletonSync.addEventListener("change", () => setSkeleton(chkSkeletonSync.checked));

  const btnExplode = document.getElementById("btn-explode");
  const sliderExplode = document.getElementById("slider-explode");
  const explodeVal = document.getElementById("explode-val");
  function setExplode(pct) {
    explodeTarget = pct / 100;
    sliderExplode.value = String(Math.round(pct));
    explodeVal.textContent = `${Math.round(pct)}%`;
    btnExplode.classList.toggle("active", pct > 5);
  }
  btnExplode.addEventListener("click", () => {
    setExplode(explodeTarget > 0.2 ? 0 : 90);
    if (explodeTarget > 0.2) showToast("🧩 已展開 16 層 Live2D 拆件圖層！");
  });
  sliderExplode.addEventListener("input", () => setExplode(parseFloat(sliderExplode.value)));

  const btnBg = document.getElementById("btn-bg");
  btnBg.addEventListener("click", () => {
    darkGrid = !darkGrid;
    document.body.classList.toggle("dark-grid", darkGrid);
    btnBg.classList.toggle("active", darkGrid);
    btnBg.innerHTML = darkGrid ? "<span>🎞️</span> 原圖散景" : "<span>📐</span> 藍圖背景";
  });

  const btnAudio = document.getElementById("btn-audio");
  btnAudio.addEventListener("click", () => {
    audio.muted = !audio.muted;
    btnAudio.innerHTML = audio.muted ? "<span>🔇</span> 靜音" : "<span>🔊</span> 音效開";
  });

  const btnSidebar = document.getElementById("btn-sidebar");
  const sidebarEl = document.getElementById("studio-sidebar");
  btnSidebar.addEventListener("click", () => {
    const c = sidebarEl.classList.toggle("collapsed");
    document.body.classList.toggle("sidebar-open", !c);
    btnSidebar.classList.toggle("active", !c);
    layoutStage();
  });

  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab-btn").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".tab-pane").forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById(`pane-${btn.dataset.tab}`).classList.add("active");
    });
  });

  document.getElementById("chk-auto").addEventListener("change", (e) => {
    autoAnimate = e.target.checked;
    if (autoAnimate) bird.manualLock = {};
  });

  document.getElementById("btn-reset").addEventListener("click", () => {
    bird.manualLock = {};
    bird.setExpression("idle", 0);
    for (const pDef of rigData.parameters) bird.targetParams[pDef.id] = pDef.default;
    setExplode(0);
    showToast("↺ 已重設所有 Live2D 參數");
  });

  document.getElementById("btn-show-all").addEventListener("click", () => {
    bird.setWardrobe("full");
    Object.values(bird.layers).forEach((l) => (l.visible = true));
    syncLayerCheckboxes();
  });

  // Expressions & Toys
  document.querySelectorAll("[data-expr]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-expr]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      const expr = btn.dataset.expr;
      bird.setExpression(expr, 0);
      if (expr === "happy") { bird.triggerChirp(0.35); audio.playTone("pet"); }
      if (expr === "regal") { bird.triggerFeatherTap(); audio.playTone("chirp"); }
      if (expr === "surprised") { bird.triggerFlap(0.7); audio.playTone("feather"); }
      if (expr === "sleepy") {
        const h = bird.getHeadScreenPos();
        spawnParticles(h.x + 25, h.y - 50, "zzz", 2);
      }
    });
  });

  document.getElementById("btn-berry").addEventListener("click", () => spawnTreat("berry"));
  document.getElementById("btn-seed").addEventListener("click", () => spawnTreat("seed"));
  document.getElementById("btn-aria").addEventListener("click", () => {
    bird.triggerSing(1.7);
    audio.playTone("aria");
    const h = bird.getHeadScreenPos();
    spawnParticles(h.x - 10, h.y - 55, "note", 6);
    showToast("🎵 維多利亞小鳥正在高歌夜鶯詠嘆調～");
  });
  document.getElementById("btn-flap").addEventListener("click", () => {
    bird.triggerFlap(1.25);
    bird.triggerChirp(0.4);
    audio.playTone("chirp");
    const h = bird.getHeadScreenPos();
    spawnParticles(h.x, h.y + 40, "sparkle", 6);
  });

  // Modal
  const modal = document.getElementById("gallery-modal");
  document.getElementById("btn-gallery").addEventListener("click", () => modal.classList.add("open"));
  document.getElementById("btn-close-modal").addEventListener("click", () => modal.classList.remove("open"));
  modal.addEventListener("click", (e) => { if (e.target === modal) modal.classList.remove("open"); });

  // Telemetry refs
  const teleHead = document.getElementById("tele-head");
  const teleFeather = document.getElementById("tele-feather");
  const teleCape = document.getElementById("tele-cape");
  const teleBow = document.getElementById("tele-bow");

  // Auto-collapse control panel on narrow/mobile viewports so the bird is always unobstructed
  if (window.innerWidth <= 960) {
    document.getElementById("studio-sidebar").classList.add("collapsed");
    document.body.classList.remove("sidebar-open");
    document.getElementById("btn-sidebar").classList.remove("active");
    layoutStage();
  }

  let lastTs = performance.now();
  let frame = 0;

  function tick(ts) {
    const dt = Math.min((ts - lastTs) / 1000, 0.05);
    lastTs = ts;
    const time = ts / 1000;
    frame++;

    const prevE = explodeCurrent;
    explodeCurrent += (explodeTarget - explodeCurrent) * (1 - Math.exp(-9 * dt));
    if (Math.abs(explodeCurrent - prevE) > 0.0005) layoutStage();
    bird.explodeFactor = explodeCurrent;

    if (activeTreat && !activeTreat.dragging) {
      const bk = bird.getBeakScreenPos();
      activeTreat.x += (bk.x - activeTreat.x) * dt * 1.45;
      activeTreat.y += (bk.y - activeTreat.y) * dt * 1.45;
      checkTreat();
    }

    const lookTarget = activeTreat ? { x: activeTreat.x, y: activeTreat.y } : (mouse.active ? { x: mouse.x, y: mouse.y } : null);
    bird.update(dt, time, lookTarget, autoAnimate);

    for (const m of motes) {
      m.x += m.vx * dt; m.y += m.vy * dt;
      if (m.y < -15) { m.y = height + 15; m.x = Math.random() * width; }
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx * dt; p.y += p.vy * dt;
      if (p.kind === "crumb") p.vy += 260 * dt;
      p.life -= p.decay * dt;
      if (p.life <= 0) particles.splice(i, 1);
    }

    if (frame % 90 === 0 && bird.expression === "sleepy") {
      const h = bird.getHeadScreenPos();
      spawnParticles(h.x + 25, h.y - 45, "zzz", 1);
    }

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);

    drawBackground(time);

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    bird.render(ctx);
    bird.renderExplodeLabels(ctx);
    ctx.restore();

    if (showSkeleton) bird.renderSkeleton(ctx, dpr);
    drawTreatAndParticles();

    if (frame % 4 === 0) {
      teleHead.textContent = `${bird.params.ParamAngleX.toFixed(1)}° / ${bird.params.ParamAngleY.toFixed(1)}°`;
      teleFeather.textContent = bird.springs.feather.vel.toFixed(2);
      teleCape.textContent = `${(bird.springs.capeL.val * 10).toFixed(1)}°`;
      teleBow.textContent = `${(bird.springs.bow.val * 11).toFixed(1)}°`;

      for (const pDef of rigData.parameters) {
        if (!bird.manualLock[pDef.id]) {
          const v = bird.params[pDef.id];
          sliderRefs[pDef.id].rng.value = v;
          sliderRefs[pDef.id].valSpan.textContent = v.toFixed(pDef.max - pDef.min > 5 ? 1 : 2);
        }
      }
    }

    requestAnimationFrame(tick);
  }

  requestAnimationFrame(tick);
})();
