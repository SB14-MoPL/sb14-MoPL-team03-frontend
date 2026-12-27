# API 명세

`openapi.json`은 프론트엔드 개발용 **초안**입니다. 백엔드 저장소 docs에 기준본이 생기면 그 파일로 바꾸고, `build.mjs`와 `source/`는 지웁니다.

| 파일 | 내용 |
|---|---|
| `source/original.json` | 제공받은 원본 Swagger 사본 |
| `source/v4-design.json` | 팀 v4 API 설계 사본 |
| `build.mjs` | 두 파일로 `openapi.json`을 만드는 스크립트 |
| `openapi.json` | 결과물. 직접 고치지 않습니다. |

```bash
npm run api:build      # openapi.json 다시 만들기
npm run api:generate   # src/apis/generated/schema.ts 다시 만들기
```

명세를 바꾸려면 `build.mjs`나 `source/v4-design.json`을 고치고 두 명령을 차례로 실행합니다.

## 정한 기준

경로는 v4 설계를 따르고, 공통 형식은 원본 Swagger를 따릅니다. 원본과 경로가 같은 API는 파라미터와 필드 이름도 원본을 쓰고, v4에만 있는 것은 더합니다.

## v4 설계에서 바꾼 것

| 대상 | 바꾼 내용 |
|---|---|
| 스키마 이름 | 원본에 같은 뜻의 DTO가 있으면 그 이름을 씁니다. (`Error` → `ErrorResponse`, `Content` → `ContentDto` 등) 이름 없이 적힌 요청 본문에도 원본 DTO 이름을 붙였습니다. |
| 정렬 방향 | `ASCENDING` / `DESCENDING` |
| 커서 목록 요청 | `cursor`, `idAfter`, `limit`, `sortDirection`. `limit`과 `sortDirection`은 필수입니다. |
| 커서 목록 응답 | `data`, `nextCursor`, `nextIdAfter`, `hasNext`, `totalCount`, `sortBy`, `sortDirection`. 알림은 `unreadCount`, `readThrough`가 더 있습니다. |
| 오류 응답 | `exceptionName`, `message`, `details`. 형식이 다른 v4의 오류 예시는 뺐습니다. |
| 로그인 | 요청은 form-urlencoded, 응답은 `JwtDto`에 `temporaryPasswordUsed`를 더한 형식 |
| 인증 표시 | 요청마다 적힌 `X-XSRF-TOKEN` 헤더를 보안 항목 `CsrfToken`으로 옮겼습니다. 재발급 쿠키 이름은 `REFRESH_TOKEN`입니다. |
| 작품 정렬 | `createdAt`, `rate`. 원본의 `watcherCount`는 요구사항에서 빠져 넣지 않았습니다. |
| 플레이리스트 정렬 | `updatedAt`, `likes`. 원본의 `subscribeCount`는 요구사항에서 빠져 넣지 않았습니다. 작품별 목록에는 `relevance`가 더 있습니다. |
| 검색어 | `keywordLike`는 최대 50자 |
| `UserDto` | `isLocked` → `locked` (잠금 요청 본문도 같음) |
| `ConversationDto` | `lastMessage` → `lastestMessage` (원본 철자) |
| `ContentDto` | `averageRating`은 null이 아닌 숫자이고, 리뷰가 없으면 0 |
| `NotificationDto` | 원본의 `level` 유지 |
| `UserProfileDto` | 원본 `UserDto` 필드에 v4 프로필 필드를 더하고 `email`은 뺐습니다. 다른 회원도 보는 응답이기 때문입니다. 본인 정보(`UserDto`, `JwtDto`)와 관리자 회원 목록에는 `email`이 있습니다. |
| `WatchingSessionDto` | 원본 필드에 `roomId`를 더했습니다. 세션이 없으면 null입니다. |
| 팔로우 수 | 원본처럼 숫자 하나를 돌려줍니다. |
| 첫 DM | 원본처럼 `ConversationDto`를 돌려줍니다. |
| 권한 변경, 계정 잠금 | 원본처럼 본문 없는 204 |

## 새로 더한 것

작품 상세 응답(`ContentDetailDto`)에 `myReview`를 더했습니다. 로그인한 회원이 쓴 리뷰이고, 없으면 null입니다. 리뷰 목록을 끝까지 읽지 않아도 내 리뷰를 보여주기 위한 필드입니다.

플레이리스트 만들기(`POST /api/playlists`)는 영상을 여러 개 받습니다. `url` 하나를 `urls` 배열로 바꿨고, 하나라도 실패하면 플레이리스트를 만들지 않습니다. 같은 영상이 겹치면 영상 추가와 같은 409입니다. 백엔드와 맞춰야 합니다.

## 원본과 다른 채로 둔 것

백엔드와 맞춰야 합니다.

| API | v4 설계 | 원본 |
|---|---|---|
| `GET /api/playlists` | 작품별로 묶은 목록 | 플레이리스트 목록 |
| `GET /api/follows/followed-by-me` | 관계가 없으면 null | 없으면 404 |
| `GET /api/conversations/with` | 대화가 없으면 null | 없으면 404 |
| `POST /api/auth/reset-password` | 202와 결과 본문 | 본문 없는 204 |

원본에만 있고 v4 설계에 없는 API는 넣지 않았습니다.

- `POST`, `DELETE /api/playlists/{playlistId}/contents/{contentId}`
- `GET /api/contents/{contentId}/watching-sessions`
- `DELETE /api/notifications/{notificationId}`
