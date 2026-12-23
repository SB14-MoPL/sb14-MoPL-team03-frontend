import type {components, paths} from './generated/schema';

// 화면은 생성된 schema.ts 대신 이 파일의 이름을 쓴다.
type Schemas = components['schemas'];

export type ErrorResponse = Schemas['ErrorResponse'];
export type UserDto = Schemas['UserDto'];
export type UserCreateRequest = Schemas['UserCreateRequest'];
export type UserProfileDto = Schemas['UserProfileDto'];
export type UserUpdateRequest = Schemas['UserUpdateRequest'];
export type UserSummary = Schemas['UserSummary'];
export type FollowDto = Schemas['FollowDto'];
export type FollowRequest = Schemas['FollowRequest'];
export type PlaylistCard = Schemas['PlaylistCard'];
export type CursorResponsePlaylistCard = Schemas['CursorResponsePlaylistCard'];
export type SignInRequest = Schemas['SignInRequest'];
export type JwtDto = Schemas['JwtDto'];
export type ContentDto = Schemas['ContentDto'];
export type ContentDetailDto = Schemas['ContentDetailDto'];
export type ContentType = ContentDto['type'];
export type CursorResponseContentDto = Schemas['CursorResponseContentDto'];
export type ReviewDto = Schemas['ReviewDto'];
export type ReviewCreateRequest = Schemas['ReviewCreateRequest'];
export type ReviewUpdateRequest = Schemas['ReviewUpdateRequest'];
export type CursorResponseReviewDto = Schemas['CursorResponseReviewDto'];
export type VideoDto = Schemas['Video'];
export type PlaylistDto = Schemas['PlaylistDto'];
export type PlaylistCardDto = Schemas['PlaylistCard'];
export type PlaylistGroupDto = Schemas['Group'];
export type PlaylistCreateRequest = Schemas['PlaylistCreateRequest'];
export type PlaylistUpdateRequest = Schemas['PlaylistUpdateRequest'];
export type PlaylistItemDto = Schemas['Item'];
export type CursorResponseItem = Schemas['CursorResponseItem'];
export type CursorResponseGroup = Schemas['CursorResponseGroup'];

export type FindContentsQuery = paths['/api/contents']['get']['parameters']['query'];
export type FindUserPlaylistsQuery = paths['/api/users/{userId}/playlists']['get']['parameters']['query'];
export type FindReviewsQuery = paths['/api/reviews']['get']['parameters']['query'];
export type FindPlaylistsQuery = paths['/api/playlists']['get']['parameters']['query'];
export type FindPlaylistItemsQuery = paths['/api/playlists/{playlistId}/items']['get']['parameters']['query'];
export type FindContentPlaylistsQuery = paths['/api/contents/{contentId}/playlists']['get']['parameters']['query'];
export type ChatMessage = Schemas['ChatMessage'];
export type Room = Schemas['Room'];
export type RoomMember = Schemas['Member'];
export type Playback = Schemas['Playback'];
export type PlaybackCommand = Schemas['Command'];
export type RoomState = Schemas['RoomState'];
export type Admission = Schemas['Admission'];
export type CursorResponseRoom = Schemas['CursorResponseRoom'];

export type FindRoomsQuery = paths['/api/rooms']['get']['parameters']['query'];
export type RoomCreateRequest = paths['/api/rooms']['post']['requestBody']['content']['application/json'];
export type RoomQueueLoadRequest =
  paths['/api/rooms/{roomId}/queue']['put']['requestBody']['content']['application/json'];
export type RoomQueueAddRequest =
  paths['/api/rooms/{roomId}/queue/items']['post']['requestBody']['content']['application/json'];
export type RoomEnterRequest =
  paths['/api/rooms/{roomId}/members']['post']['requestBody']['content']['application/json'];
