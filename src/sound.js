// sound.js — Web Audio API OscillatorNode 기반 효과음/BGM (기획서 10장)
// 사운드 파일 없이 코드로 비프음을 생성. 이후 실제 파일 교체 시
// 각 메서드 내부를 AudioBuffer 재생으로 바꾸면 됨.

const MUTE_KEY = 'pixelchase.muted';
const storage = typeof localStorage !== 'undefined' ? localStorage : null;

export class Sound {
  constructor() {
    this.ctx = null;
    this.muted = storage?.getItem(MUTE_KEY) === '1';
    this.dotToggle = false;
    this.bgmTimer = null;
    this.bgmStep = 0;
  }

  // 브라우저 정책상 첫 사용자 입력 후 AudioContext 생성
  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (AC) this.ctx = new AC();
    }
    if (this.ctx?.state === 'suspended') this.ctx.resume();
    return this.ctx;
  }

  toggleMute() {
    this.muted = !this.muted;
    storage?.setItem(MUTE_KEY, this.muted ? '1' : '0');
    return this.muted;
  }

  beep({ freq = 440, end = null, dur = 0.1, type = 'square', gain = 0.12, when = 0 }) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t = ctx.currentTime + when;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (end) osc.frequency.exponentialRampToValueAtTime(end, t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  }

  // 도트 섭취: "웁-웁" — 음높이를 번갈아 변주
  dot() {
    this.dotToggle = !this.dotToggle;
    this.beep({ freq: this.dotToggle ? 520 : 420, dur: 0.05, gain: 0.08 });
  }

  // 파워 도트: 상승 사이렌
  power() {
    this.beep({ freq: 200, end: 900, dur: 0.35, type: 'sawtooth', gain: 0.1 });
  }

  // 파워타임 종료 3초 전 점멸 알림음
  alarmTick() {
    this.beep({ freq: 880, dur: 0.05, gain: 0.06 });
  }

  // 유령 처치: 연쇄에 따라 음높이 상승 (200→400→800→1600 매칭)
  eatGhost(chainIndex) {
    this.beep({ freq: 350 * (chainIndex + 1), end: 700 * (chainIndex + 1), dur: 0.18, gain: 0.14 });
  }

  // 플레이어 사망: 하강 실패음
  death() {
    this.beep({ freq: 600, end: 70, dur: 0.7, type: 'sawtooth', gain: 0.14 });
  }

  // 스테이지 클리어: 밝은 팡파레
  stageClear() {
    [523, 659, 784, 1047, 1319].forEach((f, i) =>
      this.beep({ freq: f, dur: 0.14, type: 'square', gain: 0.1, when: i * 0.13 })
    );
  }

  // 보너스 과일: 반짝이는 딩
  fruit() {
    this.beep({ freq: 1200, end: 1800, dur: 0.15, type: 'triangle', gain: 0.12 });
  }

  // 게임 오버: 낮은 종료음
  gameOver() {
    this.beep({ freq: 160, end: 50, dur: 0.9, type: 'sawtooth', gain: 0.14 });
  }

  // BGM: 8비트 베이스 루프 — 스테이지가 오를수록 템포 상승
  startBgm(stage) {
    this.stopBgm();
    const notes = [110, 110, 147, 165, 110, 110, 196, 165];
    const interval = 60000 / (140 + stage * 12) / 2; // 8분음표 간격(ms)
    this.bgmStep = 0;
    this.bgmTimer = setInterval(() => {
      if (this.muted || document.hidden) return;
      const f = notes[this.bgmStep % notes.length];
      this.beep({ freq: f, dur: 0.09, type: 'triangle', gain: 0.045 });
      this.bgmStep++;
    }, interval);
  }

  stopBgm() {
    if (this.bgmTimer) {
      clearInterval(this.bgmTimer);
      this.bgmTimer = null;
    }
  }
}
