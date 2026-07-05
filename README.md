# Pixel Chase

8비트 픽셀 아트 · 네온톤의 팩맨 스타일 미로 탈출 아케이드 게임.
HTML5 Canvas + Vanilla JavaScript로 구현된 정적 웹 게임입니다 (빌드 과정 없음).

## 실행

정적 파일이므로 로컬 서버로 바로 실행할 수 있습니다.

```bash
npx serve .
# 또는
python3 -m http.server 8000
```

브라우저에서 `http://localhost:8000` 접속. (ES 모듈을 사용하므로 `file://`로는 열 수 없습니다)

## 조작

| 입력 | 동작 |
|---|---|
| 방향키 / WASD | 이동 |
| 화면 스와이프 (모바일) | 이동 |
| P / ESC | 일시정지 |

## 게임 규칙

- 미로의 도트를 모두 먹으면 스테이지 클리어, 총 5스테이지
- 유령 4종(추적/매복/랜덤/근접추적)이 스테이지가 오를수록 빨라짐
- 파워 도트를 먹으면 일정 시간 유령을 역으로 잡아먹을 수 있음 (연쇄 200→400→800→1600점)
- 스테이지 4부터 좌우 벽을 잇는 워프 터널 등장
- 목숨 3개, 하이스코어는 localStorage에 저장

## 폴더 구조

```
├── index.html
├── style.css
├── src/
│   ├── main.js      # 게임 루프, 상태 머신, 렌더링
│   ├── maze.js      # 5개 스테이지 맵 데이터 + 경로 탐색
│   ├── player.js    # 플레이어 이동
│   ├── ghost.js     # 유령 AI 4종
│   ├── motion.js    # 격자 스냅 이동 공통 로직
│   ├── sprites.js   # 8x8 픽셀 스프라이트
│   ├── score.js     # 점수/하이스코어
│   ├── sound.js     # Web Audio 효과음/BGM
│   └── input.js     # 키보드 + 모바일 스와이프
├── vercel.json
└── README.md
```

## 배포 (Vercel)

```bash
vercel deploy        # 프리뷰
vercel deploy --prod # 프로덕션
```

정적 사이트이므로 Framework Preset은 "Other"를 선택하면 됩니다.
