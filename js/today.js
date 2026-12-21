// ==================== 1. 오늘하루 탭 ====================
function resetTodayDate() {
  const input = document.getElementById('todayDateInput');
  if (input) input.value = getTodayISO();
  renderTodayTab();
}

function changeTodayDate(delta) {
  const input = document.getElementById('todayDateInput');
  const d = parseLocalDate(input.value || getTodayISO());
  d.setDate(d.getDate() + delta);
  input.value = formatLocalDate(d);
  renderTodayTab();
}

function getGradeKeyFromClass(className) {
  const match = String(className || '').match(/^(\d+)-/);
  return match ? match[1] : `club_${className}`;
}

function getNextMatrixLessonForClass(cls, dateStr) {
  const gKey = getGradeKeyFromClass(cls);
  const rows = appState.progressMatrix[gKey] || [];

  if (rows.length === 0) {
    return {
      gradeKey: gKey,
      rowId: null,
      topic: '등록된 진도 내용이 없습니다. [수업 진도] 탭에서 추가하세요.',
      venue: '',
      isCompletedToday: false,
      allDone: false
    };
  }

  if (dateStr) {
    const completedOnDate = rows.find((r) => r.checks && r.checks[cls] === dateStr);
    if (completedOnDate) {
      return {
        gradeKey: gKey,
        rowId: completedOnDate.id,
        topic: completedOnDate.topic,
        venue: completedOnDate.venue || '',
        isCompletedToday: true,
        allDone: false
      };
    }
  }

  const unchecked = rows.find((r) => !r.checks || !r.checks[cls]);
  if (unchecked) {
    return {
      gradeKey: gKey,
      rowId: unchecked.id,
      topic: unchecked.topic,
      venue: unchecked.venue || '',
      isCompletedToday: false,
      allDone: false
    };
  }

  const last = rows[rows.length - 1];
  return {
    gradeKey: gKey,
    rowId: null,
    topic: `모든 진도 완료 (최근: ${last.topic})`,
    venue: last.venue || '',
    isCompletedToday: false,
    allDone: true
  };
}

function toggleTodayProgressCheck(gradeKey, rowId, cls, dateStr) {
  if (!rowId) return;
  const rows = appState.progressMatrix[gradeKey] || [];
  const row = rows.find((r) => r.id === rowId);
  if (!row) return;
  if (!row.checks) row.checks = {};

  if (row.checks[cls] === dateStr) {
    delete row.checks[cls];
    showToast(`${cls} 진도 완료 체크가 취소되었습니다.`);
  } else {
    row.checks[cls] = dateStr;
    showToast(`${cls} 진도가 ${dateStr} 완료로 체크되었습니다.`);
  }

  saveState(['progressMatrix', gradeKey]);
  renderTodayTab();
  if (typeof renderProgressTab === 'function' && !document.getElementById('tab-progress')?.classList.contains('hidden')) {
    renderProgressTab();
  }
}

function getActiveVenueForSlot(dateStr, period, cls, fallbackVenue = '') {
  const safeKey = getVenueOverrideKey(dateStr, period, cls);
  const legacyKey = `${dateStr}_${period}_${cls}`;
  if (appState.venueOverrides[safeKey] !== undefined) return appState.venueOverrides[safeKey];
  if (appState.venueOverrides[legacyKey] !== undefined) return appState.venueOverrides[legacyKey];
  return fallbackVenue;
}

function renderTodayTab() {
  const dateInput = document.getElementById('todayDateInput');
  if (!dateInput) return;
  if (!dateInput.value) dateInput.value = getTodayISO();
  const dateStr = dateInput.value;
  const dObj = parseLocalDate(dateStr);
  const dayStr = DAYS_KR[dObj.getDay()];
  document.getElementById('todayDayBadge').textContent = `${dayStr}`;

  const s = appState.settings;
  const myT = (s.myTeacher || '').trim();
  document.getElementById('todayTeacherLabel').textContent = myT ? `담당: ${myT} 선생님` : '로그아웃됨';

  const myTtDay = getTeacherDayTimetable(myT, dayStr);
  const periods = Object.keys(myTtDay)
    .filter((p) => getSlotClassName(myTtDay[p]))
    .sort((a, b) => Number(a) - Number(b));
  const container = document.getElementById('todayMyClassesList');

  if (periods.length === 0) {
    container.innerHTML = `
      <div class="col-span-full py-10 text-center bg-slate-50 rounded-xl border border-dashed border-slate-300">
        <p class="text-sm font-bold text-slate-500">선택하신 날짜(${dayStr})에는 배정된 수업이 없습니다.</p>
      </div>`;
  } else {
    container.innerHTML = periods.map((p) => {
      const slot = myTtDay[p] || {};
      const cls = getSlotClassName(slot);
      const nextLesson = getNextMatrixLessonForClass(cls, dateStr);
      const activeVenue = getActiveVenueForSlot(dateStr, p, cls, nextLesson.venue || slot.venue || '');

      const classMemoArr = (appState.classMemos && Array.isArray(appState.classMemos[cls])) ? appState.classMemos[cls] : [];
      const matchedMemos = classMemoArr.filter((m) => m.date === dateStr && String(m.period) === String(p));
      const hasMemo = matchedMemos.length > 0;
      const latestMemo = matchedMemos[0];
      const extraMemoTag = matchedMemos.length > 1
        ? ` <span class="text-[10px] font-bold text-violet-600">(외 ${matchedMemos.length - 1}건)</span>`
        : '';

      const venueOptions = ['<option value="">장소 미정</option>', ...(s.venues || []).map((v) =>
        `<option value="${escapeHtml(v)}" ${activeVenue === v ? 'selected' : ''}>${escapeHtml(v)}</option>`
      )].join('');

      const progressBtnHtml = nextLesson.rowId
        ? `<button type="button"
            data-grade="${escapeHtml(nextLesson.gradeKey)}"
            data-rowid="${escapeHtml(nextLesson.rowId)}"
            data-cls="${escapeHtml(cls)}"
            data-date="${dateStr}"
            onclick="toggleTodayProgressCheck(this.dataset.grade, this.dataset.rowid, this.dataset.cls, this.dataset.date)"
            class="w-full sm:w-auto justify-center px-2 sm:px-2.5 py-2 sm:py-1.5 rounded-lg ${nextLesson.isCompletedToday
              ? 'bg-emerald-600 hover:bg-emerald-500 text-white shadow-xs'
              : 'bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-700 border border-slate-300 hover:border-emerald-400'} text-[11px] sm:text-xs font-extrabold flex items-center gap-1 whitespace-nowrap transition"
            title="${nextLesson.isCompletedToday ? '다시 눌러 체크 해제' : '진도 완료 체크'}">
            <i class="${nextLesson.isCompletedToday ? 'fa-solid' : 'fa-regular'} fa-circle-check"></i><span>${nextLesson.isCompletedToday ? '완료됨' : '진도 완료'}</span>
          </button>`
        : `<div class="hidden sm:block"></div>`;

      const memoBtnHtml = `
        <button type="button" data-cls="${escapeHtml(cls)}" data-date="${dateStr}" data-period="${p}" data-topic="${escapeHtml(nextLesson.topic)}" onclick="openClassMemoModal(this.dataset.cls, this.dataset.date, this.dataset.period, this.dataset.topic)" class="w-full sm:w-auto justify-center px-2 sm:px-2.5 py-2 sm:py-1.5 rounded-lg ${hasMemo ? 'bg-violet-600 hover:bg-violet-500 text-white border border-violet-600' : 'bg-violet-50 hover:bg-violet-100 text-violet-700 border border-violet-200'} text-[11px] sm:text-xs font-extrabold flex items-center gap-1 whitespace-nowrap transition" title="${hasMemo ? '저장된 메모 보기/수정' : '수업 메모 작성'}">
          <i class="fa-solid fa-note-sticky"></i><span>${hasMemo ? '메모 보기' : '수업 메모'}</span>
        </button>`;

      const memoPreviewHtml = hasMemo
        ? `<div class="rounded-lg bg-violet-50/80 border border-violet-200 px-3 py-2 text-xs text-violet-900 whitespace-pre-wrap leading-relaxed"><span class="font-extrabold text-violet-700 mr-1"><i class="fa-solid fa-note-sticky"></i> 메모:</span>${escapeHtml(latestMemo.text)}${extraMemoTag}</div>`
        : '';

      return `
        <div class="rounded-2xl border ${nextLesson.isCompletedToday ? 'border-emerald-300 bg-gradient-to-br from-emerald-50/50 to-white' : 'border-slate-200 bg-gradient-to-br from-white to-slate-50'} p-3.5 sm:p-4 shadow-xs flex flex-col justify-between gap-3 transition">
          <div class="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2.5">
            <div class="flex items-center gap-2">
              <span class="px-2.5 py-1 rounded-lg bg-sky-600 text-white text-xs font-extrabold shrink-0">${p}교시</span>
              <span class="text-base font-extrabold text-slate-800 truncate">${escapeHtml(cls)}</span>
            </div>
            <div class="grid grid-cols-3 sm:flex sm:items-center gap-1.5 w-full sm:w-auto">
              ${progressBtnHtml}
              ${memoBtnHtml}
              <button data-cls="${escapeHtml(cls)}" data-date="${dateStr}" data-topic="${escapeHtml(nextLesson.topic)}" onclick="openQuickObsModal(this.dataset.cls, this.dataset.date, this.dataset.topic)" class="w-full sm:w-auto justify-center px-2 sm:px-2.5 py-2 sm:py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-white text-[11px] sm:text-xs font-extrabold flex items-center gap-1 whitespace-nowrap shadow-xs transition">
                <i class="fa-solid fa-pen-to-square"></i><span>누가 기록</span>
              </button>
            </div>
          </div>

          <div class="bg-white rounded-xl p-3 border ${nextLesson.isCompletedToday ? 'border-emerald-200' : 'border-slate-200/80'} text-xs sm:text-sm text-slate-700 leading-relaxed">
            <span class="text-[11px] font-bold ${nextLesson.isCompletedToday ? 'text-emerald-700' : 'text-sky-700'} block mb-0.5">
              ${nextLesson.isCompletedToday ? '✔ 오늘 완료된 수업 (다시 누르면 취소)' : '진행 예정 수업'}
            </span>
            ${escapeHtml(nextLesson.topic)}
          </div>

          ${memoPreviewHtml}

          <div class="flex items-center justify-between gap-2 pt-1 border-t border-slate-200/70">
            <span class="text-[11px] sm:text-xs font-bold text-slate-500 whitespace-nowrap"><i class="fa-solid fa-location-dot text-emerald-600 mr-1"></i>수업 장소</span>
            <select data-cls="${escapeHtml(cls)}" data-date="${dateStr}" data-period="${p}" onchange="updateTodayLessonVenue(this.dataset.cls, this.dataset.date, Number(this.dataset.period), this.value)" class="px-2.5 py-1 rounded-lg border border-slate-300 bg-white text-xs font-extrabold text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500">
              ${venueOptions}
            </select>
          </div>
        </div>
      `;
    }).join('');
  }

  const teachers = getRegisteredTeachers();
  document.getElementById('todayDeptTeachersHeader').textContent = `체육과 교사별 수업 및 장소 (${teachers.join(' · ') || '없음'})`;

  let conflictCount = 0;
  const rowsHtml = [1, 2, 3, 4, 5, 6, 7].map((period) => {
    const venueUsage = {};
    const cells = teachers.map((t) => {
      const tDay = getTeacherDayTimetable(t, dayStr);
      const cls = getSlotClassName(tDay[period]);
      if (!cls) {
        return `<span class="inline-block px-2 py-1 rounded bg-slate-100 text-slate-400 mr-1.5 mb-1">${escapeHtml(t)}: 공강</span>`;
      }
      const nextLesson = getNextMatrixLessonForClass(cls, dateStr);
      const v = getActiveVenueForSlot(dateStr, period, cls, nextLesson.venue);
      if (v && v !== '교실') {
        if (!venueUsage[v]) venueUsage[v] = [];
        venueUsage[v].push(t);
      }
      return `<span class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-sky-50 border border-sky-200 text-slate-800 font-semibold mr-1.5 mb-1">
        <strong class="text-sky-800">${escapeHtml(t)}</strong>: ${escapeHtml(cls)} ${v ? `<span class="px-1.5 py-0.2 rounded bg-emerald-100 text-emerald-800 text-[11px] font-bold">${escapeHtml(v)}</span>` : ''}
      </span>`;
    }).join('');

    const conflicts = Object.entries(venueUsage).filter(([_, list]) => list.length > 1);
    if (conflicts.length > 0) conflictCount += conflicts.length;

    const statusBadge = conflicts.length > 0
      ? `<span class="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-rose-100 text-rose-700 font-extrabold text-[11px]"><i class="fa-solid fa-triangle-exclamation"></i>${escapeHtml(conflicts.map((c) => c[0]).join(','))} 중복</span>`
      : `<span class="inline-flex items-center gap-1 px-2 py-1 rounded-full bg-emerald-50 text-emerald-700 font-bold text-[11px]"><i class="fa-solid fa-check"></i>원활</span>`;

    return `
      <tr class="hover:bg-slate-50">
        <td class="py-2.5 px-3 text-center font-extrabold text-slate-700 bg-slate-50/60">${period}교시</td>
        <td class="py-2.5 px-3">${cells}</td>
        <td class="py-2.5 px-3 text-center">${statusBadge}</td>
      </tr>`;
  }).join('');

  document.getElementById('todayDeptVenueBody').innerHTML = rowsHtml;
  document.getElementById('todayConflictSummary').innerHTML = conflictCount > 0
    ? `<span class="text-rose-600"><i class="fa-solid fa-circle-exclamation mr-1"></i>공간 중복 ${conflictCount}건 감지</span>`
    : `<span class="text-emerald-600"><i class="fa-solid fa-circle-check mr-1"></i>전 교시 공간 배정 양호</span>`;

  loadTodayWeatherAndMeal(dateStr);
}

function updateTodayLessonVenue(className, dateStr, period, newVenue) {
  const safeKey = getVenueOverrideKey(dateStr, period, className);
  appState.venueOverrides[safeKey] = newVenue;
  saveState(['venueOverrides', safeKey]);
  renderTodayTab();
  showToast(`${className} ${period}교시(${dateStr}) 장소가 '${newVenue || '미정'}'(으)로 변경되었습니다.`);
}