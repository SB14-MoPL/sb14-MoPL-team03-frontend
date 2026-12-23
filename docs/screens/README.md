# 화면 지도

화면을 만들거나 고치면 구현 여부와 내용을 함께 고칩니다. 모양은 [와이어프레임](../wireframe/mopl-wireframe.html), API 형식은 [명세](../../openapi/README.md)를 봅니다.

| 화면 | 라우트 | 볼 수 있는 사람 | 구현 |
|---|---|---|---|
| [로그인](#로그인) | `/sign-in` | 로그인 전 | 완료 (소셜 로그인 제외) |
| [회원가입](#회원가입) | `/sign-up` | 로그인 전 | 완료 |
| [비밀번호 초기화](#비밀번호-초기화) | `/reset-password` | 로그인 전 | 준비 중 |
| [새 비밀번호 정하기](#새-비밀번호-정하기) | `/change-password` | 회원 | 준비 중 |
| [작품 목록](#작품-목록) | `/contents` | 회원 | 완료 (관리자 기능 제외) |
| [작품 상세](#작품-상세) | `/contents/:contentId` | 회원 | 일부 (시청룸 제외) |
| [플레이리스트](#플레이리스트) | `/playlists` | 회원 | 완료 |
| [플레이리스트 상세](#플레이리스트-상세) | `/playlists/:playlistId` | 회원 | 완료 |
| [시청룸](#시청룸) | `/rooms/:roomId` | 회원 | 준비 중 |
| [프로필](#프로필) | `/profiles/:userId` | 회원 | 준비 중 |
| [메시지](#메시지) | `/conversations`, `/conversations/:conversationId` | 회원 | 준비 중 |
| [사용자 관리](#사용자-관리) | `/admin/users` | 관리자 | 준비 중 |
| [공통 헤더와 메뉴](#공통-헤더와-메뉴) | 로그인한 모든 화면 | 회원 | 일부 (알림, 공개 채팅 제외) |

`/`는 `/contents`로 보냅니다. 로그인하지 않고 회원 화면을 열면 `/sign-in`으로, 관리자가 아닌데 관리자 화면을 열면 `/contents`로 보냅니다.

## 로그인

- 코드: `src/pages/auth/SignInPage.tsx`
- API: `POST /api/auth/sign-in`
- 상태: 입력 중, 로그인 중, 실패 문구
- 성공하면 `/contents`로, 임시 비밀번호로 로그인했으면 `/change-password`로 갑니다.
- 남은 일: 구글·카카오 로그인(심화). 버튼은 준비 중 안내만 띄웁니다.

## 회원가입

- 코드: `src/pages/auth/SignUpPage.tsx`
- API: `POST /api/users`
- 상태: 입력 중, 칸별 입력 오류, 가입 중, 실패 문구(이미 가입한 이메일 등)

## 비밀번호 초기화

- API: `POST /api/auth/reset-password`, `POST /api/auth/sign-in`

## 새 비밀번호 정하기

- API: `PATCH /api/users/{userId}/password`

## 작품 목록

- 코드: `src/pages/contents`
- API: `GET /api/contents`
- 상태: 불러오는 중, 목록, 이어서 불러오는 중, 이어서 불러오기 실패, 결과 없음, 오류
- 유형(전체·영화·TV 시리즈·스포츠), 검색어, 정렬(최신순·평점순)을 바꾸면 처음부터 다시 불러옵니다.
- 남은 일: 관리자의 작품 등록·수정·삭제(`POST`, `PATCH`, `DELETE /api/contents`)

## 작품 상세

- 코드: `src/pages/content-detail`
- API: `GET /api/contents/{contentId}`, `GET`·`POST /api/reviews`, `PATCH`·`DELETE /api/reviews/{reviewId}`, `GET /api/contents/{contentId}/playlists`(`view=DETAIL`)
- 상태: 불러오는 중, 상세, 오류. 리뷰 창은 목록, 작성·수정, 삭제 확인을 오갑니다. 관련 플레이리스트는 불러오는 중, 목록, 없음, 검색 결과 없음, 오류가 따로 있습니다.
- 내 리뷰는 `myReview`로 받아 목록 맨 위에 따로 보여줍니다. 내 리뷰가 있으면 작성 버튼이 없습니다.
- 관련 플레이리스트는 제목과 작성자로 찾고, 관련도순(좋아요에서 싫어요를 뺀 순서)이 기본입니다. 정해진 높이 안에서 5개씩 이어서 불러옵니다. 제목 옆에는 검색과 상관없이 전체 개수를 보여줍니다.
- 관리자는 다른 회원의 리뷰도 수정하고 삭제할 수 있습니다.
- 남은 일: 활성 시청룸(`GET`·`POST /api/rooms`)

## 플레이리스트

- 코드: `src/pages/playlists`, 만들기 창은 `src/pages/content-detail/CreatePlaylistDialog.tsx`, 카드는 `src/components/PlaylistCard.tsx`
- API: `GET`·`POST /api/playlists`, `GET /api/contents/{contentId}/playlists`(`view=TAB`), `POST /api/videos/preview`
- 상태: 불러오는 중, 목록, 이어서 불러오는 중, 이어서 불러오기 실패, 결과 없음, 오류
- 작품별로 묶어 4개씩 보여주고, 묶음마다 옆으로 스크롤하면 5개씩 이어서 불러옵니다. 작품 순서는 고정이고 정렬은 묶음 안에만 적용됩니다.
- 유형, 검색어(플레이리스트 제목·작품 제목·작성자), 정렬(최신순·좋아요순)을 바꾸면 처음부터 다시 불러옵니다.
- 만들기 버튼은 작품 상세에만 있습니다. 보고 있는 작품에 연결되고, 첫 영상의 링크를 확인해야 만들 수 있습니다.
- Mock에서 `https://youtu.be/dQ1moplLOCK`은 재생할 수 없는 영상입니다. 다른 유튜브 링크는 모두 쓸 수 있습니다.

## 플레이리스트 상세

- 코드: `src/pages/playlist-detail`, 유튜브 플레이어 스크립트는 `src/components/youtubeApi.ts`에서 불러옵니다.
- API: `GET`·`PATCH`·`DELETE /api/playlists/{playlistId}`, `GET`·`POST /api/playlists/{playlistId}/items`, `DELETE /api/playlists/{playlistId}/items/{itemId}`, `PUT`·`DELETE /api/playlists/{playlistId}/reaction`, `POST`·`DELETE /api/playlists/{playlistId}/subscription`, `GET`·`POST /api/playlists/{playlistId}/comments`, `PATCH`·`DELETE /api/playlists/{playlistId}/comments/{commentId}`
- 상태: 불러오는 중, 상세, 오류(없거나 삭제된 플레이리스트 포함). 영상과 댓글은 이어서 불러오는 중, 이어서 불러오기 실패가 따로 있고, 댓글은 없을 때와 오류 화면도 있습니다.
- 영상은 추가한 순서로 5개씩 이어서 불러옵니다. 첫 5개는 상세 응답에 들어 있습니다. 영상을 추가하면 끝까지 불러와 새 영상을 보여줍니다.
- 영상을 누르면 오른쪽 아래 작은 플레이어로 재생합니다. 이 화면을 나가면 닫힙니다. 서버에 저장하는 값은 없습니다.
- 제목·설명 수정, 삭제, 영상 추가와 빼기는 작성자와 관리자에게만 보입니다.
- 좋아요와 싫어요는 하나만 고를 수 있고, 같은 버튼을 다시 누르면 취소됩니다. 구독 버튼은 다른 회원의 플레이리스트에만 보입니다. 숫자와 버튼은 응답을 기다리지 않고 바뀝니다.
- 댓글은 최신순이 기본이고 10개씩 이어서 불러옵니다. 댓글을 쓰면 최신순 첫 페이지로 돌아갑니다. 수정과 삭제는 작성자와 관리자에게만 보입니다.
- Mock에서는 `등대 예고편 모음`의 앞 세 영상만 실제로 재생됩니다. 나머지는 재생할 수 없다는 안내가 나옵니다.

## 시청룸

- API: `/api/rooms/{roomId}` 아래 전체. 재생, 채팅, 참여자 변경은 WebSocket입니다.

## 프로필

- API: `GET`·`PATCH /api/users/{userId}`, `GET /api/users/{userId}/playlists`, `/api/follows`, `GET /api/users/{watcherId}/watching-sessions`

## 메시지

- API: `/api/conversations` 아래 전체. 메시지 전송은 WebSocket입니다.

## 사용자 관리

- API: `GET /api/users`, `PATCH /api/users/{userId}/role`, `PATCH /api/users/{userId}/locked`

## 공통 헤더와 메뉴

- 코드: `src/layouts`
- API: `POST /api/auth/sign-out`
- 좁은 화면에서는 왼쪽 메뉴를 서랍으로 엽니다. 와이어프레임에는 모바일 화면이 없어 따로 정한 모양입니다.
- 남은 일: 알림함(`GET /api/notifications`, `POST /api/notifications/read-all`, `GET /api/sse`), 공개 채팅(`GET /api/public-chats`, `GET /api/rooms`, WebSocket)
