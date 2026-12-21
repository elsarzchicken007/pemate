// ==================== 학교설정 모달 & 백업/복원 ====================
let _pendingSchoolDraft = null;

function detectClassDurationBySchool(schoolName) {
  const name = String(schoolName || '').trim();
  if (!name) return 45;
  if (name.includes('중학교') || name.includes('중등') || /중$/.test(name)) return 45;
  if (
    name.includes('고등학교') ||
    name.includes('고교') ||
    name.includes('고등') ||
    /(고|여고|남고|과학고|외고|예고|체고|공고|상고|농고|마이스터고)$/.test(name)
  ) return 50;
  return 45;
}

function updateAutoSchoolLevelBadge(duration) {
  const badge = document.getElementById('autoSchoolLevelBadge');
  if (!badge) return;
  badge.textContent = duration === 50 ? '고등학교 (50분 수업 · 쉬는시간 10분)' : '중학교 (45분 수업 · 쉬는시간 10분)';
}

function openSchoolModal() {
  const s = appState.settings;
  _pendingSchoolDraft = {
    schoolName: s.schoolName || '',
    atptCode: s.atptCode || '',
    schulCode: s.schulCode || '',
    schoolAddress: s.schoolAddress || '',
    lat: Number.isFinite(Number(s.lat)) ? Number(s.lat) : DEFAULT_LAT,
    lon: Number.isFinite(Number(s.lon)) ? Number(s.lon) : DEFAULT_LON,
    pickedFromNeis: false
  };

  document.getElementById('schoolSearchInput').value = '';
  document.getElementById('schoolSearchResults').innerHTML = '';
  document.getElementById('currentSchoolNameDisplay').textContent = s.schoolName || '미설정';
  document.getElementById('venuesInput').value = (s.venues || []).join(', ');
  document.getElementById('classesInput').value = (s.classes || []).join(', ');

  const duration = detectClassDurationBySchool(s.schoolName);
  document.getElementById('autoClassDuration').value = String(duration);
  updateAutoSchoolLevelBadge(duration);

  const times = s.periodTimes || DEFAULT_PERIOD_TIMES;
  if (times[1]?.start) document.getElementById('autoFirstStart').value = times[1].start;

  document.getElementById('periodTimesEditor').innerHTML = [1, 2, 3, 4, 5, 6, 7].map((p) => `
    <div class="bg-white p-2.5 rounded-lg border border-slate-200 flex items-center justify-between gap-2 min-w-0">
      <span class="font-extrabold text-slate-700 w-10 shrink-0">${p}교시</span>
      <div class="flex items-center gap-1.5 flex-1 min-w-0">
        <input type="time" data-p="${p}" data-k="start" value="${times[p]?.start || DEFAULT_PERIOD_TIMES[p].start}" class="w-full min-w-0 px-1.5 py-1 border border-slate-300 rounded text-xs font-semibold text-center" />
        <span class="text-slate-400 font-bold shrink-0">~</span>
        <input type="time" data-p="${p}" data-k="end" value="${times[p]?.end || DEFAULT_PERIOD_TIMES[p].end}" class="w-full min-w-0 px-1.5 py-1 border border-slate-300 rounded text-xs font-semibold text-center" />
      </div>
    </div>
  `).join('');

  openModal('schoolModal');
}

function autoFillPeriodTimes() {
  const duration = Number(document.getElementById('autoClassDuration').value) || 45;
  const breakMin = 10;
  const lunchAfter = Number(document.getElementById('autoLunchAfter').value) || 4;
  const lunchMin = Math.max(30, Number(document.getElementById('autoLunchMinutes').value) || 50);
  const firstStartStr = document.getElementById('autoFirstStart').value || '09:00';

  const [sh, sm] = firstStartStr.split(':').map(Number);
  let curMin = (sh || 0) * 60 + (sm || 0);

  const toHHMM = (totalMin) => {
    const wrapped = totalMin % (24 * 60);
    return `${String(Math.floor(wrapped / 60)).padStart(2, '0')}:${String(wrapped % 60).padStart(2, '0')}`;
  };

  for (let p = 1; p <= 7; p++) {
    const startInp = document.querySelector(`#periodTimesEditor input[data-p="${p}"][data-k="start"]`);
    const endInp = document.querySelector(`#periodTimesEditor input[data-p="${p}"][data-k="end"]`);
    if (startInp) startInp.value = toHHMM(curMin);
    if (endInp) endInp.value = toHHMM(curMin + duration);
    curMin += duration + (p === lunchAfter ? lunchMin : breakMin);
  }

  updateAutoSchoolLevelBadge(duration);
  showToast(`${duration}분 수업 · 점심 ${lunchMin}분 기준으로 1~7교시가 자동 입력되었습니다.`);
}

async function searchSchoolNeis() {
  const q = document.getElementById('schoolSearchInput').value.trim();
  if (!q) return;
  const box = document.getElementById('schoolSearchResults');
  box.innerHTML = `<p class="text-xs text-slate-500">검색 중...</p>`;
  try {
    const keyParam = NEIS_API_KEY ? `&KEY=${encodeURIComponent(NEIS_API_KEY)}` : '';
    const res = await fetch(`https://open.neis.go.kr/hub/schoolInfo?Type=json${keyParam}&SCHUL_NM=${encodeURIComponent(q)}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const rows = data.schoolInfo?.[1]?.row || [];
    if (rows.length === 0) {
      box.innerHTML = `<p class="text-xs text-rose-500">검색 결과가 없습니다. 직접 학교명만 쓰려면 아래 [설정 저장]을 누르세요.</p>`;
      return;
    }
    box.innerHTML = rows.slice(0, 6).map((r) => `
      <button type="button"
        data-school="${escapeHtml(r.SCHUL_NM)}"
        data-atpt="${escapeHtml(r.ATPT_OFCDC_SC_CODE || '')}"
        data-schul="${escapeHtml(r.SD_SCHUL_CODE || '')}"
        data-addr="${escapeHtml(r.ORG_RDNMA || '')}"
        onclick="selectSearchedSchool(this.dataset.school, this.dataset.atpt, this.dataset.schul, this.dataset.addr)"
        class="w-full text-left px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-sky-100 text-xs font-bold flex justify-between gap-2">
        <span class="shrink-0">${escapeHtml(r.SCHUL_NM)}</span>
        <span class="text-slate-500 font-normal truncate">${escapeHtml(r.ORG_RDNMA || '')}</span>
      </button>`).join('');
  } catch (e) {
    box.innerHTML = `<p class="text-xs text-slate-500">학교 검색에 실패했습니다. 네트워크를 확인하거나 학교명을 입력한 뒤 [설정 저장]을 눌러주세요.</p>`;
  }
}

async function fetchCoordsByAddress(address) {
  if (!address) return null;
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(address)}`;
    const res = await fetch(url);
    if (!res.ok) return null;
    const data = await res.json();
    if (Array.isArray(data) && data.length > 0) {
      return { lat: Number(data[0].lat), lon: Number(data[0].lon) };
    }
  } catch (e) {
    console.warn('학교 주소 좌표 조회 실패:', e);
  }
  return null;
}

async function selectSearchedSchool(name, atptCode = '', schulCode = '', address = '') {
  if (!_pendingSchoolDraft) _pendingSchoolDraft = {};
  _pendingSchoolDraft = {
    schoolName: name,
    atptCode,
    schulCode,
    schoolAddress: address,
    lat: DEFAULT_LAT,
    lon: DEFAULT_LON,
    pickedFromNeis: true
  };

  document.getElementById('currentSchoolNameDisplay').textContent = name;
  const duration = detectClassDurationBySchool(name);
  const durSel = document.getElementById('autoClassDuration');
  if (durSel) {
    durSel.value = String(duration);
    updateAutoSchoolLevelBadge(duration);
  }

  if (address) {
    const coords = await fetchCoordsByAddress(address);
    if (coords && !isNaN(coords.lat) && !isNaN(coords.lon) && _pendingSchoolDraft?.schoolName === name) {
      _pendingSchoolDraft.lat = coords.lat;
      _pendingSchoolDraft.lon = coords.lon;
      showToast(`'${name}' 선택됨 (급식·날씨 좌표 연동 대기 중 — [설정 저장]을 눌러 반영하세요)`);
      return;
    }
  }
  showToast(`'${name}' 선택됨 — [설정 저장]을 눌러야 적용됩니다.`);
}

function saveSchoolSettings() {
  const s = appState.settings;
  const prevSharedJson = JSON.stringify({
    schoolName: s.schoolName,
    schoolAddress: s.schoolAddress,
    atptCode: s.atptCode,
    schulCode: s.schulCode,
    lat: s.lat,
    lon: s.lon,
    venues: s.venues,
    periodTimes: s.periodTimes
  });
  const prevClassesJson = JSON.stringify(s.classes || []);

  const searchedInput = document.getElementById('schoolSearchInput').value.trim();
  const hasDraftPick = Boolean(_pendingSchoolDraft?.pickedFromNeis);
  let manualResetNotice = false;

  if (hasDraftPick) {
    s.schoolName = _pendingSchoolDraft.schoolName;
    s.atptCode = _pendingSchoolDraft.atptCode;
    s.schulCode = _pendingSchoolDraft.schulCode;
    s.schoolAddress = _pendingSchoolDraft.schoolAddress;
    s.lat = _pendingSchoolDraft.lat;
    s.lon = _pendingSchoolDraft.lon;
  } else if (searchedInput && searchedInput !== s.schoolName) {
    // 수동으로 학교명만 변경하면 이전 학교의 NEIS 코드/좌표 잔류를 제거
    s.schoolName = searchedInput;
    s.atptCode = '';
    s.schulCode = '';
    s.schoolAddress = '';
    s.lat = DEFAULT_LAT;
    s.lon = DEFAULT_LON;
    manualResetNotice = true;
  }

  s.venues = document.getElementById('venuesInput').value.split(',').map((v) => v.trim()).filter(Boolean);
  s.classes = document.getElementById('classesInput').value.split(',').map((v) => v.trim()).filter(Boolean);

  const nextPeriodTimes = { ...(s.periodTimes || {}) };
  document.querySelectorAll('#periodTimesEditor input').forEach((inp) => {
    const p = inp.dataset.p;
    const k = inp.dataset.k;
    if (!nextPeriodTimes[p]) nextPeriodTimes[p] = {};
    nextPeriodTimes[p][k] = inp.value;
  });
  s.periodTimes = nextPeriodTimes;

  const nextSharedJson = JSON.stringify({
    schoolName: s.schoolName,
    schoolAddress: s.schoolAddress,
    atptCode: s.atptCode,
    schulCode: s.schulCode,
    lat: s.lat,
    lon: s.lon,
    venues: s.venues,
    periodTimes: s.periodTimes
  });
  const nextClassesJson = JSON.stringify(s.classes || []);

  const sharedChanged = prevSharedJson !== nextSharedJson;
  const classesChanged = prevClassesJson !== nextClassesJson;

  savePersonalLocal();
  if (sharedChanged) saveState(['settings']);
  if (classesChanged) pushTeacherDataToFirebase();

  _pendingSchoolDraft = null;
  closeModal('schoolModal');
  showToast(manualResetNotice
    ? '설정이 저장되었습니다. 급식·날씨 연동을 위해 학교 검색으로 선택해 주세요.'
    : '설정이 저장 및 동기화되었습니다.');

  renderTodayTab();
  renderTimetableTab();
  renderProgressTab();
  populateEvalClassSelect();
  renderEvalTab();
  renderToolsTab();
}

function exportPersonalBackup() {
  const teacher = (appState.settings.myTeacher || '교사').trim();
  const today = getTodayISO();
  const backupData = {
    app: 'PE-MATE PRO',
    teacher,
    exportedAt: new Date().toISOString(),
    classes: appState.settings?.classes || [],
    rosters: appState.rosters || {},
    evalCriteriaByGrade: appState.evalCriteriaByGrade || {},
    evalScores: appState.evalScores || {},
    observations: appState.observations || {},
    classMemos: appState.classMemos || {},
    personalLinks: appState.personalLinks || []
  };
  const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `PE-MATE_백업_${teacher}_${today}.json`;
  a.click();
  URL.revokeObjectURL(url);
  showToast('백업 파일이 저장되었습니다.');
}

function importPersonalBackup(event) {
  const file = event.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const data = JSON.parse(e.target.result);
      if (!data || (data.observations === undefined && data.evalScores === undefined && data.classMemos === undefined && data.rosters === undefined)) {
        return showToast('올바른 PE-MATE 백업 파일이 아닙니다.');
      }

      const myT = (appState.settings.myTeacher || '').trim();
      let confirmMsg = '백업 파일의 내용으로 현재 명단, 관찰·기록, 수행평가 점수, 수업 메모를 복원하시겠습니까?';
      if (data.teacher && myT && data.teacher !== myT) {
        confirmMsg = `[주의] 백업 파일 교사(${data.teacher})와 현재 로그인 교사(${myT})가 다릅니다.\n\n` + confirmMsg;
      }
      if (!confirm(confirmMsg)) return;

      if (Array.isArray(data.classes) && data.classes.length > 0) appState.settings.classes = data.classes;
      if (data.rosters && typeof data.rosters === 'object') appState.rosters = data.rosters;
      if (data.evalCriteriaByGrade && typeof data.evalCriteriaByGrade === 'object') {
        appState.evalCriteriaByGrade = normalizePersonalCriteria(data.evalCriteriaByGrade);
      }
      if (data.evalScores && typeof data.evalScores === 'object') appState.evalScores = data.evalScores;
      if (data.observations && typeof data.observations === 'object') appState.observations = data.observations;
      if (data.classMemos && typeof data.classMemos === 'object') appState.classMemos = data.classMemos;
      if (Array.isArray(data.personalLinks)) appState.personalLinks = data.personalLinks;

      savePersonalLocal();
      pushTeacherDataToFirebase();
      refreshPersonalViews();
      renderTimetableTab();
      renderProgressTab();
      renderTodayTab();
      showToast('백업 데이터 복원이 완료되었습니다.');
    } catch (err) {
      console.error('백업 복원 오류:', err);
      showToast('파일을 읽는 중 오류가 발생했습니다.');
    } finally {
      event.target.value = '';
    }
  };
  reader.readAsText(file);
}

function copyDevEmail() {
  const email = 'lunais@naver.com';
  const fallbackCopy = () => {
    try {
      const ta = document.createElement('textarea');
      ta.value = email;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(ta);
      showToast(ok ? `이메일 주소(${email})가 복사되었습니다.` : `복사에 실패했습니다. 직접 복사해 주세요: ${email}`);
    } catch (e) {
      showToast(`복사에 실패했습니다. 직접 복사해 주세요: ${email}`);
    }
  };

  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(email)
      .then(() => showToast(`이메일 주소(${email})가 복사되었습니다.`))
      .catch(fallbackCopy);
  } else {
    fallbackCopy();
  }
}

// ==================== 학생·동아리 명단 모달 & 기록 키 자동 마이그레이션 ====================
function openRosterModal() {
  const sel = document.getElementById('rosterClassSelect');
  const classes = appState.settings.classes || [];
  sel.innerHTML = classes.length > 0
    ? classes.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('')
    : '<option value="">등록된 학급 없음</option>';
  renderRosterModalList();
  openModal('rosterModal');
}

function renderRosterModalList() {
  const cls = document.getElementById('rosterClassSelect').value;
  const list = cls ? (appState.rosters[cls] || []) : [];
  document.getElementById('rosterBulkTextarea').value = list.map((s) => {
    const g = normalizeGender(s.gender);
    return g ? `${s.num} ${s.name} ${g}` : `${s.num} ${s.name}`;
  }).join('\n');
  const b = list.filter((s) => normalizeGender(s.gender) === '남').length;
  const g = list.filter((s) => normalizeGender(s.gender) === '여').length;
  const u = list.length - b - g;
  const label = u > 0 ? `총 ${list.length}명 (남 ${b}명 / 여 ${g}명 / 미지정 ${u}명)` : `총 ${list.length}명 (남 ${b}명 / 여 ${g}명)`;
  document.getElementById('rosterCountLabel').textContent = label;
}

function migrateStudentRecords(cls, oldRoster, newRoster) {
  const oldScores = appState.evalScores[cls] || {};
  const oldObs = appState.observations[cls] || {};
  const hasAnyRecord = Object.keys(oldScores).length > 0 || Object.keys(oldObs).length > 0;
  if (!hasAnyRecord) return { migratedCount: 0, preservedOrphanCount: 0 };

  const newKeySet = new Set(newRoster.map((s) => `${s.num}_${s.name}`));
  const keyMap = new Map();
  const unmatchedOld = [];
  const unmatchedNew = [];

  oldRoster.forEach((s) => {
    const k = `${s.num}_${s.name}`;
    if (newKeySet.has(k)) keyMap.set(k, k);
    else unmatchedOld.push({ key: k, num: s.num, name: s.name, gender: normalizeGender(s.gender) });
  });
  newRoster.forEach((s) => {
    const k = `${s.num}_${s.name}`;
    if (!keyMap.has(k)) unmatchedNew.push({ key: k, num: s.num, name: s.name, gender: normalizeGender(s.gender) });
  });

  // 1차: 이름 + 성별 유일 일치
  const matchUnique = (fieldFn) => {
    const oldBuckets = new Map();
    const newBuckets = new Map();
    unmatchedOld.forEach((o) => {
      if (keyMap.has(o.key)) return;
      const sig = fieldFn(o);
      if (!oldBuckets.has(sig)) oldBuckets.set(sig, []);
      oldBuckets.get(sig).push(o);
    });
    unmatchedNew.forEach((n) => {
      if (Array.from(keyMap.values()).includes(n.key)) return;
      const sig = fieldFn(n);
      if (!newBuckets.has(sig)) newBuckets.set(sig, []);
      newBuckets.get(sig).push(n);
    });
    oldBuckets.forEach((oList, sig) => {
      const nList = newBuckets.get(sig);
      if (oList.length === 1 && nList && nList.length === 1) {
        keyMap.set(oList[0].key, nList[0].key);
      }
    });
  };
  matchUnique((x) => `${x.name}|${x.gender}`);
  // 2차: 이름 단독 유일 일치
  matchUnique((x) => x.name);

  const nextScores = {};
  const nextObs = {};
  let migratedCount = 0;
  let preservedOrphanCount = 0;

  const allOldKeys = new Set([...Object.keys(oldScores), ...Object.keys(oldObs)]);
  allOldKeys.forEach((oldKey) => {
    const mapped = keyMap.get(oldKey);
    const hasScore = oldScores[oldKey] && Object.keys(oldScores[oldKey]).length > 0;
    const hasOb = Array.isArray(oldObs[oldKey]) && oldObs[oldKey].length > 0;

    if (mapped) {
      if (hasScore) nextScores[mapped] = oldScores[oldKey];
      if (hasOb) nextObs[mapped] = oldObs[oldKey];
      if (mapped !== oldKey && (hasScore || hasOb)) migratedCount++;
    } else if (hasScore || hasOb) {
      // 매칭되지 않은 기존 기록은 유실 방지를 위해 보존
      if (hasScore && !nextScores[oldKey]) nextScores[oldKey] = oldScores[oldKey];
      if (hasOb && !nextObs[oldKey]) nextObs[oldKey] = oldObs[oldKey];
      preservedOrphanCount++;
    }
  });

  appState.evalScores[cls] = nextScores;
  appState.observations[cls] = nextObs;
  return { migratedCount, preservedOrphanCount };
}

function saveRosterBulk() {
  const cls = document.getElementById('rosterClassSelect').value;
  if (!cls) return showToast('먼저 [학교설정]에서 담당 학급을 등록해 주세요.');
  const oldRoster = appState.rosters[cls] || [];
  const lines = document.getElementById('rosterBulkTextarea').value.split('\n').map((l) => l.trim()).filter(Boolean);

  if (lines.length === 0 && oldRoster.length > 0) {
    if (!confirm(`${cls} 기존 명단 ${oldRoster.length}명을 모두 비우시겠습니까?`)) return;
  }

  const parsed = lines.map((line, idx) => {
    const parts = line.split(/[\s,\t]+/);
    let num = idx + 1;
    let name = '';
    let gender = '';
    if (parts[0] && !isNaN(Number(parts[0]))) {
      num = Number(parts[0]);
      name = parts[1] || `학생${num}`;
      gender = normalizeGender(parts[2] || '');
    } else {
      name = parts[0] || `학생${num}`;
      gender = normalizeGender(parts[1] || '');
    }
    return { num, name, gender };
  });

  const { migratedCount, preservedOrphanCount } = migrateStudentRecords(cls, oldRoster, parsed);
  appState.rosters[cls] = parsed;
  savePersonalLocal();
  pushTeacherDataToFirebase();
  renderRosterModalList();
  renderEvalTab();
  renderToolsTab();

  let msg = `${cls} 명단(${parsed.length}명)이 내 계정에 저장·동기화되었습니다.`;
  if (migratedCount > 0) msg += ` (기존 기록 ${migratedCount}명 자동 연결)`;
  if (preservedOrphanCount > 0) msg += ` (명단 제외 기록 ${preservedOrphanCount}건 보존됨)`;
  showToast(msg);
}

function downloadRosterTemplate() {
  if (typeof XLSX === 'undefined') return showToast('엑셀 라이브러리를 불러오지 못했습니다.');
  const cls = document.getElementById('rosterClassSelect').value || '1-1';
  const sampleRows = [
    { '번호': 1, '이름': '김민준', '성별': '남' },
    { '번호': 2, '이름': '이서연', '성별': '여' },
    { '번호': 3, '이름': '박도윤', '성별': '남' }
  ];
  const ws = XLSX.utils.json_to_sheet(sampleRows);
  ws['!cols'] = [{ wch: 8 }, { wch: 14 }, { wch: 8 }];
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, '명단');
  XLSX.writeFile(wb, `학생명단_양식_${cls}.xlsx`);
  showToast('엑셀 양식 파일이 다운로드되었습니다.');
}

function importRosterExcel(event) {
  if (typeof XLSX === 'undefined') return showToast('엑셀 라이브러리를 불러오지 못했습니다.');
  const file = event.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const data = new Uint8Array(e.target.result);
      const wb = XLSX.read(data, { type: 'array' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '' });
      if (!rows || rows.length === 0) return showToast('엑셀 파일에 데이터가 없습니다.');

      const firstRow = rows[0].map((v) => String(v || '').trim());
      const hasHeader = firstRow.some((h) => /번호|이름|성명|학생명|성별/.test(h));
      let numIdx = 0;
      let nameIdx = 1;
      let genderIdx = 2;
      let startRow = 0;

      if (hasHeader) {
        startRow = 1;
        numIdx = firstRow.findIndex((h) => h.includes('번호'));
        nameIdx = firstRow.findIndex((h) => h.includes('이름') || h.includes('성명') || h.includes('학생명'));
        genderIdx = firstRow.findIndex((h) => h.includes('성별'));
      }

      const lines = [];
      let unknownGender = 0;
      for (let i = startRow; i < rows.length; i++) {
        const r = rows[i];
        if (!r || r.length === 0) continue;
        const rawName = nameIdx !== -1 ? String(r[nameIdx] ?? '').trim() : '';
        if (!rawName) continue;
        const rawNum = numIdx !== -1 ? String(r[numIdx] ?? '').trim() : '';
        const num = rawNum && !isNaN(Number(rawNum)) ? Number(rawNum) : (lines.length + 1);
        const rawGender = genderIdx !== -1 ? String(r[genderIdx] ?? '').trim() : '';
        const gender = normalizeGender(rawGender);
        if (!gender) unknownGender++;
        lines.push(gender ? `${num} ${rawName} ${gender}` : `${num} ${rawName}`);
      }

      if (lines.length === 0) return showToast('유효한 학생 명단을 찾지 못했습니다. 양식을 확인해 주세요.');
      document.getElementById('rosterBulkTextarea').value = lines.join('\n');
      const extra = unknownGender > 0 ? ` (성별 미지정 ${unknownGender}명)` : '';
      showToast(`엑셀에서 ${lines.length}명을 불러왔습니다.${extra} [명단 저장하기]를 눌러 반영하세요.`);
    } catch (err) {
      showToast('엑셀 파일을 읽는 중 오류가 발생했습니다.');
    } finally {
      event.target.value = '';
    }
  };
  reader.readAsArrayBuffer(file);
}