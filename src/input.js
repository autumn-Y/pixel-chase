// input.js — 키보드(방향키/WASD) + 모바일 스와이프 입력

const KEY_DIRS = {
  ArrowUp: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  w: { x: 0, y: -1 },
  s: { x: 0, y: 1 },
  a: { x: -1, y: 0 },
  d: { x: 1, y: 0 },
};

const SWIPE_MIN = 24; // px

export function initInput({ onDir, onPause }) {
  window.addEventListener('keydown', (e) => {
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (KEY_DIRS[key]) {
      e.preventDefault();
      onDir(KEY_DIRS[key]);
    } else if (key === 'p' || key === 'Escape') {
      onPause();
    }
  });

  let touchStart = null;
  window.addEventListener(
    'touchstart',
    (e) => {
      const t = e.touches[0];
      touchStart = { x: t.clientX, y: t.clientY };
    },
    { passive: true }
  );
  window.addEventListener(
    'touchmove',
    (e) => {
      // 게임 중 화면 스크롤 방지
      if (e.target.closest('#game-wrap')) e.preventDefault();
    },
    { passive: false }
  );
  window.addEventListener(
    'touchend',
    (e) => {
      if (!touchStart) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - touchStart.x;
      const dy = t.clientY - touchStart.y;
      touchStart = null;
      if (Math.max(Math.abs(dx), Math.abs(dy)) < SWIPE_MIN) return;
      if (Math.abs(dx) > Math.abs(dy)) {
        onDir({ x: dx > 0 ? 1 : -1, y: 0 });
      } else {
        onDir({ x: 0, y: dy > 0 ? 1 : -1 });
      }
    },
    { passive: true }
  );
}
