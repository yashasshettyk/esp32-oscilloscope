// A small, original homage to the offline "no connection" runner game —
// not a reproduction of any third-party assets — drawn entirely in the
// scope's phosphor palette. Player-controlled: jump and duck, with a real
// game-over state you restart yourself.

const GRAVITY = 3400;        // px/s^2
const JUMP_VELOCITY = -900;  // px/s
const BASE_SPEED = 260;      // px/s at the start of a run
const MAX_SPEED = 560;
const SPEED_RAMP = 8;        // px/s gained per second survived
const DINO_X = 40;
const BODY_W = 24;
const BODY_H = 20;
const DUCK_H = 12;
const LEG_H = 8;

const HI_KEY = "oscilloscope.dinoHi";

function loadHiScore() {
  const v = Number(localStorage.getItem(HI_KEY));
  return Number.isFinite(v) && v > 0 ? v : 0;
}

export function createGameState() {
  return {
    phase: "ready", // "ready" | "running" | "over"
    groundY: 0,
    dinoY: 0,       // px above ground (0 = standing)
    vy: 0,
    jumping: false,
    ducking: false,
    squash: 0,      // -1..1, negative = landing squash, positive = takeoff stretch
    blinkMs: 0,
    nextBlinkMs: 1800 + Math.random() * 2200,
    obstacles: [],
    spawnInMs: 900,
    speed: BASE_SPEED,
    distance: 0,
    best: loadHiScore(),
    lastMilestone: 0,
    runT: 0,
    flashMs: 0,
    groundScroll: 0,
  };
}

function resetRun(state) {
  state.phase = "running";
  state.dinoY = 0;
  state.vy = 0;
  state.jumping = false;
  state.ducking = false;
  state.squash = 0;
  state.obstacles = [];
  state.spawnInMs = 900;
  state.speed = BASE_SPEED;
  state.distance = 0;
  state.lastMilestone = 0;
  state.flashMs = 0;
}

// Single entry point for every input, so the component doesn't need to know
// the state machine. Returns true if the input did something.
export function gameInput(state, action, sfx) {
  if (action === "jump") {
    if (state.phase === "ready") {
      resetRun(state);
      state.jumping = true;
      state.vy = JUMP_VELOCITY;
      state.squash = 0.6;
      sfx?.jump();
      return true;
    }
    if (state.phase === "over") {
      resetRun(state);
      return true;
    }
    if (!state.jumping) {
      state.jumping = true;
      state.ducking = false;
      state.vy = JUMP_VELOCITY;
      state.squash = 0.6;
      sfx?.jump();
      return true;
    }
    return false;
  }

  if (action === "duckStart") {
    if (state.phase !== "running") return false;
    if (state.jumping) {
      state.vy = Math.max(state.vy, 420); // fast-fall, like the original
    } else {
      state.ducking = true;
    }
    return true;
  }

  if (action === "duckEnd") {
    state.ducking = false;
    return true;
  }

  return false;
}

function spawnObstacle(state, w) {
  const stemW = 5 + Math.random() * 2;
  const height = 20 + Math.random() * 16;
  const armCount = Math.random() < 0.75 ? (Math.random() < 0.55 ? 1 : 2) : 0;
  const arms = [];
  for (let i = 0; i < armCount; i++) {
    arms.push({
      side: i === 0 ? (Math.random() < 0.5 ? -1 : 1) : 1,
      y: height * (0.3 + Math.random() * 0.3),
      reach: 4 + Math.random() * 3,
      rise: 6 + Math.random() * 6,
    });
  }
  const reach = arms.length ? Math.max(...arms.map((a) => a.reach)) : 0;
  const totalW = stemW + reach * 2 + 2;

  // Gap scales with current speed so the game stays clearable as it ramps.
  const gapMs = (620 + Math.random() * 900) * (BASE_SPEED / state.speed);
  state.obstacles.push({ x: w + totalW, w: totalW, h: height, stemW, arms });
  state.spawnInMs = gapMs;
}

export function stepGame(state, dtMs, w, h, sfx) {
  const dt = Math.min(dtMs, 48) / 1000; // clamp so a stalled tab doesn't teleport anything
  state.groundY = h - 22;

  // idle blink runs in every phase — a bit of life while waiting too
  if (state.blinkMs > 0) {
    state.blinkMs -= dtMs;
  } else {
    state.nextBlinkMs -= dtMs;
    if (state.nextBlinkMs <= 0) {
      state.blinkMs = 110;
      state.nextBlinkMs = 2200 + Math.random() * 2600;
    }
  }
  if (state.flashMs > 0) state.flashMs -= dtMs;

  if (state.phase !== "running") {
    state.runT += dt; // keeps the idle bob/legs animating on the ready screen
    return;
  }

  state.speed = Math.min(MAX_SPEED, state.speed + SPEED_RAMP * dt);
  state.groundScroll = (state.groundScroll + state.speed * dt) % 24;

  // physics
  if (state.jumping) {
    state.vy += GRAVITY * dt;
    state.dinoY += state.vy * dt;
    if (state.dinoY >= 0) {
      state.dinoY = 0;
      state.vy = 0;
      state.jumping = false;
      state.squash = -0.7;
    }
  }
  state.squash += (0 - state.squash) * Math.min(1, dt * 10);

  // obstacles
  state.spawnInMs -= dtMs;
  if (state.spawnInMs <= 0) spawnObstacle(state, w);
  for (const o of state.obstacles) o.x -= state.speed * dt;
  state.obstacles = state.obstacles.filter((o) => o.x + o.w > -5);

  // collision
  const bodyH = state.ducking ? DUCK_H : BODY_H;
  const dinoTop = state.groundY + state.dinoY - bodyH - LEG_H;
  const dinoBottom = state.groundY + state.dinoY;
  const dinoLeft = DINO_X + 2;
  const dinoRight = DINO_X + BODY_W - 2;

  for (const o of state.obstacles) {
    const oLeft = o.x + (o.w - o.stemW) / 2;
    const oRight = oLeft + o.stemW;
    const oTop = state.groundY - o.h;
    const overlapX = oLeft < dinoRight && oRight > dinoLeft;
    const overlapY = oTop < dinoBottom && state.groundY > dinoTop;
    if (overlapX && overlapY) {
      state.phase = "over";
      state.flashMs = 260;
      state.best = Math.max(state.best, Math.floor(state.distance));
      localStorage.setItem(HI_KEY, String(Math.floor(state.best)));
      sfx?.die();
      return;
    }
  }

  state.distance += state.speed * dt * 0.1;
  const milestone = Math.floor(state.distance / 100);
  if (milestone > state.lastMilestone) {
    state.lastMilestone = milestone;
    sfx?.point();
  }
  state.runT += dt * (state.jumping ? 0 : 1);
}

export function drawGame(cx, state, w, h, color) {
  cx.save();

  if (state.flashMs > 0) {
    cx.fillStyle = color;
    cx.globalAlpha = 0.12;
    cx.fillRect(0, 0, w, h);
    cx.globalAlpha = 1;
  }

  // ground line + scrolling texture ticks
  cx.strokeStyle = color;
  cx.globalAlpha = 0.5;
  cx.lineWidth = 1;
  cx.beginPath();
  cx.moveTo(0, state.groundY + 0.5);
  cx.lineTo(w, state.groundY + 0.5);
  cx.stroke();
  cx.globalAlpha = 0.28;
  cx.beginPath();
  for (let x = -state.groundScroll; x < w; x += 24) {
    cx.moveTo(x, state.groundY + 4);
    cx.lineTo(x + 9, state.groundY + 4);
  }
  cx.stroke();
  cx.globalAlpha = 1;

  // ---- the creature ----
  const baseY = state.groundY + state.dinoY;
  const bob = state.phase === "running" && !state.jumping ? Math.sin(state.runT * 9) * 1.1 : 0;
  const stretch = state.squash;
  const targetH = state.ducking ? DUCK_H : BODY_H;
  const bw = (state.ducking ? BODY_W + 8 : BODY_W) * (1 - stretch * 0.18);
  const bh = targetH * (1 + stretch * 0.22);
  const bx = DINO_X - (bw - BODY_W) / 2;
  const by = baseY - bh - LEG_H + bob;

  cx.fillStyle = color;

  // legs — wave while running, tucked while airborne
  const legW = 3.5, legGap = 4.2;
  const legStartX = bx + 3;
  for (let i = 0; i < 4; i++) {
    const phase = state.runT * 11 + i * (Math.PI / 2);
    const moving = state.phase === "running" && !state.jumping;
    const legH = state.jumping
      ? LEG_H * 0.4
      : moving
      ? LEG_H * (0.65 + 0.35 * (0.5 + 0.5 * Math.sin(phase)))
      : LEG_H * 0.8;
    cx.fillRect(legStartX + i * legGap, by + bh, legW, legH);
  }

  // stub arms
  const armY = by + bh * 0.42;
  const armH = Math.max(3, bh * 0.28);
  cx.fillRect(bx - 6, armY, 7, armH);
  cx.fillRect(bx + bw - 1, armY, 7, armH);

  // body
  cx.fillRect(bx, by, bw, bh);

  // eyes — X's when dead, a line when blinking, squares otherwise
  const eyeSize = Math.max(3, bw * 0.14);
  const eyeY = by + bh * 0.26;
  const eye1X = bx + bw * 0.28;
  const eye2X = bx + bw * 0.62;
  cx.fillStyle = "#0b0e11";
  if (state.phase === "over") {
    cx.strokeStyle = "#0b0e11";
    cx.lineWidth = 1.6;
    for (const ex of [eye1X, eye2X]) {
      cx.beginPath();
      cx.moveTo(ex, eyeY);
      cx.lineTo(ex + eyeSize, eyeY + eyeSize);
      cx.moveTo(ex + eyeSize, eyeY);
      cx.lineTo(ex, eyeY + eyeSize);
      cx.stroke();
    }
  } else if (state.blinkMs > 0) {
    cx.fillRect(eye1X, eyeY + eyeSize / 2, eyeSize, 1.4);
    cx.fillRect(eye2X, eyeY + eyeSize / 2, eyeSize, 1.4);
  } else {
    cx.fillRect(eye1X, eyeY, eyeSize, eyeSize);
    cx.fillRect(eye2X, eyeY, eyeSize, eyeSize);
  }

  // ---- cacti ----
  cx.fillStyle = color;
  cx.globalAlpha = 0.85;
  for (const o of state.obstacles) {
    const stemX = o.x + (o.w - o.stemW) / 2;
    const top = state.groundY - o.h;
    cx.fillRect(stemX, top, o.stemW, o.h);
    cx.fillRect(stemX + 1, top - 1, o.stemW - 2, 1);

    for (const a of o.arms) {
      const armTop = top + a.y;
      const elbowW = 2.4;
      if (a.side < 0) {
        cx.fillRect(stemX - a.reach, armTop, a.reach + 1, elbowW);
        cx.fillRect(stemX - a.reach, armTop - a.rise, elbowW, a.rise + elbowW);
        cx.fillRect(stemX - a.reach, armTop - a.rise, elbowW + 1, 1);
      } else {
        cx.fillRect(stemX + o.stemW - 1, armTop, a.reach + 1, elbowW);
        cx.fillRect(stemX + o.stemW + a.reach - elbowW, armTop - a.rise, elbowW, a.rise + elbowW);
        cx.fillRect(stemX + o.stemW + a.reach - elbowW - 1, armTop - a.rise, elbowW + 1, 1);
      }
    }

    cx.globalAlpha = 0.55;
    for (let sy = top + 5; sy < state.groundY - 3; sy += 6) {
      cx.fillRect(stemX - 1.5, sy, 1.5, 2);
      cx.fillRect(stemX + o.stemW, sy + 3, 1.5, 2);
    }
    cx.globalAlpha = 0.85;
  }
  cx.globalAlpha = 1;

  // ---- HUD ----
  cx.font = "9px 'IBM Plex Mono', monospace";
  cx.fillStyle = color;
  cx.globalAlpha = 0.8;
  cx.textAlign = "right";
  const score = Math.floor(state.distance).toString().padStart(5, "0");
  const best = Math.floor(state.best).toString().padStart(5, "0");
  cx.fillText(state.best > 0 ? `HI ${best}   ${score}` : score, w - 8, 15);
  cx.textAlign = "left";
  cx.globalAlpha = 1;

  // ---- centre messaging ----
  const cxMid = w / 2;
  if (state.phase === "ready") {
    cx.textAlign = "center";
    cx.globalAlpha = 0.85;
    cx.font = "600 13px 'Chakra Petch', sans-serif";
    cx.fillStyle = color;
    cx.fillText("PRESS SPACE OR TAP TO PLAY", cxMid, h / 2 - 4);
    cx.font = "9px 'IBM Plex Mono', monospace";
    cx.fillStyle = "#a8aeb6";
    cx.globalAlpha = 0.65;
    cx.fillText("↑ / SPACE jump    ↓ duck", cxMid, h / 2 + 14);
    cx.textAlign = "left";
    cx.globalAlpha = 1;
  } else if (state.phase === "over") {
    cx.textAlign = "center";
    cx.font = "600 15px 'Chakra Petch', sans-serif";
    cx.fillStyle = "#e2603f";
    cx.fillText("G A M E   O V E R", cxMid, h / 2 - 6);
    cx.font = "9px 'IBM Plex Mono', monospace";
    cx.fillStyle = "#a8aeb6";
    cx.globalAlpha = 0.7;
    cx.fillText("PRESS SPACE OR TAP TO RESTART", cxMid, h / 2 + 14);
    cx.textAlign = "left";
    cx.globalAlpha = 1;
  }

  cx.restore();
}
