// The living city behind the dashboard. Drawn on one canvas on <body>, below the Streamlit app.
// It lives on `window`, so reruns and page changes only pass new data to the running scene.

const KEY = "__crystalCity";
const MODE_KEY = "crystal-city-mode"; // "full" | "calm" | "off", set by city_control.js
const FRAME_MS = { full: 1000 / 30, calm: 1000 / 20 };
const MAX_WIDTH = 1920; // larger screens scale the picture up instead of drawing more pixels
const NEON = ["#19f0e0", "#ff2fa0", "#ffab3d", "#8f6bff", "#3da5ff"];
const ALERT_AFTER_MS = 25000; // a service must stay down this long: one missed check is no outage

// Same seed, same city: it doesn't change shape on every visit
function random(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hash(text) {
  let h = 2166136261;
  for (const char of text) h = Math.imul(h ^ char.codePointAt(0), 16777619);
  return h >>> 0;
}

function offscreen(width, height) {
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(width));
  canvas.height = Math.max(1, Math.round(height));
  return canvas;
}

function glowSprite(color, radius) {
  const canvas = offscreen(radius * 2, radius * 2);
  const c = canvas.getContext("2d");
  const g = c.createRadialGradient(radius, radius, 0, radius, radius, radius);
  g.addColorStop(0, color);
  g.addColorStop(0.25, color + "66");
  g.addColorStop(1, color + "00");
  c.fillStyle = g;
  c.fillRect(0, 0, radius * 2, radius * 2);
  return canvas;
}

function savedMode() {
  try {
    const mode = localStorage.getItem(MODE_KEY);
    if (mode === "full" || mode === "calm" || mode === "off") return mode;
  } catch { /* storage blocked: use the default */ }
  return matchMedia("(prefers-reduced-motion: reduce)").matches ? "off" : "full";
}

function createCity(version) {
  const root = document.createElement("div");
  root.id = "crystal-city";
  root.setAttribute("aria-hidden", "true");
  root.style.cssText = "position:fixed;inset:0;z-index:-1;pointer-events:none;overflow:hidden";
  const canvas = document.createElement("canvas");
  canvas.style.cssText = "width:100%;height:100%;display:block";
  const veil = document.createElement("div"); // keeps text readable, darker outside Home
  veil.style.cssText = "position:absolute;inset:0;background:#040612;opacity:.12;transition:opacity 1s";
  root.append(canvas, veil);
  document.body.prepend(root);
  const ctx = canvas.getContext("2d", { alpha: false });

  let W, H, small, sky, layers, near, cars, drops;
  let mode = savedMode();
  const live = { towers: null, cpu: 0.15, traffic: 0, playing: [], down: [] };
  let towersKey = "";
  const downSince = new Map();
  let alert = 0; // 0..1, fades in and out
  let time = 0, last = 0, raf = 0, timer = 0;
  const glows = Object.fromEntries([...NEON, "#ff3050", "#dffcff"].map((color) => [color, glowSprite(color, 32)]));

  // --- Pre-drawn pictures -------------------------------------------------------------

  function drawSky() {
    sky = offscreen(W, H);
    const c = sky.getContext("2d");
    let g = c.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#03040d");
    g.addColorStop(0.35, "#0a1030");
    g.addColorStop(0.65, "#251447");
    g.addColorStop(0.85, "#4a1d52");
    g.addColorStop(1, "#1b0f2e");
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    for (const [x, y, r, color] of [[0.22, 0.62, 0.5, "#ff2fa0"], [0.78, 0.55, 0.55, "#12b5c9"], [0.55, 0.85, 0.45, "#ff8a3d"]]) {
      g = c.createRadialGradient(x * W, y * H, 0, x * W, y * H, r * W);
      g.addColorStop(0, color + "3d");
      g.addColorStop(1, color + "00");
      c.fillStyle = g;
      c.fillRect(0, 0, W, H);
    }
  }

  // A row of buildings. The tile starts and ends at a building edge, so it can repeat.
  function skyline(seed, o) {
    const rnd = random(seed);
    const width = Math.max(W, 1400);
    const tile = offscreen(width, H);
    const c = tile.getContext("2d");
    const signs = [], twinkles = [];
    let x = 0;
    while (x < width) {
      let w = o.w[0] + rnd() * (o.w[1] - o.w[0]);
      if (width - x - w < o.w[0]) w = width - x;
      const top = H * (o.top[0] + rnd() ** 1.4 * (o.top[1] - o.top[0]));
      const g = c.createLinearGradient(0, top, 0, H);
      g.addColorStop(0, o.color[0]);
      g.addColorStop(1, o.color[1]);
      c.fillStyle = g;
      c.fillRect(x, top, w - 1, H - top);
      if (rnd() < 0.5) c.fillRect(x + w * 0.25, top - 14 * o.scale, w * 0.5, 14 * o.scale + 1);
      if (rnd() < 0.4) c.fillRect(x + w * 0.5, top - 60 * o.scale, 2, 60 * o.scale);
      const step = 9 * o.scale, tint = rnd() < 0.5 ? "#ffcf8a" : "#8fe9ff";
      for (let wy = top + step; wy < H; wy += step) {
        for (let wx = x + 5; wx < x + w - 7; wx += step) {
          if (rnd() > o.lit) continue;
          c.globalAlpha = (0.2 + rnd() * 0.6) * o.bright;
          c.fillStyle = tint;
          c.fillRect(wx, wy, 3.2 * o.scale, 4 * o.scale);
          if (rnd() < 0.012) twinkles.push({ x: wx, y: wy, s: 4.5 * o.scale, color: tint, seed: rnd() * 1000 });
        }
      }
      c.globalAlpha = 1;
      if (rnd() < o.signs) {
        const color = NEON[Math.floor(rnd() * NEON.length)];
        const sw = 12 * o.scale + rnd() * 10, sh = 70 * o.scale + rnd() * 110;
        const sign = { x: x + 4 + rnd() * Math.max(1, w - sw - 10), y: top + 24 + rnd() * 60, w: sw, h: sh, color, seed: rnd() * 1000 };
        c.globalAlpha = 0.85;
        c.strokeStyle = color;
        c.lineWidth = 1.5;
        c.strokeRect(sign.x, sign.y, sw, sh);
        c.fillStyle = color;
        for (let sy = sign.y + 5; sy < sign.y + sh - 8; sy += 12) { // invented glyphs
          const n = 1 + Math.floor(rnd() * 3);
          for (let i = 0; i < n; i++) c.fillRect(sign.x + 3, sy + i * 3, (sw - 6) * (0.4 + rnd() * 0.6), 1.5);
        }
        c.globalAlpha = 1;
        signs.push(sign);
      }
      x += w;
    }
    const haze = c.createLinearGradient(0, H * 0.45, 0, H);
    haze.addColorStop(0, o.haze + "00");
    haze.addColorStop(1, o.haze);
    c.globalCompositeOperation = "source-atop";
    c.fillStyle = haze;
    c.fillRect(0, 0, width, H);
    return { tile, width, signs, twinkles, speed: o.speed };
  }

  // The closest row: one tower per Proxmox container. Lit = running, dark = stopped.
  function containerTowers() {
    const towers = live.towers ?? [];
    const slot = small ? 110 : 150;
    const width = Math.max(W, towers.length * slot);
    const tile = offscreen(width, H);
    const c = tile.getContext("2d");
    const signs = [], twinkles = [];
    const pitch = towers.length ? width / towers.length : width;
    towers.forEach((tower, index) => {
      const rnd = random(hash(tower.name));
      const w = pitch * (0.5 + rnd() * 0.2);
      const x = index * pitch + (pitch - w) / 2;
      const top = H * (0.58 + rnd() * 0.2);
      const color = NEON[hash(tower.name) % NEON.length];
      c.fillStyle = "#050816";
      c.fillRect(x, top, w, H - top);
      c.fillStyle = "#0a1026";
      c.fillRect(x + w * 0.72, top, w * 0.28, H - top);
      c.globalAlpha = tower.on ? 0.9 : 0.25;
      c.fillStyle = tower.on ? color : "#ff3050";
      c.fillRect(x, top, w, 2);
      c.fillRect(x, top, 1.5, H - top);
      c.globalAlpha = 1;
      if (tower.on) {
        for (let wy = top + 40; wy < H; wy += 13) {
          for (let wx = x + 8; wx < x + w - 9; wx += 11) {
            if (rnd() > 0.22 + tower.load * 0.15) continue;
            c.globalAlpha = 0.25 + rnd() * 0.5;
            c.fillStyle = rnd() < 0.25 ? color : "#ffd9a0";
            c.fillRect(wx, wy, 5, 6);
            if (rnd() < 0.03) twinkles.push({ x: wx, y: wy, s: 6, color: "#ffd9a0", seed: rnd() * 1000 });
          }
        }
        c.globalAlpha = 1;
      }
      c.font = "700 12px Jura, monospace";
      c.textAlign = "center";
      c.fillStyle = tower.on ? color : "#8a4456";
      c.globalAlpha = 0.65;
      c.fillText(tower.name.toUpperCase(), x + w / 2, top + 22, w - 6);
      c.globalAlpha = 1;
      signs.push({ x: x + w / 2 - 12, y: top - 4, w: 24, h: 8, color: tower.on ? color : "#ff3050", seed: rnd() * 1000, beacon: true });
    });
    return { tile, width, signs, twinkles, speed: 14 };
  }

  function makeCar(rnd, anywhere) {
    const depth = rnd(); // 0 = far, 1 = near
    const dir = rnd() < 0.5 ? 1 : -1;
    return {
      depth,
      dir,
      speed: (40 + depth * 150) * (0.8 + rnd() * 0.4),
      x: anywhere ? rnd() * W : dir > 0 ? -160 : W + 160,
      y: H * (0.14 + (Math.round(rnd() * 7) / 7) * 0.6) + rnd() * 10,
      size: 2 + depth * depth * 9,
      hue: rnd() < 0.15 ? NEON[1] : NEON[0],
      phase: rnd() * 7,
    };
  }

  function carCount() {
    const count = 22 + Math.min(live.traffic, 8) * 5;
    return Math.round(count * (small ? 0.5 : 1) * (mode === "calm" ? 0.5 : 1));
  }

  function build() {
    const ratio = Math.min(1, MAX_WIDTH / innerWidth);
    W = canvas.width = Math.max(1, Math.round(innerWidth * ratio));
    H = canvas.height = Math.max(1, Math.round(innerHeight * ratio));
    small = W < 700;
    drawSky();
    layers = [
      skyline(11, { w: [40, 110], top: [0.2, 0.6], color: ["#1d2352", "#2c1d55"], haze: "#4a2360", scale: 0.7, lit: 0.12, bright: 0.5, signs: 0.35, speed: 3 }),
      skyline(29, { w: [70, 170], top: [0.34, 0.75], color: ["#0e1433", "#171338"], haze: "#2b1a4a", scale: 1, lit: 0.17, bright: 0.85, signs: 1, speed: 7 }),
    ];
    near = containerTowers();
    const rnd = random(5);
    cars = Array.from({ length: carCount() }, () => makeCar(rnd, true));
    drops = Array.from({ length: small ? 160 : 520 }, () => ({ x: rnd(), y: rnd(), d: 0.4 + rnd() * 0.6 }));
  }

  // --- One frame ----------------------------------------------------------------------

  function drawLayer(layer) {
    const shift = (time * layer.speed) % layer.width;
    for (let x = -shift; x < W; x += layer.width) {
      ctx.drawImage(layer.tile, x, 0);
      ctx.globalCompositeOperation = "lighter";
      for (const s of layer.signs) {
        const sx = x + s.x;
        if (sx > W + 80 || sx + s.w < -80) continue;
        const wave = Math.sin(time * 2 + s.seed);
        const broken = !s.beacon && s.seed % 5 < 1 && Math.sin(time * 23 + s.seed) * Math.sin(time * 3.1 + s.seed) > 0.55;
        ctx.globalAlpha = broken ? 0.05 : s.beacon ? 0.35 + 0.25 * wave : 0.42 + 0.1 * wave;
        ctx.drawImage(glows[s.color], sx + s.w / 2 - s.w * 2, s.y - s.h * 0.4 - 8, s.w * 4, s.h * 1.8 + 16);
      }
      ctx.globalAlpha = 0.7;
      for (const t of layer.twinkles) {
        if (Math.sin(time * 0.7 + t.seed) < 0.2) continue;
        ctx.fillStyle = t.color;
        ctx.fillRect(x + t.x, t.y, t.s, t.s);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }
  }

  function drawSearchlights() {
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.translate(W * (0.18 + i * 0.32), H * 0.8);
      ctx.rotate(Math.sin(time * 0.16 + i * 2.1) * 0.5);
      const g = ctx.createLinearGradient(0, 0, 0, -H);
      const color = i === 1 ? "255,120,190" : "110,220,255";
      g.addColorStop(0, `rgba(${color},.16)`);
      g.addColorStop(1, `rgba(${color},0)`);
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.moveTo(-5, 0);
      ctx.lineTo(-H * 0.09, -H);
      ctx.lineTo(H * 0.09, -H);
      ctx.lineTo(5, 0);
      ctx.fill();
      ctx.restore();
    }
    ctx.globalCompositeOperation = "source-over";
  }

  // An advertising airship with a ticker
  function drawBillboard() {
    const playing = live.playing.length > 0;
    const text = playing ? `NOW PLAYING   ${live.playing.join("   ///   ")}   ///   ` : "CRYSTAL CITY   ///   ";
    const w = small ? W * 0.5 : Math.min(380, W * 0.26), h = small ? 26 : 34;
    const x = (W - w) / 2 + Math.sin(time * 0.05) * W * 0.27;
    const y = 58 + Math.sin(time * 0.3) * 4;
    const cx = x + w / 2, cy = y + h / 2, rx = w * 0.66, ry = h * 1.25;
    const heading = Math.cos(time * 0.05) >= 0 ? 1 : -1; // nose points where it flies
    ctx.fillStyle = "#0c1130";
    for (const side of [-1, 1]) { // tail fins
      ctx.beginPath();
      ctx.moveTo(cx - heading * rx * 0.72, cy + side * ry * 0.4);
      ctx.lineTo(cx - heading * rx * 1.12, cy + side * ry * 1.15);
      ctx.lineTo(cx - heading * rx * 0.98, cy + side * ry * 0.1);
      ctx.fill();
    }
    const hull = ctx.createLinearGradient(0, cy - ry, 0, cy + ry);
    hull.addColorStop(0, "#2a2f63");
    hull.addColorStop(0.5, "#10143a");
    hull.addColorStop(1, "#05071a");
    ctx.fillStyle = hull;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "rgba(25,240,224,.45)"; // rim light
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, Math.PI * 1.08, Math.PI * 1.92);
    ctx.stroke();
    ctx.fillStyle = "#05071a";
    ctx.fillRect(cx - w * 0.12, cy + ry - 3, w * 0.24, 9); // gondola
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    ctx.fillStyle = "#16042a";
    ctx.fillRect(x, y, w, h);
    ctx.font = `700 ${small ? 13 : 18}px Jura, monospace`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillStyle = playing ? "#ffab3d" : "#ff5cb8";
    const span = Math.max(1, ctx.measureText(text).width);
    for (let tx = x - ((time * 45) % span); tx < x + w; tx += span) ctx.fillText(text, tx, y + h / 2);
    ctx.fillStyle = "rgba(0,0,0,.28)";
    for (let ly = y; ly < y + h; ly += 3) ctx.fillRect(x, ly, w, 1);
    ctx.restore();
    ctx.textBaseline = "alphabetic";
    ctx.strokeStyle = "#ff2fa0";
    ctx.lineWidth = 1.5;
    ctx.strokeRect(x, y, w, h);
    ctx.globalCompositeOperation = "lighter";
    ctx.globalAlpha = 0.14;
    ctx.drawImage(glows["#ff2fa0"], x - w * 0.2, y - h * 1.5, w * 1.4, h * 4);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
  }

  function moveCars(dt) {
    const wanted = carCount();
    while (cars.length < wanted) cars.push(makeCar(Math.random, false));
    for (let i = cars.length - 1; i >= 0; i--) {
      const car = cars[i];
      car.x += car.dir * car.speed * dt;
      if (car.x < -180 || car.x > W + 180) {
        if (cars.length > wanted) cars.splice(i, 1);
        else cars[i] = makeCar(Math.random, false);
      }
    }
  }

  function drawCars(from, to) {
    for (const car of cars) {
      if (car.depth < from || car.depth >= to) continue;
      const s = car.size, y = car.y + Math.sin(time * 1.5 + car.phase) * s * 0.4;
      const front = car.x + car.dir * s * 2, back = car.x - car.dir * s * 2;
      const trail = 18 + car.depth * 90;
      ctx.globalCompositeOperation = "lighter";
      const g = ctx.createLinearGradient(back, 0, back - car.dir * trail, 0);
      g.addColorStop(0, "rgba(255,48,80,.55)");
      g.addColorStop(1, "rgba(255,48,80,0)");
      ctx.fillStyle = g;
      ctx.fillRect(Math.min(back, back - car.dir * trail), y - s * 0.12, trail, Math.max(1, s * 0.25));
      ctx.globalCompositeOperation = "source-over";
      if (s > 4) {
        ctx.fillStyle = "#04060f";
        ctx.beginPath();
        ctx.moveTo(back, y + s * 0.5);
        ctx.lineTo(back, y - s * 0.3);
        ctx.lineTo(car.x - car.dir * s * 0.6, y - s * 0.9);
        ctx.lineTo(car.x + car.dir * s * 0.6, y - s * 0.8);
        ctx.lineTo(front, y);
        ctx.lineTo(front, y + s * 0.5);
        ctx.fill();
        ctx.fillStyle = car.hue;
        ctx.fillRect(car.x - s * 1.4, y + s * 0.5, s * 2.8, Math.max(1, s * 0.14));
      }
      ctx.globalCompositeOperation = "lighter";
      ctx.globalAlpha = 0.9;
      ctx.drawImage(glows["#dffcff"], front - s * 1.4, y - s * 1.4, s * 2.8, s * 2.8);
      ctx.drawImage(glows["#ff3050"], back - s, y - s, s * 2, s * 2);
      if (s > 4) {
        ctx.globalAlpha = 0.35;
        ctx.drawImage(glows[car.hue], car.x - s * 2, y, s * 4, s * 1.8);
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = "source-over";
    }
  }

  function drawRain() {
    const strength = 0.2 + 0.8 * Math.min(1, live.cpu * 1.3);
    const count = Math.round(drops.length * strength * (mode === "calm" ? 0.3 : 1));
    ctx.strokeStyle = "rgba(160,215,255,.24)";
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 0; i < count; i++) {
      const p = drops[i];
      const y = ((p.y + time * 0.95 * p.d) % 1) * (H + 40) - 20;
      const x = ((p.x + 1 - ((time * 0.04 * p.d) % 1)) % 1) * W;
      ctx.moveTo(x, y);
      ctx.lineTo(x - 2.5 * p.d, y + 24 * p.d);
    }
    ctx.stroke();
  }

  function drawFog() {
    const g = ctx.createLinearGradient(0, H * 0.72, 0, H);
    g.addColorStop(0, "rgba(40,20,70,0)");
    g.addColorStop(1, "rgba(30,14,56,.75)");
    ctx.fillStyle = g;
    ctx.fillRect(0, H * 0.72, W, H * 0.28);
  }

  function outages() {
    const now = Date.now();
    return live.down.filter((name) => downSince.has(name) && now - downSince.get(name) >= ALERT_AFTER_MS);
  }

  function drawAlert(names) {
    const pulse = 0.65 + 0.35 * Math.sin(time * 2.1); // one pulse per 3 s: no strobe
    ctx.globalAlpha = alert;
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, `rgba(190,0,24,${0.42 * pulse})`);
    g.addColorStop(0.6, `rgba(120,0,20,${0.2 * pulse})`);
    g.addColorStop(1, `rgba(190,0,24,${0.42 * pulse})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = `rgba(255,70,50,${0.2 * pulse})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    const r = 34, dx = r * Math.sqrt(3), dy = r * 1.5;
    for (let row = 0, y = 0; y < H + r; row++, y += dy) {
      for (let x = row % 2 ? dx / 2 : 0; x < W + dx; x += dx) {
        for (let k = 0; k <= 3; k++) { // three sides each: neighbours draw the rest
          const a = Math.PI / 6 + (k * Math.PI) / 3;
          ctx[k ? "lineTo" : "moveTo"](x + r * Math.cos(a), y + r * Math.sin(a));
        }
      }
    }
    ctx.stroke();
    const band = 30, top = H - band;
    ctx.fillStyle = "#0b0204";
    ctx.fillRect(0, top, W, band);
    ctx.fillStyle = "#ff8a1e";
    for (let x = -60 + ((time * 18) % 48); x < W + 60; x += 48) {
      ctx.beginPath();
      ctx.moveTo(x, top + band);
      ctx.lineTo(x + 24, top + band);
      ctx.lineTo(x + 48, top);
      ctx.lineTo(x + 24, top);
      ctx.fill();
    }
    if (names.length) {
      const text = `WARNING  ·  OFFLINE: ${names.join(", ").toUpperCase()}`;
      ctx.font = "700 15px Jura, monospace";
      ctx.textAlign = "center";
      const w = Math.min(W - 20, ctx.measureText(text).width + 40);
      ctx.fillStyle = "#0b0204";
      ctx.fillRect((W - w) / 2, top, w, band);
      ctx.fillStyle = "#ff5a3c";
      ctx.fillText(text, W / 2, top + 20, w - 16);
    }
    ctx.globalAlpha = 1;
  }

  function draw(dt) {
    time += dt;
    const names = outages();
    const target = names.length ? 1 : 0;
    alert = mode === "off" ? target : alert + Math.sign(target - alert) * Math.min(Math.abs(target - alert), dt * 0.7);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = "source-over";
    ctx.drawImage(sky, 0, 0);
    if (mode !== "calm") drawSearchlights();
    drawLayer(layers[0]);
    moveCars(dt);
    drawCars(0, 0.35);
    drawBillboard();
    drawLayer(layers[1]);
    drawCars(0.35, 0.75);
    drawLayer(near);
    drawFog();
    drawCars(0.75, 1.01);
    drawRain();
    if (alert > 0) drawAlert(names);
  }

  // --- Running ------------------------------------------------------------------------

  function destroy() {
    cancelAnimationFrame(raf);
    clearTimeout(timer);
    removeEventListener("resize", onResize);
    removeEventListener("crystal-city-mode", onMode);
    root.remove();
  }

  // On an error the page's dark background stays; nothing else depends on the scene
  function guarded(action) {
    if (!root.isConnected) return;
    try {
      action();
    } catch (error) {
      console.error("city background stopped", error);
      destroy();
    }
  }

  function frame(now) {
    raf = requestAnimationFrame(frame); // the browser pauses this in hidden tabs
    const elapsed = now - last;
    if (elapsed < FRAME_MS[mode] - 4) return;
    last = now;
    guarded(() => draw(Math.min(elapsed / 1000, 0.1) * (mode === "calm" ? 0.5 : 1)));
  }

  function start() {
    cancelAnimationFrame(raf);
    if (mode === "off") guarded(() => draw(0));
    else raf = requestAnimationFrame(frame);
  }

  function onResize() {
    clearTimeout(timer);
    timer = setTimeout(() => guarded(() => { build(); start(); }), 200);
  }

  function onMode(event) {
    mode = event.detail;
    start();
  }

  function update(data) {
    if (typeof data.dim === "boolean") veil.style.opacity = data.dim ? 0.5 : 0.12;
    if (!data.live) return;
    // null = unknown right now: keep the last known value
    for (const [key, value] of Object.entries(data.live)) if (value !== null) live[key] = value;
    for (const name of downSince.keys()) if (!live.down.includes(name)) downSince.delete(name);
    for (const name of live.down) if (!downSince.has(name)) downSince.set(name, Date.now());
    const key = JSON.stringify(live.towers);
    guarded(() => {
      if (key !== towersKey) {
        towersKey = key;
        near = containerTowers();
      }
      if (mode === "off") draw(0);
    });
  }

  addEventListener("resize", onResize);
  addEventListener("crystal-city-mode", onMode);
  guarded(() => { build(); start(); });
  // Redraw the tower names once the web font has arrived
  document.fonts?.load("700 12px Jura").then(() => guarded(() => {
    near = containerTowers();
    if (mode === "off") draw(0);
  }), () => {});
  return { version, update, destroy };
}

export default function (component) {
  const data = component.data ?? {};
  if (window[KEY] && window[KEY].version !== data.version) { // a new release was deployed
    window[KEY].destroy();
    delete window[KEY];
  }
  window[KEY] ??= createCity(data.version);
  window[KEY].update(data);
}
