// main.js — 게임 루프, 상태 머신, 렌더링, 화면 전환

import { Maze, COLS, ROWS, TILE, STAGE_COUNT } from './maze.js';
import { Player } from './player.js';
import { Ghost } from './ghost.js';
import { Score } from './score.js';
import { Sound } from './sound.js';
import { initInput } from './input.js';
import {
  PLAYER_FRAMES,
  GHOST_BODY,
  FRUIT_BITMAP,
  COLORS,
  drawBitmap,
  drawGhostEyes,
  drawFrightEyes,
} from './sprites.js';

const HUD_H = 24;
const W = COLS * TILE;
const H = ROWS * TILE + HUD_H;
const CELL = TILE / 8; // 8x8 스프라이트 → 타일 크기

const READY_TIME = 1.6;
const DEATH_TIME = 1.4;
const CLEAR_TIME = 2.0;
const FRUIT_DURATION = 9;
const HOME_IDX = { A: 1, B: 1, C: 0, D: 2 };
const FONT = '"Press Start 2P", "Courier New", monospace';

const sound = new Sound();
const score = new Score();

const G = {
  state: 'TITLE', // TITLE | READY | PLAY | DYING | CLEAR | GAMEOVER | ALLCLEAR
  paused: false,
  stage: 1,
  maze: null,
  player: null,
  ghosts: [],
  lives: 3,
  power: { timer: 0, chain: 0, alarmT: 0 },
  fruit: { visible: false, timer: 0, nextIdx: 0 },
  popups: [],
  stateT: 0,
  clearBonus: 0,
  time: 0,
};

let canvas, ctx;
const $ = (id) => document.getElementById(id);

// ── 게임 흐름 ─────────────────────────────────────────────

function loadStage(n) {
  G.stage = n;
  G.maze = new Maze(n - 1);
  G.player = new Player(G.maze);
  G.ghosts = G.maze.meta.ghosts.map((g) => new Ghost(g.id, G.maze, g.delay, HOME_IDX[g.id]));
  G.power = { timer: 0, chain: 0, alarmT: 0 };
  G.fruit = { visible: false, timer: 0, nextIdx: 0 };
  G.popups = [];
  score.recordStage(n);
}

function startReady() {
  G.state = 'READY';
  G.stateT = 0;
  sound.stopBgm();
}

function newGame() {
  score.reset();
  G.lives = 3;
  G.paused = false;
  hideAllScreens();
  loadStage(1);
  startReady();
}

function resetPositions() {
  G.player.reset();
  G.ghosts.forEach((g) => g.reset());
  G.power = { timer: 0, chain: 0, alarmT: 0 };
}

function startDeath() {
  G.state = 'DYING';
  G.stateT = 0;
  G.power.timer = 0;
  sound.stopBgm();
  sound.death();
}

function startClear() {
  G.clearBonus = G.stage * 1000;
  score.add(G.clearBonus);
  G.state = 'CLEAR';
  G.stateT = 0;
  G.fruit.visible = false;
  sound.stopBgm();
  sound.stageClear();
}

function doGameOver() {
  G.state = 'GAMEOVER';
  sound.stopBgm();
  sound.gameOver();
  const isNew = score.commit();
  $('go-score').textContent = String(score.value);
  $('go-new').style.display = isNew ? 'block' : 'none';
  showScreen('screen-gameover');
}

function doAllClear() {
  G.state = 'ALLCLEAR';
  sound.stopBgm();
  const isNew = score.commit();
  $('ac-score').textContent = String(score.value);
  $('ac-high').textContent = String(score.high);
  $('ac-new').style.display = isNew ? 'block' : 'none';
  showScreen('screen-allclear');
}

function togglePause() {
  if (G.state !== 'PLAY' && G.state !== 'READY') return;
  G.paused = !G.paused;
  const btn = $('pausebtn');
  if (btn) btn.textContent = G.paused ? '▶' : '⏸';
  if (G.paused) {
    sound.stopBgm();
    showScreen('screen-pause');
  } else {
    sound.startBgm(G.stage);
    hideAllScreens();
  }
}

// 진행 중이던 판을 버리고 타이틀로 (하이스코어는 보존)
function goHome() {
  score.commit();
  G.paused = false;
  const btn = $('pausebtn');
  if (btn) btn.textContent = '⏸';
  showTitle();
}

// ── 업데이트 ─────────────────────────────────────────────

function update(dt) {
  if (G.paused) return;
  G.time += dt;
  // 점수 팝업은 항상 진행
  G.popups = G.popups.filter((p) => (p.t += dt) < 1);
  G.popups.forEach((p) => (p.y -= dt * 0.8));

  switch (G.state) {
    case 'READY':
      G.stateT += dt;
      if (G.stateT >= READY_TIME) {
        G.state = 'PLAY';
        sound.startBgm(G.stage);
      }
      break;
    case 'PLAY':
      if (!G.paused) updatePlay(dt);
      break;
    case 'DYING':
      G.stateT += dt;
      if (G.stateT >= DEATH_TIME) {
        G.lives--;
        if (G.lives <= 0) {
          doGameOver();
        } else {
          resetPositions();
          startReady();
        }
      }
      break;
    case 'CLEAR':
      G.stateT += dt;
      if (G.stateT >= CLEAR_TIME) {
        if (G.stage >= STAGE_COUNT) {
          doAllClear();
        } else {
          loadStage(G.stage + 1);
          startReady();
        }
      }
      break;
  }
}

function updatePlay(dt) {
  const p = G.player;
  p.update(dt);

  // 도트/파워도트 섭취
  const pt = p.tile;
  const eaten = G.maze.eatAt(pt.r, pt.c);
  if (eaten === 'dot') {
    score.add(10);
    sound.dot();
  } else if (eaten === 'power') {
    score.add(50);
    sound.power();
    // 재섭취 시 타이머/연쇄 리셋 (원작 관례)
    G.power.timer = G.maze.meta.powerTime;
    G.power.chain = 0;
    G.power.alarmT = 0;
    G.ghosts.forEach((g) => g.setFrightened(true));
  }

  // 스테이지 종료 조건: 도트(파워도트 포함) 전부 섭취 — 같은 프레임의 유령 충돌보다 우선
  if (G.maze.dotsLeft === 0) {
    startClear();
    return;
  }

  // 보너스 과일 등장 (도트 섭취율 기준)
  const th = G.maze.meta.fruitThresholds;
  if (!G.fruit.visible && G.fruit.nextIdx < th.length && G.maze.eatenRatio() >= th[G.fruit.nextIdx]) {
    G.fruit.visible = true;
    G.fruit.timer = FRUIT_DURATION;
    G.fruit.nextIdx++;
  }
  if (G.fruit.visible) {
    G.fruit.timer -= dt;
    if (G.fruit.timer <= 0) {
      G.fruit.visible = false;
    } else {
      const f = G.maze.fruitSpawn;
      if (Math.abs(p.x - f.c) < 0.7 && Math.abs(p.y - f.r) < 0.7) {
        const pts = G.maze.meta.fruitScore;
        score.add(pts);
        sound.fruit();
        addPopup(f.c, f.r, `+${pts}`, COLORS.fruit[G.stage - 1]);
        G.fruit.visible = false;
      }
    }
  }

  // 파워타임 진행 + 종료 3초 전 알림음
  if (G.power.timer > 0) {
    G.power.timer -= dt;
    if (G.power.timer > 0 && G.power.timer <= 3) {
      G.power.alarmT -= dt;
      if (G.power.alarmT <= 0) {
        sound.alarmTick();
        G.power.alarmT = 0.45;
      }
    }
    if (G.power.timer <= 0) {
      G.power.timer = 0;
      G.ghosts.forEach((g) => g.setFrightened(false));
    }
  }

  // 유령
  G.ghosts.forEach((g) => g.update(dt, p));

  // 충돌 판정
  for (const g of G.ghosts) {
    if (!g.collidable) continue;
    if (Math.abs(g.x - p.x) < 0.6 && Math.abs(g.y - p.y) < 0.6) {
      if (g.frightened) {
        const idx = Math.min(G.power.chain, 3);
        const pts = 200 << idx; // 200 → 400 → 800 → 1600
        score.add(pts);
        sound.eatGhost(idx);
        addPopup(g.x, g.y, String(pts), '#ffffff');
        G.power.chain++;
        g.toEyes();
      } else {
        startDeath();
        return;
      }
    }
  }
}

function addPopup(x, y, text, color) {
  G.popups.push({ x, y, text, color, t: 0 });
}

// ── 렌더링 ─────────────────────────────────────────────

function render() {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, W, H);
  drawHUD();

  if (!G.maze) return;
  ctx.save();
  ctx.translate(0, HUD_H);

  drawMaze();

  if (G.fruit.visible) {
    const f = G.maze.fruitSpawn;
    drawBitmap(ctx, FRUIT_BITMAP, f.c * TILE, f.r * TILE, CELL, COLORS.fruit[G.stage - 1]);
  }

  G.ghosts.forEach(drawGhost);
  drawPlayer();

  // 점수 팝업
  ctx.font = `8px ${FONT}`;
  ctx.textAlign = 'center';
  for (const pop of G.popups) {
    ctx.globalAlpha = 1 - pop.t;
    ctx.fillStyle = pop.color;
    ctx.fillText(pop.text, pop.x * TILE + TILE / 2, pop.y * TILE);
  }
  ctx.globalAlpha = 1;

  // 상태 텍스트
  if (G.state === 'READY') {
    drawCenterText('READY!', COLORS.player, 12);
  } else if (G.state === 'CLEAR') {
    drawCenterText(G.stage >= STAGE_COUNT ? 'ALL CLEAR!' : 'STAGE CLEAR!', COLORS.player, 12);
    drawCenterText(`BONUS +${G.clearBonus}`, COLORS.text, 14, 8);
    // 다음 스테이지 페이드
    const fade = Math.max(0, (G.stateT - CLEAR_TIME + 0.6) / 0.6);
    if (fade > 0) {
      ctx.fillStyle = `rgba(10,10,15,${fade})`;
      ctx.fillRect(0, 0, W, ROWS * TILE);
    }
  }

  ctx.restore();
}

function drawCenterText(text, color, row, sizeOverride) {
  ctx.font = `${sizeOverride || 12}px ${FONT}`;
  ctx.textAlign = 'center';
  ctx.fillStyle = color;
  ctx.fillText(text, W / 2, row * TILE + TILE / 2 + 4);
}

function drawHUD() {
  ctx.textBaseline = 'middle';
  ctx.font = `9px ${FONT}`;
  ctx.textAlign = 'left';
  ctx.fillStyle = COLORS.player;
  ctx.fillText(`SCORE ${score.value}`, 6, HUD_H / 2 + 1);
  ctx.textAlign = 'center';
  ctx.fillStyle = COLORS.text;
  ctx.fillText(`STAGE ${G.stage}`, W / 2 + 10, HUD_H / 2 + 1);
  // 목숨: 플레이어 픽셀 아이콘 반복
  for (let i = 0; i < G.lives; i++) {
    drawBitmap(ctx, PLAYER_FRAMES.right, W - 20 - i * 16, HUD_H / 2 - 6, 1.5, COLORS.player);
  }
  ctx.textBaseline = 'alphabetic';
}

function drawMaze() {
  const flash = G.state === 'CLEAR' && Math.floor(G.stateT * 8) % 2 === 0;
  const wallEdge = flash ? '#ffffff' : COLORS.wallBright;
  const g = G.maze.grid;

  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const ch = g[r][c];
      const px = c * TILE;
      const py = r * TILE;
      if (ch === '#') {
        ctx.fillStyle = 'rgba(30,58,138,0.28)';
        ctx.fillRect(px + 1, py + 1, TILE - 2, TILE - 2);
        ctx.fillStyle = wallEdge;
        if (G.maze.tileAt(r - 1, c) !== '#') ctx.fillRect(px, py, TILE, 2);
        if (G.maze.tileAt(r + 1, c) !== '#') ctx.fillRect(px, py + TILE - 2, TILE, 2);
        if (c === 0 || g[r][c - 1] !== '#') ctx.fillRect(px, py, 2, TILE);
        if (c === COLS - 1 || g[r][c + 1] !== '#') ctx.fillRect(px + TILE - 2, py, 2, TILE);
      } else if (ch === '.') {
        ctx.fillStyle = COLORS.dot;
        ctx.fillRect(px + 6, py + 6, 4, 4);
      } else if (ch === 'o') {
        ctx.globalAlpha = 0.55 + 0.45 * Math.abs(Math.sin(G.time * 4));
        ctx.fillStyle = COLORS.dot;
        ctx.fillRect(px + 4, py + 4, 8, 8);
        ctx.globalAlpha = 1;
      } else if (ch === '-') {
        ctx.fillStyle = COLORS.ghosts.B;
        ctx.fillRect(px + 1, py + 6, TILE - 2, 3);
      } else if (ch === 'W') {
        ctx.fillStyle = 'rgba(93,168,255,0.22)';
        ctx.fillRect(px, py, TILE, TILE);
      }
    }
  }
}

function drawPlayer() {
  const p = G.player;
  const px = p.x * TILE;
  const py = p.y * TILE;

  if (G.state === 'DYING') {
    // 사망 연출: 점멸 + 축소
    const k = 1 - G.stateT / DEATH_TIME;
    if (Math.floor(G.stateT * 10) % 2 === 0) {
      ctx.save();
      ctx.translate(px + TILE / 2, py + TILE / 2);
      ctx.scale(k, k);
      drawBitmap(ctx, PLAYER_FRAMES.closed, -TILE / 2, -TILE / 2, CELL, COLORS.player);
      ctx.restore();
    }
    return;
  }

  const frame = p.mouthOpen ? PLAYER_FRAMES[p.facing] : PLAYER_FRAMES.closed;
  drawBitmap(ctx, frame, px, py, CELL, COLORS.player);
}

function drawGhost(g) {
  const px = g.x * TILE;
  const py = g.y * TILE;

  if (g.state === 'eyes' || g.state === 'entering') {
    drawGhostEyes(ctx, px, py, CELL, g.dir);
    return;
  }

  if (g.frightened) {
    // 파워타임 종료 3초 전부터 점멸
    const blink = G.power.timer > 0 && G.power.timer <= 3 && Math.floor(G.time * 6) % 2 === 0;
    drawBitmap(ctx, GHOST_BODY, px, py, CELL, blink ? '#e8ecff' : COLORS.frightened);
    drawFrightEyes(ctx, px, py, CELL);
    return;
  }

  drawBitmap(ctx, GHOST_BODY, px, py, CELL, COLORS.ghosts[g.id]);
  drawGhostEyes(ctx, px, py, CELL, g.dir);
}

// ── 화면(HTML 오버레이) ─────────────────────────────────

const SCREENS = ['screen-title', 'screen-howto', 'screen-gameover', 'screen-allclear', 'screen-pause'];

function showScreen(id) {
  SCREENS.forEach((s) => $(s).classList.toggle('visible', s === id));
}

function hideAllScreens() {
  SCREENS.forEach((s) => $(s).classList.remove('visible'));
}

// 튜토리얼 (기획서 9장 텍스트)
const TUTORIAL = [
  ['튜토리얼 1/5 — 이동', '방향키(↑↓←→) 또는 WASD로 이동하세요. 모바일에서는 화면을 스와이프하세요.'],
  ['튜토리얼 2/5 — 도트 섭취', '작은 점(도트)을 모두 먹으면 스테이지가 클리어됩니다. 점을 먹을 때마다 10점씩 올라갑니다.'],
  ['튜토리얼 3/5 — 유령 피하기', '4마리의 유령이 서로 다른 방식으로 당신을 쫓아옵니다. 닿으면 목숨이 하나 줄어듭니다. 목숨은 화면 상단에서 확인하세요.'],
  ['튜토리얼 4/5 — 파워 도트', '맵 모서리의 큰 파워 도트를 먹으면 잠깐 동안 무적이 되고, 오히려 유령을 잡아먹어 점수를 얻을 수 있습니다. 유령이 파란색으로 변하는 걸 확인하세요.'],
  ['튜토리얼 5/5 — 워프 & 보너스', '4스테이지부터는 화면 양 끝에 워프 터널이 생겨 반대편으로 이동할 수 있습니다. 가끔 등장하는 과일도 챙기면 추가 점수를 얻습니다. 준비되면 시작해보세요!'],
];
let tutorialStep = 0;

function renderTutorial() {
  $('howto-title').textContent = TUTORIAL[tutorialStep][0];
  $('howto-body').textContent = TUTORIAL[tutorialStep][1];
  $('btn-howto-prev').style.visibility = tutorialStep === 0 ? 'hidden' : 'visible';
  $('btn-howto-next').textContent = tutorialStep === TUTORIAL.length - 1 ? '시작하기' : '다음 ▶';
  drawTutorialIcon(tutorialStep);
}

function drawTutorialIcon(step) {
  const c = $('howto-icon');
  const ic = c.getContext('2d');
  ic.imageSmoothingEnabled = false;
  ic.clearRect(0, 0, c.width, c.height);
  const cell = 3;
  const y = 6;
  if (step === 0) {
    drawBitmap(ic, PLAYER_FRAMES.right, 48, y, cell, COLORS.player);
  } else if (step === 1) {
    drawBitmap(ic, PLAYER_FRAMES.right, 20, y, cell, COLORS.player);
    ic.fillStyle = COLORS.dot;
    for (let i = 0; i < 4; i++) ic.fillRect(56 + i * 14, y + 10, 5, 5);
  } else if (step === 2) {
    Object.values(COLORS.ghosts).forEach((col, i) => {
      drawBitmap(ic, GHOST_BODY, 12 + i * 30, y, cell, col);
      drawGhostEyes(ic, 12 + i * 30, y, cell, { x: -1, y: 0 });
    });
  } else if (step === 3) {
    ic.fillStyle = COLORS.dot;
    ic.fillRect(24, y + 8, 12, 12);
    drawBitmap(ic, GHOST_BODY, 66, y, cell, COLORS.frightened);
    drawFrightEyes(ic, 66, y, cell);
  } else {
    ic.fillStyle = 'rgba(93,168,255,0.35)';
    ic.fillRect(8, y, 18, 24);
    drawBitmap(ic, FRUIT_BITMAP, 60, y, cell, COLORS.fruit[0]);
  }
}

function drawTitleSprites() {
  const c = $('title-sprites');
  const ic = c.getContext('2d');
  ic.imageSmoothingEnabled = false;
  ic.clearRect(0, 0, c.width, c.height);
  const cell = 3;
  drawBitmap(ic, PLAYER_FRAMES.right, 6, 2, cell, COLORS.player);
  Object.values(COLORS.ghosts).forEach((col, i) => {
    drawBitmap(ic, GHOST_BODY, 46 + i * 32, 2, cell, col);
    drawGhostEyes(ic, 46 + i * 32, 2, cell, { x: -1, y: 0 });
  });
}

function drawGameOverSprite() {
  const c = $('go-sprite');
  const ic = c.getContext('2d');
  ic.imageSmoothingEnabled = false;
  ic.clearRect(0, 0, c.width, c.height);
  drawBitmap(ic, PLAYER_FRAMES.closed, 8, 4, 3, '#666677'); // 톤다운(죽음 표현)
}

function showTitle() {
  G.state = 'TITLE';
  sound.stopBgm();
  $('title-high').textContent = `HIGH SCORE ${score.high}`;
  drawTitleSprites();
  showScreen('screen-title');
}

// ── 초기화 ─────────────────────────────────────────────

function init() {
  window.__game = G; // 디버그/테스트용 상태 핸들
  canvas = $('game');
  canvas.width = W;
  canvas.height = H;
  ctx = canvas.getContext('2d');
  ctx.imageSmoothingEnabled = false;

  initInput({
    onDir: (d) => {
      sound.ensure();
      if (G.state === 'PLAY' && !G.paused) G.player.setDir(d);
    },
    onPause: togglePause,
  });

  $('btn-start').addEventListener('click', () => {
    sound.ensure();
    newGame();
  });
  $('btn-howto').addEventListener('click', () => {
    tutorialStep = 0;
    renderTutorial();
    showScreen('screen-howto');
  });
  $('btn-howto-prev').addEventListener('click', () => {
    if (tutorialStep > 0) tutorialStep--;
    renderTutorial();
  });
  $('btn-howto-next').addEventListener('click', () => {
    if (tutorialStep >= TUTORIAL.length - 1) {
      sound.ensure();
      newGame();
    } else {
      tutorialStep++;
      renderTutorial();
    }
  });
  $('btn-howto-skip').addEventListener('click', showTitle);
  $('btn-retry').addEventListener('click', () => {
    sound.ensure();
    newGame();
  });
  $('btn-restart').addEventListener('click', () => {
    sound.ensure();
    newGame();
  });
  $('btn-resume').addEventListener('click', togglePause);
  $('btn-pause-home').addEventListener('click', goHome);
  $('btn-go-home').addEventListener('click', goHome);
  $('btn-ac-home').addEventListener('click', goHome);
  $('pausebtn').addEventListener('click', () => {
    sound.ensure();
    togglePause();
  });

  const muteBtn = $('mute');
  const syncMute = () => (muteBtn.textContent = sound.muted ? '🔇' : '🔊');
  muteBtn.addEventListener('click', () => {
    sound.toggleMute();
    syncMute();
  });
  syncMute();

  // 탭 전환 시 자동 일시정지
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && (G.state === 'PLAY' || G.state === 'READY') && !G.paused) togglePause();
  });

  showTitle();

  let last = performance.now();
  let pauseBtnShown = null;
  function frame(now) {
    const dt = Math.min((now - last) / 1000, 0.05); // 탭 복귀 시 점프 방지
    last = now;
    update(dt);
    render();
    // 일시정지 버튼은 플레이 관련 상태에서만 노출
    const show = G.state === 'PLAY' || G.state === 'READY';
    if (show !== pauseBtnShown) {
      $('pausebtn').style.display = show ? 'block' : 'none';
      pauseBtnShown = show;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}

if (typeof document !== 'undefined') {
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
}
