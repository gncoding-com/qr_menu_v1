# 가게 모바일 메뉴판 — 전체 기획서 (회차 목록)

> 프로젝트 **완료 시점 기준** 정리. 채팅 요청 하나가 기획서 한 회차다 (`docs/plans/NN-*.md`).
> 각 회차 기획서에는 구현 내용, 테스트 시나리오, 완료 조건이 있고, 맨 아래에 테스트 결과가 있다. 형식은 CLAUDE.md의 개발 대전제를 따른다.
> 재현할 때는 아래 회차를 위에서부터 순서대로 진행한다.

## 회차 목록

| 회차 | 제목 | 기획서 | 결과 |
|---|---|---|---|
| 01 | 기본 메뉴판 (예시 메뉴 12개, 한/영, 담기 메모) | [plans/01-basic-menu.md](plans/01-basic-menu.md) | 완료 (테스트 10개 통과, 3개는 고친 뒤 통과) |
| 02 | 내 구글 시트 연결 (첫 번째 탭 읽기, 품절 입력 넉넉하게) | [plans/02-google-sheet.md](plans/02-google-sheet.md) | 완료 (테스트 6개 통과, 시트 반영은 몇 초 안) |
| 03 | 시트 칸으로 언어 늘리기 (`이름_ja` 칸, `문구` 탭) | [plans/03-languages.md](plans/03-languages.md) | 완료 (테스트 7개 통과, 2개는 고친 뒤 통과) |
| 04 | `/admin` 메뉴 관리 화면 (Apps Script + 비밀번호로 시트 직접 고치기) | [plans/04-admin.md](plans/04-admin.md) | 완료 (테스트 8개 통과, 04-6은 녹화 도구를 고친 뒤 통과, 04-7은 실제 시트로 사용자 확인) |
| 05 | 파일을 더블클릭해서 열었을 때 안내 보여 주기 | [plans/05-file-open.md](plans/05-file-open.md) | 완료 (테스트 3개 통과) |
| 06 | 빈 시트에 예시 메뉴 자동으로 채우기 · 시트 공유 없이 읽기 | [plans/06-empty-sheet.md](plans/06-empty-sheet.md) | 완료 (06-6 실제 시트로 통과. 빈 첫 탭 채우기는 흉내 환경에서만 확인) |
| 07 | 메뉴를 불러오는 동안 "불러오고 있어요" 표시 (메뉴·문구 동시에 요청) | [plans/07-loading.md](plans/07-loading.md) | 완료 (테스트 7개 통과, 1개는 고친 뒤 통과) |
| 08 | 기본 비밀번호 admin12345 + 경고 상자 · README에 /admin 사용법 | [plans/08-admin-guide.md](plans/08-admin-guide.md) | 완료 (테스트 7개 통과, 1개는 고친 뒤 통과) |
| 09 | 임페커블 점검(글자 대비·시트 초점) + 담기 애니메이션 다듬기(둥근 호, 도착 순간 금액, 누름 반응) | [plans/09-polish-motion.md](plans/09-polish-motion.md) | 완료 (테스트 8개 통과, 09-4 실제 누름은 휴대폰 확인 대기) |
| 10 | 사진을 시트 칸에 넣기(셀 내 이미지) + 관리 화면에서 사진 올리기 (드라이브 "메뉴판 사진" 폴더) | [plans/10-photo-upload.md](plans/10-photo-upload.md) | 완료 (테스트 8개 통과, 10-8은 권한 문제를 고친 뒤 실제 시트에서 통과) |
| 11 | 보안 보강 (시트 메뉴로 비밀번호 정하기, 잠금, 드라이브 권한 좁히기, 사진 파일만 공개, 백업 5개, 공개 칸·사진 값 거르기) | [plans/11-security.md](plans/11-security.md) | 흉내·화면·실제 시트 테스트 통과 (관리 화면 사진 올리기는 실제 시트에서 확인 못 함) |

- 최종 결과물: `app/index.html` (+ `app/config.js`, `app/menu.csv`, `app/texts.csv`, `app/photos/`, `app/admin/index.html`), 시트에 붙여 넣는 `apps-script/Code.gs`·`apps-script/appsscript.json`
- 최종 완성 화면: `screens/final.png`

## 최종 확인

| # | 하는 방법 | 기대 결과 | 실제 결과 |
|---|---|---|---|
| F-1 | 첫 화면 → 메뉴 상세 → 담기 → 디저트(품절) → 담은 메뉴 → EN 전환 순서로 실제로 써 본다 (`content` 쪽 녹화 대본과 같은 흐름) | 각 화면이 기획서대로 바뀌고 콘솔 오류 0개 | 통과 (README GIF 녹화) |
| F-2 | 완성 화면을 390×844로 캡처해 `screens/final.png`와 비교한다 | 배치·색·문구가 같다 | 통과 (final.png를 이 캡처로 만듦) |
