// score.js — 점수/하이스코어(localStorage) 관리

const HS_KEY = 'pixelchase.highscore';
const BS_KEY = 'pixelchase.bestStage';

const storage = typeof localStorage !== 'undefined' ? localStorage : null;

export class Score {
  constructor() {
    this.value = 0;
  }

  reset() {
    this.value = 0;
  }

  add(n) {
    this.value += n;
  }

  get high() {
    return Number(storage?.getItem(HS_KEY) || 0);
  }

  get bestStage() {
    return Number(storage?.getItem(BS_KEY) || 0);
  }

  recordStage(stage) {
    if (stage > this.bestStage) storage?.setItem(BS_KEY, String(stage));
  }

  // 게임 종료 시 호출. 신기록이면 true
  commit() {
    if (this.value > this.high) {
      storage?.setItem(HS_KEY, String(this.value));
      return true;
    }
    return false;
  }
}
