# 화면 지도

화면을 만들거나 고치면 구현 여부와 내용을 함께 고칩니다. 모양은 [와이어프레임](../wireframe/mopl-wireframe.html), API 형식은 [명세](../../openapi/README.md)를 봅니다.

| 화면 | 라우트 | 볼 수 있는 사람 | 구현 |
|---|---|---|---|
| [로그인](#로그인) | `/sign-in` | 로그인 전 | 완료 (소셜 로그인 제외) |
| [회원가입](#회원가입) | `/sign-up` | 로그인 전 | 완료 |
| [비밀번호 초기화](#비밀번호-초기화) | `/reset-password` | 로그인 전 | 준비 중 |
| [새 비밀번호 정하기](#새-비밀번호-정하기) | `/change-password` | 회원 | 준비 중 |
| [작품 목록](#작품-목록) | `/contents` | 회원 | 완료 (관리자 기능 제외) |
| [작품 상세](#작품-상세) | `/contents/:contentId` | 회원 | 일부 (관련 플레이리스트 제외) |
| [플레이리스트](#플레이리스트) | `/playlists` | 회원 | 준비 중 |
| [플레이리스트 상세](#플레이리스트-상세) | `/playlists/:playlistId` | 회원 | 준비 중 |
| [시청룸](#시청룸) | `/rooms/:roomId` | 회원 | 일부 (영상과 채팅 제외) |
| [프로필](#프로필) | `/profiles/:userId` | 회원 | 완료 |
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
- API: `GET /api/contents/{contentId}`, `GET`·`POST /api/reviews`, `PATCH`·`DELETE /api/reviews/{reviewId}`, `GET`·`POST /api/rooms`, `POST /api/rooms/{roomId}/members`
- 상태: 불러오는 중, 상세, 오류. 리뷰 창은 목록, 작성·수정, 삭제 확인을 오갑니다.
- 리뷰 작성자를 누르면 [프로필 팝업](#프로필)이 열립니다.
- 내 리뷰는 `myReview`로 받아 목록 맨 위에 따로 보여줍니다. 내 리뷰가 있으면 작성 버튼이 없습니다.
- 관리자는 다른 회원의 리뷰도 수정하고 삭제할 수 있습니다.
- 활성 시청룸을 보여주고, 여기서 시청룸을 만들거나 입장합니다. 거절되면 이유를 창으로 알립니다.
- 남은 일: 관련 플레이리스트(`GET /api/contents/{contentId}/playlists`)

## 플레이리스트

- API: `GET`·`POST /api/playlists`, `POST /api/videos/preview`, `GET /api/contents`

## 플레이리스트 상세

- API: `GET`·`PATCH`·`DELETE /api/playlists/{playlistId}`와 그 아래 `items`, `reaction`, `comments`, `subscription`

## 시청룸

- 코드: `src/pages/room`. 만들기와 입장 거절 안내는 `src/components`에 있습니다.
- API: `GET /api/rooms/{roomId}`, `POST /api/rooms/{roomId}/members`, `DELETE /api/rooms/{roomId}/members/me`, `POST /api/rooms/{roomId}/close`, WebSocket `/sub/rooms/{roomId}/events`
- 상태: 입장 전, 불러오는 중, 방 화면, 나가기·종료 확인, 오류
- 이 창의 참여 정보는 `src/stores/roomStore.ts`에, 방 상태는 Query 캐시에 있습니다. 이벤트는 `roomEvents.ts`가 버전 순서대로 반영하고, 버전이 비면 방 상태를 다시 조회합니다. 조회하지 못하면 보던 화면 위에 안내와 다시 시도 버튼을 보여줍니다.
- 새로고침하거나 연결이 끊기면 퇴장되고, 같은 주소에서 직접 다시 입장합니다.
- 다른 화면으로 가려면 나갈지 먼저 묻습니다. 로그아웃은 묻지 않습니다.
- 나가기와 방 종료는 성공했거나 방이 이미 끝났을 때(404, 410, 퇴장은 409도)만 화면을 옮깁니다. 다른 오류면 방에 남아 이유를 알립니다.
- 입장 응답이 오기 전에 다시 연결되거나 로그인이 바뀌면 그 응답은 버립니다.
- 남은 일: 영상 목록과 같이 재생, 채팅, 방장 재접속

## 프로필

- 코드: `src/pages/profile`, 팝업은 `src/components/ProfilePopup.tsx`
- API: `GET`·`PATCH /api/users/{userId}`, `GET /api/users/{userId}/playlists`, `POST /api/follows`, `DELETE /api/follows/{followId}`
- 상태: 불러오는 중, 프로필, 오류. 플레이리스트는 탭마다 불러오는 중, 목록, 결과 없음, 오류가 있습니다.
- 팔로우 상태, 팔로워·팔로우 수, 시청 중인 작품은 `GET /api/users/{userId}` 응답에 모두 들어 있습니다. 그래서 팔로우 수 조회와 `watching-sessions` API는 따로 부르지 않습니다.
- 내 프로필에는 수정 버튼이, 다른 회원의 프로필에는 팔로우와 메시지 보내기 버튼이 있습니다. 메시지 보내기는 `/conversations?userId={userId}`로 갑니다.
- 회원의 이름이나 사진을 보여주는 화면에서는 `ProfilePopup`으로 감쌉니다. 누르면 그 자리에 팝업이 열립니다. 프로필과 같은 데이터를 써서 팔로우 상태가 함께 바뀝니다.
- 남은 일: 플레이리스트 한 줄(`PlaylistRow.tsx`)을 공통 카드로 바꾸기, 시청룸에서 팝업의 다른 화면 버튼을 누를 때 나갈지 확인하기

## 메시지

- API: `/api/conversations` 아래 전체. 메시지 전송은 WebSocket입니다.

## 사용자 관리

- API: `GET /api/users`, `PATCH /api/users/{userId}/role`, `PATCH /api/users/{userId}/locked`

## 공통 헤더와 메뉴

- 코드: `src/layouts`
- API: `POST /api/auth/sign-out`
- 좁은 화면에서는 왼쪽 메뉴를 서랍으로 엽니다. 와이어프레임에는 모바일 화면이 없어 따로 정한 모양입니다.
- 남은 일: 알림함(`GET /api/notifications`, `POST /api/notifications/read-all`, `GET /api/sse`), 공개 채팅(`GET /api/public-chats`, `GET /api/rooms`, WebSocket)
