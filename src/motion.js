// motion.js — 격자 스냅 기반 픽셀 단위 이동 (플레이어/유령 공용)
// 엔티티 좌표계: x=열(col), y=행(row), 타일 중심이 정수. 속도는 타일/초.

export const BASE_SPEED = 4.0; // 1.0x 기준 타일/초

const EPS = 1e-6;

// canPass(r, c): 통행 판정. onCenter(cx, cy): 타일 중심 도달 시 호출(방향 결정 훅).
// wrap(e): 워프 행 좌표 랩핑.
export function stepEntity(e, dt, canPass, onCenter, wrap) {
  // 반대 방향 입력은 중심이 아니어도 즉시 반전
  if (e.next && (e.dir.x || e.dir.y) && e.next.x === -e.dir.x && e.next.y === -e.dir.y) {
    e.dir = e.next;
    e.next = null;
  }
  let dist = e.speed * dt;
  let guard = 0;
  while (dist > EPS && guard++ < 16) {
    const cx = Math.round(e.x);
    const cy = Math.round(e.y);
    const atCenter = Math.abs(e.x - cx) < EPS && Math.abs(e.y - cy) < EPS;
    if (atCenter) {
      e.x = cx;
      e.y = cy;
      if (onCenter) onCenter(cx, cy);
      if (e.next && canPass(cy + e.next.y, cx + e.next.x)) {
        e.dir = { ...e.next };
        e.next = null;
      }
      if ((!e.dir.x && !e.dir.y) || !canPass(cy + e.dir.y, cx + e.dir.x)) {
        e.dir = { x: 0, y: 0 };
        return;
      }
      const step = Math.min(dist, 1);
      e.x += e.dir.x * step;
      e.y += e.dir.y * step;
      dist -= step;
    } else {
      // 진행 방향의 다음 타일 중심까지 이동
      let tx = e.x;
      let ty = e.y;
      if (e.dir.x > 0) tx = Math.ceil(e.x);
      else if (e.dir.x < 0) tx = Math.floor(e.x);
      if (e.dir.y > 0) ty = Math.ceil(e.y);
      else if (e.dir.y < 0) ty = Math.floor(e.y);
      const toCenter = Math.abs(tx - e.x) + Math.abs(ty - e.y);
      if (toCenter < EPS) {
        e.x = tx;
        e.y = ty;
        continue;
      }
      const step = Math.min(dist, toCenter);
      e.x += e.dir.x * step;
      e.y += e.dir.y * step;
      dist -= step;
    }
    if (wrap) wrap(e);
  }
}
