const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const overlay = document.getElementById('overlay');
const gameover = document.getElementById('gameover');
const startBtn = document.getElementById('startBtn');
const restartBtn = document.getElementById('restartBtn');
const finalScoreEl = document.getElementById('finalScore');

const scoreEl = document.getElementById('score');
const healthEl = document.getElementById('health');
const energyEl = document.getElementById('energy');
const healthFill = document.getElementById('healthFill');
const energyFill = document.getElementById('energyFill');

const DPR = Math.min(window.devicePixelRatio || 1, 2);
let WIDTH = 1280;
let HEIGHT = 720;

function resize() {
  WIDTH = Math.floor(window.innerWidth);
  HEIGHT = Math.floor(window.innerHeight);
  canvas.width = Math.floor(WIDTH * DPR);
  canvas.height = Math.floor(HEIGHT * DPR);
  canvas.style.width = WIDTH + 'px';
  canvas.style.height = HEIGHT + 'px';
  ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function rand(a, b) { return Math.random() * (b - a) + a; }
function chance(p) { return Math.random() < p; }
function lerp(a, b, t) { return a + (b - a) * t; }

class Input {
  constructor() {
    this.keys = new Set();
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' '].includes(e.key)) e.preventDefault();
      this.keys.add(e.key.toLowerCase());
    });
    window.addEventListener('keyup', (e) => {
      this.keys.delete(e.key.toLowerCase());
    });
  }
  get dirX() {
    return (this.keys.has('arrowright') || this.keys.has('d') ? 1 : 0) - (this.keys.has('arrowleft') || this.keys.has('a') ? 1 : 0);
  }
  get dirY() {
    return (this.keys.has('arrowdown') || this.keys.has('s') ? 1 : 0) - (this.keys.has('arrowup') || this.keys.has('w') ? 1 : 0);
  }
  get firing() {
    return this.keys.has(' ') || this.keys.has('k') || this.keys.has('z');
  }
  get restart() { return this.keys.has('r'); }
}

const input = new Input();

class Entity {
  constructor(x, y) {
    this.x = x; this.y = y;
    this.vx = 0; this.vy = 0;
    this.radius = 18;
    this.dead = false;
  }
  get pos() { return { x: this.x, y: this.y }; }
}

class Player extends Entity {
  constructor(x, y) {
    super(x, y);
    this.speed = 300;
    this.color = '#fbbf24';
    this.health = 100;
    this.maxHealth = 100;
    this.energy = 100;
    this.maxEnergy = 100;
    this.energyRegen = 18;
    this.beamCostPerSec = 40;
    this.beamWidth = 16;
    this.facing = 1; // 1 right, -1 left
    this.invulnTimer = 0;
  }
  update(dt) {
    const dx = input.dirX;
    const dy = input.dirY;
    const len = Math.hypot(dx, dy) || 1;
    this.vx = (dx / len) * this.speed;
    this.vy = (dy / len) * this.speed;
    this.x = clamp(this.x + this.vx * dt, 24, WIDTH - 24);
    this.y = clamp(this.y + this.vy * dt, 24, HEIGHT - 24);
    if (dx !== 0) this.facing = dx > 0 ? 1 : -1;

    this.energy = clamp(this.energy + this.energyRegen * dt, 0, this.maxEnergy);
    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
  }
  takeDamage(amount) {
    if (this.invulnTimer > 0) return;
    this.health = clamp(this.health - amount, 0, this.maxHealth);
    this.invulnTimer = 0.6;
  }
  fullRecharge() {
    this.energy = this.maxEnergy;
  }
  canFire(dt) {
    if (!input.firing) return false;
    return this.energy > this.beamCostPerSec * dt * 0.5;
  }
  consumeEnergy(dt) {
    this.energy = clamp(this.energy - this.beamCostPerSec * dt, 0, this.maxEnergy);
  }
  draw(ctx) {
    const bodyW = 24, bodyH = 30;
    ctx.save();
    ctx.translate(this.x, this.y);

    ctx.shadowColor = '#0008';
    ctx.shadowBlur = 12;
    ctx.fillStyle = '#0d0f1a55';
    ctx.beginPath();
    ctx.ellipse(0, 24, 14, 6, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.shadowBlur = 0;

    ctx.fillStyle = '#fde68a';
    ctx.beginPath();
    ctx.ellipse(0, -bodyH/2, 16, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#ef4444';
    roundRect(ctx, -bodyW/2, -bodyH/2, bodyW, bodyH, 6);
    ctx.fill();

    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(-4, -18, 2, 0, Math.PI*2);
    ctx.arc(6, -18, 2, 0, Math.PI*2);
    ctx.fill();

    ctx.fillStyle = '#f59e0b';
    ctx.fillRect(-8, -2, 16, 8);

    ctx.restore();
  }
}

class Monster extends Entity {
  constructor(x, y) {
    super(x, y);
    this.radius = 18;
    this.speed = rand(60, 110);
    this.health = 40;
    this.maxHealth = 40;
    this.color = '#60a5fa';
  }
  update(dt, player) {
    const dx = player.x - this.x;
    const dy = player.y - this.y;
    const d = Math.hypot(dx, dy) || 1;
    const ux = dx / d; const uy = dy / d;
    const sway = Math.sin(performance.now() / 300 + this.x * 0.01) * 0.5;
    this.vx = (ux + sway * 0.25) * this.speed;
    this.vy = (uy + sway * 0.25) * this.speed;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
  }
  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);

    ctx.fillStyle = '#0d0f1a55';
    ctx.beginPath(); ctx.ellipse(0, 18, 12, 5, 0, 0, Math.PI*2); ctx.fill();

    const r = 18;
    const grd = ctx.createRadialGradient(-6, -6, 4, 0, 0, r);
    grd.addColorStop(0, '#93c5fd');
    grd.addColorStop(1, '#1e3a8a');
    ctx.fillStyle = grd;
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI*2); ctx.fill();

    ctx.fillStyle = '#111827';
    ctx.beginPath();
    ctx.arc(-5, -4, 2, 0, Math.PI*2);
    ctx.arc(6, -4, 2, 0, Math.PI*2);
    ctx.fill();

    ctx.restore();
  }
}

class Candy extends Entity {
  constructor(x, y) {
    super(x, y);
    this.radius = 12;
    this.spin = rand(-2, 2);
    this.hue = Math.floor(rand(0, 360));
  }
  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    ctx.rotate(((performance.now()/1000)*this.spin) % (Math.PI*2));

    ctx.fillStyle = `hsl(${this.hue} 90% 60%)`;
    roundRect(ctx, -10, -6, 20, 12, 6);
    ctx.fill();

    ctx.strokeStyle = '#ffffffaa';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(10, -6); ctx.lineTo(16, -10); ctx.moveTo(10, 6); ctx.lineTo(16, 10);
    ctx.moveTo(-10, -6); ctx.lineTo(-16, -10); ctx.moveTo(-10, 6); ctx.lineTo(-16, 10);
    ctx.stroke();

    ctx.restore();
  }
}

class Nanako extends Entity {
  constructor(x, y) {
    super(x, y);
    this.radius = 20;
    this.t = 0;
  }
  update(dt) {
    this.t += dt;
  }
  draw(ctx) {
    ctx.save();
    ctx.translate(this.x, this.y);
    const bob = Math.sin(this.t * 2) * 3;

    ctx.fillStyle = '#0d0f1a55';
    ctx.beginPath(); ctx.ellipse(0, 26, 14, 6, 0, 0, Math.PI*2); ctx.fill();

    ctx.translate(0, bob);

    ctx.fillStyle = '#fde68a';
    ctx.beginPath(); ctx.ellipse(0, -16, 14, 12, 0, 0, Math.PI*2); ctx.fill();

    ctx.fillStyle = '#60a5fa';
    roundRect(ctx, -18, -16, 36, 40, 10); ctx.fill();

    ctx.fillStyle = '#111827';
    ctx.beginPath(); ctx.arc(-4, -20, 2, 0, Math.PI*2); ctx.arc(5, -20, 2, 0, Math.PI*2); ctx.fill();

    ctx.fillStyle = '#f472b6';
    ctx.fillRect(-10, 4, 20, 8);

    ctx.restore();
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

const state = {
  running: false,
  time: 0,
  player: null,
  monsters: [],
  candies: [],
  nanako: null,
  score: 0,
  spawnTimers: { monster: 0, candy: 0, nanako: 6 },
};

function resetGame() {
  state.running = true;
  state.time = 0;
  state.player = new Player(WIDTH/2, HEIGHT/2);
  state.monsters = [];
  state.candies = [];
  state.nanako = null;
  state.score = 0;
  state.spawnTimers = { monster: 0, candy: 0, nanako: 6 };
}

let lastTime = performance.now();
function loop(now) {
  const dt = Math.min(0.033, (now - lastTime) / 1000);
  lastTime = now;

  if (state.running) update(dt);
  render();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

function update(dt) {
  state.time += dt;
  const p = state.player;
  p.update(dt);

  state.spawnTimers.monster -= dt;
  state.spawnTimers.candy -= dt;
  state.spawnTimers.nanako -= dt;

  if (state.spawnTimers.monster <= 0) {
    spawnMonster();
    const next = clamp(2 - Math.min(state.time/60, 1.5), 0.6, 2);
    state.spawnTimers.monster = next;
  }
  if (state.spawnTimers.candy <= 0) {
    spawnCandy();
    state.spawnTimers.candy = rand(0.8, 1.6);
  }
  if (state.spawnTimers.nanako <= 0 && !state.nanako) {
    state.nanako = new Nanako(rand(80, WIDTH-80), rand(80, HEIGHT-80));
  }

  for (const m of state.monsters) m.update(dt, p);
  for (const c of state.candies) {}
  if (state.nanako) state.nanako.update(dt);

  handleCollisions(dt);

  if (p.health <= 0) endGame();
}

function spawnMonster() {
  const edge = Math.floor(rand(0, 4));
  let x = 0, y = 0;
  if (edge === 0) { x = -20; y = rand(0, HEIGHT); }
  if (edge === 1) { x = WIDTH + 20; y = rand(0, HEIGHT); }
  if (edge === 2) { x = rand(0, WIDTH); y = -20; }
  if (edge === 3) { x = rand(0, WIDTH); y = HEIGHT + 20; }
  state.monsters.push(new Monster(x, y));
}

function spawnCandy() {
  const c = new Candy(rand(40, WIDTH - 40), rand(40, HEIGHT - 40));
  state.candies.push(c);
}

function endGame() {
  state.running = false;
  finalScoreEl.textContent = `You collected ${state.score} candy!`;
  gameover.classList.remove('hidden');
}

function handleCollisions(dt) {
  const p = state.player;

  for (let i = state.candies.length - 1; i >= 0; i--) {
    const c = state.candies[i];
    if (Math.hypot(c.x - p.x, c.y - p.y) < p.radius + c.radius) {
      state.candies.splice(i, 1);
      state.score += 1;
    }
  }

  for (let i = state.monsters.length - 1; i >= 0; i--) {
    const m = state.monsters[i];
    if (Math.hypot(m.x - p.x, m.y - p.y) < p.radius + m.radius) {
      p.takeDamage(20 * dt);
    }
  }

  if (p.canFire(dt)) {
    p.consumeEnergy(dt);
    const beam = computeBeam(p);
    for (let i = state.monsters.length - 1; i >= 0; i--) {
      const m = state.monsters[i];
      if (circleIntersectsRect(m.x, m.y, m.radius, beam.x, beam.y, beam.w, beam.h)) {
        m.health -= 80 * dt;
        if (m.health <= 0) state.monsters.splice(i, 1);
      }
    }
  }

  if (state.nanako && Math.hypot(state.nanako.x - p.x, state.nanako.y - p.y) < p.radius + state.nanako.radius) {
    p.fullRecharge();
    state.nanako = null;
    state.spawnTimers.nanako = rand(12, 20);
  }
}

function computeBeam(player) {
  const dir = player.facing;
  const length = 220;
  const x = player.x + (dir > 0 ? 16 : -16);
  const y = player.y - 4;
  const w = length * dir;
  const h = player.beamWidth;
  return { x: dir > 0 ? x : x + w, y: y - h/2, w: Math.abs(w), h };
}

function circleIntersectsRect(cx, cy, cr, rx, ry, rw, rh) {
  const nx = clamp(cx, rx, rx + rw);
  const ny = clamp(cy, ry, ry + rh);
  const dx = cx - nx; const dy = cy - ny;
  return dx*dx + dy*dy <= cr*cr;
}

function render() {
  ctx.clearRect(0, 0, WIDTH, HEIGHT);

  renderBackground();

  for (const c of state.candies) c.draw(ctx);
  for (const m of state.monsters) m.draw(ctx);
  if (state.nanako) state.nanako.draw(ctx);
  state.player.draw(ctx);

  if (state.running && state.player.canFire(1/60)) drawBeam(state.player);

  scoreEl.textContent = `Candy: ${state.score}`;
  healthEl.textContent = `Health: ${Math.round(state.player.health)}`;
  energyEl.textContent = `Energy: ${Math.round(state.player.energy)}`;
  healthFill.style.width = `${(state.player.health / state.player.maxHealth) * 100}%`;
  energyFill.style.width = `${(state.player.energy / state.player.maxEnergy) * 100}%`;
}

function renderBackground() {
  const t = performance.now() / 1000;
  const gridSize = 64;
  ctx.save();
  ctx.globalAlpha = 0.8;
  ctx.strokeStyle = '#0b1730';
  ctx.lineWidth = 1;
  for (let x = 0; x < WIDTH; x += gridSize) {
    ctx.beginPath();
    ctx.moveTo(x + (Math.sin(t + x*0.01) * 2), 0);
    ctx.lineTo(x + (Math.sin(t + x*0.01) * 2), HEIGHT);
    ctx.stroke();
  }
  for (let y = 0; y < HEIGHT; y += gridSize) {
    ctx.beginPath();
    ctx.moveTo(0, y + (Math.cos(t + y*0.01) * 2));
    ctx.lineTo(WIDTH, y + (Math.cos(t + y*0.01) * 2));
    ctx.stroke();
  }

  const stars = 40;
  ctx.globalAlpha = 0.5;
  for (let i = 0; i < stars; i++) {
    const x = (i * 137) % WIDTH;
    const y = (i * 251) % HEIGHT;
    ctx.fillStyle = i % 7 === 0 ? '#f59e0b' : '#93c5fd';
    ctx.fillRect((x + (i%3)*3) % WIDTH, (y + (i%5)*5) % HEIGHT, 2, 2);
  }
  ctx.restore();
}

function drawBeam(player) {
  const beam = computeBeam(player);
  const t = performance.now() / 1000;

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';

  const grad = ctx.createLinearGradient(beam.x, beam.y, beam.x + beam.w, beam.y);
  grad.addColorStop(0.0, 'rgba(255, 241, 118, 0.0)');
  grad.addColorStop(0.2, 'rgba(255, 241, 118, 0.6)');
  grad.addColorStop(0.6, 'rgba(245, 158, 11, 0.9)');
  grad.addColorStop(1.0, 'rgba(245, 158, 11, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(beam.x, beam.y, beam.w, beam.h);

  ctx.globalAlpha = 0.7;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
  for (let i = 0; i < 3; i++) {
    const jitterY = Math.sin(t * 20 + i) * 2;
    ctx.fillRect(beam.x, beam.y + jitterY, beam.w, 2);
  }

  ctx.restore();
}

startBtn.addEventListener('click', () => {
  overlay.classList.add('hidden');
  resetGame();
});

restartBtn.addEventListener('click', () => {
  gameover.classList.add('hidden');
  resetGame();
});

window.addEventListener('keydown', (e) => {
  if (!state.running && e.key.toLowerCase() === 'r') {
    gameover.classList.add('hidden');
    overlay.classList.add('hidden');
    resetGame();
  }
});

// Start with overlay visible
overlay.classList.remove('hidden');