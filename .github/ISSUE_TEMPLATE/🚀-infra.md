---
name: "🚀 Infra"
about: CI/CD, 배포 관련 작업
title: "[Infra] "
labels: infra
assignees: ''
---

## 개요
작업 내용을 한 문장으로 작성해주세요.

## 대상 환경
- [ ] local
- [ ] CI (GitHub Actions)
- [ ] prod

## 작업 범위
- [ ] 

## 배포 전 체크리스트
- [ ] `VITE_` 환경 변수에 비밀값이 없음 (빌드 결과에 그대로 들어갑니다)
- [ ] 운영 빌드에 Mock이 들어가지 않음
- [ ] 배포한 주소에서 `/api` 요청이 백엔드로 연결됨
- [ ] `/contents` 같은 하위 주소에서 새로고침해도 화면이 열림
- [ ] 관련 PR 모두 dev → main 머지 완료

## 롤백 계획

## 참고
- 관련 PR:
