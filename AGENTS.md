# 작업 안내

모두의 플리(MoPL) 프론트엔드입니다. 필요한 문서는 [docs/INDEX.md](./docs/INDEX.md)에서 찾습니다.

백엔드 문서와 코드는 옆 폴더 `../sb14-MoPL-team03-backend`에 있습니다(이름이 바뀌기 전에 받았다면 `../sb14-MoPL-team03`). 읽기만 하고 이 저장소 작업에서 고치지 않습니다. 폴더가 없으면 백엔드 저장소를 같은 위치에 받습니다.

## 폴더

| 폴더 | 내용 |
|---|---|
| `src/pages` | 화면. 그 화면에서만 쓰는 컴포넌트와 테스트를 같은 폴더에 둡니다. |
| `src/layouts` | 헤더와 메뉴, 로그인·관리자 라우트 |
| `src/components/ui` | 버튼, 입력창, 팝업 같은 공통 부품 |
| `src/components` | 여러 화면이 쓰는 서비스 전용 부품 |
| `src/apis` | API 요청과 TanStack Query 훅. 영역마다 파일 하나입니다. |
| `src/apis/generated` | 명세에서 만든 타입. 직접 고치지 않습니다. |
| `src/realtime` | WebSocket(STOMP)과 SSE 연결. 쓰는 법은 [docs/realtime.md](./docs/realtime.md)에 있습니다. |
| `src/stores` | Zustand. 로그인 상태와 실시간 연결 상태가 있습니다. |
| `src/mocks` | MSW Mock 서버와 데이터 |
| `openapi` | API 명세 초안과 변환 스크립트 |

경로 별칭 `@`는 `src`입니다. 라우트는 `src/App.tsx`에 모여 있습니다.

## 규칙

- 화면의 기준은 와이어프레임입니다. 핀과 유즈케이스 패널은 설명용이라 옮기지 않습니다.
- 요구사항에 없는 동작은 만들지 않고 팀에 묻습니다.
- 서버 데이터는 TanStack Query로만 다룹니다. Zustand에는 로그인 상태처럼 앱 전체가 쓰는 값만 둡니다.
- 요청은 `src/apis/client.ts`의 `client`로 보냅니다. 토큰, CSRF 헤더, 401 재발급을 여기서 처리합니다.
- 액세스 토큰은 메모리에만 둡니다. 새로고침하면 재발급 API로 로그인을 이어 갑니다.
- API 타입은 `src/apis/types.ts`에 이름을 붙여 씁니다. 명세가 바뀌면 `npm run api:generate`를 실행합니다.
- 커서 목록은 `cursorPaging`과 `InfiniteScroll`을 씁니다. `InfiniteScroll`에는 높이를 정하는 클래스를 넘깁니다.
- 로딩, 빈 상태, 오류는 `StateMessage.tsx`의 `Loading`, `Empty`, `ErrorState`로 보여줍니다.
- 색과 글자 크기는 `src/index.css`에 정한 값을 씁니다. Tailwind 기본 색은 꺼 두었습니다.
- 화면과 API 코드에서 Mock인지 확인하지 않습니다. 새 API의 Mock은 `src/mocks/handlers`의 영역별 파일에 더합니다. 새 영역이면 파일을 만들고 `index.ts`에 넣습니다. Mock에 없는 API를 부르면 501 오류가 납니다.
- 두 곳 이상에서 쓸 때 공통으로 뺍니다.

## 새 화면 만들기

1. [docs/screens](./docs/screens/README.md)에서 라우트와 쓰는 API를 확인합니다.
2. `src/apis`에 훅을, `src/mocks/handlers`에 Mock을 더합니다.
3. `src/pages`에 화면을 만들고 `src/App.tsx`에 라우트를 더합니다.
4. 핵심 동작을 테스트합니다. `src/test/renderApp.tsx`로 앱을 띄우고 화면에 보이는 것으로 확인합니다.
5. `docs/screens`의 구현 여부를 고칩니다.

## 끝내기 전 확인

```bash
npm run lint && npm run typecheck && npm test && npm run build
```

커밋과 PR 규칙은 [CONTRIBUTING.md](./CONTRIBUTING.md)를 따릅니다.
