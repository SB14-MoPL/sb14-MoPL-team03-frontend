// 팀 v4 설계(source/v4-design.json)를 원본 Swagger(source/original.json)의 공통 형식에 맞춰 openapi.json을 만든다.
// 실행: npm run api:build. 규칙과 이유는 README.md에 있다.
import {readFileSync, writeFileSync} from 'node:fs';

const read = name => JSON.parse(readFileSync(new URL(name, import.meta.url), 'utf8'));
const original = read('./source/original.json');
const design = read('./source/v4-design.json');

const ref = name => ({$ref: `#/components/schemas/${name}`});
const json = schema => ({'application/json': {schema}});
const nullable = schema => ({anyOf: [schema, {type: 'null'}]});
const operation = (method, path) => design.paths[path][method];
const setResponse = (method, path, status, description, schema) => {
  const {responses} = operation(method, path);
  for (const code of Object.keys(responses)) if (code.startsWith('2')) delete responses[code];
  responses[status] = {description, ...(schema && {content: json(schema)})};
};
const setBody = (method, path, schemaName) => {
  operation(method, path).requestBody = {required: true, content: json(ref(schemaName))};
};

// 1. 스키마 이름: 원본에 같은 뜻의 DTO가 있으면 원본 이름을 쓴다.
const RENAMES = {
  Error: 'ErrorResponse',
  SignIn: 'SignInRequest',
  SignUp: 'UserCreateRequest',
  ProfilePatch: 'UserUpdateRequest',
  Profile: 'UserProfileDto',
  Follow: 'FollowDto',
  Content: 'ContentDto',
  ContentInput: 'ContentCreateRequest',
  ContentPatch: 'ContentUpdateRequest',
  Review: 'ReviewDto',
  Playlist: 'PlaylistDto',
  PlaylistInput: 'PlaylistCreateRequest',
  PlaylistPatch: 'PlaylistUpdateRequest',
  Conversation: 'ConversationDto',
  UserDtoPage: 'CursorResponseUserDto',
  ContentPage: 'CursorResponseContentDto',
  ReviewPage: 'CursorResponseReviewDto',
  PlaylistPage: 'CursorResponsePlaylistCard',
  ItemPage: 'CursorResponseItem',
  GroupPage: 'CursorResponseGroup',
  CommentPage: 'CursorResponseComment',
  RoomPage: 'CursorResponseRoom',
  ConversationPage: 'CursorResponseConversationDto',
  DirectMessageDtoPage: 'CursorResponseDirectMessageDto',
  NotificationPage: 'CursorResponseNotificationDto',
};
const renameRefs = node => {
  if (Array.isArray(node)) return node.forEach(renameRefs);
  if (!node || typeof node !== 'object') return;
  if (typeof node.$ref === 'string') {
    const name = node.$ref.split('/').pop();
    if (RENAMES[name]) node.$ref = `#/components/schemas/${RENAMES[name]}`;
  }
  Object.values(node).forEach(renameRefs);
};
renameRefs(design);
const schemas = Object.fromEntries(
  Object.entries(design.components.schemas).map(([name, schema]) => [RENAMES[name] ?? name, schema]),
);
design.components.schemas = schemas;

// 2. 오류 형식은 원본 정의를 그대로 쓴다.
schemas.ErrorResponse = original.components.schemas.ErrorResponse;
// v4의 오류 예시는 {code, message} 형식이라 뺀다.
for (const methods of Object.values(design.paths)) {
  for (const {responses} of Object.values(methods)) {
    for (const [status, {content}] of Object.entries(responses)) {
      if (status >= '400') delete content?.['application/json'].example;
    }
  }
}

// 3. 커서 목록 응답
for (const [name, schema] of Object.entries(schemas)) {
  if (!name.startsWith('CursorResponse')) continue;
  const {data, hasNext, ...extra} = schema.properties;
  delete extra.nextCursor;
  schema.properties = {
    data,
    nextCursor: {type: ['string', 'null'], description: '다음 커서'},
    nextIdAfter: {type: ['string', 'null'], format: 'uuid', description: '다음 요청의 보조 커서'},
    hasNext,
    totalCount: {type: 'integer', format: 'int64', description: '총 데이터 개수'},
    sortBy: {type: 'string', description: '정렬 기준'},
    sortDirection: {type: 'string', enum: ['ASCENDING', 'DESCENDING'], description: '정렬 방향'},
    ...extra, // 알림의 unreadCount, readThrough
  };
  schema.required = Object.keys(schema.properties);
}

// 4. 요청 파라미터: 커서 목록은 idAfter를 받고, 원본과 경로가 같으면 원본 파라미터를 쓰면서 v4에만 있는 것을 더한다.
const SORT_BY = {
  '/api/contents': ['createdAt', 'rate'], // 원본의 watcherCount(인기순)는 요구사항 C03에서 뺐다
  '/api/playlists': ['updatedAt', 'likes'], // 원본의 subscribeCount(구독자순)는 요구사항에서 뺐다
  '/api/contents/{contentId}/playlists': ['updatedAt', 'likes', 'relevance'],
};
const originalParameter = name =>
  original.paths['/api/contents'].get.parameters.find(parameter => parameter.name === name);
for (const [path, methods] of Object.entries(design.paths)) {
  for (const [method, op] of Object.entries(methods)) {
    const source = original.paths[path]?.[method];
    const isList = op.parameters.some(parameter => parameter.name === 'cursor');
    // CSRF 헤더는 요청마다 적지 않고 원본처럼 보안 항목(CsrfToken)으로 표시한다.
    let parameters = op.parameters.filter(parameter => parameter.name !== 'X-XSRF-TOKEN');
    if (isList) {
      const common = ['cursor', 'idAfter', 'limit', 'sortDirection'];
      parameters = [
        ...parameters.filter(parameter => !common.includes(parameter.name)),
        ...common.map(originalParameter),
      ];
    }
    if (source) {
      const sourceParameters = source.parameters ?? [];
      const names = new Set(sourceParameters.map(parameter => parameter.name));
      parameters = [...sourceParameters, ...parameters.filter(parameter => !names.has(parameter.name))];
      op.operationId = source.operationId;
    }
    op.parameters = structuredClone(parameters);
    const keyword = op.parameters.find(parameter => parameter.name === 'keywordLike');
    if (keyword) keyword.schema.maxLength = 50; // 요구사항의 검색어 길이
    const sortBy = op.parameters.find(parameter => parameter.name === 'sortBy');
    if (sortBy && SORT_BY[path]) sortBy.schema.enum = SORT_BY[path];

    const isPublic = op.security?.length === 0 || path === '/api/auth/refresh';
    const requirement = {...(!isPublic && {BearerAuth: []}), ...(method !== 'get' && {CsrfToken: []})};
    op.security = Object.keys(requirement).length > 0 ? [requirement] : [];
  }
}
design.components.securitySchemes = original.components.securitySchemes;

// 5. 인증: 로그인은 form-urlencoded, 응답은 JwtDto
operation('post', '/api/auth/sign-in').requestBody.content = {
  'application/x-www-form-urlencoded': {schema: ref('SignInRequest')},
};

// 6. 필드 이름과 타입: 원본이 이긴다. v4에만 있는 필드는 그대로 남긴다.
const useOriginalFields = (name, fields) => {
  const source = original.components.schemas[name];
  for (const field of fields) {
    schemas[name].properties[field] = source.properties[field];
    const isRequired = source.required.includes(field);
    schemas[name].required = [...schemas[name].required.filter(key => key !== field), ...(isRequired ? [field] : [])];
  }
};
const renameField = (name, from, to) => {
  schemas[name].properties[to] = schemas[name].properties[from];
  delete schemas[name].properties[from];
  schemas[name].required = schemas[name].required.map(key => (key === from ? to : key));
};
renameField('UserDto', 'isLocked', 'locked');
renameField('ConversationDto', 'lastMessage', 'lastestMessage'); // 원본의 철자
useOriginalFields('ContentDto', ['averageRating']); // 원본은 null이 없는 숫자다
schemas.ContentDto.properties.averageRating = {
  ...schemas.ContentDto.properties.averageRating,
  description: '평균 평점. 리뷰가 없으면 0',
};
useOriginalFields('NotificationDto', ['level']);

schemas.UserLockUpdateRequest = original.components.schemas.UserLockUpdateRequest;
setBody('patch', '/api/users/{userId}/locked', 'UserLockUpdateRequest');
setResponse('patch', '/api/users/{userId}/locked', '204', '성공');
setResponse('patch', '/api/users/{userId}/role', '204', '성공');

// 프로필: 원본 UserDto에 v4 프로필 필드를 더한다. 다른 회원도 보는 응답이라 email은 뺀다.
schemas.UserProfileDto = {
  ...schemas.UserProfileDto,
  properties: {...schemas.UserDto.properties, ...schemas.UserProfileDto.properties},
  required: [...new Set([...schemas.UserDto.required, ...schemas.UserProfileDto.required])],
};
delete schemas.UserProfileDto.properties.email;
schemas.UserProfileDto.required = schemas.UserProfileDto.required.filter(key => key !== 'email');

// 시청 세션: 원본 WatchingSessionDto(없으면 null)에 방 ID를 더한다.
const watching = structuredClone(original.components.schemas.WatchingSessionDto);
watching.properties.roomId = {type: 'string', format: 'uuid', description: '참여 중인 시청룸 ID'};
watching.required.push('roomId');
schemas.WatchingSessionDto = watching;
schemas.ContentSummary = original.components.schemas.ContentSummary;
delete schemas.Watching;
schemas.UserProfileDto.properties.watching = nullable(ref('WatchingSessionDto'));
setResponse(
  'get',
  '/api/users/{watcherId}/watching-sessions',
  '200',
  '참여 중인 시청 세션. 없으면 null',
  nullable(ref('WatchingSessionDto')),
);
operation('get', '/api/users/{watcherId}/watching-sessions').description =
  '**S02**　참여 중이면 세션 한 건, 아니면 null. 재생 전과 일시정지 중에도 표시.';

// 팔로우 수: 원본처럼 숫자 하나를 그대로 돌려준다.
const count = {type: 'integer', format: 'int64'};
setResponse('get', '/api/follows/count', '200', '성공', count);
setResponse('get', '/api/follows/following-count', '200', '성공', count);

// 첫 DM: 원본처럼 ConversationDto를 돌려준다. 보낸 메시지는 lastestMessage에 있다.
setResponse('post', '/api/conversations', '201', '성공', ref('ConversationDto'));
delete schemas.FirstMessage;

// 7. v4에 이름 없이 적힌 요청 본문에 원본 DTO 이름을 붙인다.
for (const [name, method, path] of [
  ['ReviewCreateRequest', 'post', '/api/reviews'],
  ['ReviewUpdateRequest', 'patch', '/api/reviews/{reviewId}'],
  ['ResetPasswordRequest', 'post', '/api/auth/reset-password'],
  ['ChangePasswordRequest', 'patch', '/api/users/{userId}/password'],
  ['UserRoleUpdateRequest', 'patch', '/api/users/{userId}/role'],
  ['FollowRequest', 'post', '/api/follows'],
  ['ConversationCreateRequest', 'post', '/api/conversations'],
]) {
  schemas[name] = operation(method, path).requestBody.content['application/json'].schema;
  setBody(method, path, name);
}

// 8. 추가: 작품 상세 응답의 내 리뷰
const {ContentDto} = schemas;
schemas.ContentDetailDto = {
  ...ContentDto,
  properties: {
    ...ContentDto.properties,
    myReview: {...nullable(ref('ReviewDto')), description: '로그인한 회원이 이 작품에 쓴 리뷰. 없으면 null'},
  },
  required: [...ContentDto.required, 'myReview'],
};
setResponse('get', '/api/contents/{contentId}', '200', '성공', ref('ContentDetailDto'));

// 9. 변경: 플레이리스트를 만들 때 영상을 여러 개 받는다.
const {url: videoUrl, ...playlistFields} = schemas.PlaylistCreateRequest.properties;
delete videoUrl.description; // 배열의 설명으로 옮긴다
schemas.PlaylistCreateRequest.properties = {
  ...playlistFields,
  urls: {
    type: 'array',
    minItems: 1,
    items: videoUrl,
    description: '미리 확인한 영상의 주소. 적은 순서대로 들어갑니다. 서버에서 저장 직전에 모두 다시 검증합니다.',
  },
};
schemas.PlaylistCreateRequest.required = schemas.PlaylistCreateRequest.required.map(key =>
  key === 'url' ? 'urls' : key,
);
const createPlaylist = operation('post', '/api/playlists');
createPlaylist.summary = '영상과 함께 생성';
createPlaylist.description =
  '**P01 · P08**　작품과 링크를 다시 확인하고 목록과 영상을 함께 생성합니다. 영상은 한 개 이상이고 같은 영상 ID 중복은 거절합니다. 하나라도 실패하면 모두 취소. 성공 후 작성자 팔로워에게만 알림.';
createPlaylist.responses['409'] = structuredClone(
  operation('post', '/api/playlists/{playlistId}/items').responses['409'],
);

// 10. 설명 문구를 바뀐 이름에 맞춘다.
const text = JSON.stringify(design.paths)
  .replaceAll('updatedAt DESC, id DESC', 'updatedAt 내림차순, id 내림차순')
  .replaceAll('HttpOnly refreshToken 쿠키', 'HttpOnly REFRESH_TOKEN 쿠키');
design.paths = JSON.parse(text);

design.info = {
  title: '모두의 플리 API',
  version: '4.0.0-draft',
  description:
    '프론트엔드 개발용 초안입니다. 백엔드 저장소 docs에 기준본이 생기면 그 파일로 바꿉니다. 이 파일은 openapi/build.mjs가 만들므로 직접 고치지 않습니다.',
};
// 사용하지 않는 스키마는 뺀다. Command는 WebSocket 전용이라 REST 명세에서 참조하지 않지만 화면에서 쓸 타입이라 남긴다.
const used = new Set(['Command']);
const collect = node => {
  if (!node || typeof node !== 'object') return;
  const name = typeof node.$ref === 'string' && node.$ref.split('/').pop();
  if (name && !used.has(name)) {
    used.add(name);
    collect(schemas[name]);
  }
  Object.values(node).forEach(collect);
};
collect(design.paths);
design.components.schemas = Object.fromEntries(Object.entries(schemas).filter(([name]) => used.has(name)));

writeFileSync(new URL('./openapi.json', import.meta.url), `${JSON.stringify(design, null, 2)}\n`);
