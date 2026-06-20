/**
 * FLAPPY NEON - Core Game Script
 * Features high-performance HTML5 canvas rendering, state machine, dynamic synth audio,
 * retro physics, and custom particle explosion effects.
 */

// --- Audio Synthesizer Class ---
class SoundController {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  init() {
    if (this.ctx) return;
    try {
      this.ctx = new (window.AudioContext || window.webkitAudioContext)();
    } catch (e) {
      console.warn("Web Audio API is not supported in this browser.");
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    return this.muted;
  }

  playJump() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    // Resume context if suspended (browser security policy)
    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'triangle';
    osc.frequency.setValueAtTime(160, now);
    // Exponential sweep up for retro jump sound
    osc.frequency.exponentialRampToValueAtTime(700, now + 0.12);

    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.14);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + 0.15);
  }

  playScore() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    const now = this.ctx.currentTime;
    
    // Note 1: C5
    const osc1 = this.ctx.createOscillator();
    const gain1 = this.ctx.createGain();
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(523.25, now);
    gain1.gain.setValueAtTime(0.08, now);
    gain1.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc1.connect(gain1);
    gain1.connect(this.ctx.destination);
    osc1.start(now);
    osc1.stop(now + 0.08);

    // Note 2: E5 (plays slightly delayed)
    const osc2 = this.ctx.createOscillator();
    const gain2 = this.ctx.createGain();
    osc2.type = 'sine';
    osc2.frequency.setValueAtTime(659.25, now + 0.08);
    gain2.gain.setValueAtTime(0.08, now + 0.08);
    gain2.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
    osc2.connect(gain2);
    gain2.connect(this.ctx.destination);
    osc2.start(now + 0.08);
    osc2.stop(now + 0.22);
  }

  playHit() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(350, now);
    // Quick downsweep for collision impact
    osc.frequency.linearRampToValueAtTime(30, now + 0.25);

    gain.gain.setValueAtTime(0.25, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.25);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + 0.25);
  }

  playGameOver() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    const now = this.ctx.currentTime;
    // Descending arpeggio notes (A4, G4, F4, E4)
    const freqs = [440.00, 392.00, 349.23, 329.63];
    const duration = 0.16;

    freqs.forEach((freq, index) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();

      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, now + index * 0.14);

      gain.gain.setValueAtTime(0.08, now + index * 0.14);
      gain.gain.exponentialRampToValueAtTime(0.001, now + index * 0.14 + duration);

      osc.connect(gain);
      gain.connect(this.ctx.destination);

      osc.start(now + index * 0.14);
      osc.stop(now + index * 0.14 + duration);
    });
  }

  playOverdrive() {
    if (this.muted) return;
    this.init();
    if (!this.ctx) return;

    if (this.ctx.state === 'suspended') {
      this.ctx.resume();
    }

    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();

    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(300, now);
    osc.frequency.exponentialRampToValueAtTime(1200, now + 0.4);

    gain.gain.setValueAtTime(0.01, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.1);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.45);

    osc.connect(gain);
    gain.connect(this.ctx.destination);

    osc.start(now);
    osc.stop(now + 0.45);
  }
}

// --- Initialize DOM and Main Game Variables ---
const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Game Screens
const startScreen = document.getElementById('start-screen');
const gameOverScreen = document.getElementById('game-over-screen');
const hud = document.getElementById('hud');

// UI Elements
const scoreVal = document.getElementById('scoreVal');
const bestVal = document.getElementById('bestVal');
const finalScoreVal = document.getElementById('finalScoreVal');
const highScoreVal = document.getElementById('highScoreVal');
const newRecordTag = document.getElementById('new-record-tag');
const startBtn = document.getElementById('start-btn');
const restartBtn = document.getElementById('restart-btn');
const muteBtn = document.getElementById('mute-btn');
const shipOpts = document.querySelectorAll('.ship-opt');

// Game Settings & Scaling
const gameWidth = 400;
const gameHeight = 600;
const groundHeight = 40;
const groundY = gameHeight - groundHeight;

// Setup Sound
const sound = new SoundController();

// Game State Enum
const STATES = {
  START: 'START',
  PLAYING: 'PLAYING',
  GAMEOVER: 'GAMEOVER'
};
let gameState = STATES.START;

// Core Entities
let bird = {
  x: 100,
  y: 280,
  radius: 12,
  velocity: 0,
  gravity: 0.38,
  jumpStrength: -7.0,
  maxFallSpeed: 9.5,
  angle: 0,
  type: 'gold', // chosen ship core type
  color: '#ffd700',
  glowColor: 'rgba(255, 215, 0, 0.4)'
};

const SHIP_THEMES = {
  gold: { color: '#ffd700', glow: 'rgba(255, 215, 0, 0.45)' },
  cyan: { color: '#00f2fe', glow: 'rgba(0, 242, 254, 0.45)' },
  pink: { color: '#ff007f', glow: 'rgba(255, 0, 127, 0.45)' }
};

let pipes = [];
let particles = [];
let score = 0;
let highScore = parseInt(localStorage.getItem('flappy_neon_best')) || 0;
let frameCount = 0;
let pipeSpawnTimer = 0;

// Dynamic difficulty scaling based on score
function getGameConfig(currentScore) {
  let speed = 2.3;
  let gap = 145;
  let spawnInterval = 100;

  if (currentScore >= 15) {
    // Scales difficulty up from score 15 to 30
    const difficultyFactor = Math.min(1.0, (currentScore - 15) / 15);
    speed = 2.5 + 1.0 * difficultyFactor; // goes from 2.5 to 3.5
    gap = 135 - 20 * difficultyFactor; // goes from 135 down to 115
    
    // Calculate spawn interval to keep horizontal distance between pipes balanced
    const targetLeftToLeft = 212 - 12 * difficultyFactor; // goes from 212 to 200
    spawnInterval = Math.round(targetLeftToLeft / speed);
  }
  
  return { speed, gap, spawnInterval };
}

// Parallax Background Assets
let stars = [];
let bgBuildings = [];
let fgBuildings = [];

// Delta Time & Loop Management
let lastTime = 0;

// Initialize Background Details
function initBackground() {
  stars = [];
  bgBuildings = [];
  fgBuildings = [];

  // Generate 45 stars
  for (let i = 0; i < 45; i++) {
    stars.push({
      x: Math.random() * gameWidth,
      y: Math.random() * (gameHeight - 150),
      size: Math.random() * 2 + 0.5,
      speed: Math.random() * 0.15 + 0.05,
      brightness: Math.random() * 0.5 + 0.5
    });
  }

  // Generate background skyline structures
  const bgCount = 9;
  for (let i = 0; i < bgCount; i++) {
    const w = 50 + Math.random() * 30;
    bgBuildings.push({
      x: i * 55,
      width: w,
      height: 120 + Math.random() * 110,
      baseHeight: 120 + Math.random() * 110,
      color: '#131520',
      outline: '#1e2238'
    });
  }

  // Generate foreground skyline structures (nearer)
  const fgCount = 7;
  for (let i = 0; i < fgCount; i++) {
    const w = 60 + Math.random() * 40;
    fgBuildings.push({
      x: i * 75,
      width: w,
      height: 60 + Math.random() * 60,
      baseHeight: 60 + Math.random() * 60,
      color: '#1a1c2d',
      outline: '#ff007f' // Foreground building tops will flash pink/cyan neon lines
    });
  }
}

// Spawns columns/pipes
function spawnPipe() {
  const minHeight = 60;
  const maxHeight = 300;
  
  const config = getGameConfig(score);
  const gap = config.gap;

  const topHeight = Math.random() * (maxHeight - minHeight) + minHeight;
  const bottomHeight = gameHeight - groundHeight - topHeight - gap;

  // Pick glowing outline color alternately
  const pipeColor = (pipes.length % 2 === 0) ? '#00f2fe' : '#ff007f';

  pipes.push({
    x: gameWidth,
    topHeight: topHeight,
    bottomHeight: bottomHeight,
    width: 62,
    passed: false,
    color: pipeColor,
    glow: pipeColor === '#00f2fe' ? 'rgba(0, 242, 254, 0.35)' : 'rgba(255, 0, 127, 0.35)'
  });
}

// Particle System helpers
function createTrailParticle() {
  particles.push({
    x: bird.x - bird.radius + 2,
    y: bird.y + (Math.random() * 8 - 4),
    vx: -1.8 - Math.random() * 1.5,
    vy: Math.random() * 0.8 - 0.4,
    size: Math.random() * 3 + 1,
    color: bird.color,
    opacity: 1,
    decay: 0.035
  });
}

function createCrashExplosion() {
  const count = 30;
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = Math.random() * 5 + 2;
    particles.push({
      x: bird.x,
      y: bird.y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed,
      size: Math.random() * 4 + 1.5,
      color: Math.random() > 0.5 ? '#00f2fe' : '#ff007f',
      opacity: 1,
      decay: 0.018
    });
  }
}

// Trigger Jump Action
function birdJump() {
  if (gameState === STATES.PLAYING) {
    bird.velocity = bird.jumpStrength;
    sound.playJump();
    
    // Spawn extra jump spark particles
    for (let i = 0; i < 4; i++) {
      particles.push({
        x: bird.x - 5,
        y: bird.y,
        vx: -2 - Math.random() * 2,
        vy: (Math.random() - 0.5) * 3,
        size: Math.random() * 3 + 2,
        color: '#ffffff',
        opacity: 0.9,
        decay: 0.05
      });
    }
  }
}

// Collision Resolution helper (Circle vs Rectangle)
function checkCircleRectCollision(cx, cy, r, rx, ry, rw, rh) {
  const closestX = Math.max(rx, Math.min(cx, rx + rw));
  const closestY = Math.max(ry, Math.min(cy, ry + rh));

  const distanceX = cx - closestX;
  const distanceY = cy - closestY;

  const distSq = (distanceX * distanceX) + (distanceY * distanceY);
  return distSq < (r * r);
}

// --- Main Game Loops ---

function resetGame() {
  bird.y = 280;
  bird.velocity = 0;
  bird.angle = 0;
  
  pipes = [];
  particles = [];
  score = 0;
  frameCount = 0;
  pipeSpawnTimer = 0;
  scoreVal.textContent = '0';
  
  initBackground();
  spawnPipe();
}

function update(dt) {
  frameCount++;

  const config = getGameConfig(score);
  const speedMultiplier = config.speed / 2.3;

  // 1. Update Parallax Background
  // Starfield scrolling
  stars.forEach(s => {
    s.x -= s.speed * speedMultiplier * dt;
    if (s.x < 0) s.x = gameWidth;
  });

  // Skyline parallax scrolling
  bgBuildings.forEach(b => {
    b.x -= 0.15 * speedMultiplier * dt;
    if (b.x + b.width < 0) {
      const maxX = Math.max(...bgBuildings.map(other => other.x));
      b.x = maxX + 52;
      b.height = b.baseHeight + (Math.random() * 40 - 20);
    }
  });

  fgBuildings.forEach(b => {
    b.x -= 0.45 * speedMultiplier * dt;
    if (b.x + b.width < 0) {
      const maxX = Math.max(...fgBuildings.map(other => other.x));
      b.x = maxX + 70;
      b.height = b.baseHeight + (Math.random() * 30 - 15);
    }
  });

  if (gameState === STATES.PLAYING) {
    // 2. Physics logic for active bird
    bird.velocity += bird.gravity * dt;
    if (bird.velocity > bird.maxFallSpeed) {
      bird.velocity = bird.maxFallSpeed;
    }
    bird.y += bird.velocity * dt;

    // Angle calculation based on vertical velocity
    if (bird.velocity < 0) {
      bird.angle = -0.3; // Tilted slightly upwards when jumping
    } else {
      bird.angle = Math.min(Math.PI / 3, bird.velocity * 0.08); // Dive down as speed increases
    }

    // Spawn trail particles behind bird
    if (frameCount % 2 === 0) {
      createTrailParticle();
    }

    // 3. Update & Spawn Obstacles (Pipes)
    pipeSpawnTimer += dt;
    if (pipeSpawnTimer >= config.spawnInterval) {
      spawnPipe();
      pipeSpawnTimer = 0;
    }

    for (let i = pipes.length - 1; i >= 0; i--) {
      const p = pipes[i];
      p.x -= config.speed * dt;

      // Check Score pass
      if (!p.passed && p.x + p.width < bird.x) {
        p.passed = true;
        score++;
        scoreVal.textContent = score;
        if (score === 15) {
          triggerOverdrive();
        } else {
          sound.playScore();
        }
      }

      // Check Collisions
      // Top pipe box
      const collideTop = checkCircleRectCollision(bird.x, bird.y, bird.radius, p.x, 0, p.width, p.topHeight);
      // Bottom pipe box
      const collideBottom = checkCircleRectCollision(
        bird.x, bird.y, bird.radius, 
        p.x, gameHeight - groundHeight - p.bottomHeight, 
        p.width, p.bottomHeight
      );

      if (collideTop || collideBottom) {
        triggerGameOver();
      }

      // Clean up offscreen pipes
      if (p.x + p.width < 0) {
        pipes.splice(i, 1);
      }
    }

    // 4. Ground/Ceiling check
    if (bird.y + bird.radius >= groundY) {
      bird.y = groundY - bird.radius;
      triggerGameOver();
    } else if (bird.y - bird.radius <= 0) {
      bird.y = bird.radius;
      bird.velocity = 1.0; // Bounce downward off ceiling slightly
      triggerGameOver();
    }
  }

  // 5. Update Particles (always active to fade remaining explosions)
  for (let i = particles.length - 1; i >= 0; i--) {
    const pt = particles[i];
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.opacity -= pt.decay * dt;
    if (pt.opacity <= 0) {
      particles.splice(i, 1);
    }
  }
}

function triggerGameOver() {
  gameState = STATES.GAMEOVER;
  sound.playHit();
  sound.playGameOver();
  createCrashExplosion();

  // Handle Score and Leaderboard check
  finalScoreVal.textContent = score;
  let isNewRecord = false;
  if (score > highScore) {
    highScore = score;
    localStorage.setItem('flappy_neon_best', highScore);
    isNewRecord = true;
  }
  highScoreVal.textContent = highScore;
  bestVal.textContent = highScore;

  if (isNewRecord) {
    newRecordTag.classList.remove('hidden');
  } else {
    newRecordTag.classList.add('hidden');
  }

  // Fade screens
  hud.classList.add('hidden');
  
  setTimeout(() => {
    gameOverScreen.classList.remove('hidden');
    gameOverScreen.classList.add('active');
  }, 400);
}

function triggerOverdrive() {
  sound.playOverdrive();
  const banner = document.getElementById('notification-banner');
  if (banner) {
    banner.classList.remove('hidden');
    banner.classList.add('active');
    setTimeout(() => {
      banner.classList.remove('active');
      setTimeout(() => banner.classList.add('hidden'), 400);
    }, 2000);
  }
}

// --- Canvas Drawing Routines ---

function draw() {
  // Clear canvas with a solid retro background
  ctx.fillStyle = '#07080d';
  ctx.fillRect(0, 0, gameWidth, gameHeight);

  // 1. Draw Starfield
  stars.forEach(s => {
    ctx.fillStyle = `rgba(255, 255, 255, ${s.brightness})`;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
    ctx.fill();
  });

  // 2. Draw Skyline Parallax Layer 1 (Dark Distant Buildings)
  bgBuildings.forEach(b => {
    ctx.fillStyle = b.color;
    ctx.fillRect(b.x, gameHeight - groundHeight - b.height, b.width, b.height);
    // Draw simple window grid details
    ctx.fillStyle = 'rgba(255, 255, 255, 0.03)';
    const winCols = 3;
    const winRows = Math.floor(b.height / 18);
    for (let c = 0; c < winCols; c++) {
      for (let r = 0; r < winRows; r++) {
        ctx.fillRect(b.x + 8 + c * 10, gameHeight - groundHeight - b.height + 10 + r * 14, 4, 6);
      }
    }
  });

  // 3. Draw Skyline Parallax Layer 2 (Closer Cyber-Buildings)
  fgBuildings.forEach(b => {
    ctx.fillStyle = b.color;
    ctx.fillRect(b.x, gameHeight - groundHeight - b.height, b.width, b.height);

    // Glowing Neon roof lining
    ctx.strokeStyle = b.outline;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(b.x, gameHeight - groundHeight - b.height);
    ctx.lineTo(b.x + b.width, gameHeight - groundHeight - b.height);
    ctx.stroke();

    // Glowing Windows
    ctx.fillStyle = 'rgba(0, 242, 254, 0.08)';
    const winCols = 2;
    const winRows = Math.floor(b.height / 22);
    for (let c = 0; c < winCols; c++) {
      for (let r = 0; r < winRows; r++) {
        ctx.fillRect(b.x + 10 + c * 18, gameHeight - groundHeight - b.height + 12 + r * 16, 6, 8);
      }
    }
  });

  // 4. Draw Neon Obstacles (Pipes)
  pipes.forEach(p => {
    ctx.save();
    
    // Setup Neon glow styles
    ctx.shadowColor = p.color;
    ctx.shadowBlur = 10;
    ctx.strokeStyle = p.color;
    ctx.lineWidth = 3;
    
    // Top Pipe
    const topY = 0;
    ctx.fillStyle = '#0f111c';
    ctx.fillRect(p.x, topY, p.width, p.topHeight);
    ctx.strokeRect(p.x, topY, p.width, p.topHeight);
    
    // Draw pipe lip/head top
    ctx.fillRect(p.x - 3, p.topHeight - 20, p.width + 6, 20);
    ctx.strokeRect(p.x - 3, p.topHeight - 20, p.width + 6, 20);
    
    // Bottom Pipe
    const bottomY = gameHeight - groundHeight - p.bottomHeight;
    ctx.fillRect(p.x, bottomY, p.width, p.bottomHeight);
    ctx.strokeRect(p.x, bottomY, p.width, p.bottomHeight);
    
    // Draw pipe lip/head bottom
    ctx.fillRect(p.x - 3, bottomY, p.width + 6, 20);
    ctx.strokeRect(p.x - 3, bottomY, p.width + 6, 20);

    // Subtle gloss highlights on vertical pipes
    ctx.shadowBlur = 0; // Disable blur for inner highlight
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(p.x + 8, topY);
    ctx.lineTo(p.x + 8, p.topHeight - 22);
    ctx.moveTo(p.x + 8, bottomY + 22);
    ctx.lineTo(p.x + 8, gameHeight - groundHeight);
    ctx.stroke();

    ctx.restore();
  });

  // 5. Draw Particles
  particles.forEach(pt => {
    ctx.save();
    ctx.globalAlpha = pt.opacity;
    ctx.shadowColor = pt.color;
    ctx.shadowBlur = 8;
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  });

  // 6. Draw Player Core (Bird)
  ctx.save();
  ctx.translate(bird.x, bird.y);
  ctx.rotate(bird.angle);

  // Set neon glow
  ctx.shadowColor = bird.color;
  ctx.shadowBlur = 15;
  ctx.fillStyle = bird.color;
  
  if (bird.type === 'gold') {
    // Aero-G: Golden aerodynamic orb with wings
    ctx.beginPath();
    ctx.arc(0, 0, bird.radius, 0, Math.PI * 2);
    ctx.fill();
    
    // Core detail
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(3, -2, 3, 0, Math.PI * 2);
    ctx.fill();

    // Golden wings flapping
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    const flap = Math.sin(frameCount * 0.25) * 6;
    ctx.moveTo(-6, 0);
    ctx.lineTo(-15, -6 + flap);
    ctx.lineTo(-4, -1);
    ctx.stroke();
    
  } else if (bird.type === 'cyan') {
    // Cypher: Cyan core sphere with orbit neon ring
    ctx.beginPath();
    ctx.arc(0, 0, bird.radius - 2, 0, Math.PI * 2);
    ctx.fill();

    // Orbit Ring
    ctx.shadowBlur = 10;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.save();
    ctx.rotate(frameCount * 0.08);
    ctx.beginPath();
    ctx.ellipse(0, 0, bird.radius + 5, 4, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    
  } else if (bird.type === 'pink') {
    // Vixen: Pink triangular fighter jet core
    ctx.beginPath();
    ctx.moveTo(bird.radius + 2, 0);
    ctx.lineTo(-bird.radius, -bird.radius + 2);
    ctx.lineTo(-bird.radius + 3, 0);
    ctx.lineTo(-bird.radius, bird.radius - 2);
    ctx.closePath();
    ctx.fill();

    // Internal power glow dot
    ctx.shadowBlur = 0;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(-2, 0, 2.5, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();

  // 7. Draw Neon Floor / Grid
  ctx.save();
  ctx.fillStyle = '#090a12';
  ctx.fillRect(0, groundY, gameWidth, groundHeight);

  // Border glowing line top of floor
  ctx.shadowColor = '#00f2fe';
  ctx.shadowBlur = 8;
  ctx.strokeStyle = '#00f2fe';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, groundY);
  ctx.lineTo(gameWidth, groundY);
  ctx.stroke();

  // Floor grid patterns scrolling
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(0, 242, 254, 0.15)';
  ctx.lineWidth = 1;
  const gridSpacing = 20;
  const config = getGameConfig(score);
  const speedMultiplier = config.speed / 2.3;
  const offset = (frameCount * 1.5 * speedMultiplier) % gridSpacing; // Grid scrolls to the left
  
  // Vertical perspective lines
  for (let x = -40; x < gameWidth + 40; x += gridSpacing) {
    ctx.beginPath();
    // Perspective shift: widen out at the bottom
    ctx.moveTo(x - offset, groundY);
    ctx.lineTo(x - offset * 1.5 - 20, gameHeight);
    ctx.stroke();
  }

  // Horizontal lines
  for (let y = groundY; y < gameHeight; y += 10) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(gameWidth, y);
    ctx.stroke();
  }
  ctx.restore();
}

// --- Animation Loop ---
function gameLoop(time) {
  if (!lastTime) lastTime = time;
  
  // Calculate delta time (dt is ~1.0 at 60fps)
  let dt = (time - lastTime) / 16.666;
  if (dt > 4) dt = 4; // cap scale factor to prevent clipping on huge lag spikes
  lastTime = time;

  update(dt);
  draw();

  requestAnimationFrame(gameLoop);
}

// --- Interactivity & Input Handling ---

function handleJumpInput(e) {
  if (gameState === STATES.PLAYING) {
    birdJump();
    if (e && e.cancelable) e.preventDefault();
  }
}

// Touch & Mouse bindings on Canvas directly
canvas.addEventListener('mousedown', (e) => {
  handleJumpInput(e);
});

canvas.addEventListener('touchstart', (e) => {
  handleJumpInput(e);
}, { passive: false });

// Keyboard space bindings
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space' || e.code === 'ArrowUp') {
    if (gameState === STATES.PLAYING) {
      birdJump();
      e.preventDefault();
    } else if (gameState === STATES.START) {
      startGame();
      e.preventDefault();
    } else if (gameState === STATES.GAMEOVER) {
      rebootGame();
      e.preventDefault();
    }
  }
});

// UI: Start Game click
function startGame() {
  sound.init(); // Initialize audio context
  gameState = STATES.PLAYING;
  startScreen.classList.remove('active');
  startScreen.classList.add('hidden');
  hud.classList.remove('hidden');
  resetGame();
}
startBtn.addEventListener('click', startGame);

// UI: Reboot Game click
function rebootGame() {
  gameState = STATES.PLAYING;
  gameOverScreen.classList.remove('active');
  gameOverScreen.classList.add('hidden');
  hud.classList.remove('hidden');
  resetGame();
}
restartBtn.addEventListener('click', rebootGame);

// UI: Ship Selection
shipOpts.forEach(opt => {
  opt.addEventListener('click', () => {
    // Remove active from all options
    shipOpts.forEach(o => o.classList.remove('active'));
    // Set active to clicked
    opt.classList.add('active');
    
    // Set chosen type
    const shipType = opt.getAttribute('data-ship');
    bird.type = shipType;
    
    // Align details
    bird.color = SHIP_THEMES[shipType].color;
    bird.glowColor = SHIP_THEMES[shipType].glow;
  });
});

// UI: Sound mute toggle
muteBtn.addEventListener('click', () => {
  const isMuted = sound.toggleMute();
  const onIcon = muteBtn.querySelector('.sound-icon-on');
  const offIcon = muteBtn.querySelector('.sound-icon-off');

  if (isMuted) {
    onIcon.classList.add('hidden');
    offIcon.classList.remove('hidden');
  } else {
    onIcon.classList.remove('hidden');
    offIcon.classList.add('hidden');
  }
});

// Initial startup call
bestVal.textContent = highScore;
initBackground();
// Kick off gameLoop immediately (renders idle screen stars/skyline in background)
requestAnimationFrame(gameLoop);
