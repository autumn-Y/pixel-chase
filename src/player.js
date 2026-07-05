// player.js — 플레이어 이동/상태

import { stepEntity, BASE_SPEED } from './motion.js';
import { COLS } from './maze.js';

export class Player {
  constructor(maze) {
    this.maze = maze;
    this.speed = maze.meta.playerSpeed * BASE_SPEED;
    this.reset();
  }

  reset() {
    this.x = this.maze.playerStart.c;
    this.y = this.maze.playerStart.r;
    this.dir = { x: 0, y: 0 };
    this.next = null;
    this.animT = 0; // 씹는 모션 타이머
    this.facing = 'right';
  }

  setDir(d) {
    this.next = d;
    if (!d.x && !d.y) return;
    // 코너링 보정: 교차로 중심 근처(±0.35타일)에서 수직 방향 입력 시
    // 중심으로 스냅해 즉시 회전 (원작 관례 — 늦거나 이른 입력을 허용)
    const perp =
      (!this.dir.x && !this.dir.y) ||
      (d.x !== 0 && this.dir.x === 0) ||
      (d.y !== 0 && this.dir.y === 0);
    if (!perp) return;
    const cx = Math.round(this.x);
    const cy = Math.round(this.y);
    const offCenter = Math.abs(this.x - cx) + Math.abs(this.y - cy);
    if (offCenter <= 0.35 && this.maze.canPass(cy + d.y, cx + d.x, false)) {
      this.x = cx;
      this.y = cy;
      this.dir = { ...d };
      this.next = null;
    }
  }

  get tile() {
    return { r: Math.round(this.y), c: Math.round(this.x) };
  }

  update(dt) {
    const before = { x: this.x, y: this.y };
    stepEntity(
      this,
      dt,
      (r, c) => this.maze.canPass(r, c, false),
      null,
      (e) => {
        if (this.maze.isWarpRow(Math.round(e.y))) {
          if (e.x < -0.5) e.x += COLS;
          else if (e.x > COLS - 0.5) e.x -= COLS;
        }
      }
    );
    const moved = before.x !== this.x || before.y !== this.y;
    if (moved) this.animT += dt;
    if (this.dir.x > 0) this.facing = 'right';
    else if (this.dir.x < 0) this.facing = 'left';
    else if (this.dir.y > 0) this.facing = 'down';
    else if (this.dir.y < 0) this.facing = 'up';
    return moved;
  }

  // 2프레임 씹는 모션: 입 벌림 ↔ 다뭄
  get mouthOpen() {
    return Math.floor(this.animT / 0.12) % 2 === 0;
  }
}
