// 메뉴를 읽어 올 곳. 가게 이름·영업시간·화면 문구는 시트의 '문구' 탭(없으면 texts.csv)에서 고친다.
// 보통은 ADMIN_URL 하나만 넣으면 된다 (메뉴판도 그 주소로 메뉴를 읽어서, 시트를 공유하지 않아도 된다).
window.MENU_CONFIG = {
  SHEET_ID: '',                       // (선택) "링크가 있는 모든 사용자: 뷰어"로 공유한 시트 주소의 /d/ 와 /edit 사이 글자. 넣으면 이쪽으로 먼저 읽는다 (더 빠름)
  ADMIN_URL: '',                      // Apps Script 웹 앱 주소 (apps-script/Code.gs를 배포하면 나온다). 메뉴판이 메뉴를 읽고, /admin/ 에서 메뉴를 고친다. 둘 다 비우면 menu.csv
};
