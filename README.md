# 🥔 포테이토 — 포토존 원격 줄서기

관광지 포토존에서 줄을 서지 않고 폰으로 번호표를 받는 서비스예요.
기다리는 동안 다른 곳을 구경하다가 차례가 다가오면 알림을 받고, 정해진 촬영 시간 안에 사진을 찍어요.

## 실행

```bash
npm install
npm run dev      # API 서버(3001) + 화면(5173)을 함께 실행
```

브라우저에서 http://localhost:5173 을 여세요.
발표 때처럼 한 포트로 실행하려면 `npm start`(빌드 후 http://localhost:3001)를 쓰세요.

## 기획서 요구사항 → 기능

| 요구사항 | 구현 |
| --- | --- |
| 1. 줄에 묶이지 않고 다른 활동 | 원격 번호표, 내 앞 팀 수·예상 대기시간, 앞에 2팀 남으면 알림, 호출 배너 |
| 2. 알박기 방지 | 한 팀당 최대 촬영 시간(기본 2분) 타이머, 시간이 끝나면 자동으로 다음 팀 호출 |
| 3. 혼잡 분산 | 포토존별 혼잡도(여유/보통/혼잡) 표시, 호출 후 5분 안에 오지 않으면 순서 넘김 |
| 4. 전국 포토존 | 지역 필터·검색, 포토존 데이터는 `server/db.ts`에서 추가 |

## 화면
- **포토존** — 목록, 혼잡도, 예상 대기
- **내 대기** — 번호표, 호출·촬영 카운트다운
- **현장 관리** — 직원용(PIN 기본값 `1234`, `ADMIN_PIN` 환경변수로 변경)

## 폴더 구조

```
potato/
├── server/              # 백엔드 (Node 내장 http + SQLite)
│   ├── index.ts         # API 서버, 대기열 규칙, SSE 실시간 알림
│   └── db.ts            # 테이블 생성 · 포토존 초기 데이터
├── data/                # SQLite DB 파일 (자동 생성, git 제외)
├── public/              # favicon 등 정적 파일
└── src/
    ├── assets/          # 이미지 · 폰트
    ├── components/      # 여러 화면에서 쓰는 UI (CallBanner, TabBar, ZoneCard, TicketRow)
    ├── pages/           # 화면 단위 (Home, ZonePage, TicketPage, MyTickets, Admin)
    ├── hooks/           # 커스텀 훅 (useLive, useNow, useHashPath)
    ├── utils/           # 포맷 함수 · 라벨 · 알림 · 화면 이동
    ├── routes/          # 주소 → 화면 연결 (AppRouter)
    ├── layouts/         # 공통 레이아웃 (MainLayout: 배너 + 본문 + 탭바)
    ├── services/        # API 요청 · SSE 구독 · localStorage
    ├── style/           # CSS
    ├── types/           # 서버 데이터 타입
    ├── App.tsx          # 루트 컴포넌트
    └── main.tsx         # 진입점
```
