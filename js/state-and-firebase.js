// ==================== 기본 데이터 및 상태 관리 ====================
const STORAGE_KEY = 'PEMATE_PRO_V5_DATA';
const FIREBASE_DB_URL = 'https://pe-mate-school-default-rtdb.asia-southeast1.firebasedatabase.app';

// 공용 기본 좌표 (파주 금릉중 기준) 및 NEIS API 키
// ※ 정적 HTML/JS 환경에서는 API 키가 클라이언트에 노출됩니다. 외부 공개 배포 시 서버리스 프록시 경유를 권장합니다.
const DEFAULT_LAT = 37.759;
const DEFAULT_LON = 126.780;
const NEIS_API_KEY = '5d11806e56444ecca3400d0079ecd96e';

const DAYS_KR = ['일', '월', '화', '수', '목', '금', '토'];
const WEEKDAYS = ['월', '화', '수', '목', '금'];

const DEFAULT_PERIOD_TIMES = {
  1: { start: '09:00', end: '09:45' },
  2: { start: '09:55', end: '10:40' },
  3: { start: '10:50', end: '11:35' },
  4: { start: '11:45', end: '12:30' },
  5: { start: '13:30', end: '14:15' },
  6: { start: '14:25', end: '15:10' },
  7: { start: '15:20', end: '16:05' }
};

const DEFAULT_TEMPLATES = [
  {
    id: 'tpl_badminton',
    name: '배드민턴 (8차시 핵심형)',
    items: [
      { topic: '배드민턴 경기 규칙, 안전교육 및 이스턴 그립', venue: '체육관' },
      { topic: '언더핸드 스트로크 및 셔틀콕 리프팅', venue: '체육관' },
      { topic: '숏 서비스와 롱 하이 서비스 원리 및 목표 구역', venue: '체육관' },
      { topic: '오버헤드 하이클리어 기본 스윙', venue: '체육관' },
      { topic: '사이드 스텝 및 전후좌우 코트 풋워크', venue: '체육관' },
      { topic: '드롭샷·헤어핀 기초 및 스매시 자세', venue: '체육관' },
      { topic: '복식 로테이션 이해 및 모둠별 리그전', venue: '체육관' },
      { topic: '수행평가 실시 및 단원 마무리', venue: '체육관' }
    ]
  },
  {
    id: 'tpl_soccer',
    name: '축구·풋살 (6차시 기본형)',
    items: [
      { topic: '축구 안전수칙 및 인사이드 패스·트래핑', venue: '운동장' },
      { topic: '인스텝 드리블 및 콘 지그재그 방향 전환', venue: '운동장' },
      { topic: '2대1 월패스 공간 침투 전술', venue: '운동장' },
      { topic: '인스텝 슈팅 임팩트 및 수비 기본 자세', venue: '운동장' },
      { topic: '4대4 미니 게임 및 리그전', venue: '운동장' },
      { topic: '개인 기능 수행평가 및 단원 성찰', venue: '운동장' }
    ]
  }
];

const ALLOWED_PERSONAL_KEYS = new Set([
  'classes', 'rosters', 'evalCriteriaByGrade', 'classMemos', 'personalLinks', 'updatedAt'
]);

function sanitizeKey(str) {
  return String(str || '').trim().replace(/[.#$\[\]\/]/g, '_');
}

function hasInvalidFirebaseKeyChars(str) {
  return /[.#$\[\]\/]/.test(String(str || ''));
}

function getSchoolDbBaseUrl(schoolCode) {
  const school = sanitizeKey(schoolCode || appState?.settings?.schoolCode || appState?.settings?.schoolName || '기본학교');
  return `${FIREBASE_DB_URL}/schools/${encodeURIComponent(school)}`;
}

function getSchoolDbPath(schoolCode) {
  return `${getSchoolDbBaseUrl(schoolCode)}.json`;
}

function getTeacherDbPath(schoolCode, teacherName) {
  const school = sanitizeKey(schoolCode || appState?.settings?.schoolCode || appState?.settings?.schoolName || '기본학교');
  const teacher = sanitizeKey(teacherName || appState?.settings?.myTeacher || '');
  if (!teacher) return null;
  return `${FIREBASE_DB_URL}/schools/${encodeURIComponent(school)}/teachersData/${encodeURIComponent(teacher)}.json`;
}

function getVenueOverrideKey(dateStr, period, className) {
  return sanitizeKey(`${dateStr}_${period}_${className}`);
}

function normalizeGender(gender) {
  const g = String(gender || '').trim().toUpperCase();
  if (!g) return '';
  if (['남', '남자', '남학생', 'M', 'MALE', 'BOY'].includes(g)) return '남';
  if (['여', '여자', '여학생', 'F', 'FEMALE', 'GIRL'].includes(g)) return '여';
  if (g.includes('여')) return '여';
  if (g.includes('남')) return '남';
  return '';
}

function formatGenderLabel(gender) {
  const norm = normalizeGender(gender);
  return norm || '미지정';
}

function sanitizeUrl(rawUrl) {
  const trimmed = String(rawUrl || '').trim();
  if (!trimmed || /\s/.test(trimmed)) return '';
  if (/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) && !/^https?:/i.test(trimmed)) return '';
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '';
    if (!parsed.hostname || (parsed.hostname !== 'localhost' && !parsed.hostname.includes('.'))) return '';
    return parsed.href;
  } catch (e) {
    return '';
  }
}

function toArraySafe(val) {
  if (Array.isArray(val)) return val.filter((v) => v !== null && v !== undefined);
  if (val && typeof val === 'object') return Object.values(val).filter((v) => v !== null && v !== undefined);
  return [];
}

function getSlotClassName(slot) {
  if (!slot || typeof slot !== 'object') return '';
  return String(slot.className || slot.cls || '').trim();
}

function getTeacherDayTimetable(teacherName, dayStr) {
  const tName = String(teacherName || '').trim();
  if (!tName) return {};
  const tt = appState?.timetable || {};
  const teacherTt = tt[tName]
    || Object.entries(tt).find(([k]) => k.trim() === tName)?.[1]
    || {};
  return teacherTt[dayStr] || teacherTt[`${dayStr}요일`] || {};
}

// ==================== 순수 JS SHA-256 (http / https / file:// 공통 지원) ====================
// ※ 4자리 PIN은 조합 수가 적어 완전한 보안을 위해서는 Firebase Auth + 보안 규칙이 필요합니다.
function sha256Hex(str) {
  let bytes;
  if (typeof TextEncoder !== 'undefined') {
    bytes = new TextEncoder().encode(String(str));
  } else {
    const encoded = unescape(encodeURIComponent(String(str)));
    bytes = new Uint8Array(encoded.length);
    for (let i = 0; i < encoded.length; i++) bytes[i] = encoded.charCodeAt(i);
  }
  const rrot = (v, n) => (v >>> n) | (v << (32 - n));
  const K = [
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ];
  const H = [
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
  ];
  const bitLen = bytes.length * 8;
  const paddedLen = Math.ceil((bytes.length + 9) / 64) * 64;
  const padded = new Uint8Array(paddedLen);
  padded.set(bytes);
  padded[bytes.length] = 0x80;
  const high = Math.floor(bitLen / 0x100000000);
  const low = bitLen >>> 0;
  const dv = new DataView(padded.buffer);
  dv.setUint32(paddedLen - 8, high, false);
  dv.setUint32(paddedLen - 4, low, false);

  const w = new Uint32Array(64);
  for (let off = 0; off < paddedLen; off += 64) {
    for (let i = 0; i < 16; i++) w[i] = dv.getUint32(off + i * 4, false);
    for (let i = 16; i < 64; i++) {
      const s0 = rrot(w[i - 15], 7) ^ rrot(w[i - 15], 18) ^ (w[i - 15] >>> 3);
      const s1 = rrot(w[i - 2], 17) ^ rrot(w[i - 2], 19) ^ (w[i - 2] >>> 10);
      w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
    }
    let [a, b, c, d, e, f, g, h] = H;
    for (let i = 0; i < 64; i++) {
      const S1 = rrot(e, 6) ^ rrot(e, 11) ^ rrot(e, 25);
      const ch = (e & f) ^ (~e & g);
      const temp1 = (h + S1 + ch + K[i] + w[i]) | 0;
      const S0 = rrot(a, 2) ^ rrot(a, 13) ^ rrot(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const temp2 = (S0 + maj) | 0;
      h = g; g = f; f = e; e = (d + temp1) | 0;
      d = c; c = b; b = a; a = (temp1 + temp2) | 0;
    }
    H[0] = (H[0] + a) | 0; H[1] = (H[1] + b) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
    H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
  }
  return H.map((x) => (x >>> 0).toString(16).padStart(8, '0')).join('');
}

function generatePinSalt() {
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    const arr = new Uint8Array(8);
    crypto.getRandomValues(arr);
    return Array.from(arr).map((b) => b.toString(16).padStart(2, '0')).join('');
  }
  return Math.random().toString(36).slice(2) + Date.now().toString(36);
}

function hashPinWithSalt(pin, salt) {
  return sha256Hex(`${salt}:${String(pin)}`);
}

function verifyTeacherPinRecord(record, inputPin) {
  if (!record || typeof record !== 'object') return { valid: false, needsUpgrade: false };
  if (record.pinHash && record.pinSalt) {
    return {
      valid: hashPinWithSalt(inputPin, record.pinSalt) === record.pinHash,
      needsUpgrade: false
    };
  }
  if (record.pin !== undefined) {
    return {
      valid: String(record.pin) === String(inputPin),
      needsUpgrade: true
    };
  }
  return { valid: false, needsUpgrade: false };
}

// ==================== 로컬 전용 저장소 (점수·누가기록) ====================
function getLocalOnlyStorageKey(schoolCode, teacherName) {
  const school = sanitizeKey(schoolCode || appState?.settings?.schoolCode || appState?.settings?.schoolName || '');
  const teacher = sanitizeKey(teacherName || appState?.settings?.myTeacher || '');
  if (!school || !teacher) return null;
  return `PEMATE_PRO_LOCAL_${school}_${teacher}`;
}

function safeSetLocalStorage(key, value) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch (e) {
    console.warn('localStorage 저장 실패:', e);
    if (typeof showToast === 'function') {
      showToast('브라우저 저장 공간이 부족합니다. 백업 파일(JSON)로 저장해 주세요.');
    }
    return false;
  }
}

function saveLocalOnlyData() {
  const key = getLocalOnlyStorageKey();
  if (!key) return;
  safeSetLocalStorage(key, JSON.stringify({
    evalScores: appState.evalScores || {},
    observations: appState.observations || {}
  }));
}

function loadLocalOnlyData(schoolCode, teacherName) {
  const key = getLocalOnlyStorageKey(schoolCode, teacherName);
  if (!key) return { evalScores: {}, observations: {} };
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return { evalScores: {}, observations: {} };
    const parsed = JSON.parse(raw);
    return {
      evalScores: (parsed && typeof parsed.evalScores === 'object' && parsed.evalScores) ? parsed.evalScores : {},
      observations: (parsed && typeof parsed.observations === 'object' && parsed.observations) ? parsed.observations : {}
    };
  } catch (e) {
    return { evalScores: {}, observations: {} };
  }
}

function getDefaultEvalCriteria() {
  return [
    { id: 'c1', name: '실기 평가', maxScore: 60 },
    { id: 'c2', name: '참여 태도', maxScore: 40 }
  ];
}

function getEmptyState(schoolCode = '') {
  return {
    settings: {
      schoolCode: schoolCode || '',
      schoolName: schoolCode || '',
      schoolAddress: '',
      atptCode: '',
      schulCode: '',
      lat: DEFAULT_LAT,
      lon: DEFAULT_LON,
      myTeacher: '',
      venues: ['체육관', '운동장', '다목적실', '교실'],
      classes: [],
      periodTimes: JSON.parse(JSON.stringify(DEFAULT_PERIOD_TIMES))
    },
    teachers: {},
    timetable: {},
    venueOverrides: {},
    progressMatrix: {},
    templates: JSON.parse(JSON.stringify(DEFAULT_TEMPLATES)),
    rosters: {},
    evalCriteriaByGrade: { default: getDefaultEvalCriteria() },
    evalScores: {},
    observations: {},
    classMemos: {},
    sharedLinks: [],
    personalLinks: []
  };
}

function cancelPendingFirebaseTimers() {
  clearTimeout(_fbSaveTimer);
  clearTimeout(_teacherFbTimer);
  _fbSaveTimer = null;
  _teacherFbTimer = null;
  _pendingSharedPatches.clear();
  _pendingSharedSchool = null;
  _pendingTeacherDirty = false;
}

function clearSessionDomViews() {
  const modalIds = [
    'schoolModal', 'rosterModal', 'ttCellModal', 'obsQuickModal',
    'classMemoModal', 'templateModal', 'evalCriteriaModal',
    'excelExportModal', 'excelImportModal', 'resourceModal'
  ];
  modalIds.forEach((id) => closeModal(id));

  const clearHtml = (id, html = '') => {
    const el = document.getElementById(id);
    if (el) el.innerHTML = html;
  };
  const clearText = (id, text = '') => {
    const el = document.getElementById(id);
    if (el) el.textContent = text;
  };

  // 오늘하루 탭
  clearHtml('todayMyClassesList');
  clearHtml('todayDeptVenueBody');
  clearText('todayDeptTeachersHeader', '교사별 수업 및 장소');
  clearHtml('todayConflictSummary');
  clearText('todayTeacherLabel', '');

  // 시간표 탭
  clearHtml('ttTeacherSelect');
  const ttSel = document.getElementById('ttTeacherSelect');
  if (ttSel) ttSel.dataset.sessionTeacher = '';
  clearHtml('timetableGridBody');
  clearHtml('allTeachersTimetableBody');
  clearText('ttTotalHoursBadge', '총 0시간');

  // 수업진도 탭
  clearHtml('progressGradeSelect');
  clearHtml('progressMatrixHead');
  clearHtml('progressMatrixBody');

  // 관찰·기록 탭
  clearHtml('evalClassSelect');
  clearHtml('evalScoreHeadRow');
  clearHtml('evalScoreTableBody');
  clearHtml('evalClassMemoList');
  clearHtml('evalObsTableBody');
  clearText('evalGenderCount', '');
  clearText('evalClassMemoHeading', '학급 누적 수업 메모');
  clearText('evalClassMemoCount', '총 0건');
  const evalBadge = document.getElementById('evalAutoClassBadge');
  if (evalBadge) {
    evalBadge.textContent = '';
    evalBadge.classList.add('hidden');
  }

  // 수업자료 탭
  clearHtml('resourceCategoryBar');
  clearHtml('resourcesGrid');

  // 수업도구 탭
  clearHtml('teamClassSelect');
  clearHtml(
    'teamResultContainer',
    '<div class="col-span-full text-center py-6 text-xs text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-300">학급과 성별 편성 방식을 선택한 뒤 [편성] 버튼을 눌러주세요.</div>'
  );
}

function resetSessionState(schoolCode = '') {
  cancelPendingFirebaseTimers();
  stopTeacherRealtimeSync();
  appState = getEmptyState(schoolCode);
  currentEditingTtCell = null;
  currentObsContext = { className: '', date: '', topic: '', genderFilter: 'all', selectedStudentKeys: [], selectedStudentKey: null };
  currentClassMemoContext = { className: '', date: '', period: '', topic: '' };
  currentEvalSubTab = 'score';
  currentResFilter = '전체';
  if (typeof expandedResIds !== 'undefined' && expandedResIds.clear) expandedResIds.clear();
  if (typeof resetResourcesUiState === 'function') resetResourcesUiState();
  if (typeof resetEvalUiState === 'function') resetEvalUiState();
  if (typeof resetTimetableUiState === 'function') resetTimetableUiState();
  if (typeof resetToolsUiState === 'function') resetToolsUiState();
  if (typeof _pendingSchoolDraft !== 'undefined') _pendingSchoolDraft = null;
  clearSessionDomViews();
}

function extractSharedPayload() {
  const s = appState.settings || {};
  return {
    settings: {
      schoolCode: s.schoolCode || s.schoolName || '기본학교',
      schoolName: s.schoolName || s.schoolCode || '기본학교',
      schoolAddress: s.schoolAddress || '',
      atptCode: s.atptCode || '',
      schulCode: s.schulCode || '',
      lat: Number.isFinite(Number(s.lat)) ? Number(s.lat) : DEFAULT_LAT,
      lon: Number.isFinite(Number(s.lon)) ? Number(s.lon) : DEFAULT_LON,
      venues: Array.isArray(s.venues) ? s.venues : [],
      periodTimes: s.periodTimes || DEFAULT_PERIOD_TIMES
    },
    teachers: appState.teachers || {},
    timetable: appState.timetable || {},
    venueOverrides: appState.venueOverrides || {},
    progressMatrix: appState.progressMatrix || {},
    templates: appState.templates || [],
    sharedLinks: appState.sharedLinks || [],
    updatedAt: Date.now()
  };
}

// 개인 클라우드 동기화 데이터 (수행평가 점수·학생 관찰·기록은 로컬 전용으로 제외)
function extractPersonalPayload() {
  const nowStamp = `${new Date().toISOString()}_${Math.random().toString(36).slice(2, 6)}`;
  return {
    classes: appState.settings?.classes || [],
    rosters: appState.rosters || {},
    evalCriteriaByGrade: appState.evalCriteriaByGrade || { default: getDefaultEvalCriteria() },
    classMemos: appState.classMemos || {},
    personalLinks: appState.personalLinks || [],
    updatedAt: nowStamp
  };
}

function hasMeaningfulData(obj) {
  if (!obj || typeof obj !== 'object') return false;
  return Object.keys(obj).length > 0;
}

function savePersonalLocal() {
  saveLocalOnlyData();
  safeSetLocalStorage(STORAGE_KEY, JSON.stringify(appState));
  updateHeaderInfo();
}

// ==================== 학교 공유 데이터 부분 동기화 (동시 편집 충돌 방지) ====================
let _fbSaveTimer = null;
const _pendingSharedPatches = new Map();
let _pendingSharedSchool = null;

function buildSharedNodeUrl(schoolCode, segments) {
  const base = getSchoolDbBaseUrl(schoolCode);
  if (!segments || segments.length === 0) return `${base}.json`;
  return `${base}/${segments.map((seg) => encodeURIComponent(sanitizeKey(seg))).join('/')}.json`;
}

function readValueAtPath(root, segments) {
  let cur = root;
  for (const seg of segments) {
    if (cur === null || cur === undefined || typeof cur !== 'object') return undefined;
    cur = cur[seg];
  }
  return cur;
}

function queueSharedUpdate(segments) {
  const school = appState?.settings?.schoolCode || appState?.settings?.schoolName || '';
  if (!school) return;
  _pendingSharedSchool = school;
  const cleanSegs = (segments || []).map((s) => String(s));
  const key = cleanSegs.join('\u0000');

  if (key === '__ALL__') {
    _pendingSharedPatches.clear();
    _pendingSharedPatches.set('__ALL__', []);
    return;
  }
  if (_pendingSharedPatches.has('__ALL__')) return;

  for (const existingKey of Array.from(_pendingSharedPatches.keys())) {
    if (key === existingKey || key.startsWith(existingKey + '\u0000')) return;
    if (existingKey.startsWith(key + '\u0000')) _pendingSharedPatches.delete(existingKey);
  }
  _pendingSharedPatches.set(key, cleanSegs);
}

async function flushSharedPatches(keepalive = false) {
  clearTimeout(_fbSaveTimer);
  _fbSaveTimer = null;
  if (_pendingSharedPatches.size === 0) return;

  const school = _pendingSharedSchool || appState?.settings?.schoolCode || appState?.settings?.schoolName || '';
  if (!school) {
    _pendingSharedPatches.clear();
    return;
  }

  const entries = Array.from(_pendingSharedPatches.values());
  _pendingSharedPatches.clear();
  _pendingSharedSchool = null;

  const snapshot = extractSharedPayload();

  try {
    if (entries.length === 1 && entries[0].length === 1 && entries[0][0] === '__ALL__') {
      const bodyStr = JSON.stringify(snapshot);
      await fetch(getSchoolDbPath(school), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: bodyStr,
        keepalive: keepalive && bodyStr.length < 55000
      });
      return;
    }

    const reqs = entries.map((segs) => {
      const url = buildSharedNodeUrl(school, segs);
      const val = readValueAtPath(snapshot, segs);
      if (val === undefined || val === null) {
        return fetch(url, { method: 'DELETE', keepalive });
      }
      const bodyStr = JSON.stringify(val);
      return fetch(url, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: bodyStr,
        keepalive: keepalive && bodyStr.length < 55000
      });
    });

    const tsBody = JSON.stringify({ updatedAt: Date.now() });
    reqs.push(fetch(getSchoolDbPath(school), {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: tsBody,
      keepalive: keepalive && tsBody.length < 55000
    }));

    await Promise.all(reqs);
  } catch (e) {
    console.warn('Firebase 공용 데이터 부분 동기화 실패:', e);
  }
}

function pushSharedToFirebase(paths = null) {
  if (!appState?.settings?.schoolCode && !appState?.settings?.schoolName) return;
  if (Array.isArray(paths) && paths.length > 0) {
    paths.forEach((p) => {
      if (Array.isArray(p)) queueSharedUpdate(p);
      else if (typeof p === 'string') queueSharedUpdate([p]);
    });
  } else if (_pendingSharedPatches.size === 0) {
    queueSharedUpdate(['__ALL__']);
  }

  clearTimeout(_fbSaveTimer);
  _fbSaveTimer = setTimeout(() => flushSharedPatches(false), 350);
}

async function pullSharedFromFirebase(notify = false, schoolCodeOverride = null) {
  if (!notify && !schoolCodeOverride && !appState.settings.myTeacher) return null;
  const targetSchool = schoolCodeOverride || appState.settings.schoolCode || '';
  if (!targetSchool) return null;

  try {
    const res = await fetch(getSchoolDbPath(targetSchool));
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const cloud = await res.json();
    if (!cloud) {
      if (notify) showToast('클라우드에 저장된 학교 데이터가 아직 없습니다. 설정을 저장하면 생성됩니다.');
      return null;
    }

    const dirtyRoots = new Set();
    _pendingSharedPatches.forEach((segs) => {
      if (segs && segs[0]) dirtyRoots.add(segs[0]);
    });
    const hasAllDirty = dirtyRoots.has('__ALL__');

    if (cloud.settings && !hasAllDirty && !dirtyRoots.has('settings')) {
      const localMyTeacher = appState.settings.myTeacher;
      const localClasses = appState.settings.classes;
      appState.settings = {
        ...appState.settings,
        ...cloud.settings,
        schoolCode: targetSchool,
        myTeacher: localMyTeacher,
        classes: localClasses,
        periodTimes: { ...appState.settings.periodTimes, ...(cloud.settings.periodTimes || {}) }
      };
    }
    if (!hasAllDirty && !dirtyRoots.has('teachers')) {
      appState.teachers = (cloud.teachers && typeof cloud.teachers === 'object') ? cloud.teachers : {};
    }
    if (!hasAllDirty && !dirtyRoots.has('timetable')) {
      appState.timetable = (cloud.timetable && typeof cloud.timetable === 'object') ? cloud.timetable : {};
    }
    if (!hasAllDirty && !dirtyRoots.has('venueOverrides')) {
      appState.venueOverrides = (cloud.venueOverrides && typeof cloud.venueOverrides === 'object') ? cloud.venueOverrides : {};
    }
    if (!hasAllDirty && !dirtyRoots.has('progressMatrix')) {
      appState.progressMatrix = (cloud.progressMatrix && typeof cloud.progressMatrix === 'object') ? cloud.progressMatrix : {};
    }
    if (!hasAllDirty && !dirtyRoots.has('templates')) {
      const tplList = toArraySafe(cloud.templates);
      if (tplList.length > 0) {
        appState.templates = tplList.map((t) => ({ ...t, items: normalizeTemplateItems(t.items) }));
      }
    }
    if (!hasAllDirty && !dirtyRoots.has('sharedLinks')) {
      if (Array.isArray(cloud.sharedLinks) || (cloud.sharedLinks && typeof cloud.sharedLinks === 'object')) {
        appState.sharedLinks = toArraySafe(cloud.sharedLinks);
      } else if (Array.isArray(cloud.resources) && cloud.resources.length > 0) {
        appState.sharedLinks = cloud.resources.map((r) => ({ ...r, author: r.author || '' }));
      }
    }

    safeSetLocalStorage(STORAGE_KEY, JSON.stringify(appState));
    updateHeaderInfo();

    if (appState.settings.myTeacher) {
      if (typeof renderTodayTab === 'function' && !document.getElementById('tab-today')?.classList.contains('hidden')) renderTodayTab();
      if (typeof renderTimetableTab === 'function') renderTimetableTab();
      if (typeof renderProgressTab === 'function') renderProgressTab();
      if (typeof populateEvalClassSelect === 'function') populateEvalClassSelect();
      if (typeof renderEvalTab === 'function') renderEvalTab();
      if (typeof renderResourcesTab === 'function') renderResourcesTab();
    }
    if (notify) showToast('학교 공용 데이터를 Firebase에서 동기화했습니다.');
    return cloud;
  } catch (e) {
    console.warn('Firebase 공용 불러오기 실패:', e);
    if (notify) showToast('클라우드 동기화에 실패했습니다. (네트워크 또는 DB 규칙 확인)');
    return null;
  }
}

// ==================== 교사 개인 데이터 실시간 동기화 (담당 반·명단·평가기준·학급메모·개인자료) ====================
let _teacherFbTimer = null;
let _pendingTeacherDirty = false;
let teacherSyncEventSource = null;

async function flushTeacherPatch(keepalive = false) {
  clearTimeout(_teacherFbTimer);
  _teacherFbTimer = null;
  if (!_pendingTeacherDirty) return;
  _pendingTeacherDirty = false;

  const url = getTeacherDbPath();
  if (!url) return;

  const payload = extractPersonalPayload();
  appState._lastLocalUpdatedAt = payload.updatedAt;
  const bodyStr = JSON.stringify(payload);
  try {
    await fetch(url, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: bodyStr,
      keepalive: keepalive && bodyStr.length < 55000
    });
  } catch (e) {
    console.warn('교사 개인 데이터 Firebase 저장 실패:', e);
  }
}

function pushTeacherDataToFirebase() {
  if (!getTeacherDbPath()) return;
  _pendingTeacherDirty = true;
  clearTimeout(_teacherFbTimer);
  _teacherFbTimer = setTimeout(() => flushTeacherPatch(false), 300);
}

async function flushPendingFirebaseSaves(keepalive = false) {
  await Promise.all([
    flushSharedPatches(keepalive),
    flushTeacherPatch(keepalive)
  ]);
}

function normalizePersonalCriteria(rawCriteria) {
  const base = hasMeaningfulData(rawCriteria) ? { ...rawCriteria } : {};
  if (!Array.isArray(base.default) || base.default.length === 0) {
    base.default = getDefaultEvalCriteria();
  }
  return base;
}

async function pullTeacherDataFromFirebase(notify = false) {
  const url = getTeacherDbPath();
  if (!url) return;

  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const cloud = await res.json();
    const localOnly = loadLocalOnlyData(appState.settings.schoolCode, appState.settings.myTeacher);
    appState.evalScores = localOnly.evalScores;
    appState.observations = localOnly.observations;

    if (!cloud) {
      appState.settings.classes = [];
      appState.rosters = {};
      appState.evalCriteriaByGrade = { default: getDefaultEvalCriteria() };
      appState.classMemos = {};
      appState.personalLinks = [];
      safeSetLocalStorage(STORAGE_KEY, JSON.stringify(appState));
      refreshPersonalViews();
      return;
    }

    appState.settings.classes = toArraySafe(cloud.classes);
    appState.rosters = (cloud.rosters && typeof cloud.rosters === 'object') ? cloud.rosters : {};
    appState.evalCriteriaByGrade = normalizePersonalCriteria(cloud.evalCriteriaByGrade);
    appState.classMemos = (cloud.classMemos && typeof cloud.classMemos === 'object') ? cloud.classMemos : {};
    appState.personalLinks = toArraySafe(cloud.personalLinks);
    if (cloud.updatedAt) appState._lastLocalUpdatedAt = cloud.updatedAt;

    safeSetLocalStorage(STORAGE_KEY, JSON.stringify(appState));
    refreshPersonalViews();
    if (notify) showToast('내 명단·학급 메모·평가 기준·개인 자료를 동기화했습니다. (점수·누가기록은 이 기기 로컬 전용)');
  } catch (e) {
    console.warn('교사 개인 데이터 Firebase 불러오기 실패:', e);
    if (notify) showToast('개인 데이터 동기화에 실패했습니다.');
  }
}

function refreshPersonalViews() {
  if (typeof populateEvalClassSelect === 'function') populateEvalClassSelect();
  if (typeof renderEvalTab === 'function' && !document.getElementById('tab-eval')?.classList.contains('hidden')) {
    renderEvalTab();
  }
  if (typeof renderProgressTab === 'function' && !document.getElementById('tab-progress')?.classList.contains('hidden')) {
    renderProgressTab();
  }
  if (typeof renderTimetableTab === 'function' && !document.getElementById('tab-timetable')?.classList.contains('hidden')) {
    renderTimetableTab();
  }
  if (typeof renderClassMemoList === 'function' && !document.getElementById('classMemoModal')?.classList.contains('hidden')) {
    renderClassMemoList();
  }
  if (typeof renderObsModalStudents === 'function' && !document.getElementById('obsQuickModal')?.classList.contains('hidden')) {
    renderObsModalStudents();
  }
  if (typeof renderResourcesTab === 'function' && !document.getElementById('tab-resources')?.classList.contains('hidden')) {
    renderResourcesTab();
  }
  if (typeof renderTodayTab === 'function' && !document.getElementById('tab-today')?.classList.contains('hidden')) {
    renderTodayTab();
  }
  if (typeof renderToolsTab === 'function' && !document.getElementById('tab-tools')?.classList.contains('hidden')) {
    renderToolsTab();
  }
}

function safeDecodeSeg(seg) {
  try { return decodeURIComponent(seg); } catch (e) { return seg; }
}

function applyRealtimePersonalEvent(path, data, isPatch) {
  const segs = String(path || '/').split('/').filter(Boolean).map(safeDecodeSeg);

  if (segs.length === 0) {
    if (!data || typeof data !== 'object') return;
    if (data.updatedAt && data.updatedAt === appState._lastLocalUpdatedAt) return;
    if (!isPatch || 'classes' in data) appState.settings.classes = toArraySafe(data.classes);
    if (!isPatch || 'rosters' in data) appState.rosters = (data.rosters && typeof data.rosters === 'object') ? data.rosters : {};
    if (!isPatch || 'evalCriteriaByGrade' in data) appState.evalCriteriaByGrade = normalizePersonalCriteria(data.evalCriteriaByGrade);
    if (!isPatch || 'classMemos' in data) appState.classMemos = (data.classMemos && typeof data.classMemos === 'object') ? data.classMemos : {};
    if (!isPatch || 'personalLinks' in data) appState.personalLinks = toArraySafe(data.personalLinks);
    if (data.updatedAt) appState._lastLocalUpdatedAt = data.updatedAt;
  } else {
    const topKey = segs[0];
    if (!ALLOWED_PERSONAL_KEYS.has(topKey)) return; // 점수·누가기록은 클라우드 SSE 반영 차단
    if (topKey === 'updatedAt') {
      if (data && data === appState._lastLocalUpdatedAt) return;
      appState._lastLocalUpdatedAt = data;
      return;
    }

    const parent = (topKey === 'classes') ? appState.settings : appState;
    if (segs.length === 1) {
      if (topKey === 'classes' || topKey === 'personalLinks') {
        parent[topKey] = toArraySafe(data);
      } else if (topKey === 'evalCriteriaByGrade') {
        parent[topKey] = isPatch && data && typeof data === 'object'
          ? normalizePersonalCriteria({ ...parent[topKey], ...data })
          : normalizePersonalCriteria(data);
      } else if (isPatch && data && typeof data === 'object') {
        const nextObj = { ...(parent[topKey] || {}) };
        Object.entries(data).forEach(([k, v]) => {
          if (v === null) delete nextObj[k];
          else nextObj[k] = v;
        });
        parent[topKey] = nextObj;
      } else {
        parent[topKey] = (data && typeof data === 'object') ? data : {};
      }
    } else {
      let cur = parent;
      for (let i = 0; i < segs.length - 1; i++) {
        const k = segs[i];
        if (!cur[k] || typeof cur[k] !== 'object') cur[k] = {};
        cur = cur[k];
      }
      const leaf = segs[segs.length - 1];
      if (isPatch && data && typeof data === 'object') {
        const base = (cur[leaf] && typeof cur[leaf] === 'object') ? { ...cur[leaf] } : {};
        Object.entries(data).forEach(([k, v]) => {
          if (v === null) delete base[k];
          else base[k] = v;
        });
        cur[leaf] = base;
      } else if (data === null) {
        delete cur[leaf];
      } else {
        cur[leaf] = data;
      }
      if (topKey === 'classes') appState.settings.classes = toArraySafe(appState.settings.classes);
      if (topKey === 'personalLinks') appState.personalLinks = toArraySafe(appState.personalLinks);
      if (topKey === 'evalCriteriaByGrade') appState.evalCriteriaByGrade = normalizePersonalCriteria(appState.evalCriteriaByGrade);
    }
  }

  safeSetLocalStorage(STORAGE_KEY, JSON.stringify(appState));
  refreshPersonalViews();
}

function startTeacherRealtimeSync() {
  stopTeacherRealtimeSync();
  const url = getTeacherDbPath();
  if (!url || typeof EventSource === 'undefined') return;

  try {
    teacherSyncEventSource = new EventSource(url);
    const makeHandler = (isPatch) => (event) => {
      try {
        const parsed = JSON.parse(event.data);
        if (!parsed) return;
        if (parsed.path === '/' && parsed.data === null) return;
        applyRealtimePersonalEvent(parsed.path, parsed.data, isPatch);
      } catch (e) {
        console.warn('실시간 동기화 파싱 오류:', e);
      }
    };
    teacherSyncEventSource.addEventListener('put', makeHandler(false));
    teacherSyncEventSource.addEventListener('patch', makeHandler(true));
  } catch (e) {
    console.warn('실시간 동기화 연결 실패:', e);
  }
}

function stopTeacherRealtimeSync() {
  if (teacherSyncEventSource) {
    teacherSyncEventSource.close();
    teacherSyncEventSource = null;
  }
}

// ==================== 상태 초기화·로드·공통 유틸 ====================
let appState = loadState();
let currentEditingTtCell = null;
let currentObsContext = { className: '', date: '', topic: '', genderFilter: 'all', selectedStudentKeys: [], selectedStudentKey: null };
let currentClassMemoContext = { className: '', date: '', period: '', topic: '' };
let currentEvalSubTab = 'score';
let currentResFilter = '전체';
let expandedResIds = new Set();

function normalizeTemplateItems(items) {
  return toArraySafe(items).map((item) => {
    if (typeof item === 'string') return { topic: item, venue: '' };
    return { topic: item?.topic || '', venue: item?.venue || '' };
  });
}

function loadState() {
  try {
    const empty = getEmptyState();
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return empty;
    const parsed = JSON.parse(raw);
    const merged = {
      ...empty,
      ...parsed,
      settings: {
        ...empty.settings,
        ...(parsed.settings || {}),
        schoolCode: parsed.settings?.schoolCode || parsed.settings?.schoolName || '',
        periodTimes: { ...empty.settings.periodTimes, ...(parsed.settings?.periodTimes || {}) }
      },
      // 더미 교사를 강제 병합하지 않고 저장된 교사 목록만 사용
      teachers: (parsed.teachers && typeof parsed.teachers === 'object') ? parsed.teachers : {},
      timetable: (parsed.timetable && typeof parsed.timetable === 'object') ? parsed.timetable : {},
      venueOverrides: (parsed.venueOverrides && typeof parsed.venueOverrides === 'object') ? parsed.venueOverrides : {},
      progressMatrix: (parsed.progressMatrix && typeof parsed.progressMatrix === 'object') ? parsed.progressMatrix : {},
      rosters: (parsed.rosters && typeof parsed.rosters === 'object') ? parsed.rosters : {},
      evalCriteriaByGrade: normalizePersonalCriteria(parsed.evalCriteriaByGrade),
      classMemos: (parsed.classMemos && typeof parsed.classMemos === 'object') ? parsed.classMemos : {},
      personalLinks: toArraySafe(parsed.personalLinks)
    };
    merged.sharedLinks = Array.isArray(parsed.sharedLinks)
      ? parsed.sharedLinks
      : (Array.isArray(parsed.resources) ? parsed.resources : []);
    merged.templates = (Array.isArray(parsed.templates) && parsed.templates.length > 0)
      ? parsed.templates.map((t) => ({ ...t, items: normalizeTemplateItems(t.items) }))
      : JSON.parse(JSON.stringify(DEFAULT_TEMPLATES));

    if (merged.settings.myTeacher) {
      const localKey = getLocalOnlyStorageKey(merged.settings.schoolCode, merged.settings.myTeacher);
      if (localKey) {
        const rawLocal = localStorage.getItem(localKey);
        if (rawLocal) {
          const localOnly = loadLocalOnlyData(merged.settings.schoolCode, merged.settings.myTeacher);
          merged.evalScores = localOnly.evalScores;
          merged.observations = localOnly.observations;
        } else if (hasMeaningfulData(merged.evalScores) || hasMeaningfulData(merged.observations)) {
          safeSetLocalStorage(localKey, JSON.stringify({
            evalScores: merged.evalScores || {},
            observations: merged.observations || {}
          }));
        }
      }
    }
    return merged;
  } catch (e) {
    return getEmptyState();
  }
}

// pathSpecs 예: saveState(['timetable', teacher, day, String(period)])
// 또는 saveState(['teachers', name], ['settings'])
function saveState(...pathSpecs) {
  safeSetLocalStorage(STORAGE_KEY, JSON.stringify(appState));
  updateHeaderInfo();
  if (!appState.settings.myTeacher) return;
  if (pathSpecs.length > 0) pushSharedToFirebase(pathSpecs);
  else pushSharedToFirebase();
}

function getRegisteredTeachers() {
  const set = new Set(Object.keys(appState.teachers || {}));
  if (appState.settings.myTeacher) set.add(appState.settings.myTeacher);
  return Array.from(set);
}

function parseLocalDate(dateStr) {
  if (!dateStr) return new Date();
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

function formatLocalDate(dateObj) {
  const yyyy = dateObj.getFullYear();
  const mm = String(dateObj.getMonth() + 1).padStart(2, '0');
  const dd = String(dateObj.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

function getTodayISO() {
  return formatLocalDate(new Date());
}

function showToast(msg) {
  const box = document.getElementById('toastBox');
  const msgEl = document.getElementById('toastMsg');
  if (!box || !msgEl) return;
  msgEl.textContent = msg;
  box.classList.remove('opacity-0');
  clearTimeout(window._toastTimer);
  window._toastTimer = setTimeout(() => box.classList.add('opacity-0'), 2600);
}

function openModal(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.remove('hidden');
  el.classList.add('flex');
}

function closeModal(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.classList.add('hidden');
  el.classList.remove('flex');
}

function updateHeaderInfo() {
  const s = appState.settings;
  const infoEl = document.getElementById('headerSchoolInfo');
  const iconEl = document.getElementById('headerTeacherIcon');
  const schoolLabel = s.schoolCode || s.schoolName || '학교 미설정';
  if (s.myTeacher) {
    if (infoEl) infoEl.textContent = `${schoolLabel} · ${s.myTeacher} 선생님`;
    if (iconEl) iconEl.className = 'fa-solid fa-right-from-bracket text-[10px] sm:text-xs';
  } else {
    if (infoEl) infoEl.textContent = `${schoolLabel} · 교사 로그인 필요`;
    if (iconEl) iconEl.className = 'fa-solid fa-right-to-bracket text-[10px] sm:text-xs';
  }
}

function applyAuthView() {
  const isLoggedIn = Boolean(appState.settings.myTeacher);
  document.querySelector('main')?.classList.toggle('hidden', !isLoggedIn);
  document.getElementById('mainNav')?.classList.toggle('hidden', !isLoggedIn);
  document.getElementById('headerRightControls')?.classList.toggle('hidden', !isLoggedIn);
  document.getElementById('logoutLockScreen')?.classList.toggle('hidden', isLoggedIn);
}

function escapeHtml(str) {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}