// maze.js — 5개 스테이지 맵 데이터 + 파싱/경로 탐색 유틸
//
// 맵 문자: '#'=벽, '.'=도트, 'o'=파워도트, ' '=빈 길, '-'=유령집 문(유령 전용),
//          'H'=유령집 내부(유령 전용), 'W'=워프 터널 입구, 'P'=플레이어 시작, 'F'=과일 등장 위치

export const COLS = 21;
export const ROWS = 21;
export const TILE = 16;

// 유령 집은 전 스테이지 공통: 문 (8,10), 내부 (9,9)~(9,11), 문 앞 (7,10)
export const HOUSE = {
  door: { r: 8, c: 10 },
  front: { r: 7, c: 10 },
  inside: [
    { r: 9, c: 9 },
    { r: 9, c: 10 },
    { r: 9, c: 11 },
  ],
};

const STAGE_MAPS = [
  // ── Stage 1: 단순 격자형, 넓은 통로, 막다른 길 없음, 파워도트 4개(모서리)
  [
    '#####################',
    '#o........#........o#',
    '#.###.###.#.###.###.#',
    '#...................#',
    '#.#.#####.#.#####.#.#',
    '#.#.......#.......#.#',
    '#.###.#.#####.#.###.#',
    '#.....#.......#.....#',
    '#.###.#.##-##.#.###.#',
    '#.....#.#HHH#.#.....#',
    '#.###.#.#####.#.###.#',
    '#.....#...F...#.....#',
    '###.#.###...###.#.###',
    '#...#.....#.....#...#',
    '#.#.#####.#.#####.#.#',
    '#.#.......P.......#.#',
    '#.#.#####.#.#####.#.#',
    '#...................#',
    '#.###.###.#.###.###.#',
    '#o........#........o#',
    '#####################',
  ],
  // ── Stage 2: 통로 폭 축소, 막다른 길 2~3곳, 파워도트 4개
  [
    '#####################',
    '#o........#........o#',
    '#.###.###.#.###.###.#',
    '#.#...#...#...#...#.#',
    '#.#.#.#.#.#.#.#.#.#.#',
    '#.....#...#...#.....#',
    '#.#.#####.#.#####.#.#',
    '#...#...........#...#',
    '###.#.#.##-##.#.#.###',
    '#...#.#.#HHH#.#.#...#',
    '#.#.#.#.#####.#.#.#.#',
    '#...#.....F.....#...#',
    '#.###.###.#.###.###.#',
    '#...#...#...#...#...#',
    '###.#####.#.#####.###',
    '#.........P.........#',
    '#.#######.#.#######.#',
    '#...#.....#.....#...#',
    '#.#.#.###.#.###.#.#.#',
    '#o.................o#',
    '#####################',
  ],
  // ── Stage 3: 비대칭 복잡 미로, 파워도트 3개, 전 유령 활성
  [
    '#####################',
    '#o....#........#....#',
    '#.##.#.#.####.#.###.#',
    '#..#.#.#....#.#...#.#',
    '##.#.#.####.#.###.#.#',
    '#..#.#....#.#.#...#o#',
    '#.##.####.#.#.#.###.#',
    '#.....#.......#.....#',
    '#.###.#.##-##.#.###.#',
    '#...#.#.#HHH#.#.#...#',
    '###.#.#.#####.#.#.###',
    '#...#.....F.....#...#',
    '#.#####.##.##.#####.#',
    '#......#...#...#....#',
    '#.####.#.#.#.#.##.#.#',
    '#....#...#...#....#.#',
    '##.#.###.#.###.##.#.#',
    '#..#.....P......#...#',
    '#.#.####.###.##.#.#.#',
    '#o...#.........#....#',
    '#####################',
  ],
  // ── Stage 4: 좁은 통로 + 워프 터널 2곳(9행/15행), 파워도트 3개
  [
    '#####################',
    '#o.................o#',
    '#.#.#.#.#####.#.#.#.#',
    '#.#.#.#...#...#.#.#.#',
    '#.#.#.###.#.###.#.#.#',
    '#.#.......#.......#.#',
    '#.#####.#.#.#.#####.#',
    '#.....#.......#.....#',
    '###.###.##-##.###.###',
    'W...#...#HHH#...#...W',
    '###.#.#.#####.#.#.###',
    '#...#.#...F...#.#...#',
    '#.###.###.#.###.###.#',
    '#.....#...#...#.....#',
    '###.#.#.#####.#.#.###',
    'W...#.....P.....#...W',
    '###.#.###...###.#.###',
    '#...#...........#...#',
    '#.#.###.#.#.#.###.#.#',
    '#.........o.........#',
    '#####################',
  ],
  // ── Stage 5: 최고 복잡도, 워프 터널 2곳(9행/15행), 갈림길 다수, 파워도트 2개
  [
    '#####################',
    '#........#..........#',
    '#.##.###.#.####.###.#',
    '#o.#...#.......#...##',
    '##.#.#.###.###.#.##.#',
    '#....#...#...#......#',
    '#.####.#.#.#.###.####',
    '#......#.....#......#',
    '###.###.##-##.###.###',
    'W.....#.#HHH#.#.....W',
    '###.#.#.#####.#.#.###',
    '#...#.....F....#....#',
    '#.#.#####.#.####.##.#',
    '#.#.....#.#....#....#',
    '#.###.#.#.###.#.###.#',
    'W.....#.......#.....W',
    '###.###.#####.#.##.##',
    '#.....#...P...#....o#',
    '#.###.###.#.###.###.#',
    '#...................#',
    '#####################',
  ],
];

// 스테이지별 게임 파라미터 (스펙 4장 그대로 반영)
export const STAGE_META = [
  {
    // Stage 1 — 튜토리얼
    playerSpeed: 1.0,
    ghostSpeed: 0.65,
    powerTime: 8,
    ghosts: [
      { id: 'A', delay: 0 },
      { id: 'B', delay: 5 },
    ],
    fruitThresholds: [0.3],
    fruitScore: 100,
  },
  {
    // Stage 2
    playerSpeed: 1.0,
    ghostSpeed: 0.78,
    powerTime: 8,
    ghosts: [
      { id: 'A', delay: 0 },
      { id: 'B', delay: 0 },
      { id: 'C', delay: 3 },
    ],
    fruitThresholds: [0.3, 0.7],
    fruitScore: 200,
  },
  {
    // Stage 3 — 중간 난이도 전환점
    playerSpeed: 1.0,
    ghostSpeed: 0.9,
    powerTime: 6,
    ghosts: [
      { id: 'A', delay: 0 },
      { id: 'B', delay: 0.4 },
      { id: 'C', delay: 0.8 },
      { id: 'D', delay: 1.2 },
    ],
    fruitThresholds: [0.3, 0.7],
    fruitScore: 300,
  },
  {
    // Stage 4 — 워프 터널 등장
    playerSpeed: 1.0,
    ghostSpeed: 1.0,
    powerTime: 5,
    ghosts: [
      { id: 'A', delay: 0 },
      { id: 'B', delay: 0.4 },
      { id: 'C', delay: 0.8 },
      { id: 'D', delay: 1.2 },
    ],
    fruitThresholds: [0.25, 0.5, 0.75],
    fruitScore: 400,
  },
  {
    // Stage 5 — 최종
    playerSpeed: 1.0,
    ghostSpeed: 1.05,
    powerTime: 4,
    ghosts: [
      { id: 'A', delay: 0 },
      { id: 'B', delay: 0.3 },
      { id: 'C', delay: 0.6 },
      { id: 'D', delay: 0.9 },
    ],
    fruitThresholds: [0.2, 0.4, 0.6, 0.8],
    fruitScore: 500,
  },
];

export const STAGE_COUNT = STAGE_MAPS.length;

export class Maze {
  constructor(stageIndex) {
    const rows = STAGE_MAPS[stageIndex];
    this.stage = stageIndex + 1;
    this.meta = STAGE_META[stageIndex];
    this.grid = rows.map((row) => row.split(''));
    this.warpRows = [];
    this.playerStart = null;
    this.fruitSpawn = null;
    this.dotsLeft = 0;

    for (let r = 0; r < ROWS; r++) {
      for (let c = 0; c < COLS; c++) {
        const ch = this.grid[r][c];
        if (ch === 'P') {
          this.playerStart = { r, c };
          this.grid[r][c] = ' ';
        } else if (ch === 'F') {
          this.fruitSpawn = { r, c };
          this.grid[r][c] = ' ';
        } else if (ch === 'W') {
          if (!this.warpRows.includes(r)) this.warpRows.push(r);
        } else if (ch === '.' || ch === 'o') {
          this.dotsLeft++;
        }
      }
    }
    this.totalDots = this.dotsLeft;
  }

  wrapCol(c) {
    return ((c % COLS) + COLS) % COLS;
  }

  tileAt(r, c) {
    if (r < 0 || r >= ROWS) return '#';
    return this.grid[r][this.wrapCol(c)];
  }

  // 플레이어/유령 공용 통행 판정 (문·유령집 내부는 유령만)
  canPass(r, c, isGhost = false) {
    const ch = this.tileAt(r, c);
    if (ch === '#') return false;
    if ((ch === '-' || ch === 'H') && !isGhost) return false;
    return true;
  }

  isWarpRow(r) {
    return this.warpRows.includes(r);
  }

  // 도트/파워도트 섭취. 결과: null | 'dot' | 'power'
  eatAt(r, c) {
    const cc = this.wrapCol(c);
    const ch = this.grid[r]?.[cc];
    if (ch === '.' || ch === 'o') {
      this.grid[r][cc] = ' ';
      this.dotsLeft--;
      return ch === '.' ? 'dot' : 'power';
    }
    return null;
  }

  eatenRatio() {
    return 1 - this.dotsLeft / this.totalDots;
  }

  // BFS 최단 경로의 첫 이동 방향을 반환 (Red 추적, 눈 귀환용)
  bfsNextDir(from, to, isGhost = true) {
    if (from.r === to.r && from.c === to.c) return null;
    const key = (r, c) => r * COLS + c;
    const prev = new Map();
    const queue = [[from.r, from.c]];
    prev.set(key(from.r, from.c), null);
    const dirs = [
      { x: 0, y: -1 },
      { x: -1, y: 0 },
      { x: 0, y: 1 },
      { x: 1, y: 0 },
    ];
    while (queue.length) {
      const [r, c] = queue.shift();
      if (r === to.r && c === to.c) break;
      for (const d of dirs) {
        const nr = r + d.y;
        const nc = this.wrapCol(c + d.x);
        // 워프 행이 아닌 곳에서 열 wrap 이동 금지
        if (Math.abs(c + d.x - nc) > 1 && !this.isWarpRow(r)) continue;
        if (!this.canPass(nr, nc, isGhost)) continue;
        const k = key(nr, nc);
        if (prev.has(k)) continue;
        prev.set(k, key(r, c));
        queue.push([nr, nc]);
      }
    }
    const endKey = key(to.r, to.c);
    if (!prev.has(endKey)) return null;
    // 목적지에서 출발점 직후 노드까지 역추적
    let cur = endKey;
    let last = cur;
    while (prev.get(cur) !== null) {
      last = cur;
      cur = prev.get(cur);
    }
    const lr = Math.floor(last / COLS);
    const lc = last % COLS;
    let dx = lc - from.c;
    const dy = lr - from.r;
    if (dx > 1) dx = -1; // 워프 wrap 보정
    if (dx < -1) dx = 1;
    return { x: dx, y: dy };
  }

  // 워프를 고려한 거리 (Pink 매복이 터널까지 계산하도록)
  dist(a, b) {
    let dx = Math.abs(a.c - b.c);
    if (this.warpRows.length > 0) dx = Math.min(dx, COLS - dx);
    const dy = a.r - b.r;
    return Math.sqrt(dx * dx + dy * dy);
  }
}
