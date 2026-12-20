/** @OnlyCurrentDoc */
// 위 한 줄: 이 스크립트가 붙어 있는 시트 하나만 다루겠다는 표시 (권한 허용 창에서 "이 스프레드시트만"으로 좁혀진다)
// 메뉴판 관리 주소 — 구글 시트의 [확장 프로그램 → Apps Script]에 이 내용을 통째로 붙여 넣는다.
// 1) 9번째 줄 PIN의 기본 비밀번호 admin12345를 내 비밀번호(4글자 이상)로 바꾸고 저장 (안 바꾸면 관리 화면에 경고가 뜬다)
// 2) [배포 → 새 배포 → 웹 앱], 실행: 나, 액세스: 모든 사용자 → 배포 → 권한 허용. 예전 코드에서 이 코드로 바꿨다면 먼저 위쪽 함수 목록에서 authorize를 골라 [실행]하고 새 권한(드라이브)을 허용한 뒤 새 버전으로 배포
// 3) 나온 웹 앱 URL을 app/config.js의 ADMIN_URL에 넣는다 (메뉴판도 이 주소로 메뉴를 읽어서, 시트를 공유하지 않아도 된다)
// 빈 시트면 처음 열 때 예시 메뉴 12개와 '문구' 탭을 채운다(내용이 있으면 덮어쓰지 않음). 관리 화면은 첫 번째 탭만 고치고, 저장 전 내용을 '백업' 탭에 남긴다.

const PIN = 'admin12345'; // 기본 비밀번호. 이 코드는 공개돼 있어 누구나 아는 값이니 꼭 내 비밀번호로 바꾸세요
const MAX_ROWS = 300;
const MAX_CELL = 500;
const PHOTO_URL = 'https://lh3.googleusercontent.com/d/'; // 드라이브 사진 주소 = 이것 + 파일 ID
const PHOTO_FOLDER = '메뉴판 사진';
const MAX_PHOTO = 4000000; // 올리는 사진(base64 글자 수) 한도, 약 3MB

// ---- 예시 메뉴 (app/menu.csv · app/texts.csv와 같다. 두 파일을 고치면 이것도 같이 고친다) ----
const EXAMPLE_MENU = [
  ["카테고리_ko","카테고리_en","이름_ko","이름_en","설명_ko","설명_en","가격","사진","표시","품절"],
  ["커피","Coffee","아메리카노","Americano","고소한 견과류 향의 기본 커피","Our house blend with nutty notes","4500","americano.jpg","BEST",""],
  ["커피","Coffee","카페라떼","Caffè Latte","부드러운 우유와 에스프레소","Espresso with silky steamed milk","5000","latte.jpg","",""],
  ["커피","Coffee","바닐라빈 라떼","Vanilla Bean Latte","직접 만든 바닐라빈 시럽","House-made vanilla bean syrup","5800","vanilla-latte.jpg","NEW",""],
  ["커피","Coffee","아인슈페너","Einspänner","진한 커피 위에 달콤한 크림","Strong coffee topped with sweet cream","6000","einspanner.jpg","BEST",""],
  ["논커피","Non-coffee","말차 라떼","Matcha Latte","쌉쌀한 제주 말차와 우유","Jeju matcha with milk","5800","matcha-latte.jpg","",""],
  ["논커피","Non-coffee","딸기 라떼","Strawberry Latte","생딸기를 갈아 넣은 계절 메뉴","Seasonal, made with fresh strawberries","6300","strawberry-latte.jpg","NEW","O"],
  ["논커피","Non-coffee","초코 라떼","Chocolate Latte","진한 다크 초콜릿","Rich dark chocolate","5500","choco-latte.jpg","",""],
  ["티","Tea","얼그레이","Earl Grey","베르가못 향의 홍차","Black tea with bergamot","5000","earl-grey.jpg","",""],
  ["티","Tea","유자차","Yuja Tea","직접 담근 유자청","House-made citron tea","5500","yuja-tea.jpg","",""],
  ["디저트","Dessert","바스크 치즈케이크","Basque Cheesecake","겉은 그을리고 속은 촉촉하게","Burnt outside, creamy inside","6500","basque.jpg","BEST",""],
  ["디저트","Dessert","버터 크루아상","Butter Croissant","매일 아침 굽는 크루아상","Baked fresh every morning","4200","croissant.jpg","",""],
  ["디저트","Dessert","소금빵","Salt Bread","버터 풍미에 소금 한 꼬집","Buttery roll with a pinch of salt","3800","salt-bread.jpg","","O"]
];
const EXAMPLE_TEXTS = [
  ["항목","ko","en"],
  ["가게 이름","그냥카페","GNYANG CAFE"],
  ["영업시간","매일 10:00 – 22:00","Daily 10:00 – 22:00"],
  ["추천 제목","오늘의 추천","Today's Picks"],
  ["품절","품절","Sold out"],
  ["품절 버튼","품절이에요","Sold out"],
  ["담기","담기","Add"],
  ["담았어요","담았어요","Added"],
  ["보기","보기","View"],
  ["담은 메뉴","담은 메뉴","My list"],
  ["합계","합계","Total"],
  ["담기 바","담은 메뉴 {개수}개 · {금액}","{개수} items · {금액}"],
  ["담기 바 (1개)","담은 메뉴 1개 · {금액}","1 item · {금액}"],
  ["직원 안내","이 화면을 직원에게 보여 주세요. 주문은 카운터에서 해 주세요.","Show this screen to our staff. Please order at the counter."],
  ["모두 비우기","모두 비우기","Clear all"],
  ["아래 안내","가격과 품절은 매장 사정에 따라 바뀔 수 있어요.","Prices and availability may change."],
  ["가격","{숫자}원","₩{숫자}"]
];
// ---- 예시 메뉴 끝 ----

// 권한 허용: 위쪽 함수 목록에서 authorize를 고르고 [실행] → 권한 창에서 허용 (처음 한 번, 그리고 사진 기능이 들어간 이 코드로 바꾼 뒤 한 번)
// 다시 배포만 해서는 새로 필요한 권한(드라이브·외부 주소)을 묻지 않아서, 이걸 안 하면 사진을 올릴 때 "권한" 오류가 난다
function authorize() {
  folder_();
  UrlFetchApp.getRequest('https://www.google.com/');
  Logger.log('권한을 허용했어요. 이제 관리 화면에서 사진을 올릴 수 있어요.');
}

// 웹 앱 주소를 열면: ?tab=menu → 첫 번째 탭, ?tab=문구 → '문구' 탭을 CSV로 (메뉴판이 읽는다). 아무것도 없으면 안내 한 줄
function doGet(e) {
  ensure_();
  const tab = e && e.parameter ? e.parameter.tab : '';
  if (tab === 'menu' || tab === '문구') {
    const ss = SpreadsheetApp.getActive();
    const sheet = tab === 'menu' ? menuSheet_() : ss.getSheetByName('문구');
    const text = !sheet || !sheet.getLastRow() ? '' : csv_(tab === 'menu' ? values_() : sheet.getDataRange().getDisplayValues());
    return ContentService.createTextOutput(text).setMimeType(ContentService.MimeType.CSV);
  }
  return ContentService.createTextOutput('메뉴판 관리 주소예요. 이 주소를 config.js의 ADMIN_URL에 넣어 주세요.');
}

// 첫 번째 탭에 글자가 하나도 없으면 예시 메뉴를, '문구' 탭이 없으면 예시 문구를 채운다
function ensure_() {
  const ss = SpreadsheetApp.getActive();
  const sheet = menuSheet_();
  const empty = !sheet.getLastRow() || !sheet.getDataRange().getDisplayValues().some(function (r) {
    return r.some(function (c) { return String(c).trim() !== ''; });
  });
  if (empty) {
    const pi = EXAMPLE_MENU[0].indexOf('가격');
    const rows = EXAMPLE_MENU.map(function (r, i) {
      return r.map(function (c, j) { return i > 0 && j === pi ? Number(c) : c; });
    });
    sheet.getRange(1, 1, rows.length, rows[0].length).setValues(rows);
  }
  if (!ss.getSheetByName('문구')) {
    const t = ss.insertSheet('문구', ss.getSheets().length);
    t.getRange(1, 1, EXAMPLE_TEXTS.length, EXAMPLE_TEXTS[0].length).setValues(EXAMPLE_TEXTS);
  }
  if (empty) SpreadsheetApp.flush();
}

function csv_(values) {
  return values.map(function (r) {
    return r.map(function (c) {
      const s = String(c);
      return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
    }).join(',');
  }).join('\n');
}

function doPost(e) {
  let req;
  try {
    req = JSON.parse(e.postData.contents);
  } catch (err) {
    return out_({ ok: false, error: '요청을 읽지 못했어요.' });
  }
  try {
    return out_(handle_(req || {}));
  } catch (err) {
    if (/permission|권한|authoriz/i.test(String(err.message))) {
      return out_({ ok: false, code: 'auth', error: '사진을 저장할 권한이 아직 없어요. Apps Script에서 authorize를 골라 [실행]하고 권한을 허용해 주세요.' });
    }
    return out_({ ok: false, error: '시트를 고치지 못했어요: ' + err.message });
  }
}

function handle_(req) {
  if (String(PIN).length < 4) {
    return { ok: false, code: 'setup', error: 'Apps Script의 비밀번호를 4글자 이상으로 정해 주세요.' };
  }
  const cache = CacheService.getScriptCache();
  const fails = Number(cache.get('fails') || 0);
  if (fails >= 5) return { ok: false, code: 'locked', error: '비밀번호를 5번 틀려서 10분 동안 막아 뒀어요.' };
  if (String(req.pin || '') !== String(PIN)) {
    cache.put('fails', String(fails + 1), 600);
    return { ok: false, code: 'pin', error: '비밀번호가 맞지 않아요.' };
  }
  cache.remove('fails');

  if (req.action === 'load') return load_();
  if (req.action === 'photo') return upload_(req);
  if (req.action === 'save') {
    const lock = LockService.getScriptLock();
    if (!lock.tryLock(10000)) return { ok: false, error: '다른 저장이 끝나지 않았어요. 잠시 뒤 다시 해 주세요.' };
    try { return save_(req); } finally { lock.releaseLock(); }
  }
  return { ok: false, error: '알 수 없는 요청이에요.' };
}

function menuSheet_() {
  return SpreadsheetApp.getActive().getSheets()[0];
}

// 첫 번째 탭을 글자로 읽되, '사진' 칸은 사진 주소로 (셀 안 이미지는 드라이브에 복사해서)
function values_() {
  const sheet = menuSheet_();
  const values = sheet.getDataRange().getDisplayValues();
  const header = (values[0] || []).map(function (h) { return String(h).trim(); });
  const col = header.indexOf('사진');
  if (col < 0 || values.length < 2) return values;
  const keys = photoKeys_(sheet, col, values.length - 1);
  for (let i = 1; i < values.length; i++) if (keys[i - 1] !== null) values[i][col] = keys[i - 1];
  return values;
}

// ---- 사진 ----
function isImage_(v) { return v !== null && typeof v === 'object' && typeof v.getContentUrl === 'function'; }

// '사진' 칸 n줄을 보고, 셀 안 이미지면 사진 주소를 (처음이면 드라이브에 복사), 아니면 null(글자 그대로)
function photoKeys_(sheet, col, n) {
  const range = sheet.getRange(2, col + 1, n, 1);
  const raw = range.getValues();
  const keys = raw.map(function (r) {
    const v = r[0];
    if (!isImage_(v)) return null;
    const id = idOf_(v);
    return id ? PHOTO_URL + id : undefined; // undefined = 아직 복사 안 한 사진
  });
  if (keys.indexOf(undefined) < 0) return keys;
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return keys.map(function (k) { return k === undefined ? '' : k; });
  try {
    const again = range.getValues(); // 잠금을 기다리는 동안 다른 요청이 복사했을 수 있다
    for (let i = 0; i < n; i++) {
      if (keys[i] !== undefined) continue;
      const v = again[i][0];
      if (!isImage_(v)) { keys[i] = String(v); continue; }
      if (idOf_(v)) { keys[i] = PHOTO_URL + idOf_(v); continue; }
      try {
        const blob = UrlFetchApp.fetch(v.getContentUrl(), { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } }).getBlob();
        const id = store_(blob, 'sheet-' + (i + 2));
        keys[i] = PHOTO_URL + id;
        putImage_(sheet.getRange(i + 2, col + 1), id);
      } catch (err) {
        keys[i] = '';
      }
    }
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  return keys;
}

function idOf_(img) {
  const t = String(img.getAltTextTitle ? img.getAltTextTitle() || '' : '');
  return t.indexOf('gn:') === 0 ? t.slice(3) : '';
}

// 칸을 드라이브 사진의 셀 안 이미지로 (대체 텍스트 제목 gn:<ID>). 안 되면 주소 글자
function putImage_(cell, id) {
  try {
    cell.setValue(SpreadsheetApp.newCellImage().setSourceUrl(PHOTO_URL + id).setAltTextTitle('gn:' + id).build());
  } catch (err) {
    cell.setValue(PHOTO_URL + id);
  }
}

function folder_() {
  const props = PropertiesService.getScriptProperties();
  const saved = props.getProperty('photoFolder');
  if (saved) {
    try { const f = DriveApp.getFolderById(saved); if (!f.isTrashed()) return f; } catch (err) { /* 지워진 폴더 → 새로 만든다 */ }
  }
  const f = DriveApp.createFolder(PHOTO_FOLDER);
  f.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  props.setProperty('photoFolder', f.getId());
  return f;
}

function store_(blob, name) {
  const type = String(blob.getContentType() || '');
  const ext = type === 'image/png' ? '.png' : type === 'image/webp' ? '.webp' : '.jpg';
  const file = folder_().createFile(blob.setName(String(name).replace(/[\\/:*?"<>|]/g, '').slice(0, 60) + ext));
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  return file.getId();
}

// 관리 화면에서 올린 사진: 드라이브에 저장하고 주소만 돌려준다 (시트는 저장하기를 눌러야 바뀐다)
function upload_(req) {
  const data = String(req.data || '');
  if (!data) return { ok: false, error: '사진이 없어요.' };
  if (data.length > MAX_PHOTO) return { ok: false, error: '사진이 너무 커요.' };
  let bytes;
  try { bytes = Utilities.base64Decode(data); } catch (err) { return { ok: false, error: '사진 파일만 올릴 수 있어요.' }; }
  const type = bytes.length > 3 && bytes[0] === -1 && bytes[1] === -40 ? 'image/jpeg'
    : bytes.length > 3 && bytes[0] === -119 && bytes[1] === 80 ? 'image/png'
    : bytes.length > 11 && bytes[8] === 87 && bytes[9] === 69 ? 'image/webp' : '';
  if (!type) return { ok: false, error: '사진 파일만 올릴 수 있어요.' };
  const id = store_(Utilities.newBlob(bytes, type), req.name || 'photo');
  return { ok: true, url: PHOTO_URL + id };
}

function read_() {
  const values = values_();
  const header = (values[0] || []).map(function (h) { return String(h).trim(); });
  const rows = values.slice(1).filter(function (r) { return r.some(function (c) { return String(c).trim() !== ''; }); });
  return { header: header, rows: rows };
}

function stamp_(data) {
  const bytes = Utilities.computeDigest(Utilities.DigestAlgorithm.MD5, JSON.stringify(data), Utilities.Charset.UTF_8);
  return Utilities.base64Encode(bytes);
}

function load_() {
  ensure_();
  const data = read_();
  return { ok: true, header: data.header, rows: data.rows, stamp: stamp_(data) };
}

function save_(req) {
  const now = read_();
  if (!req.stamp || req.stamp !== stamp_(now)) {
    return { ok: false, code: 'changed', error: '그 사이에 시트가 바뀌었어요. 다시 불러온 뒤 고쳐 주세요.' };
  }
  const width = now.header.length;
  const rows = req.rows;
  if (!Array.isArray(rows)) return { ok: false, error: '메뉴 줄이 없어요.' };
  if (rows.length > MAX_ROWS) return { ok: false, error: '메뉴는 ' + MAX_ROWS + '줄까지 저장할 수 있어요.' };
  for (let i = 0; i < rows.length; i++) {
    if (!Array.isArray(rows[i]) || rows[i].length !== width) {
      return { ok: false, error: (i + 1) + '번째 메뉴의 칸 수가 시트 칸 제목과 달라요.' };
    }
  }
  const clean = rows.map(function (r) {
    return r.map(function (c) {
      const s = String(c == null ? '' : c).slice(0, MAX_CELL);
      return /^[=+\-@]/.test(s) && !/^-?\d+(\.\d+)?$/.test(s) ? "'" + s : s; // 수식으로 바뀌지 않게
    });
  });

  const ss = SpreadsheetApp.getActive();
  const sheet = menuSheet_();
  const all = values_(); // 사진 칸은 주소 글자로 (셀 안 이미지는 백업 탭에 그대로 옮기지 않는다)
  let backup = ss.getSheetByName('백업');
  if (!backup) backup = ss.insertSheet('백업', ss.getSheets().length);
  backup.clearContents();
  backup.getRange(1, 1, all.length, all[0].length).setValues(all);

  const last = sheet.getLastRow();
  if (last > 1) sheet.getRange(2, 1, last - 1, Math.max(sheet.getLastColumn(), width)).clearContent();
  if (clean.length) sheet.getRange(2, 1, clean.length, width).setValues(clean);
  // 드라이브 사진 주소는 시트에서도 사진으로 보이게 셀 안 이미지로 바꾼다
  const col = now.header.indexOf('사진');
  if (col >= 0) clean.forEach(function (r, i) {
    const s = String(r[col]);
    if (s.indexOf(PHOTO_URL) === 0 && /^[\w-]+$/.test(s.slice(PHOTO_URL.length))) putImage_(sheet.getRange(i + 2, col + 1), s.slice(PHOTO_URL.length));
  });
  SpreadsheetApp.flush();
  return { ok: true, saved: clean.length };
}

function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
