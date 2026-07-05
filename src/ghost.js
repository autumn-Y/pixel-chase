// ghost.js — 유령 AI 4종 (기획서 3장)
//  A(Red)    : BFS 최단 경로로 플레이어 직접 추적
//  B(Pink)   : 플레이어 진행 방향 5칸 앞을 예측해 매복 (워프 거리 포함 계산)
//  C(Blue)   : 랜덤 이동, 가끔 추적으로 전환
//  D(Orange) : 평소 랜덤, 플레이어와 거리 5칸 이내면 추적

import { stepEntity, BASE_SPEED } from './motion.js';
import { COLS, HOUSE } from './maze.js';

const DIRS = [
  { x: 0, y: -1 }, // 우선순위: 상
  { x: -1, y: 0 }, //           좌
  { x: 0, y: 1 },  //           하
  { x: 1, y: 0 },  //           우
];

const FRIGHT_FACTOR = 0.55; // 도망 모드 감속
const EYES_FACTOR = 1.6;    // 눈 귀환 가속
const TUNNEL_FACTOR = 0.6;  // 워프 터널 감속 (원작 관례)
const RESPAWN_WAIT = 1.0;   // 유령집 도착 후 재출격 대기

export class Ghost {
  constructor(id, maze, delay, homeIndex) {
    this.id = id;
    this.maze = maze;
    this.baseSpeed = maze.meta.ghostSpeed * BASE_SPEED;
    this.homeIndex = homeIndex;
    this.initialDelay = delay;
    this.reset();
  }

  reset() {
    const home = HOUSE.inside[this.homeIndex];
    this.frightened = false;
    this.next = null;
    this.chaseTimer = 0; // C 전용 모드 타이머
    this.chasing = false;
    if (this.initialDelay <= 0) {
      // 시작부터 활성: 유령집 문 앞에서 출발
      this.state = 'active';
      this.x = HOUSE.front.c;
      this.y = HOUSE.front.r;
      this.dir = { x: Math.random() < 0.5 ? -1 : 1, y: 0 };
    } else {
      this.state = 'idle';
      this.x = home.c;
      this.y = home.r;
      this.dir = { x: 0, y: 0 };
      this.releaseTimer = this.initialDelay;
    }
    this.bobT = Math.random() * Math.PI * 2;
  }

  get tile() {
    return { r: Math.round(this.y), c: Math.round(this.x) };
  }

  get collidable() {
    return this.state === 'active';
  }

  setFrightened(on) {
    if (this.state === 'eyes' || this.state === 'entering') return;
    this.frightened = on;
    if (on && this.state === 'active' && (this.dir.x || this.dir.y)) {
      // 파워도트 섭취 순간 반전 (원작 관례)
      this.dir = { x: -this.dir.x, y: -this.dir.y };
      this.next = null;
    }
  }

  toEyes() {
    this.state = 'eyes';
    this.frightened = false;
    this.next = null;
  }

  currentSpeed() {
    if (this.state === 'eyes') return this.baseSpeed * EYES_FACTOR;
    let s = this.baseSpeed * (this.frightened ? FRIGHT_FACTOR : 1);
    const t = this.tile;
    if (this.maze.isWarpRow(t.r) && (t.c <= 1 || t.c >= COLS - 2)) s *= TUNNEL_FACTOR;
    return s;
  }

  update(dt, player) {
    switch (this.state) {
      case 'idle': {
        this.releaseTimer -= dt;
        this.bobT += dt * 5;
        this.y = HOUSE.inside[this.homeIndex].r + Math.sin(this.bobT) * 0.15;
        if (this.releaseTimer <= 0) {
          this.state = 'leaving';
          this.y = HOUSE.inside[this.homeIndex].r;
        }
        break;
      }
      case 'leaving': {
        // 집 중앙으로 → 문 통과해 위로
        const sp = this.baseSpeed * dt;
        if (Math.abs(this.x - HOUSE.door.c) > 0.01) {
          this.x += Math.sign(HOUSE.door.c - this.x) * Math.min(sp, Math.abs(this.x - HOUSE.door.c));
        } else if (this.y > HOUSE.front.r) {
          this.x = HOUSE.door.c;
          this.y -= Math.min(sp, this.y - HOUSE.front.r);
        } else {
          this.y = HOUSE.front.r;
          this.state = 'active';
          this.dir = { x: Math.random() < 0.5 ? -1 : 1, y: 0 };
        }
        break;
      }
      case 'active': {
        this.speed = this.currentSpeed();
        if (this.id === 'C') this.updateBlueMode(dt);
        stepEntity(
          this,
          dt,
          (r, c) => this.maze.canPass(r, c, true),
          (cx, cy) => this.decide(cx, cy, player),
          (e) => {
            if (this.maze.isWarpRow(Math.round(e.y))) {
              if (e.x < -0.5) e.x += COLS;
              else if (e.x > COLS - 0.5) e.x -= COLS;
            }
          }
        );
        break;
      }
      case 'eyes': {
        this.speed = this.currentSpeed();
        stepEntity(
          this,
          dt,
          (r, c) => this.maze.canPass(r, c, true),
          (cx, cy) => {
            if (cy === HOUSE.front.r && cx === HOUSE.front.c) {
              this.state = 'entering';
              this.dir = { x: 0, y: 0 };
              return;
            }
            const d = this.maze.bfsNextDir({ r: cy, c: cx }, HOUSE.front, true);
            if (d) this.dir = d;
          },
          (e) => {
            if (this.maze.isWarpRow(Math.round(e.y))) {
              if (e.x < -0.5) e.x += COLS;
              else if (e.x > COLS - 0.5) e.x -= COLS;
            }
          }
        );
        break;
      }
      case 'entering': {
        // 문을 통과해 집 안 자기 자리로 내려간 뒤 잠시 대기 → 재출격
        const sp = this.baseSpeed * EYES_FACTOR * dt;
        const home = HOUSE.inside[this.homeIndex];
        if (this.y < home.r) {
          this.x = HOUSE.door.c;
          this.y += Math.min(sp, home.r - this.y);
        } else if (Math.abs(this.x - home.c) > 0.01) {
          this.x += Math.sign(home.c - this.x) * Math.min(sp, Math.abs(home.c - this.x));
        } else {
          this.state = 'respawn';
          this.respawnTimer = RESPAWN_WAIT;
        }
        break;
      }
      case 'respawn': {
        this.respawnTimer -= dt;
        if (this.respawnTimer <= 0) this.state = 'leaving';
        break;
      }
    }
  }

  updateBlueMode(dt) {
    this.chaseTimer -= dt;
    if (this.chaseTimer <= 0) {
      if (this.chasing) {
        this.chasing = false;
        this.chaseTimer = 3 + Math.random() * 3; // 랜덤 배회 구간
      } else {
        this.chasing = Math.random() < 0.4; // 가끔 추적으로 전환
        this.chaseTimer = this.chasing ? 2.5 : 2 + Math.random() * 2;
      }
    }
  }

  // 타일 중심 도달 시 다음 방향 결정
  decide(cx, cy, player) {
    const options = DIRS.filter((d) => {
      if (d.x === -this.dir.x && d.y === -this.dir.y && (this.dir.x || this.dir.y)) return false;
      return this.maze.canPass(cy + d.y, cx + d.x, true);
    });
    if (options.length === 0) {
      // 막다른 길: 반전 허용
      this.dir = { x: -this.dir.x, y: -this.dir.y };
      return;
    }
    if (options.length === 1) {
      this.dir = options[0];
      return;
    }

    const pTile = player.tile;
    if (this.frightened) {
      // 도망 모드: 플레이어에게서 가장 먼 방향 (랜덤 회피 가미)
      if (Math.random() < 0.25) {
        this.dir = options[Math.floor(Math.random() * options.length)];
      } else {
        this.dir = this.pickBy(options, cx, cy, pTile, false);
      }
      return;
    }

    switch (this.id) {
      case 'A': {
        // 최단 경로 직접 추적
        const d = this.maze.bfsNextDir({ r: cy, c: cx }, pTile, true);
        if (d && options.some((o) => o.x === d.x && o.y === d.y)) this.dir = d;
        else this.dir = this.pickBy(options, cx, cy, pTile, true);
        break;
      }
      case 'B': {
        // 진행 방향 5칸 앞 매복 (워프 거리 계산은 maze.dist가 처리)
        const target = {
          r: Math.max(0, Math.min(20, pTile.r + player.dir.y * 5)),
          c: pTile.c + player.dir.x * 5,
        };
        this.dir = this.pickBy(options, cx, cy, target, true);
        break;
      }
      case 'C': {
        if (this.chasing) this.dir = this.pickBy(options, cx, cy, pTile, true);
        else this.dir = options[Math.floor(Math.random() * options.length)];
        break;
      }
      case 'D': {
        const dist = this.maze.dist({ r: cy, c: cx }, pTile);
        if (dist <= 5) this.dir = this.pickBy(options, cx, cy, pTile, true);
        else this.dir = options[Math.floor(Math.random() * options.length)];
        break;
      }
    }
  }

  // target까지의 거리를 최소화(chase=true)/최대화(false)하는 방향 선택
  pickBy(options, cx, cy, target, chase) {
    let best = options[0];
    let bestScore = chase ? Infinity : -Infinity;
    for (const d of options) {
      const nt = { r: cy + d.y, c: this.maze.wrapCol(cx + d.x) };
      const score = this.maze.dist(nt, target);
      if (chase ? score < bestScore : score > bestScore) {
        bestScore = score;
        best = d;
      }
    }
    return best;
  }
}
