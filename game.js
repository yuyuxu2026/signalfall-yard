(() => {
  "use strict";

  const COLS = 9;
  const ROWS = 5;
  const START_SPARKS = 200;
  const CELL_PAD = 4;

  /** @typedef {{ id: string, name: string, cost: number, blurb: string, color: string, kind: string, hp: number, fireRate?: number, damage?: number, range?: number, sparkEvery?: number, sparkAmount?: number }} UnitDef */

  /** @type {UnitDef[]} */
  const UNITS = [
    {
      id: "dynamo",
      name: "Dynamo Coil",
      cost: 50,
      blurb: "Mints Sparks over time",
      color: "#e8b84a",
      kind: "generator",
      hp: 80,
      sparkEvery: 7.5,
      sparkAmount: 25,
    },
    {
      id: "lamp",
      name: "Signal Lamp",
      cost: 100,
      blurb: "Fires phosphor bolts",
      color: "#3aa8a0",
      kind: "shooter",
      hp: 100,
      fireRate: 1.35,
      damage: 22,
      range: COLS,
    },
    {
      id: "bumper",
      name: "Buffer Bumper",
      cost: 50,
      blurb: "Stalls inbound threats",
      color: "#c87941",
      kind: "blocker",
      hp: 320,
    },
    {
      id: "relay",
      name: "Cascade Relay",
      cost: 175,
      blurb: "Heavy lane voltage",
      color: "#7ec8ff",
      kind: "shooter",
      hp: 130,
      fireRate: 1.9,
      damage: 48,
      range: COLS,
    },
  ];

  const ENEMY_TYPES = {
    sparkworm: {
      name: "Sparkworm",
      hp: 70,
      speed: 12,
      damage: 10,
      attackRate: 1.0,
      color: "#8fd4c8",
      reward: 10,
      w: 28,
      h: 22,
    },
    hitchhiker: {
      name: "Void Hitchhiker",
      hp: 130,
      speed: 10,
      damage: 16,
      attackRate: 1.1,
      color: "#4ecdc4",
      reward: 18,
      w: 32,
      h: 36,
    },
    hullbreaker: {
      name: "Hullbreaker",
      hp: 300,
      speed: 7,
      damage: 24,
      attackRate: 1.35,
      color: "#d45b4a",
      reward: 30,
      w: 40,
      h: 42,
    },
  };

  /** Level: spawn schedule as { t, lane, type } seconds from start */
  const LEVEL = {
    name: "Night One — Terminus Watch",
    waves: 1,
    spawns: [
      { t: 10, lane: 2, type: "sparkworm" },
      { t: 14, lane: 0, type: "sparkworm" },
      { t: 18, lane: 4, type: "sparkworm" },
      { t: 22, lane: 1, type: "hitchhiker" },
      { t: 26, lane: 3, type: "sparkworm" },
      { t: 30, lane: 2, type: "hitchhiker" },
      { t: 34, lane: 0, type: "sparkworm" },
      { t: 38, lane: 4, type: "hitchhiker" },
      { t: 42, lane: 1, type: "sparkworm" },
      { t: 48, lane: 3, type: "hullbreaker" },
      { t: 52, lane: 2, type: "sparkworm" },
      { t: 56, lane: 0, type: "hitchhiker" },
      { t: 60, lane: 4, type: "sparkworm" },
      { t: 64, lane: 1, type: "hitchhiker" },
      { t: 68, lane: 3, type: "sparkworm" },
      { t: 74, lane: 2, type: "hullbreaker" },
      { t: 78, lane: 0, type: "hitchhiker" },
      { t: 82, lane: 4, type: "hitchhiker" },
      { t: 86, lane: 1, type: "sparkworm" },
      { t: 92, lane: 3, type: "hullbreaker" },
    ],
  };

  const canvas = document.getElementById("board");
  const ctx = canvas.getContext("2d");
  const sparkEl = document.getElementById("spark-count");
  const waveEl = document.getElementById("wave-label");
  const enemyLeftEl = document.getElementById("enemy-left");
  const rackEl = document.getElementById("rack");
  const toastEl = document.getElementById("toast");
  const titleScreen = document.getElementById("title-screen");
  const gameScreen = document.getElementById("game-screen");
  const howPanel = document.getElementById("how-panel");
  const overlay = document.getElementById("overlay");
  const overlayTitle = document.getElementById("overlay-title");
  const overlayBody = document.getElementById("overlay-body");
  const btnResume = document.getElementById("btn-resume");

  let sparks = START_SPARKS;
  let selectedUnit = null;
  let grid = [];
  let enemies = [];
  let projectiles = [];
  let particles = [];
  let spawnIndex = 0;
  let elapsed = 0;
  let running = false;
  let paused = false;
  let outcome = null; // null | 'win' | 'lose'
  let lastTs = 0;
  let toastTimer = 0;
  let cellW = 0;
  let cellH = 0;
  let boardX = 0;
  let boardY = 0;
  let pulse = 0;

  function layout() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const wrap = canvas.parentElement;
    const maxW = Math.min(wrap?.clientWidth || 900, 980);
    const maxH = Math.max(
      280,
      (wrap?.clientHeight || 500) - 8
    );
    // fit 900:500 into available box
    let cssW = maxW;
    let cssH = Math.round(cssW * (500 / 900));
    if (cssH > maxH) {
      cssH = maxH;
      cssW = Math.round(cssH * (900 / 500));
    }
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;
    canvas.width = Math.floor(cssW * dpr);
    canvas.height = Math.floor(cssH * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    boardX = 8;
    boardY = 8;
    const usableW = cssW - boardX * 2;
    const usableH = cssH - boardY * 2;
    cellW = usableW / COLS;
    cellH = usableH / ROWS;
  }

  function emptyGrid() {
    grid = Array.from({ length: ROWS }, () => Array(COLS).fill(null));
  }

  function resetGame() {
    sparks = START_SPARKS;
    selectedUnit = null;
    emptyGrid();
    enemies = [];
    projectiles = [];
    particles = [];
    spawnIndex = 0;
    elapsed = 0;
    outcome = null;
    paused = false;
    running = true;
    rackEl.dataset.built = "0";
    updateHud();
    hideOverlay();
    toast("Night opens. Dynamos first.", 2200);
  }

  function updateHud() {
    sparkEl.textContent = String(Math.floor(sparks));
    waveEl.textContent = `1 / ${LEVEL.waves}`;
    const remaining = LEVEL.spawns.length - spawnIndex + enemies.length;
    enemyLeftEl.textContent = String(remaining);
    renderRack();
  }

  function toast(msg, ms = 1600) {
    toastEl.textContent = msg;
    toastEl.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove("show"), ms);
  }

  function syncRackState() {
    for (const btn of rackEl.querySelectorAll(".unit-card")) {
      const id = btn.dataset.unitId;
      const def = UNITS.find((u) => u.id === id);
      if (!def) continue;
      btn.disabled = sparks < def.cost || outcome !== null;
      btn.classList.toggle("selected", selectedUnit === id);
    }
  }

  function renderRack() {
    if (rackEl.dataset.built === "1" && rackEl.childElementCount === UNITS.length) {
      syncRackState();
      return;
    }
    rackEl.innerHTML = "";
    rackEl.dataset.built = "1";
    for (const u of UNITS) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.dataset.unitId = u.id;
      btn.className = "unit-card" + (selectedUnit === u.id ? " selected" : "");
      btn.disabled = sparks < u.cost || outcome !== null;
      btn.innerHTML = `
        <div class="swatch" style="background: linear-gradient(135deg, ${u.color}, #1a1510);"></div>
        <span class="name">${u.name}</span>
        <span class="cost">${u.cost} Sparks</span>
        <span class="blurb">${u.blurb}</span>
      `;
      btn.addEventListener("click", () => {
        if (sparks < u.cost || outcome) return;
        selectedUnit = selectedUnit === u.id ? null : u.id;
        syncRackState();
        if (selectedUnit) toast(`Selected ${u.name}`);
      });
      rackEl.appendChild(btn);
    }
  }

  function cellCenter(col, row) {
    return {
      x: boardX + col * cellW + cellW / 2,
      y: boardY + row * cellH + cellH / 2,
    };
  }

  function placeAt(col, row) {
    if (outcome || !selectedUnit) return;
    if (col < 0 || col >= COLS || row < 0 || row >= ROWS) return;
    if (grid[row][col]) {
      toast("Cell occupied");
      return;
    }
    const def = UNITS.find((u) => u.id === selectedUnit);
    if (!def || sparks < def.cost) {
      toast("Not enough Sparks");
      return;
    }
    sparks -= def.cost;
    grid[row][col] = {
      def,
      hp: def.hp,
      maxHp: def.hp,
      cooldown: def.kind === "generator" ? def.sparkEvery * 0.35 : 0.4,
      col,
      row,
    };
    selectedUnit = null;
    spawnParticles(cellCenter(col, row).x, cellCenter(col, row).y, def.color, 10);
    updateHud();
  }

  function spawnEnemy(typeId, lane) {
    const t = ENEMY_TYPES[typeId];
    const cssW = canvas.clientWidth || 900;
    enemies.push({
      typeId,
      ...t,
      hp: t.hp,
      maxHp: t.hp,
      lane,
      x: boardX + COLS * cellW + 20,
      y: boardY + lane * cellH + cellH / 2,
      attackCd: 0,
      biting: false,
    });
    void cssW;
  }

  function spawnParticles(x, y, color, n) {
    for (let i = 0; i < n; i++) {
      particles.push({
        x,
        y,
        vx: (Math.random() - 0.5) * 80,
        vy: (Math.random() - 0.5) * 80,
        life: 0.4 + Math.random() * 0.4,
        color,
        r: 2 + Math.random() * 3,
      });
    }
  }

  function showOverlay(title, body, resumeLabel) {
    overlayTitle.textContent = title;
    overlayBody.textContent = body;
    btnResume.textContent = resumeLabel;
    overlay.hidden = false;
    overlay.classList.remove("hidden");
  }

  function hideOverlay() {
    overlay.hidden = true;
    overlay.classList.add("hidden");
  }

  function endGame(result) {
    outcome = result;
    running = false;
    if (result === "win") {
      showOverlay(
        "Terminus held",
        "The void rails went quiet. Night One is yours — Sparks still humming in the coils.",
        "Play again"
      );
    } else {
      showOverlay(
        "Platform breached",
        "A hitchhiker reached the terminus. Restart the night and re-lay your signals.",
        "Try again"
      );
    }
  }

  function update(dt) {
    if (!running || paused || outcome) return;
    elapsed += dt;
    pulse += dt;

    while (spawnIndex < LEVEL.spawns.length && LEVEL.spawns[spawnIndex].t <= elapsed) {
      const s = LEVEL.spawns[spawnIndex++];
      spawnEnemy(s.type, s.lane);
    }

    // Defenders
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const d = grid[r][c];
        if (!d) continue;
        d.cooldown -= dt;
        if (d.def.kind === "generator" && d.cooldown <= 0) {
          sparks += d.def.sparkAmount;
          d.cooldown = d.def.sparkEvery;
          const p = cellCenter(c, r);
          spawnParticles(p.x, p.y - 10, "#e8b84a", 6);
          updateHud();
        }
        if (d.def.kind === "shooter" && d.cooldown <= 0) {
          const target = enemies.find(
            (e) => e.lane === r && e.x >= boardX + c * cellW && e.hp > 0
          );
          if (target) {
            const p = cellCenter(c, r);
            projectiles.push({
              x: p.x + 10,
              y: p.y,
              vx: d.def.id === "relay" ? 340 : 280,
              damage: d.def.damage,
              lane: r,
              color: d.def.color,
              r: d.def.id === "relay" ? 6 : 4,
            });
            d.cooldown = d.def.fireRate;
          }
        }
      }
    }

    // Projectiles
    for (const p of projectiles) {
      p.x += p.vx * dt;
      for (const e of enemies) {
        if (e.lane !== p.lane || e.hp <= 0) continue;
        if (Math.abs(e.x - p.x) < e.w * 0.55 && Math.abs(e.y - p.y) < e.h * 0.6) {
          e.hp -= p.damage;
          p.dead = true;
          spawnParticles(e.x, e.y, p.color, 4);
          if (e.hp <= 0) {
            sparks += e.reward;
            spawnParticles(e.x, e.y, e.color, 14);
            updateHud();
          }
          break;
        }
      }
      if (p.x > boardX + COLS * cellW + 40) p.dead = true;
    }
    projectiles = projectiles.filter((p) => !p.dead);

    // Enemies
    for (const e of enemies) {
      if (e.hp <= 0) continue;
      e.attackCd = Math.max(0, e.attackCd - dt);
      const col = Math.floor((e.x - boardX) / cellW);
      const row = e.lane;
      let blocker = null;
      if (col >= 0 && col < COLS) {
        const cell = grid[row][col];
        if (cell) {
          const cx = boardX + col * cellW + cellW * 0.55;
          if (e.x <= cx + e.w * 0.35) blocker = cell;
        }
      }
      if (blocker) {
        e.biting = true;
        if (e.attackCd <= 0) {
          blocker.hp -= e.damage;
          e.attackCd = e.attackRate;
          spawnParticles(e.x - 8, e.y, "#c87941", 3);
          if (blocker.hp <= 0) {
            grid[blocker.row][blocker.col] = null;
            spawnParticles(
              cellCenter(blocker.col, blocker.row).x,
              cellCenter(blocker.col, blocker.row).y,
              "#888",
              12
            );
          }
        }
      } else {
        e.biting = false;
        e.x -= e.speed * dt * (cellW / 70);
      }
      if (e.x < boardX - 10) {
        endGame("lose");
        return;
      }
    }
    enemies = enemies.filter((e) => e.hp > 0);

    // Particles
    for (const p of particles) {
      p.life -= dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 40 * dt;
    }
    particles = particles.filter((p) => p.life > 0);

    // light HUD refresh (sparks may change from kills/generators above)
    sparkEl.textContent = String(Math.floor(sparks));
    const remaining = LEVEL.spawns.length - spawnIndex + enemies.length;
    enemyLeftEl.textContent = String(remaining);
    syncRackState();

    if (spawnIndex >= LEVEL.spawns.length && enemies.length === 0) {
      endGame("win");
      return;
    }
  }

  function drawRailTexture(cssW, cssH) {
    ctx.save();
    // Yard deck
    const g = ctx.createLinearGradient(0, 0, 0, cssH);
    g.addColorStop(0, "#1a1612");
    g.addColorStop(1, "#100e0b");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, cssW, cssH);

    // Soft aurora
    const a = ctx.createRadialGradient(cssW * 0.8, 0, 10, cssW * 0.7, 40, cssW * 0.6);
    a.addColorStop(0, "rgba(58,168,160,0.12)");
    a.addColorStop(1, "transparent");
    ctx.fillStyle = a;
    ctx.fillRect(0, 0, cssW, cssH);

    for (let r = 0; r < ROWS; r++) {
      const y = boardY + r * cellH;
      // lane bed
      ctx.fillStyle = r % 2 === 0 ? "rgba(243,230,200,0.03)" : "rgba(0,0,0,0.12)";
      ctx.fillRect(boardX, y, COLS * cellW, cellH);

      // rails
      const railY1 = y + cellH * 0.38;
      const railY2 = y + cellH * 0.62;
      ctx.strokeStyle = "rgba(200,121,65,0.35)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(boardX, railY1);
      ctx.lineTo(boardX + COLS * cellW, railY1);
      ctx.moveTo(boardX, railY2);
      ctx.lineTo(boardX + COLS * cellW, railY2);
      ctx.stroke();

      // ties
      ctx.strokeStyle = "rgba(243,230,200,0.08)";
      ctx.lineWidth = 3;
      for (let c = 0; c < COLS; c++) {
        const x = boardX + c * cellW + cellW * 0.5;
        ctx.beginPath();
        ctx.moveTo(x, railY1 - 4);
        ctx.lineTo(x, railY2 + 4);
        ctx.stroke();
      }
    }

    // grid hover cells
    ctx.strokeStyle = "rgba(243,230,200,0.06)";
    ctx.lineWidth = 1;
    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const x = boardX + c * cellW + CELL_PAD;
        const y = boardY + r * cellH + CELL_PAD;
        roundRect(x, y, cellW - CELL_PAD * 2, cellH - CELL_PAD * 2, 8);
        ctx.stroke();
      }
    }

    // terminus glow
    const tg = ctx.createLinearGradient(boardX, 0, boardX + 40, 0);
    tg.addColorStop(0, "rgba(232,184,74,0.18)");
    tg.addColorStop(1, "transparent");
    ctx.fillStyle = tg;
    ctx.fillRect(boardX, boardY, 48, ROWS * cellH);

    ctx.restore();
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function drawDefender(d) {
    const p = cellCenter(d.col, d.row);
    const t = pulse;
    ctx.save();
    ctx.translate(p.x, p.y);

    if (d.def.kind === "generator") {
      ctx.fillStyle = "#2a241c";
      ctx.beginPath();
      ctx.ellipse(0, 14, 22, 8, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = d.def.color;
      ctx.beginPath();
      ctx.arc(0, 0, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "#1a1008";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 10, t % (Math.PI * 2), t % (Math.PI * 2) + Math.PI * 1.2);
      ctx.stroke();
      // spark ping
      const ready = 1 - Math.max(0, d.cooldown) / d.def.sparkEvery;
      ctx.fillStyle = `rgba(232,184,74,${0.2 + ready * 0.6})`;
      ctx.beginPath();
      ctx.arc(0, -22, 4 + ready * 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (d.def.kind === "blocker") {
      ctx.fillStyle = "#3a2a1c";
      roundRect(-20, -18, 40, 36, 6);
      ctx.fill();
      ctx.fillStyle = d.def.color;
      roundRect(-16, -14, 32, 28, 4);
      ctx.fill();
      ctx.fillStyle = "#1a1008";
      ctx.fillRect(-12, -4, 24, 8);
    } else {
      // shooter lamp / relay
      ctx.fillStyle = "#1f2a28";
      ctx.beginPath();
      ctx.moveTo(-8, 16);
      ctx.lineTo(8, 16);
      ctx.lineTo(4, 4);
      ctx.lineTo(-4, 4);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = d.def.color;
      ctx.beginPath();
      ctx.arc(0, -4, d.def.id === "relay" ? 14 : 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,240,0.85)";
      ctx.beginPath();
      ctx.arc(0, -4, 5, 0, Math.PI * 2);
      ctx.fill();
      // lens flare
      ctx.strokeStyle = d.def.color;
      ctx.globalAlpha = 0.35 + Math.sin(t * 4) * 0.15;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(10, -4);
      ctx.lineTo(22, -4);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // hp bar
    if (d.hp < d.maxHp) {
      const bw = 34;
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.fillRect(-bw / 2, 22, bw, 4);
      ctx.fillStyle = "#3aa8a0";
      ctx.fillRect(-bw / 2, 22, bw * (d.hp / d.maxHp), 4);
    }
    ctx.restore();
  }

  function drawEnemy(e) {
    ctx.save();
    ctx.translate(e.x, e.y);
    const bob = Math.sin(pulse * 5 + e.x * 0.05) * 2;
    ctx.translate(0, bob);

    if (e.typeId === "sparkworm") {
      ctx.fillStyle = e.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, e.w / 2, e.h / 2, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#0c0a08";
      ctx.beginPath();
      ctx.arc(-6, -2, 3, 0, Math.PI * 2);
      ctx.fill();
    } else if (e.typeId === "hitchhiker") {
      ctx.fillStyle = "#15201e";
      ctx.beginPath();
      ctx.moveTo(-10, 16);
      ctx.lineTo(10, 16);
      ctx.lineTo(14, -6);
      ctx.lineTo(0, -18);
      ctx.lineTo(-14, -6);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = e.color;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(0, -2, 10, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      // cloak trail
      ctx.strokeStyle = "rgba(78,205,196,0.45)";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(12, 4);
      ctx.quadraticCurveTo(24, 0, 30, -8);
      ctx.stroke();
    } else {
      ctx.fillStyle = "#3a2018";
      roundRect(-e.w / 2, -e.h / 2, e.w, e.h, 6);
      ctx.fill();
      ctx.fillStyle = e.color;
      roundRect(-e.w / 2 + 4, -e.h / 2 + 6, e.w - 8, e.h - 12, 4);
      ctx.fill();
      ctx.fillStyle = "#1a1008";
      ctx.fillRect(-8, -6, 16, 10);
    }

    if (e.biting) {
      ctx.strokeStyle = "rgba(212,91,74,0.7)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, e.w * 0.7, 0, Math.PI * 2);
      ctx.stroke();
    }

    // hp
    const bw = e.w;
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(-bw / 2, -e.h / 2 - 10, bw, 4);
    ctx.fillStyle = "#d45b4a";
    ctx.fillRect(-bw / 2, -e.h / 2 - 10, bw * Math.max(0, e.hp / e.maxHp), 4);
    ctx.restore();
  }

  function draw() {
    const cssW = canvas.clientWidth || 900;
    const cssH = parseFloat(canvas.style.height) || canvas.height;
    drawRailTexture(cssW, cssH);

    // placement preview
    if (selectedUnit && hoverCell) {
      const { col, row } = hoverCell;
      if (col >= 0 && col < COLS && row >= 0 && row < ROWS && !grid[row][col]) {
        const def = UNITS.find((u) => u.id === selectedUnit);
        ctx.fillStyle = "rgba(232,184,74,0.15)";
        roundRect(
          boardX + col * cellW + CELL_PAD,
          boardY + row * cellH + CELL_PAD,
          cellW - CELL_PAD * 2,
          cellH - CELL_PAD * 2,
          8
        );
        ctx.fill();
        if (def) {
          ctx.globalAlpha = 0.45;
          drawDefender({
            def,
            hp: def.hp,
            maxHp: def.hp,
            cooldown: 1,
            col,
            row,
          });
          ctx.globalAlpha = 1;
        }
      }
    }

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        if (grid[r][c]) drawDefender(grid[r][c]);
      }
    }

    for (const p of projectiles) {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "rgba(255,255,240,0.8)";
      ctx.beginPath();
      ctx.arc(p.x - 4, p.y, p.r * 0.5, 0, Math.PI * 2);
      ctx.fill();
    }

    for (const e of enemies) drawEnemy(e);

    for (const p of particles) {
      ctx.globalAlpha = Math.max(0, p.life * 2);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    }

    if (paused && !outcome) {
      ctx.fillStyle = "rgba(8,6,4,0.45)";
      ctx.fillRect(0, 0, cssW, cssH);
      ctx.fillStyle = "#f3e6c8";
      ctx.font = "700 28px 'Bricolage Grotesque', sans-serif";
      ctx.textAlign = "center";
      ctx.fillText("Paused", cssW / 2, cssH / 2);
    }
  }

  let hoverCell = null;

  function eventToCell(ev) {
    const rect = canvas.getBoundingClientRect();
    const x = (("touches" in ev ? ev.touches[0]?.clientX : ev.clientX) ?? 0) - rect.left;
    const y = (("touches" in ev ? ev.touches[0]?.clientY : ev.clientY) ?? 0) - rect.top;
    const col = Math.floor((x - boardX) / cellW);
    const row = Math.floor((y - boardY) / cellH);
    return { col, row, x, y };
  }

  function onPointer(ev) {
    if (!running || outcome) return;
    const { col, row } = eventToCell(ev);
    placeAt(col, row);
  }

  canvas.addEventListener("click", onPointer);
  canvas.addEventListener(
    "touchend",
    (ev) => {
      ev.preventDefault();
      if (!ev.changedTouches[0]) return;
      const rect = canvas.getBoundingClientRect();
      const x = ev.changedTouches[0].clientX - rect.left;
      const y = ev.changedTouches[0].clientY - rect.top;
      const col = Math.floor((x - boardX) / cellW);
      const row = Math.floor((y - boardY) / cellH);
      placeAt(col, row);
    },
    { passive: false }
  );

  canvas.addEventListener("mousemove", (ev) => {
    const { col, row } = eventToCell(ev);
    hoverCell =
      col >= 0 && col < COLS && row >= 0 && row < ROWS ? { col, row } : null;
  });
  canvas.addEventListener("mouseleave", () => {
    hoverCell = null;
  });

  function loop(ts) {
    if (!lastTs) lastTs = ts;
    let dt = (ts - lastTs) / 1000;
    lastTs = ts;
    dt = Math.min(dt, 0.05);
    if (gameScreen.hidden === false) {
      update(dt);
      draw();
    }
    requestAnimationFrame(loop);
  }

  function showGame() {
    titleScreen.hidden = true;
    titleScreen.classList.add("hidden");
    gameScreen.hidden = false;
    gameScreen.classList.remove("hidden");
    // Double-rAF + short settle so flex/fonts don't shift click targets
    layout();
    requestAnimationFrame(() => {
      layout();
      requestAnimationFrame(layout);
    });
    setTimeout(layout, 120);
    resetGame();
  }

  document.getElementById("btn-start").addEventListener("click", showGame);
  document.getElementById("btn-how").addEventListener("click", () => {
    howPanel.hidden = false;
    howPanel.classList.remove("hidden");
  });
  document.getElementById("btn-how-close").addEventListener("click", () => {
    howPanel.hidden = true;
    howPanel.classList.add("hidden");
  });
  document.getElementById("btn-pause").addEventListener("click", () => {
    if (outcome) return;
    paused = true;
    showOverlay("Paused", "Yard clocks are frozen. Hitchhikers wait in the dark.", "Resume");
  });
  btnResume.addEventListener("click", () => {
    if (outcome) {
      resetGame();
      return;
    }
    paused = false;
    hideOverlay();
  });
  document.getElementById("btn-restart").addEventListener("click", () => {
    resetGame();
  });

  window.addEventListener("resize", () => {
    if (!gameScreen.hidden) layout();
  });

  layout();
  requestAnimationFrame(loop);
})();
