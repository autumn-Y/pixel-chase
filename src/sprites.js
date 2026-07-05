// sprites.js — 8x8 픽셀 비트맵 정의 + Canvas 렌더 헬퍼 (기획서 5장 스펙)

// 플레이어: 오른쪽을 보는 기본형 (입 벌림)
const PLAYER_OPEN_RIGHT = [
  '..####..',
  '.######.',
  '####....',
  '###.....',
  '###.....',
  '####....',
  '.######.',
  '..####..',
];

// 입 다뭄 (완전한 원형)
const PLAYER_CLOSED = [
  '..####..',
  '.######.',
  '########',
  '########',
  '########',
  '########',
  '.######.',
  '..####..',
];

// 유령 공통 바디 (색상만 교체, 밑단 물결)
export const GHOST_BODY = [
  '..####..',
  '.######.',
  '########',
  '########',
  '########',
  '########',
  '########',
  '#.#.#.#.',
];

// 과일 (체리형 더블 베리)
export const FRUIT_BITMAP = [
  '....#...',
  '...#....',
  '..#.#...',
  '.#...#..',
  '###.###.',
  '###.###.',
  '###.###.',
  '.#...#..',
];

function rotate90cw(bmp) {
  return bmp.map((_, r) => bmp.map((_, c) => bmp[7 - c][r]).join(''));
}

function rotate180(bmp) {
  return rotate90cw(rotate90cw(bmp));
}

// 방향키: 'right' | 'down' | 'left' | 'up' — 오른쪽 기준 90도 단위 회전
export const PLAYER_FRAMES = {
  right: PLAYER_OPEN_RIGHT,
  down: rotate90cw(PLAYER_OPEN_RIGHT),
  left: rotate180(PLAYER_OPEN_RIGHT),
  up: rotate90cw(rotate90cw(rotate90cw(PLAYER_OPEN_RIGHT))),
  closed: PLAYER_CLOSED,
};

export const COLORS = {
  bg: '#0a0a0f',
  wall: '#1e3a8a',
  wallBright: '#3b6fd4',
  player: '#ffe14d',
  dot: '#ffe14d',
  text: '#5da8ff',
  frightened: '#1e3a8a',
  ghosts: { A: '#ff4d4d', B: '#ff9ecf', C: '#5db3ff', D: '#ffb266' },
  fruit: ['#ff4d4d', '#ffb266', '#7ddb63', '#ff9ecf', '#ffd84d'],
};

// 8x8 비트맵을 (px, py) 좌상단 기준 cell 픽셀 단위로 그림
export function drawBitmap(ctx, bmp, px, py, cell, color) {
  ctx.fillStyle = color;
  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      if (bmp[r][c] === '#') {
        ctx.fillRect(px + c * cell, py + r * cell, cell, cell);
      }
    }
  }
}

// 유령 눈 (기본): 흰 사각 + 검정 동공, dir로 동공 방향 표현
export function drawGhostEyes(ctx, px, py, cell, dir) {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(px + 1 * cell, py + 2 * cell, 2 * cell, 2 * cell);
  ctx.fillRect(px + 5 * cell, py + 2 * cell, 2 * cell, 2 * cell);
  ctx.fillStyle = '#111122';
  const ox = dir?.x > 0 ? 1 : 0;
  const oy = dir?.y > 0 ? 1 : 0;
  ctx.fillRect(px + (1 + ox) * cell, py + (2 + oy) * cell, cell, cell);
  ctx.fillRect(px + (5 + ox) * cell, py + (2 + oy) * cell, cell, cell);
}

// 파워타임 중 유령 눈: 흰색 점으로 단순화
export function drawFrightEyes(ctx, px, py, cell) {
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(px + 2 * cell, py + 3 * cell, cell, cell);
  ctx.fillRect(px + 5 * cell, py + 3 * cell, cell, cell);
}
