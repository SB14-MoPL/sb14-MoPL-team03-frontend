# 화면 지도

화면을 만들거나 고치면 구현 여부와 내용을 함께 고칩니다. 모양은 [와이어프레임](../wireframe/mopl-wireframe.html), API 형식은 [명세](../../openapi/README.md)를 봅니다.

| 화면 | 라우트 | 볼 수 있는 사람 | 구현 |
|---|---|---|---|
| [로그인](#로그인) | `/sign-in` | 로그인 전 | 완료 (소셜 로그인 제외) |
| [회원가입](#회원가입) | `/sign-up` | 로그인 전 | 완료 |
| [비밀번호 초기화](#비밀번호-초기화) | `/reset-password` | 로그인 전 | 완료 |
| [새 비밀번호 정하기](#새-비밀번호-정하기) | `/change-password` | 회원 | 완료 |
| [작품 목록](#작품-목록) | `/contents` | 회원 | 완료 |
| [작품 상세](#작품-상세) | `/contents/:contentId` | 회원 | 일부 (작품 정보와 리뷰) |
| [플레이리스트](#플레이리스트) | `/playlists` | 회원 | 준비 중 |
| [플레이리스트 상세](#플레이리스트-상세) | `/playlists/:playlistId` | 회원 | 준비 중 |
| [시청룸](#시청룸) | `/rooms/:roomId` | 회원 | 준비 중 |
| [프로필](#프로필) | `/profiles/:userId` | 회원 | 완료 |
| [메시지](#메시지) | `/conversations`, `/conversations/:conversationId` | 회원 | 완료 |
| [사용자 관리](#사용자-관리) | `/admin/users` | 관리자 | 완료 |
| [공통 헤더와 메뉴](#공통-헤더와-메뉴) | 로그인한 모든 화면 | 회원 | 일부 (공개 채팅 제외) |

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

- 코드: `src/pages/auth/ResetPasswordPage.tsx`
- API: `POST /api/auth/reset-password`, `POST /api/auth/sign-in`
- 상태: 이메일 입력, 요청 중, 재요청 대기(남은 시간), 임시 비밀번호 입력, 로그인 중, 실패 문구
- 가입하지 않은 이메일이어도 같은 안내를 보여줍니다.
- 남은 시간은 202 응답의 `retryAfterSeconds`와 429 응답의 `Retry-After`로 셉니다.

## 새 비밀번호 정하기

- 코드: `src/pages/auth/ChangePasswordPage.tsx`
- API: `PATCH /api/users/{userId}/password`
- 상태: 입력 중, 칸별 입력 오류, 변경 중, 실패 문구
- 나중에 하기는 요청 없이 `/contents`로 갑니다. 임시 비밀번호가 그대로 비밀번호가 됩니다.

## 작품 목록

- 코드: `src/pages/contents`, `src/components/ContentFormDialog.tsx`
- API: `GET`·`POST /api/contents`, `PATCH`·`DELETE /api/contents/{contentId}`
- 상태: 불러오는 중, 목록, 이어서 불러오는 중, 이어서 불러오기 실패, 결과 없음, 오류
- 유형(전체·영화·TV 시리즈·스포츠), 검색어, 정렬(최신순·평점순)을 바꾸면 처음부터 다시 불러옵니다.
- 관리자에게는 헤더의 콘텐츠 등록 버튼과 카드의 옵션 메뉴(수정, 삭제)가 보입니다. 유형은 등록할 때만 고를 수 있습니다.

## 작품 상세

- 코드: `src/pages/content-detail`
- API: `GET /api/contents/{contentId}`, `GET`·`POST /api/reviews`, `PATCH`·`DELETE /api/reviews/{reviewId}`
- 상태: 불러오는 중, 상세, 오류. 리뷰 창은 목록, 작성·수정, 삭제 확인을 오갑니다.
- 리뷰 작성자를 누르면 [프로필 팝업](#프로필)이 열립니다.
- 내 리뷰는 `myReview`로 받아 목록 맨 위에 따로 보여줍니다. 내 리뷰가 있으면 작성 버튼이 없습니다.
- 관리자는 다른 회원의 리뷰도 수정하고 삭제할 수 있습니다.
- 남은 일: 활성 시청룸(`GET`·`POST /api/rooms`), 관련 플레이리스트(`GET /api/contents/{contentId}/playlists`)

## 플레이리스트

- API: `GET`·`POST /api/playlists`, `POST /api/videos/preview`, `GET /api/contents`

## 플레이리스트 상세

- API: `GET`·`PATCH`·`DELETE /api/playlists/{playlistId}`와 그 아래 `items`, `reaction`, `comments`, `subscription`

## 시청룸

- API: `/api/rooms/{roomId}` 아래 전체. 재생, 채팅, 참여자 변경은 WebSocket입니다.

## 프로필

- 코드: `src/pages/profile`, 팝업은 `src/components/ProfilePopup.tsx`
- API: `GET`·`PATCH /api/users/{userId}`, `GET /api/users/{userId}/playlists`, `POST /api/follows`, `DELETE /api/follows/{followId}`
- 상태: 불러오는 중, 프로필, 오류. 플레이리스트는 탭마다 불러오는 중, 목록, 결과 없음, 오류가 있습니다.
- 팔로우 상태, 팔로워·팔로우 수, 시청 중인 작품은 `GET /api/users/{userId}` 응답에 모두 들어 있습니다. 그래서 팔로우 수 조회와 `watching-sessions` API는 따로 부르지 않습니다.
- 내 프로필에는 수정 버튼이, 다른 회원의 프로필에는 팔로우와 메시지 보내기 버튼이 있습니다. 메시지 보내기는 `/conversations?userId={userId}`로 갑니다.
- 회원의 이름이나 사진을 보여주는 화면에서는 `ProfilePopup`으로 감쌉니다. 누르면 그 자리에 팝업이 열립니다. 프로필과 같은 데이터를 써서 팔로우 상태가 함께 바뀝니다.
- 남은 일: 플레이리스트 한 줄(`PlaylistRow.tsx`)을 공통 카드로 바꾸기, 시청룸에서 팝업의 다른 화면 버튼을 누를 때 나갈지 확인하기

## 메시지

- 코드: `src/pages/conversations`
- API: `/api/conversations` 아래 전체, `GET /api/users/{userId}`(첫 메시지를 쓸 때 상대 이름), WebSocket `/pub`·`/sub/conversations/{conversationId}/direct-messages`, `GET /api/sse`
- 상태: 대화 목록과 대화 각각 불러오는 중, 목록, 오류. 대화 목록에는 결과 없음, 이어서 불러오기가 있습니다.
- `/conversations?userId={userId}`로 들어오면 그 회원과의 대화를 엽니다. 대화가 없으면 첫 메시지를 쓰는 상태로 열고, 보낼 때 대화가 생깁니다. 프로필의 메시지 버튼이 이 주소를 씁니다.
- 첫 메시지를 쓰는 중에 상대가 먼저 보내면 쓰던 글을 그대로 둔 채 그 대화를 엽니다.
- 대화를 열어 둔 동안 받은 메시지는 바로 읽음으로 바꿉니다. 저장에 실패하면 두 번 더 시도하고, 그래도 실패하면 목록에 안 읽음 표시를 남깁니다. 닫힌 대화의 메시지는 SSE로 받아 대화 목록을 다시 불러옵니다.
- WebSocket 전송에는 응답이 없습니다. 보낸 뒤에 본문이 같은 내 메시지가 돌아오면 입력칸을 비우고, 5초 안에 오지 않으면 오류를 알리고 글을 남깁니다.
- 좁은 화면에서는 목록과 대화 중 하나만 보여줍니다.

## 사용자 관리

- 코드: `src/pages/admin-users`
- API: `GET /api/users`, `PATCH /api/users/{userId}/role`, `PATCH /api/users/{userId}/locked`
- 상태: 불러오는 중, 목록, 이어서 불러오는 중, 이어서 불러오기 실패, 결과 없음, 오류, 잠금·권한 변경 확인
- 이름과 이메일은 `keywordLike` 하나로 검색하고, 최근에 가입한 회원부터 보여줍니다.
- 자기 자신의 잠금과 권한 버튼은 누를 수 없습니다.

## 공통 헤더와 메뉴

- 코드: `src/layouts`
- API: `POST /api/auth/sign-out`, `GET /api/notifications`, `POST /api/notifications/read-all`, `GET /api/sse`
- 알림함 상태: 불러오는 중, 목록, 이어서 불러오는 중, 결과 없음, 오류
- 알림함을 열면 목록을 다시 불러와 거기까지 읽음으로 바꿉니다. 여는 조회 중이나 연 뒤에 온 알림은 다시 열 때까지 안 읽음으로 남습니다. 읽음으로 바꾸지 못하면 알리고 다시 열 때 다시 시도합니다. 알림은 눌러도 이동하지 않습니다.
- 좁은 화면에서는 왼쪽 메뉴를 서랍으로 엽니다. 와이어프레임에는 모바일 화면이 없어 따로 정한 모양입니다.
- 남은 일: 공개 채팅(`GET /api/public-chats`, `GET /api/rooms`, WebSocket)
