// ==================== 교사 로그인 (학교 코드 + 이름 + PIN 해시 검증) ====================
let _loginInProgress = false;
let _logoutInProgress = false;

function openLoginModal() {
  document.getElementById('loginSchoolCodeInput').value = appState.settings.schoolCode || appState.settings.schoolName || '';
  document.getElementById('loginNameInput').value = appState.settings.myTeacher || '';
  document.getElementById('loginPinInput').value = '';
  openModal('loginModal');
}

async function handleTeacherLogin() {
  if (_loginInProgress || _logoutInProgress) return;
  const schoolCode = document.getElementById('loginSchoolCodeInput').value.trim();
  const name = document.getElementById('loginNameInput').value.trim();
  const pin = document.getElementById('loginPinInput').value.trim();

  if (!schoolCode) return showToast('학교 코드를 입력해 주세요.');
  if (!name) return showToast('선생님 성함을 입력해 주세요.');
  if (hasInvalidFirebaseKeyChars(name)) {
    return showToast('성함에 . # $ [ ] / 문자는 사용할 수 없습니다.');
  }
  if (!/^\d{4}$/.test(pin)) return showToast('PIN 번호는 숫자 4자리로 입력해 주세요.');

  _loginInProgress = true;
  let cloudShared = null;
  let fetchOk = false;

  try {
    const res = await fetch(getSchoolDbPath(schoolCode));
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    cloudShared = await res.json();
    fetchOk = true;
  } catch (e) {
    console.warn('로그인 학교 데이터 조회 실패:', e);
  } finally {
    _loginInProgress = false;
  }

  if (!fetchOk) {
    return showToast('서버에 연결할 수 없어 PIN 확인을 진행하지 못했습니다. 네트워크를 확인해 주세요.');
  }

  const existingTeachers = (cloudShared && typeof cloudShared.teachers === 'object') ? cloudShared.teachers : {};
  const isNewTeacher = !existingTeachers[name];
  let pinRecordToSave = null;

  if (!isNewTeacher) {
    const check = verifyTeacherPinRecord(existingTeachers[name], pin);
    if (!check.valid) return showToast('PIN 번호가 일치하지 않습니다.');
    if (check.needsUpgrade) {
      const salt = generatePinSalt();
      pinRecordToSave = { pinHash: hashPinWithSalt(pin, salt), pinSalt: salt };
    } else {
      pinRecordToSave = existingTeachers[name];
    }
  } else {
    const salt = generatePinSalt();
    pinRecordToSave = { pinHash: hashPinWithSalt(pin, salt), pinSalt: salt };
  }

  // 이전 교사의 로컬/클라우드 저장 안전 보관 후 세션·UI 완전 초기화
  if (appState.settings.myTeacher) {
    saveLocalOnlyData();
    await flushPendingFirebaseSaves(false);
  }
  resetSessionState(schoolCode);

  if (cloudShared) {
    if (cloudShared.settings) {
      appState.settings = {
        ...appState.settings,
        ...cloudShared.settings,
        schoolCode,
        schoolName: cloudShared.settings.schoolName || schoolCode,
        myTeacher: '',
        classes: [],
        periodTimes: { ...appState.settings.periodTimes, ...(cloudShared.settings.periodTimes || {}) }
      };
    }
    appState.teachers = (cloudShared.teachers && typeof cloudShared.teachers === 'object') ? cloudShared.teachers : {};
    appState.timetable = (cloudShared.timetable && typeof cloudShared.timetable === 'object') ? cloudShared.timetable : {};
    appState.venueOverrides = (cloudShared.venueOverrides && typeof cloudShared.venueOverrides === 'object') ? cloudShared.venueOverrides : {};
    appState.progressMatrix = (cloudShared.progressMatrix && typeof cloudShared.progressMatrix === 'object') ? cloudShared.progressMatrix : {};
    const tplList = toArraySafe(cloudShared.templates);
    if (tplList.length > 0) {
      appState.templates = tplList.map((t) => ({ ...t, items: normalizeTemplateItems(t.items) }));
    }
    if (Array.isArray(cloudShared.sharedLinks) || (cloudShared.sharedLinks && typeof cloudShared.sharedLinks === 'object')) {
      appState.sharedLinks = toArraySafe(cloudShared.sharedLinks);
    }
  } else {
    appState.settings.schoolCode = schoolCode;
    appState.settings.schoolName = schoolCode;
  }

  appState.teachers[name] = pinRecordToSave;
  appState.settings.myTeacher = name;

  const localOnly = loadLocalOnlyData(schoolCode, name);
  appState.evalScores = localOnly.evalScores;
  appState.observations = localOnly.observations;

  // 신규 학교면 settings·templates도 초기화, 기존 학교면 teachers/{name}만 부분 업데이트
  if (!cloudShared) {
    saveState(['settings'], ['teachers', name], ['templates']);
  } else if (isNewTeacher || !existingTeachers[name]?.pinHash) {
    saveState(['teachers', name]);
  } else {
    safeSetLocalStorage(STORAGE_KEY, JSON.stringify(appState));
    updateHeaderInfo();
  }

  showToast(isNewTeacher
    ? `'${schoolCode}' 신규 교사 '${name}' 계정이 등록 및 로그인되었습니다.`
    : `'${schoolCode}' · '${name}' 선생님으로 로그인했습니다.`);

  applyAuthView();
  closeModal('loginModal');

  await pullTeacherDataFromFirebase(false);
  startTeacherRealtimeSync();
  resetTodayDate();
  renderTimetableTab();
  renderProgressTab();
  populateEvalClassSelect();
  renderEvalTab();
  renderResourcesTab();
  renderToolsTab();
  switchTab('today');
}

async function handleTeacherLogout() {
  if (_logoutInProgress) return;
  _logoutInProgress = true;
  try {
    const prev = appState.settings.myTeacher;
    const prevSchool = appState.settings.schoolCode || '';
    if (prev) {
      saveLocalOnlyData();
      await flushPendingFirebaseSaves(true);
    }
    resetSessionState(prevSchool);
    safeSetLocalStorage(STORAGE_KEY, JSON.stringify(appState));
    updateHeaderInfo();
    applyAuthView();
    document.getElementById('loginNameInput').value = '';
    document.getElementById('loginPinInput').value = '';
    closeModal('loginModal');
    openLoginModal();
    showToast(prev ? `'${prev}' 선생님 로그아웃되었습니다.` : '로그아웃되었습니다.');
  } finally {
    _logoutInProgress = false;
  }
}

// ==================== 현재 시각(요일·교시) 기준 수업 반 자동 감지 ====================
function getCurrentLessonClassInfo() {
  const now = new Date();
  const dayStr = DAYS_KR[now.getDay()];
  const myDayTt = getTeacherDayTimetable(appState.settings.myTeacher, dayStr);
  const times = appState.settings.periodTimes || DEFAULT_PERIOD_TIMES;

  const curMin = now.getHours() * 60 + now.getMinutes();
  const toMin = (hhmm) => {
    const [h, m] = (hhmm || '00:00').split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
  };

  const assignedPeriods = Object.keys(myDayTt)
    .filter((p) => getSlotClassName(myDayTt[p]))
    .sort((a, b) => Number(a) - Number(b));

  if (assignedPeriods.length === 0) return null;

  for (const p of assignedPeriods) {
    const t = times[p] || DEFAULT_PERIOD_TIMES[p];
    if (t && curMin >= toMin(t.start) && curMin <= toMin(t.end)) {
      return { period: p, className: getSlotClassName(myDayTt[p]), label: `현재 ${p}교시` };
    }
  }
  for (const p of assignedPeriods) {
    const t = times[p] || DEFAULT_PERIOD_TIMES[p];
    if (t && curMin < toMin(t.start)) {
      return { period: p, className: getSlotClassName(myDayTt[p]), label: `다음 ${p}교시` };
    }
  }
  const lastP = assignedPeriods[assignedPeriods.length - 1];
  return { period: lastP, className: getSlotClassName(myDayTt[lastP]), label: `직전 ${lastP}교시` };
}

function selectClassByCurrentPeriod(notify = false) {
  const info = getCurrentLessonClassInfo();
  const badge = document.getElementById('evalAutoClassBadge');
  const sel = document.getElementById('evalClassSelect');
  if (info && (appState.settings.classes || []).includes(info.className)) {
    if (sel) sel.value = info.className;
    if (badge) {
      badge.textContent = `${info.label}: ${info.className} 자동 선택`;
      badge.classList.remove('hidden');
    }
    if (notify) showToast(`${info.label} 수업 반(${info.className})으로 이동했습니다.`);
  } else {
    if (badge) badge.classList.add('hidden');
    if (notify) showToast('오늘 배정된 수업 반이 없습니다.');
  }
  renderEvalTab();
}