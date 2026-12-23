# MoPL Frontend

모두의 플리 프론트엔드입니다. (SB14 Team 03)

React 19, TypeScript, Vite, Tailwind CSS 4, React Router 7, TanStack Query 5, Zustand 5를 씁니다.

## 실행

Node 24 이상이 필요합니다.

```bash
npm ci
npm run dev     # http://localhost:5173
```

처음에는 백엔드 없이 Mock 데이터로 실행됩니다. 아래 계정으로 로그인합니다.

| 역할 | 이메일 | 비밀번호 |
|---|---|---|
| 일반 회원 | `jisu@example.com` | `password123` |
| 관리자 | `admin@example.com` | `password123` |

비밀번호를 초기화하면 메일 대신 임시 비밀번호 `temp-1234`를 씁니다.

Mock 데이터는 브라우저 탭에 저장됩니다. 처음 상태로 돌리려면 탭을 새로 엽니다.

### 백엔드에 연결

백엔드를 `localhost:8080`에 띄운 뒤 `.env`를 만들고 값을 바꿉니다.

```bash
cp .env.example .env    # VITE_USE_MOCK=false 로 변경
npm run dev
```

`/api` 요청과 `/ws` WebSocket은 Vite proxy가 백엔드로 넘기므로 CORS 설정이 필요 없습니다.

## 명령

| 명령 | 하는 일 |
|---|---|
| `npm run dev` | 개발 서버 |
| `npm run build` | 타입 검사 후 운영 빌드. Mock은 들어가지 않습니다. |
| `npm run lint` | ESLint, Prettier 검사 |
| `npm run format` | Prettier로 포맷 |
| `npm run typecheck` | 타입 검사 |
| `npm test` | 테스트 |
| `npm run api:build` | `openapi/openapi.json` 다시 만들기 |
| `npm run api:generate` | 명세에서 API 타입 다시 만들기 |

## 문서

- [문서 목록](./docs/INDEX.md)
- [협업 규칙](./CONTRIBUTING.md)
- [구조와 코드 규칙](./AGENTS.md)
