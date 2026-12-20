// 메뉴판 관리 주소 — 구글 시트의 [확장 프로그램 → Apps Script]에 붙여 넣는다 (appsscript.json도 함께, README ② 참고)
// 권한 (appsscript.json의 oauthScopes와 같다. 이 네 가지 말고는 묻지 않는다):
//  - spreadsheets.currentonly: 이 스크립트가 붙은 시트 하나만 읽고 고친다
//  - drive.file: 이 스크립트가 만든 '메뉴판 사진' 폴더와 그 안의 사진만 다룬다. 내 드라이브의 다른 파일은 보지 못한다
//  - script.external_request: 드라이브에 사진 올리기(드라이브 API), 시트 칸에 넣은 사진 꺼내기
//  - script.container.ui: 시트 위쪽 '메뉴판 관리' 메뉴와 비밀번호 입력 창
// 비밀번호는 코드에 적지 않는다. 시트 위쪽 [메뉴판 관리 → 비밀번호 정하기]로 정하면 스크립트 속성 PIN에 저장된다 (코드를 보거나 공유해도 따라가지 않는다)
// 빈 시트면 처음 열 때 예시 메뉴 12개와 '문구' 탭을 채운다(내용이 있으면 덮어쓰지 않음). 관리 화면은 첫 번째 탭만 고치고, 저장 전 내용을 '백업 MM-dd HH.mm' 탭에 최근 5개까지 남긴다.

const MIN_PIN = 8;
const DEFAULT_PIN = 'admin12345'; // 예전 코드의 공개된 기본값. 이 값은 비밀번호로 쓸 수 없다
const MAX_FAILS = 5;
const LOCK_MS = 10 * 60 * 1000; // 5번 틀리면 10분 동안 막는다 (늘어나지 않는다)
const MAX_ROWS = 300;
const MAX_CELL = 500;
const MAX_BACKUPS = 5;
const MAX_UPLOADS = 30; // 하루(한국 시각)에 올릴 수 있는 사진 수
const TZ = 'Asia/Seoul';
const PHOTO_URL = 'https://lh3.googleusercontent.com/d/'; // 드라이브 사진 주소 = 이것 + 파일 ID
const PHOTO_FOLDER = '메뉴판 사진';
const MAX_PHOTO = 4000000; // 올리는 사진(base64 글자 수) 한도, 약 3MB
const DRIVE = 'https://www.googleapis.com/drive/v3/files';
const SETUP_MSG = '시트 위쪽 [메뉴판 관리 → 비밀번호 정하기]에서 비밀번호를 먼저 정해 주세요.';
const LOCKED_MSG = '비밀번호를 5번 틀려서 10분 동안 막아 뒀어요. 사장님은 시트의 [메뉴판 관리 → 관리 화면 잠금 풀기]로 바로 풀 수 있어요.';
const AUTH_MSG = '권한이 아직 없어요. 시트 위쪽 [메뉴판 관리 → 비밀번호 정하기]를 한 번 눌러 권한을 허용해 주세요.';
const FAIL_MSG = '시트를 고치지 못했어요. 잠시 뒤 다시 해 주세요.';
// 손님 메뉴판(?tab=menu)에 내보내는 칸. 이 밖의 칸(원가·메모 등)은 관리 화면에서만 보인다
const PUBLIC_COL = /^((카테고리|이름|설명)(_[a-z]{2,3})?|가격|사진|표시|품절)$/;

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

// ---- 시트 위쪽 '메뉴판 관리' 메뉴 ----
function onOpen() {
  SpreadsheetApp.getUi().createMenu('메뉴판 관리')
    .addItem('비밀번호 정하기', 'setPin')
    .addItem('관리 화면 잠금 풀기', 'unlock')
    .addToUi();
}

// 처음 누르면 구글 권한 창이 뜬다 (이 코드가 쓰는 권한 네 가지를 한 번에 허용)
function setPin() {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt('관리 화면 비밀번호 정하기', '8글자 이상으로 정해 주세요. 휴대폰 관리 화면(/admin)에서 이 비밀번호로 들어가요.', ui.ButtonSet.OK_CANCEL);
  if (r.getSelectedButton() !== ui.Button.OK) return;
  ui.alert(pinSet_(r.getResponseText()));
}

function pinSet_(text) {
  const p = String(text || '').trim();
  if (p.length < MIN_PIN) return '8글자 이상으로 정해 주세요. 다시 [비밀번호 정하기]를 눌러 주세요.';
  if (p === DEFAULT_PIN) return '누구나 아는 비밀번호라 쓸 수 없어요. 다시 [비밀번호 정하기]를 눌러 주세요.';
  PropertiesService.getScriptProperties().setProperty('PIN', p);
  clearFails_();
  folder_(); // 사진 폴더를 미리 만들어 둔다 (드라이브 권한도 여기서 확인된다)
  return '비밀번호를 정했어요. 이제 [확장 프로그램 → Apps Script → 배포 → 새 배포]로 웹 앱을 만들면 돼요.';
}

function unlock() {
  clearFails_();
  SpreadsheetApp.getUi().alert('잠금을 풀었어요.');
}

// ---- 웹 앱 ----
// 웹 앱 주소를 열면: ?tab=menu → 첫 번째 탭(공개 칸만), ?tab=문구 → '문구' 탭을 CSV로 (메뉴판이 읽는다). 아무것도 없으면 안내 한 줄
function doGet(e) {
  ensure_();
  const tab = e && e.parameter ? e.parameter.tab : '';
  if (tab === 'menu' || tab === '문구') {
    const ss = SpreadsheetApp.getActive();
    const sheet = tab === 'menu' ? menuSheet_() : ss.getSheetByName('문구');
    const text = !sheet || !sheet.getLastRow() ? '' : csv_(tab === 'menu' ? publicCols_(values_()) : sheet.getDataRange().getDisplayValues());
    return ContentService.createTextOutput(text).setMimeType(ContentService.MimeType.CSV);
  }
  return ContentService.createTextOutput('메뉴판 관리 주소예요. 이 주소를 config.js의 ADMIN_URL에 넣어 주세요.');
}

function publicCols_(values) {
  const header = (values[0] || []).map(function (h) { return String(h).trim(); });
  const keep = [];
  header.forEach(function (h, i) { if (PUBLIC_COL.test(h)) keep.push(i); });
  return values.map(function (r) { return keep.map(function (i) { return r[i] === undefined ? '' : r[i]; }); });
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
    console.error(err); // 자세한 내용은 Apps Script [실행 기록]에만 남기고, 화면에는 보내지 않는다
    if (/permission|권한|authoriz|insufficient/i.test(String(err && err.message))) return out_({ ok: false, code: 'auth', error: AUTH_MSG });
    return out_({ ok: false, error: FAIL_MSG });
  }
}

// ---- 비밀번호 ----
function pin_() { return String(PropertiesService.getScriptProperties().getProperty('PIN') || ''); }
function pinOk_(p) { return p.length >= MIN_PIN && p !== DEFAULT_PIN; }

function clearFails_() {
  const cache = CacheService.getScriptCache();
  cache.remove('fails');
  cache.remove('lockUntil');
}

// 맞으면 null, 아니면 돌려줄 답. 횟수 읽기·쓰기는 잠금 안에서 해서 동시에 보내도 5번을 넘지 못한다
function checkPin_(given, pin) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return { ok: false, error: '잠시 뒤 다시 해 주세요.' };
  try {
    const cache = CacheService.getScriptCache();
    const now = Date.now();
    if (Number(cache.get('lockUntil') || 0) > now) return { ok: false, code: 'locked', error: LOCKED_MSG };
    if (given === pin) { cache.remove('fails'); return null; }
    let f = null;
    try { f = JSON.parse(cache.get('fails') || 'null'); } catch (err) { f = null; }
    if (!f || !f.t0 || now - f.t0 >= LOCK_MS) f = { n: 0, t0: now }; // 첫 실패부터 10분 창 (실패할 때마다 늘리지 않는다)
    f.n += 1;
    if (f.n >= MAX_FAILS) {
      cache.put('lockUntil', String(now + LOCK_MS), Math.ceil(LOCK_MS / 1000));
      cache.remove('fails');
      return { ok: false, code: 'locked', error: LOCKED_MSG };
    }
    cache.put('fails', JSON.stringify(f), Math.max(1, Math.ceil((f.t0 + LOCK_MS - now) / 1000)));
    return { ok: false, code: 'pin', error: '비밀번호가 맞지 않아요.' };
  } finally { lock.releaseLock(); }
}

function handle_(req) {
  const pin = pin_();
  if (!pinOk_(pin)) return { ok: false, code: 'setup', error: SETUP_MSG };
  const bad = checkPin_(String(req.pin || ''), pin);
  if (bad) return bad;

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
        const id = store_(fetchImage_(v.getContentUrl()), 'sheet-' + (i + 2));
        keys[i] = PHOTO_URL + id;
        putImage_(sheet.getRange(i + 2, col + 1), id);
      } catch (err) {
        console.error(err);
        keys[i] = '';
      }
    }
    SpreadsheetApp.flush();
  } finally { lock.releaseLock(); }
  return keys;
}

// 사장님 인증 토큰은 구글 주소에만 붙여 보낸다
function fetchImage_(url) {
  const m = String(url || '').match(/^https:\/\/([^\/?#:]+)(?:[\/?#]|$)/i);
  if (!m || !/(^|\.)(googleusercontent\.com|google\.com)$/i.test(m[1])) throw new Error('구글 주소가 아닌 사진: 건너뜀');
  return UrlFetchApp.fetch(url, { headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() } }).getBlob();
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

// 드라이브 API (drive.file 권한: 이 스크립트가 만든 파일만). 404면 null
function api_(method, url, payload, contentType) {
  const o = { method: method, headers: { Authorization: 'Bearer ' + ScriptApp.getOAuthToken() }, muteHttpExceptions: true };
  if (payload !== undefined) { o.payload = payload; o.contentType = contentType || 'application/json'; }
  const r = UrlFetchApp.fetch(url, o);
  const code = r.getResponseCode();
  if (code === 404) return null;
  const text = r.getContentText();
  if (code >= 300) throw new Error('drive ' + code + ' ' + String(text).slice(0, 300));
  return text ? JSON.parse(text) : {};
}

// '메뉴판 사진' 폴더 ID. 폴더 자체는 공개하지 않는다 (사진 파일만 공개)
function folder_() {
  const props = PropertiesService.getScriptProperties();
  const saved = props.getProperty('photoFolder');
  if (saved) {
    const f = api_('get', DRIVE + '/' + encodeURIComponent(saved) + '?fields=id,trashed');
    if (f && !f.trashed) return saved; // 못 찾거나 휴지통이면 새로 만든다
  }
  const f = api_('post', DRIVE + '?fields=id', JSON.stringify({ name: PHOTO_FOLDER, mimeType: 'application/vnd.google-apps.folder' }));
  props.setProperty('photoFolder', f.id);
  return f.id;
}

function store_(blob, name) {
  const type = String(blob.getContentType() || '');
  const ext = type === 'image/png' ? '.png' : type === 'image/webp' ? '.webp' : '.jpg';
  const fname = String(name).replace(/[\\/:*?"<>|]/g, '').slice(0, 60) + ext;
  const b = 'gn' + Utilities.getUuid().replace(/-/g, '');
  const head = '--' + b + '\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n' + JSON.stringify({ name: fname, parents: [folder_()] }) +
    '\r\n--' + b + '\r\nContent-Type: ' + (type || 'image/jpeg') + '\r\n\r\n';
  const body = Utilities.newBlob(head).getBytes().concat(blob.getBytes()).concat(Utilities.newBlob('\r\n--' + b + '--').getBytes());
  const f = api_('post', 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', body, 'multipart/related; boundary=' + b);
  api_('post', DRIVE + '/' + encodeURIComponent(f.id) + '/permissions', JSON.stringify({ role: 'reader', type: 'anyone' })); // 손님은 로그인하지 않으므로 사진만 공개
  return f.id;
}

// 하루 올리기 횟수 (잠금 안에서 세고 늘린다). 넘으면 false
function countUpload_() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(5000)) return false;
  try {
    const props = PropertiesService.getScriptProperties();
    const today = Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd');
    let u = null;
    try { u = JSON.parse(props.getProperty('uploads') || 'null'); } catch (err) { u = null; }
    if (!u || u.d !== today) u = { d: today, n: 0 };
    if (u.n >= MAX_UPLOADS) return false;
    u.n += 1;
    props.setProperty('uploads', JSON.stringify(u));
    return true;
  } finally { lock.releaseLock(); }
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
  if (!countUpload_()) return { ok: false, error: '오늘은 사진을 ' + MAX_UPLOADS + '장까지 올릴 수 있어요. 내일 다시 올려 주세요.' };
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

// 저장 전 내용을 '백업 MM-dd HH.mm' 탭으로 남기고, 최근 5개보다 오래된 백업 탭은 지운다 (그보다 예전은 시트의 [파일 → 버전 기록])
function backup_(ss, all) {
  const d = new Date();
  let name = '백업 ' + Utilities.formatDate(d, TZ, 'MM-dd HH.mm');
  if (ss.getSheetByName(name)) name += '.' + Utilities.formatDate(d, TZ, 'ss');
  for (let k = 2; ss.getSheetByName(name); k++) name = name.replace(/ \(\d+\)$/, '') + ' (' + k + ')';
  const b = ss.insertSheet(name, ss.getSheets().length);
  b.getRange(1, 1, all.length, all[0].length).setValues(all);
  const olds = ss.getSheets().filter(function (s) { return s.getName().indexOf('백업 ') === 0; });
  while (olds.length > MAX_BACKUPS) ss.deleteSheet(olds.shift());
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
  backup_(ss, values_()); // 사진 칸은 주소 글자로 (셀 안 이미지는 백업 탭에 그대로 옮기지 않는다)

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
