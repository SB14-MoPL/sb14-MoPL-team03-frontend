# 협업 규칙 (MoPL 프론트엔드)

브랜치, 커밋, 이슈 규칙은 백엔드 저장소와 같습니다.

## 브랜치 전략

| 브랜치 | 용도 | 병합 대상 |
|---|---|---|
| `main` | 배포 버전 (직접 커밋 금지) | `dev` → `main` |
| `dev` | 개발 통합 브랜치 (기본 브랜치) | `feature/*`, `fix/*` PR |
| `feature/#이슈번호-기능` | 기능 개발 | → `dev` |
| `fix/#이슈번호-내용` | 버그 수정 | → `dev` |
| `hotfix/#이슈번호-내용` | 배포 후 긴급 수정 | → `dev` 및 `main` |

모두 **Merge commit**(일반 머지)으로 병합합니다.

## 작업 흐름

1. 이슈를 자신에게 할당하고 `dev` 최신 커밋에서 브랜치를 만듭니다.
2. `dev`로 PR을 열고 본문에 `close #이슈번호`를 적습니다.
3. CI `build` 통과, CodeRabbit 코멘트 확인, 팀원 1인 이상 Approve 후 **Create a merge commit**으로 병합합니다.

PR을 올리기 전에 CI와 같은 검사를 돌립니다.

```bash
npm run format      # 포맷 맞추기
npm run lint && npm run typecheck && npm test && npm run build
```

## 커밋 컨벤션

```text
<type>: <요약> #이슈번호

<본문: 무엇을, 왜>
```

| type | 사용 |
|---|---|
| `feat` | 기능 추가 |
| `fix` | 버그 수정 |
| `refactor` | 동작 변경 없는 구조 개선 |
| `test` | 테스트 추가·수정 |
| `docs` | 문서 |
| `chore` | 빌드·설정·의존성 |
| `style` | 포맷 변경 (코드 동작 변경 없음) |
| `infra` | CI/CD·배포 |

## 이슈 규칙

- 제목 형식: `[Feat] 회원가입`, `[Fix] ...`, `[Chore] ...`
- 이슈를 만들 때 유형에 맞는 양식을 고릅니다. 라벨은 양식이 붙입니다.
- 라벨: 유형(`feat` `fix` `bug` `refactor` `test` `docs` `chore` `style` `infra` `adr`)

## 코드 규칙

폴더 구조와 코드 규칙은 [AGENTS.md](./AGENTS.md)에 있습니다.

민감 정보(API 키, 비밀번호)는 커밋하지 않습니다. `VITE_`로 시작하는 환경 변수는 빌드 결과에 그대로 들어가 누구나 볼 수 있으므로 비밀값을 넣지 않습니다.
