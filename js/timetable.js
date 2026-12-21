// ==================== 2. 시간표 관리 ====================
function resetTimetableUiState() {
  const sel = document.getElementById('ttTeacherSelect');
  if (sel) {
    sel.value = '';
    sel.dataset.sessionTeacher = '';
  }
}

function renderTimetableTab() {
  const sel = document.getElementById('ttTeacherSelect');
  if (!sel) return;
  const teachers = getRegisteredTeachers();
  const myTeacher = (appState.settings.myTeacher || '').trim();
  const prevVal = sel.value;
  const isSameSessionTeacher = sel.dataset.sessionTeacher === myTeacher;

  sel.innerHTML = teachers.length > 0
    ? teachers.map((t) => `<option value="${escapeHtml(t)}">${escapeHtml(t)} 선생님 시간표</option>`).join('')
    : '<option value="">등록된 교사 없음</option>';

  if (isSameSessionTeacher && prevVal && teachers.includes(prevVal)) {
    sel.value = prevVal;
  } else if (myTeacher && teachers.includes(myTeacher)) {
    sel.value = myTeacher;
  } else if (teachers.length > 0) {
    sel.value = teachers[0];
  }
  sel.dataset.sessionTeacher = myTeacher;

  const targetTeacher = sel.value || myTeacher || '';
  document.getElementById('ttCaptureTitle').textContent = targetTeacher
    ? `${appState.settings.schoolName || 'PE-MATE'} · ${targetTeacher} 선생님 주간 시간표`
    : '주간 시간표';
  document.getElementById('ttCaptureSub').textContent = 'PE-MATE PRO';

  let totalHours = 0;

  document.getElementById('timetableGridBody').innerHTML = [1, 2, 3, 4, 5, 6, 7].map((period) => {
    const cols = WEEKDAYS.map((day) => {
      const dayTt = getTeacherDayTimetable(targetTeacher, day);
      const cls = getSlotClassName(dayTt[period]);
      if (cls) {
        totalHours++;
        return `
          <td data-teacher="${escapeHtml(targetTeacher)}" data-day="${day}" data-period="${period}" onclick="openTtCellModal(this.dataset.teacher, this.dataset.day, Number(this.dataset.period))" class="p-1 sm:p-2 border border-slate-200 bg-sky-50 hover:bg-sky-100 cursor-pointer text-center transition align-middle h-11 sm:h-16">
            <div class="font-extrabold text-slate-900 text-[10px] sm:text-sm leading-tight break-keep">${escapeHtml(cls)}</div>
          </td>`;
      }
      return `
        <td data-teacher="${escapeHtml(targetTeacher)}" data-day="${day}" data-period="${period}" onclick="openTtCellModal(this.dataset.teacher, this.dataset.day, Number(this.dataset.period))" class="p-1 sm:p-2 border border-slate-200 hover:bg-slate-50 cursor-pointer text-center text-slate-300 transition h-11 sm:h-16">
          <i class="fa-solid fa-plus text-[10px] sm:text-xs"></i>
        </td>`;
    }).join('');
    return `
      <tr>
        <td class="py-1 sm:py-2 px-1 sm:px-2 text-center font-extrabold bg-slate-100 border border-slate-200 text-slate-700 text-[10px] sm:text-sm">
          <span class="sm:hidden">${period}</span><span class="hidden sm:inline">${period}교시</span>
        </td>
        ${cols}
      </tr>`;
  }).join('');

  const badgeEl = document.getElementById('ttTotalHoursBadge');
  if (badgeEl) badgeEl.textContent = `총 ${totalHours}시간`;

  document.getElementById('allTeachersTimetableBody').innerHTML = [1, 2, 3, 4, 5, 6, 7].map((period) => {
    const cols = WEEKDAYS.map((day) => {
      const items = teachers.map((t) => {
        const cls = getSlotClassName(getTeacherDayTimetable(t, day)[period]);
        if (!cls) return '';
        return `<div class="px-1 py-0.5 rounded bg-slate-100 mb-0.5 sm:mb-1 text-[9px] sm:text-[11px] leading-tight break-keep"><strong>${escapeHtml(t)}</strong><span class="hidden sm:inline">: </span><br class="sm:hidden"/>${escapeHtml(cls)}</div>`;
      }).join('');
      return `<td class="p-0.5 sm:p-1.5 border align-top">${items || '<span class="text-slate-300">-</span>'}</td>`;
    }).join('');
    return `
      <tr>
        <td class="p-1 sm:p-1.5 border text-center font-bold bg-slate-50 text-[10px] sm:text-xs">
          <span class="sm:hidden">${period}</span><span class="hidden sm:inline">${period}교시</span>
        </td>
        ${cols}
      </tr>`;
  }).join('');
}

function openTtCellModal(teacher, day, period) {
  if (!teacher) return showToast('먼저 교사 로그인을 진행해 주세요.');
  currentEditingTtCell = { teacher, day, period };
  document.getElementById('ttCellModalTitle').textContent = `${teacher} 선생님 · ${day}요일 ${period}교시`;
  const clsSel = document.getElementById('ttCellClassInput');
  const classes = appState.settings.classes || [];
  if (classes.length === 0) {
    clsSel.innerHTML = '<option value="">-- 먼저 [학교설정]에서 담당 학급을 등록하세요 --</option>';
  } else {
    clsSel.innerHTML = [
      '<option value="">-- 학급·동아리 선택 --</option>',
      ...classes.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`)
    ].join('');
  }
  const existing = getTeacherDayTimetable(teacher, day)[period];
  clsSel.value = getSlotClassName(existing);
  openModal('ttCellModal');
}

function saveTtCell() {
  if (!currentEditingTtCell) return;
  const { teacher, day, period } = currentEditingTtCell;
  const className = document.getElementById('ttCellClassInput').value;
  if (!appState.timetable[teacher]) appState.timetable[teacher] = {};
  if (!appState.timetable[teacher][day]) appState.timetable[teacher][day] = {};
  if (className) appState.timetable[teacher][day][period] = { className };
  else delete appState.timetable[teacher][day][period];

  saveState(['timetable', teacher, day, String(period)]);
  closeModal('ttCellModal');
  renderTimetableTab();
  showToast('시간표가 저장되었습니다.');
}

function clearTtCell() {
  if (!currentEditingTtCell) return;
  const { teacher, day, period } = currentEditingTtCell;
  if (appState.timetable[teacher]?.[day]) delete appState.timetable[teacher][day][period];
  saveState(['timetable', teacher, day, String(period)]);
  closeModal('ttCellModal');
  renderTimetableTab();
  showToast('해당 교시 시간표가 비워졌습니다.');
}

function exportTimetableImage() {
  if (typeof html2canvas === 'undefined') {
    return showToast('이미지 저장 라이브러리를 불러오지 못했습니다.');
  }
  const targetTeacher = document.getElementById('ttTeacherSelect').value || '시간표';
  html2canvas(document.getElementById('timetableCaptureArea'), { scale: 2, backgroundColor: '#ffffff' })
    .then((canvas) => {
      const link = document.createElement('a');
      link.download = `시간표_${targetTeacher}.png`;
      link.href = canvas.toDataURL('image/png');
      link.click();
      showToast('시간표 이미지가 저장되었습니다.');
    })
    .catch((e) => {
      console.warn('시간표 이미지 저장 오류:', e);
      showToast('이미지 생성 중 오류가 발생했습니다.');
    });
}