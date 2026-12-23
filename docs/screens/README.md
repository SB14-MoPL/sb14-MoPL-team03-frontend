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
| [플레이리스트](#플레이리스트) | `/playlists` | 회원 | 완료 |
| [플레이리스트 상세](#플레이리스트-상세) | `/playlists/:playlistId` | 회원 | 일부 (반응, 댓글, 구독 제외) |
| [시청룸](#시청룸) | `/rooms/:roomId` | 회원 | 완료 |
| [프로필](#프로필) | `/profiles/:userId` | 회원 | 완료 |
| [메시지](#메시지) | `/conversations`, `/conversations/:conversationId` | 회원 | 준비 중 |
| [사용자 관리](#사용자-관리) | `/admin/users` | 관리자 | 준비 중 |
| [공통 헤더와 메뉴](#공통-헤더와-메뉴) | 로그인한 모든 화면 | 회원 | 일부 (알림 제외) |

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

- 코드: `src/pages/playlists`, 만들기 창은 `src/pages/content-detail/CreatePlaylistDialog.tsx`, 카드는 `src/components/PlaylistCard.tsx`
- API: `GET`·`POST /api/playlists`, `GET /api/contents/{contentId}/playlists`(`view=TAB`), `POST /api/videos/preview`
- 상태: 불러오는 중, 목록, 이어서 불러오는 중, 이어서 불러오기 실패, 결과 없음, 오류
- 작품별로 묶어 4개씩 보여주고, 묶음마다 옆으로 스크롤하면 5개씩 이어서 불러옵니다. 작품 순서는 고정이고 정렬은 묶음 안에만 적용됩니다.
- 유형, 검색어(플레이리스트 제목·작품 제목·작성자), 정렬(최신순·좋아요순)을 바꾸면 처음부터 다시 불러옵니다.
- 만들기 버튼은 작품 상세에만 있습니다. 보고 있는 작품에 연결되고, 첫 영상의 링크를 확인해야 만들 수 있습니다.
- Mock에서 `https://youtu.be/dQ1moplLOCK`은 재생할 수 없는 영상입니다. 다른 유튜브 링크는 모두 쓸 수 있습니다.

## 플레이리스트 상세

- 코드: `src/pages/playlist-detail`, 유튜브 플레이어 스크립트는 `src/components/youtubeApi.ts`에서 불러옵니다.
- API: `GET`·`PATCH`·`DELETE /api/playlists/{playlistId}`, `GET`·`POST /api/playlists/{playlistId}/items`, `DELETE /api/playlists/{playlistId}/items/{itemId}`
- 상태: 불러오는 중, 상세, 오류(없거나 삭제된 플레이리스트 포함). 영상은 이어서 불러오는 중, 이어서 불러오기 실패가 따로 있습니다.
- 영상은 추가한 순서로 5개씩 이어서 불러옵니다. 첫 5개는 상세 응답에 들어 있습니다. 영상을 추가하면 끝까지 불러와 새 영상을 보여줍니다.
- 영상을 누르면 오른쪽 아래 작은 플레이어로 재생합니다. 이 화면을 나가면 닫힙니다. 서버에 저장하는 값은 없습니다.
- 제목·설명 수정, 삭제, 영상 추가와 빼기는 작성자와 관리자에게만 보입니다.
- Mock에서는 `등대 예고편 모음`의 앞 세 영상만 실제로 재생됩니다. 나머지는 재생할 수 없다는 안내가 나옵니다.
- 남은 일: 반응(`reaction`), 댓글(`comments`), 구독(`subscription`)

## 시청룸

- 코드: `src/pages/room`. 만들기와 입장 거절 안내는 `src/components`에 있습니다.
- API: `GET /api/rooms/{roomId}`, `POST /api/rooms/{roomId}/members`, `DELETE /api/rooms/{roomId}/members/me`, `POST /api/rooms/{roomId}/close`, `PUT /api/rooms/{roomId}/queue`, `POST`·`DELETE /api/rooms/{roomId}/queue/items`, `GET /api/contents/{contentId}/playlists?view=ROOM`, WebSocket `/pub/rooms/{roomId}/playback`, `/sub/rooms/{roomId}/events`, `/pub`·`/sub/rooms/{roomId}/chat`
- 상태: 입장 전, 불러오는 중, 방 화면, 방장 재접속 대기, 나가기·종료 확인, 오류
- 이 창의 참여 정보는 `src/stores/roomStore.ts`에, 방 상태는 Query 캐시에 있습니다. 이벤트는 `roomEvents.ts`가 버전 순서대로 반영하고, 버전이 비면 방 상태를 다시 조회합니다. 조회하지 못하면 보던 화면 위에 안내와 다시 시도 버튼을 보여줍니다.
- 새로고침하거나 연결이 끊기면 참여자는 퇴장되고, 같은 주소에서 직접 다시 입장합니다. 방장은 자동으로 돌아옵니다. 창을 닫았다면 30초 안에 같은 방에 입장하면 됩니다. 직접 끝냈거나 종료된 방에는 자동으로 돌아가지 않고, 돌아가지 못하면 직접 입장하는 안내로 바뀝니다.
- 방장의 연결이 끊기면 영상을 멈추고 남은 시간을 보여줍니다. 30초 안에 돌아오면 끊긴 위치부터 이어지고, 돌아오지 않으면 방이 끝납니다.
- 채팅은 저장하지 않아 입장한 뒤의 메시지만 보입니다. 입장과 퇴장 안내는 참여자 목록이 바뀐 것을 보고 화면에서 만듭니다.
- 다른 화면으로 가려면 나갈지 먼저 묻습니다. 로그아웃은 묻지 않습니다.
- 나가기와 방 종료는 성공했거나 방이 이미 끝났을 때(404, 410, 퇴장은 409도)만 화면을 옮깁니다. 다른 오류면 방에 남아 이유를 알립니다.
- 입장 응답이 오기 전에 다시 연결되거나 로그인이 바뀌면 그 응답은 버립니다.
- 재생 조작은 방장만 하고, 방장의 플레이어도 서버가 보낸 상태를 따릅니다. 현재 위치는 `playback.ts`가 서버 시각으로 계산하고, 5초마다 확인해 3초 넘게 어긋나면 맞춥니다.
- 영상이 끝나면 방장의 화면이 `ENDED`를 보냅니다. 거절돼도 되풀이하지 않고, 다시 재생하거나 옮긴 뒤의 끝에서 다시 보냅니다.
- 재생 명령은 `commandId`가 같은 응답이 올 때까지 다음 조작을 막습니다. 5초 동안 응답이 없으면 방 상태를 다시 조회하고 풉니다.
- 재생을 요청했는데 3초 안에 시작되지 않거나 브라우저가 자동 재생을 막으면, 플레이어 위에 이 기기에서만 재생을 시작하는 버튼을 보여줍니다.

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

- 코드: `src/layouts`, 공개 채팅은 `src/layouts/public-chat`
- API: `POST /api/auth/sign-out`, `GET /api/public-chats`, `GET`·`POST /api/rooms`, `POST /api/rooms/{roomId}/members`, WebSocket `/pub`·`/sub/public-chats/{type}`
- 공개 채팅은 왼쪽 아래 버튼으로 열고 유형(영화, TV 시리즈, 스포츠)마다 대화가 따로입니다. 상태: 불러오는 중, 대화, 대화 없음, 오류
- 지난 대화는 열 때 한 번에 불러오고, 이후 받은 메시지와 ID로 겹치지 않게 합칩니다. 첫 조회 중에 연결되면 끝난 뒤 한 번 더 조회합니다. 쓰다 만 글은 창을 닫거나 유형을 바꾸면 지워집니다.
- 그 유형의 활성 시청룸에 바로 입장하거나, 작품을 골라 방을 만듭니다. 방에 들어가면 채팅은 닫힙니다.
- 시청룸 안에서는 영상을 가리지 않게 방 왼쪽에 붙여 엽니다. 좁은 화면에서는 아래에 붙입니다. 활성 시청룸은 보여주지 않습니다.
- 좁은 화면에서는 왼쪽 메뉴를 서랍으로 엽니다. 와이어프레임에는 모바일 화면이 없어 따로 정한 모양입니다.
- 남은 일: 알림함(`GET /api/notifications`, `POST /api/notifications/read-all`, `GET /api/sse`)
