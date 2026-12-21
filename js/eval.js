// ==================== 4. 관찰·기록 탭 ====================
let currentEvalGenderFilter = 'all';
let editingObsState = { cls: '', stKey: '', idx: -1, surface: '' };

function resetEvalUiState() {
  currentEvalGenderFilter = 'all';
  editingObsState = { cls: '', stKey: '', idx: -1, surface: '' };
  document.getElementById('subtab-score')?.classList.add('active');
  document.getElementById('subtab-obs')?.classList.remove('active');
  document.getElementById('evalScoreView')?.classList.remove('hidden');
  document.getElementById('evalObsView')?.classList.add('hidden');
  document.getElementById('btnEvalCriteria')?.classList.remove('hidden');
  const badge = document.getElementById('evalAutoClassBadge');
  if (badge) {
    badge.textContent = '';
    badge.classList.add('hidden');
  }
  document.querySelectorAll('.eval-gender-btn').forEach((btn) => {
    const isActive = btn.dataset.gender === 'all';
    btn.className = isActive
      ? 'eval-gender-btn px-3 py-1.5 rounded-lg text-xs font-extrabold bg-white text-slate-800 shadow-xs transition'
      : 'eval-gender-btn px-3 py-1.5 rounded-lg text-xs font-extrabold text-slate-500 hover:text-slate-800 transition';
  });
}

function populateEvalClassSelect() {
  const clsSel = document.getElementById('evalClassSelect');
  if (!clsSel) return;
  const classes = appState.settings.classes || [];
  const prev = clsSel.value;
  clsSel.innerHTML = classes.length > 0
    ? classes.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('')
    : '<option value="">등록된 학급 없음</option>';
  if (prev && classes.includes(prev)) clsSel.value = prev;
}

function switchEvalSubTab(subTab) {
  currentEvalSubTab = subTab;
  document.getElementById('subtab-score').classList.toggle('active', subTab === 'score');
  document.getElementById('subtab-obs').classList.toggle('active', subTab === 'obs');
  document.getElementById('evalScoreView').classList.toggle('hidden', subTab !== 'score');
  document.getElementById('evalObsView').classList.toggle('hidden', subTab !== 'obs');
  document.getElementById('btnEvalCriteria').classList.toggle('hidden', subTab !== 'score');

  if (subTab === 'obs') selectClassByCurrentPeriod(false);
  else {
    document.getElementById('evalAutoClassBadge').classList.add('hidden');
    renderEvalTab();
  }
}

function getCriteriaForClass(className) {
  const gKey = getGradeKeyFromClass(className);
  if (!Array.isArray(appState.evalCriteriaByGrade[gKey]) || appState.evalCriteriaByGrade[gKey].length === 0) {
    const def = Array.isArray(appState.evalCriteriaByGrade['default']) && appState.evalCriteriaByGrade['default'].length > 0
      ? appState.evalCriteriaByGrade['default']
      : getDefaultEvalCriteria();
    appState.evalCriteriaByGrade[gKey] = JSON.parse(JSON.stringify(def));
  }
  return appState.evalCriteriaByGrade[gKey];
}

function handleScoreEnter(event, colIdx, rowIdx) {
  if (event.key !== 'Enter') return;
  event.preventDefault();
  const nextInput = document.querySelector(
    `#evalScoreTableBody input[data-col="${colIdx}"][data-row="${rowIdx + 1}"]`
  );
  if (nextInput) {
    nextInput.focus();
    nextInput.select();
  } else {
    event.target.blur();
  }
}

function setEvalGenderFilter(gender) {
  currentEvalGenderFilter = gender;
  document.querySelectorAll('.eval-gender-btn').forEach((btn) => {
    const isActive = btn.dataset.gender === gender;
    btn.className = isActive
      ? 'eval-gender-btn px-3 py-1.5 rounded-lg text-xs font-extrabold bg-white text-slate-800 shadow-xs transition'
      : 'eval-gender-btn px-3 py-1.5 rounded-lg text-xs font-extrabold text-slate-500 hover:text-slate-800 transition';
  });
  renderEvalTab();
}

function updateEvalGenderCount(count) {
  const countEl = document.getElementById('evalGenderCount');
  if (!countEl) return;
  const label = currentEvalGenderFilter === 'all' ? '전체' : `${currentEvalGenderFilter}학생`;
  countEl.textContent = `${label} ${count}명`;
}

function renderEvalTab() {
  populateEvalClassSelect();
  const cls = document.getElementById('evalClassSelect').value || '';
  const roster = cls ? (appState.rosters[cls] || []) : [];

  if (!cls) {
    updateEvalGenderCount(0);
    if (currentEvalSubTab === 'score') {
      document.getElementById('evalScoreHeadRow').innerHTML = '<th class="py-2.5 px-3 text-left">안내</th>';
      document.getElementById('evalScoreTableBody').innerHTML = '<tr><td class="py-10 text-center text-slate-400">먼저 [학교설정]에서 담당 학급을 등록해 주세요.</td></tr>';
    } else {
      document.getElementById('evalClassMemoHeading').textContent = '학급 누적 수업 메모';
      document.getElementById('evalClassMemoCount').textContent = '총 0건';
      document.getElementById('evalClassMemoList').innerHTML = '<p class="text-slate-400 py-3 text-center">등록된 학급이 없습니다.</p>';
      document.getElementById('evalObsTableBody').innerHTML = '<tr><td colspan="4" class="py-10 text-center text-slate-400">먼저 [학교설정]에서 담당 학급을 등록해 주세요.</td></tr>';
    }
    return;
  }

  if (currentEvalSubTab === 'score') {
    const criteria = getCriteriaForClass(cls);
    document.getElementById('evalScoreHeadRow').innerHTML = `
      <th class="sticky top-0 left-0 z-40 bg-slate-800 py-2.5 px-1.5 sm:px-2 w-10 sm:w-14 min-w-[40px] sm:min-w-[56px] text-center border-b border-r border-slate-700 whitespace-nowrap">번호</th>
      <th class="sticky top-0 left-[40px] sm:left-[56px] z-40 bg-slate-800 py-2.5 px-2 sm:px-3 w-24 sm:w-32 min-w-[96px] sm:min-w-[128px] text-left border-b border-r border-slate-700 whitespace-nowrap shadow-[2px_0_4px_-2px_rgba(0,0,0,0.25)]">이름 (성별)</th>
      ${criteria.map((c) => `<th class="sticky top-0 z-30 bg-slate-800 py-2.5 px-2 text-center border-b border-r border-slate-700 whitespace-nowrap">${escapeHtml(c.name)}<br/><span class="text-[10px] text-sky-300">(${c.maxScore}점)</span></th>`).join('')}
      <th class="sticky top-0 z-30 py-2.5 px-2 w-16 sm:w-24 text-center bg-slate-900 border-b border-slate-700 whitespace-nowrap">총점</th>
    `;

    const tbody = document.getElementById('evalScoreTableBody');
    if (roster.length === 0) {
      updateEvalGenderCount(0);
      tbody.innerHTML = `<tr><td colspan="${criteria.length + 3}" class="py-10 text-center text-slate-400">상단 [학생·동아리 명단]에서 학생을 먼저 등록해 주세요.</td></tr>`;
      return;
    }

    const filteredRoster = currentEvalGenderFilter === 'all'
      ? roster
      : roster.filter((st) => normalizeGender(st.gender) === currentEvalGenderFilter);

    updateEvalGenderCount(filteredRoster.length);

    if (filteredRoster.length === 0) {
      tbody.innerHTML = `<tr><td colspan="${criteria.length + 3}" class="py-10 text-center text-slate-400">해당 조건의 학생이 없습니다.</td></tr>`;
      return;
    }
    if (!appState.evalScores[cls]) appState.evalScores[cls] = {};

    tbody.innerHTML = filteredRoster.map((st, rowIdx) => {
      const stKey = `${st.num}_${st.name}`;
      const stScores = appState.evalScores[cls][stKey] || {};
      let total = 0;
      const scoreCols = criteria.map((c, colIdx) => {
        const val = stScores[c.id] !== undefined ? Number(stScores[c.id]) : '';
        if (val !== '' && !isNaN(val)) total += val;
        return `<td class="py-1.5 sm:py-2 px-1.5 sm:px-2 text-center border-b border-r border-slate-200">
          <input type="number" step="any" min="0" max="${c.maxScore}" value="${val}"
            data-cls="${escapeHtml(cls)}" data-stkey="${escapeHtml(stKey)}" data-critid="${escapeHtml(c.id)}" data-max="${c.maxScore}"
            data-col="${colIdx}" data-row="${rowIdx}"
            onkeydown="handleScoreEnter(event, ${colIdx}, ${rowIdx})"
            oninput="updateStudentScore(this.dataset.cls, this.dataset.stkey, this.dataset.critid, this.value, Number(this.dataset.max), false, this)"
            onchange="updateStudentScore(this.dataset.cls, this.dataset.stkey, this.dataset.critid, this.value, Number(this.dataset.max), true, this)"
            class="w-14 sm:w-16 px-1.5 sm:px-2 py-1 text-center rounded-lg border border-slate-300 font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-sky-500" />
        </td>`;
      }).join('');
      const totalDisplay = Number.isInteger(total) ? total : Number(total.toFixed(2));
      return `
        <tr class="hover:bg-slate-50">
          <td class="sticky left-0 z-10 bg-white py-2 sm:py-2.5 px-1.5 sm:px-2 w-10 sm:w-14 min-w-[40px] sm:min-w-[56px] text-center font-bold text-slate-600 border-b border-r border-slate-200 whitespace-nowrap">${st.num}</td>
          <td class="sticky left-[40px] sm:left-[56px] z-10 bg-white py-2 sm:py-2.5 px-2 sm:px-3 w-24 sm:w-32 min-w-[96px] sm:min-w-[128px] font-extrabold text-slate-800 border-b border-r border-slate-200 whitespace-nowrap shadow-[2px_0_4px_-2px_rgba(15,23,42,0.08)]">${escapeHtml(st.name)} <span class="text-[10px] sm:text-[11px] font-normal text-slate-500">(${formatGenderLabel(st.gender)})</span></td>
          ${scoreCols}
          <td data-total-for="${escapeHtml(stKey)}" class="py-2 sm:py-2.5 px-2 text-center font-black text-sky-700 bg-sky-50/50 border-b border-slate-200 whitespace-nowrap">${totalDisplay}</td>
        </tr>`;
    }).join('');
  } else {
    const memoList = (appState.classMemos && Array.isArray(appState.classMemos[cls])) ? appState.classMemos[cls] : [];
    document.getElementById('evalClassMemoHeading').textContent = `${cls} 누적 수업 메모`;
    document.getElementById('evalClassMemoCount').textContent = `총 ${memoList.length}건`;
    document.getElementById('evalClassMemoList').innerHTML = memoList.length === 0
      ? `<p class="text-slate-400 py-3 text-center">이 반에 등록된 수업 메모가 없습니다.</p>`
      : memoList.map((m) => `
        <div class="p-2.5 rounded-lg bg-white border border-slate-200 space-y-0.5">
          <div class="flex items-center justify-between gap-2">
            <span class="font-extrabold text-sky-700">${escapeHtml(m.date)} · ${escapeHtml(m.period)}교시 <span class="font-semibold text-slate-500">(${escapeHtml(m.topic)})</span></span>
            <button type="button" data-cls="${escapeHtml(cls)}" data-id="${escapeHtml(m.id)}" onclick="deleteClassMemo(this.dataset.cls, this.dataset.id)" class="text-[11px] font-bold text-rose-500 hover:text-rose-700">삭제</button>
          </div>
          <p class="text-slate-700 whitespace-pre-wrap leading-relaxed">${escapeHtml(m.text)}</p>
        </div>
      `).join('');

    const tbody = document.getElementById('evalObsTableBody');
    if (roster.length === 0) {
      tbody.innerHTML = `<tr><td colspan="4" class="py-10 text-center text-slate-400">상단 [학생·동아리 명단]에서 학생을 먼저 등록해 주세요.</td></tr>`;
      return;
    }
    tbody.innerHTML = roster.map((st) => {
      const stKey = `${st.num}_${st.name}`;
      const obsList = appState.observations[cls]?.[stKey] || [];
      const obsHtml = obsList.length > 0
        ? obsList.map((o, idx) => renderObsEntryHtml(cls, stKey, o, idx, 'table')).join('')
        : `<span class="text-xs text-slate-400">누적된 기록이 없습니다.</span>`;
      return `
        <tr class="hover:bg-slate-50">
          <td class="py-2.5 px-2 text-center font-bold text-slate-600 align-top">${st.num}</td>
          <td class="py-2.5 px-3 font-extrabold text-slate-800 whitespace-nowrap align-top">${escapeHtml(st.name)} <span class="text-[11px] font-normal text-slate-500">(${formatGenderLabel(st.gender)})</span></td>
          <td class="py-2.5 px-3 space-y-1.5">${obsHtml}</td>
          <td class="py-2.5 px-3 text-center whitespace-nowrap align-top"><button data-cls="${escapeHtml(cls)}" data-stkey="${escapeHtml(stKey)}" onclick="openQuickObsModalForStudent(this.dataset.cls, this.dataset.stkey)" class="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-400 text-white text-xs font-extrabold">+ 기록 추가</button></td>
        </tr>`;
    }).join('');
  }
}

function renderObsEntryHtml(cls, stKey, entry, idx, surface) {
  const isEditing = editingObsState.surface === surface
    && editingObsState.cls === cls
    && editingObsState.stKey === stKey
    && editingObsState.idx === idx;

  if (isEditing) {
    return `
      <div class="p-2 rounded-lg bg-sky-50 border border-sky-300 space-y-1.5">
        <div class="text-[11px] font-bold text-sky-700">[${escapeHtml(entry.date)}] 기록 수정</div>
        <textarea id="inlineObsEditInput_${surface}" rows="2" class="w-full p-2 rounded-lg border border-sky-300 bg-white text-xs focus:outline-none focus:ring-2 focus:ring-sky-500">${escapeHtml(entry.text)}</textarea>
        <div class="flex justify-end gap-1.5">
          <button type="button" onclick="cancelEditObservation()" class="px-2.5 py-1 rounded bg-slate-200 hover:bg-slate-300 text-slate-700 text-[11px] font-bold">취소</button>
          <button type="button" data-cls="${escapeHtml(cls)}" data-stkey="${escapeHtml(stKey)}" data-idx="${idx}" data-surface="${surface}" onclick="saveEditObservation(this.dataset.cls, this.dataset.stkey, Number(this.dataset.idx), this.dataset.surface)" class="px-2.5 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white text-[11px] font-extrabold">저장</button>
        </div>
      </div>`;
  }

  const wrapCls = surface === 'modal'
    ? 'p-1.5 rounded bg-white border border-amber-200/80'
    : 'p-1.5 rounded bg-slate-50 border border-slate-200/80';

  return `
    <div class="${wrapCls} flex items-start justify-between gap-2 text-xs leading-relaxed">
      <div class="min-w-0 whitespace-pre-wrap break-words"><strong class="text-sky-700">[${escapeHtml(entry.date)}]</strong> ${escapeHtml(entry.text)}</div>
      <div class="flex items-center gap-1.5 shrink-0 pt-0.5">
        <button type="button" data-cls="${escapeHtml(cls)}" data-stkey="${escapeHtml(stKey)}" data-idx="${idx}" data-surface="${surface}" onclick="startEditObservation(this.dataset.cls, this.dataset.stkey, Number(this.dataset.idx), this.dataset.surface)" class="text-slate-400 hover:text-sky-600" title="수정"><i class="fa-solid fa-pen text-[11px]"></i></button>
        <button type="button" data-cls="${escapeHtml(cls)}" data-stkey="${escapeHtml(stKey)}" data-idx="${idx}" onclick="deleteObservation(this.dataset.cls, this.dataset.stkey, Number(this.dataset.idx))" class="text-slate-300 hover:text-rose-500" title="삭제"><i class="fa-solid fa-trash text-[11px]"></i></button>
      </div>
    </div>`;
}

function startEditObservation(cls, stKey, idx, surface) {
  editingObsState = { cls, stKey, idx, surface };
  if (surface === 'modal') renderObsModalStudents();
  else renderEvalTab();
  setTimeout(() => document.getElementById(`inlineObsEditInput_${surface}`)?.focus(), 0);
}

function cancelEditObservation() {
  const prevSurface = editingObsState.surface;
  editingObsState = { cls: '', stKey: '', idx: -1, surface: '' };
  if (prevSurface === 'modal') renderObsModalStudents();
  else renderEvalTab();
}

function saveEditObservation(cls, stKey, idx, surface) {
  const inp = document.getElementById(`inlineObsEditInput_${surface}`);
  const text = (inp?.value || '').trim();
  if (!text) return showToast('관찰 내용을 입력해 주세요.');
  const list = appState.observations[cls]?.[stKey];
  if (!Array.isArray(list) || !list[idx]) return;
  list[idx].text = text;
  editingObsState = { cls: '', stKey: '', idx: -1, surface: '' };
  savePersonalLocal();
  if (!document.getElementById('obsQuickModal')?.classList.contains('hidden')) renderObsModalStudents();
  if (!document.getElementById('tab-eval')?.classList.contains('hidden')) renderEvalTab();
  showToast('관찰·기록이 수정되었습니다.');
}

function deleteObservation(cls, stKey, idx) {
  const list = appState.observations[cls]?.[stKey];
  if (!Array.isArray(list) || !list[idx]) return;
  if (!confirm(`[${list[idx].date}] 기록을 삭제하시겠습니까?`)) return;
  list.splice(idx, 1);
  if (list.length === 0) delete appState.observations[cls][stKey];
  editingObsState = { cls: '', stKey: '', idx: -1, surface: '' };
  savePersonalLocal();
  if (!document.getElementById('obsQuickModal')?.classList.contains('hidden')) renderObsModalStudents();
  if (!document.getElementById('tab-eval')?.classList.contains('hidden')) renderEvalTab();
  showToast('관찰·기록이 삭제되었습니다.');
}

function updateStudentScore(cls, stKey, critId, val, maxScore, finalize = false, inputEl = null) {
  if (!appState.evalScores[cls]) appState.evalScores[cls] = {};
  if (!appState.evalScores[cls][stKey]) appState.evalScores[cls][stKey] = {};

  if (val === '' || val === null || val === undefined) {
    delete appState.evalScores[cls][stKey][critId];
  } else {
    let num = Number(val);
    if (isNaN(num)) {
      if (finalize) {
        delete appState.evalScores[cls][stKey][critId];
        if (inputEl) inputEl.value = '';
      }
      return;
    }
    if (finalize) {
      if (num < 0) {
        num = 0;
        if (inputEl) inputEl.value = 0;
        showToast('0점 미만은 입력할 수 없어 0점으로 조정했습니다.');
      } else if (maxScore > 0 && num > maxScore) {
        num = maxScore;
        if (inputEl) inputEl.value = maxScore;
        showToast(`만점(${maxScore}점)을 초과하여 ${maxScore}점으로 조정했습니다.`);
      }
    }
    appState.evalScores[cls][stKey][critId] = num;
  }

  savePersonalLocal();

  const criteria = getCriteriaForClass(cls);
  const stScores = appState.evalScores[cls][stKey] || {};
  const newTotal = criteria.reduce((sum, c) => {
    const sc = stScores[c.id];
    const n = Number(sc);
    return sc !== undefined && sc !== '' && !isNaN(n) ? sum + n : sum;
  }, 0);
  const displayTotal = Number.isInteger(newTotal) ? newTotal : Number(newTotal.toFixed(2));
  const cells = document.querySelectorAll('#evalScoreTableBody td[data-total-for]');
  cells.forEach((td) => {
    if (td.dataset.totalFor === stKey) td.textContent = displayTotal;
  });
}

function openEvalCriteriaModal() {
  const cls = document.getElementById('evalClassSelect').value;
  if (!cls) return showToast('먼저 [학교설정]에서 담당 학급을 등록해 주세요.');
  const gKey = getGradeKeyFromClass(cls);
  const isGrade = /^\d+$/.test(gKey);
  document.getElementById('evalCriteriaGradeNotice').textContent = isGrade
    ? `※ 저장 시 '${gKey}학년 전체 반'에 동일한 평가 영역과 배점이 자동 적용됩니다.`
    : `※ '${cls}' 전용 평가 영역과 배점을 설정합니다.`;
  document.getElementById('evalCriteriaList').innerHTML = getCriteriaForClass(cls).map((c) => renderCriterionInputRow(c)).join('');
  openModal('evalCriteriaModal');
}

function renderCriterionInputRow(c) {
  return `
    <div class="flex items-center gap-2 crit-row" data-crit-id="${escapeHtml(c.id)}">
      <input type="text" value="${escapeHtml(c.name)}" placeholder="평가 영역명" class="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm font-bold crit-name" />
      <input type="number" min="0" step="any" value="${c.maxScore}" placeholder="만점" class="w-24 px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm font-bold text-center crit-max" />
      <button onclick="this.parentElement.remove()" class="p-2 text-rose-500 hover:bg-rose-50 rounded-lg"><i class="fa-solid fa-trash"></i></button>
    </div>`;
}

function addEvalCriterionRow() {
  const uid = `c_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
  document.getElementById('evalCriteriaList').insertAdjacentHTML('beforeend', renderCriterionInputRow({ id: uid, name: '', maxScore: 30 }));
}

function saveEvalCriteria() {
  const cls = document.getElementById('evalClassSelect').value;
  if (!cls) return;
  const gKey = getGradeKeyFromClass(cls);
  const newCriteria = [];
  document.querySelectorAll('#evalCriteriaList .crit-row').forEach((row, i) => {
    const name = row.querySelector('.crit-name').value.trim();
    const maxScore = Math.max(0, Number(row.querySelector('.crit-max').value) || 0);
    const existingId = row.dataset.critId || `crit_${Date.now()}_${i}`;
    if (name) newCriteria.push({ id: existingId, name, maxScore });
  });
  if (newCriteria.length === 0) return showToast('최소 1개의 평가 영역을 입력해 주세요.');

  appState.evalCriteriaByGrade[gKey] = newCriteria;
  savePersonalLocal();
  pushTeacherDataToFirebase();
  closeModal('evalCriteriaModal');
  renderEvalTab();
  showToast('평가 영역과 배점이 학년 전체에 반영되었습니다.');
}

function openExcelExportModal() {
  const cls = document.getElementById('evalClassSelect').value;
  if (!cls) return showToast('먼저 [학교설정]에서 담당 학급을 등록해 주세요.');
  document.getElementById('excelExportClassLabel').textContent = `대상 학급: ${cls} — 어떤 데이터를 엑셀로 저장할까요?`;
  openModal('excelExportModal');
}

function exportEvalExcel(mode) {
  if (typeof XLSX === 'undefined') return showToast('엑셀 라이브러리를 불러오지 못했습니다.');
  const cls = document.getElementById('evalClassSelect').value;
  if (!cls) return;
  const roster = appState.rosters[cls] || [];
  let sheetData = [];
  let filename = '';

  if (mode === 'score') {
    const criteria = getCriteriaForClass(cls);
    sheetData = roster.map((st) => {
      const stKey = `${st.num}_${st.name}`;
      const rowObj = { '번호': st.num, '이름': st.name, '성별': formatGenderLabel(st.gender) };
      let sum = 0;
      criteria.forEach((c) => {
        const sc = appState.evalScores[cls]?.[stKey]?.[c.id] ?? '';
        rowObj[`${c.name}(${c.maxScore})`] = sc;
        if (sc !== '' && !isNaN(Number(sc))) sum += Number(sc);
      });
      rowObj['총점'] = Number.isInteger(sum) ? sum : Number(sum.toFixed(2));
      return rowObj;
    });
    filename = `수행평가_점수_${cls}.xlsx`;
  } else {
    sheetData = roster.map((st) => {
      const stKey = `${st.num}_${st.name}`;
      // 메모 본문의 ' / '와 충돌하지 않도록 줄바꿈(\n)으로 구분
      const obs = (appState.observations[cls]?.[stKey] || [])
        .map((o) => `[${o.date}] ${o.text}`)
        .join('\n');
      return { '번호': st.num, '이름': st.name, '성별': formatGenderLabel(st.gender), '관찰·기록': obs };
    });
    filename = `관찰기록_${cls}.xlsx`;
  }

  const ws = XLSX.utils.json_to_sheet(sheetData);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, cls.slice(0, 31));
  XLSX.writeFile(wb, filename);
  closeModal('excelExportModal');
  showToast(`${filename} 파일이 저장되었습니다.`);
}

// ==================== 학급별 수업 메모 (누적 일지) ====================
function openClassMemoModal(className, dateStr, period, topic) {
  if (!className) return showToast('먼저 [학교설정]에서 담당 학급을 등록해 주세요.');
  currentClassMemoContext = { className, date: dateStr, period, topic };
  document.getElementById('classMemoModalTitle').textContent = `${className} 수업 메모`;
  document.getElementById('classMemoModalSubtitle').textContent = `${dateStr} · ${period}교시 · ${topic || '수업'}`;
  document.getElementById('classMemoInput').value = '';
  renderClassMemoList();
  openModal('classMemoModal');
}

function openClassMemoModalFromEval() {
  const cls = document.getElementById('evalClassSelect').value || appState.settings.classes[0] || '';
  openClassMemoModal(cls, getTodayISO(), '-', '관찰·기록 탭에서 작성');
}

function saveClassMemo() {
  const text = (document.getElementById('classMemoInput').value || '').trim();
  if (!text) return showToast('메모 내용을 입력해 주세요.');
  if (!appState.classMemos) appState.classMemos = {};
  const { className, date, period, topic } = currentClassMemoContext;
  if (!className) return;
  if (!Array.isArray(appState.classMemos[className])) appState.classMemos[className] = [];

  appState.classMemos[className].unshift({
    id: Date.now(),
    date,
    period,
    topic: topic || '',
    text
  });

  savePersonalLocal();
  pushTeacherDataToFirebase();
  document.getElementById('classMemoInput').value = '';
  renderClassMemoList();
  if (!document.getElementById('tab-eval').classList.contains('hidden')) renderEvalTab();
  if (!document.getElementById('tab-today').classList.contains('hidden')) renderTodayTab();
  showToast(`${className} 수업 메모가 저장되었습니다.`);
}

function deleteClassMemo(className, id) {
  if (!appState.classMemos?.[className] || !Array.isArray(appState.classMemos[className])) return;
  if (!confirm('이 수업 메모를 삭제하시겠습니까?')) return;
  appState.classMemos[className] = appState.classMemos[className].filter((m) => String(m.id) !== String(id));
  savePersonalLocal();
  pushTeacherDataToFirebase();
  renderClassMemoList();
  if (!document.getElementById('tab-eval').classList.contains('hidden')) renderEvalTab();
  if (!document.getElementById('tab-today').classList.contains('hidden')) renderTodayTab();
  showToast('수업 메모가 삭제되었습니다.');
}

function renderClassMemoList() {
  const { className } = currentClassMemoContext;
  const list = (appState.classMemos && Array.isArray(appState.classMemos[className])) ? appState.classMemos[className] : [];
  const countEl = document.getElementById('classMemoCount');
  const box = document.getElementById('classMemoList');

  if (countEl) countEl.textContent = `총 ${list.length}건`;
  if (!box) return;

  if (list.length === 0) {
    box.innerHTML = `<p class="text-slate-400 py-4 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200">아직 기록된 수업 메모가 없습니다.</p>`;
    return;
  }

  box.innerHTML = list.map((m) => `
    <div class="p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-1">
      <div class="flex items-center justify-between gap-2">
        <span class="font-extrabold text-sky-700">${escapeHtml(m.date)} · ${escapeHtml(m.period)}교시 <span class="font-semibold text-slate-500">(${escapeHtml(m.topic)})</span></span>
        <button type="button" data-cls="${escapeHtml(className)}" data-id="${escapeHtml(m.id)}" onclick="deleteClassMemo(this.dataset.cls, this.dataset.id)" class="text-[11px] font-bold text-rose-500 hover:text-rose-700">삭제</button>
      </div>
      <p class="text-slate-700 whitespace-pre-wrap leading-relaxed">${escapeHtml(m.text)}</p>
    </div>
  `).join('');
}

// ==================== 수업 중 빠른 관찰·기록 모달 ====================
function openQuickObsModal(className, dateStr, topic) {
  editingObsState = { cls: '', stKey: '', idx: -1, surface: '' };
  currentObsContext = {
    className, date: dateStr, topic, genderFilter: 'all',
    selectedStudentKeys: [], selectedStudentKey: null
  };
  document.getElementById('obsModalSubtitle').textContent = `${className} · ${dateStr} 수업`;
  updateObsFilterButtons();
  renderObsModalStudents();
  openModal('obsQuickModal');
}

function openQuickObsModalForStudent(className, studentKey) {
  editingObsState = { cls: '', stKey: '', idx: -1, surface: '' };
  const today = getTodayISO();
  currentObsContext = {
    className, date: today, topic: '수업 관찰', genderFilter: 'all',
    selectedStudentKeys: studentKey ? [studentKey] : [],
    selectedStudentKey: studentKey || null
  };
  document.getElementById('obsModalSubtitle').textContent = `${className} · ${today}`;
  updateObsFilterButtons();
  renderObsModalStudents();
  openModal('obsQuickModal');
}

function setObsGenderFilter(filter) {
  currentObsContext.genderFilter = filter;
  updateObsFilterButtons();
  renderObsModalStudents();
}

function updateObsFilterButtons() {
  const activeFilter = currentObsContext.genderFilter || 'all';
  document.querySelectorAll('.obs-filter-btn').forEach((btn) => {
    const f = btn.dataset.filter;
    const isActive = f === activeFilter;
    if (f === 'all') {
      btn.className = isActive
        ? 'obs-filter-btn px-2.5 py-1 rounded-lg bg-slate-800 border border-slate-800 text-[11px] font-bold text-white transition'
        : 'obs-filter-btn px-2.5 py-1 rounded-lg bg-white hover:bg-slate-100 border border-slate-300 text-[11px] font-bold text-slate-600 transition';
    } else if (f === '남') {
      btn.className = isActive
        ? 'obs-filter-btn px-2.5 py-1 rounded-lg bg-sky-600 border border-sky-600 text-[11px] font-bold text-white transition'
        : 'obs-filter-btn px-2.5 py-1 rounded-lg bg-sky-50 hover:bg-sky-100 border border-sky-200 text-[11px] font-bold text-sky-700 transition';
    } else if (f === '여') {
      btn.className = isActive
        ? 'obs-filter-btn px-2.5 py-1 rounded-lg bg-rose-600 border border-rose-600 text-[11px] font-bold text-white transition'
        : 'obs-filter-btn px-2.5 py-1 rounded-lg bg-rose-50 hover:bg-rose-100 border border-rose-200 text-[11px] font-bold text-rose-700 transition';
    }
  });
}

function clearObsSelection() {
  editingObsState = { cls: '', stKey: '', idx: -1, surface: '' };
  currentObsContext.selectedStudentKeys = [];
  currentObsContext.selectedStudentKey = null;
  renderObsModalStudents();
}

function selectObsStudent(key) {
  editingObsState = { cls: '', stKey: '', idx: -1, surface: '' };
  if (!currentObsContext.selectedStudentKeys) {
    currentObsContext.selectedStudentKeys = currentObsContext.selectedStudentKey ? [currentObsContext.selectedStudentKey] : [];
  }
  const idx = currentObsContext.selectedStudentKeys.indexOf(key);
  if (idx > -1) currentObsContext.selectedStudentKeys.splice(idx, 1);
  else currentObsContext.selectedStudentKeys.push(key);

  currentObsContext.selectedStudentKey = currentObsContext.selectedStudentKeys.length === 1
    ? currentObsContext.selectedStudentKeys[0]
    : null;

  renderObsModalStudents();
}

function renderObsModalStudents() {
  const { className } = currentObsContext;
  if (!currentObsContext.selectedStudentKeys) {
    currentObsContext.selectedStudentKeys = currentObsContext.selectedStudentKey ? [currentObsContext.selectedStudentKey] : [];
  }
  const selectedKeys = currentObsContext.selectedStudentKeys;
  const roster = appState.rosters[className] || [];
  const filter = currentObsContext.genderFilter || 'all';
  const chipsBox = document.getElementById('obsStudentChips');
  const countLabel = document.getElementById('obsSelectedCount');

  if (countLabel) countLabel.textContent = `선택: ${selectedKeys.length}명`;

  if (roster.length === 0) {
    chipsBox.innerHTML = `<p class="text-xs text-slate-400">등록된 학생 명단이 없습니다.</p>`;
    document.getElementById('obsSelectedStudentLabel').textContent = '등록된 학생 없음';
    document.getElementById('obsHistoryCount').textContent = '';
    document.getElementById('obsHistoryList').innerHTML = '';
    return;
  }

  const filteredRoster = filter === 'all'
    ? roster
    : roster.filter((st) => normalizeGender(st.gender) === filter);

  if (filteredRoster.length === 0) {
    chipsBox.innerHTML = `<p class="text-xs text-slate-400">해당 조건의 학생이 없습니다.</p>`;
  } else {
    chipsBox.innerHTML = filteredRoster.map((st) => {
      const key = `${st.num}_${st.name}`;
      const active = selectedKeys.includes(key);
      const count = (appState.observations[className]?.[key] || []).length;
      return `
        <button type="button" data-stkey="${escapeHtml(key)}" onclick="selectObsStudent(this.dataset.stkey)" class="px-2.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1 ${active ? 'bg-emerald-600 text-white shadow' : 'bg-white border border-slate-300 text-slate-700 hover:bg-sky-50'}">
          <span>${st.num}.${escapeHtml(st.name)}</span>
          ${count > 0 ? `<span class="px-1.5 rounded-full text-[10px] ${active ? 'bg-white/20 text-white' : 'bg-amber-100 text-amber-800'}">${count}</span>` : ''}
        </button>`;
    }).join('');
  }

  const labelEl = document.getElementById('obsSelectedStudentLabel');
  const historyCountEl = document.getElementById('obsHistoryCount');
  const historyListEl = document.getElementById('obsHistoryList');

  if (selectedKeys.length === 0) {
    labelEl.textContent = '학생을 선택하세요';
    historyCountEl.textContent = '';
    historyListEl.innerHTML = `<p class="text-slate-400">학생을 1명 이상 선택하면 기존 기록 또는 선택 요약이 표시됩니다.</p>`;
  } else if (selectedKeys.length === 1) {
    const singleKey = selectedKeys[0];
    const selectedStudent = roster.find((s) => `${s.num}_${s.name}` === singleKey);
    labelEl.textContent = selectedStudent
      ? `${selectedStudent.num}번 ${selectedStudent.name} (${formatGenderLabel(selectedStudent.gender)}) 누적 기록`
      : '선택 학생 누적 기록';

    const history = appState.observations[className]?.[singleKey] || [];
    historyCountEl.textContent = `총 ${history.length}건 누적`;
    historyListEl.innerHTML = history.length > 0
      ? history.map((h, idx) => renderObsEntryHtml(className, singleKey, h, idx, 'modal')).join('')
      : `<p class="text-slate-400">아직 기록된 내용이 없습니다.</p>`;
  } else {
    const names = selectedKeys.map((k) => k.split('_').slice(1).join('_') || k);
    const preview = names.slice(0, 4).join(', ');
    const extra = names.length > 4 ? ` 외 ${names.length - 4}명` : '';
    labelEl.textContent = `총 ${selectedKeys.length}명 다중 선택됨`;
    historyCountEl.textContent = '일괄 저장 모드';
    historyListEl.innerHTML = `<p class="text-slate-600"><strong>${escapeHtml(preview)}${extra}</strong> 학생에게 아래 관찰 내용이 동시에 누적 저장됩니다.</p>`;
  }
}

function appendObsKeyword(phrase) {
  const ta = document.getElementById('obsMemoInput');
  ta.value = ta.value ? `${ta.value.trim()} ${phrase}` : phrase;
  ta.focus();
}

function saveQuickObservation() {
  const { className, date, topic } = currentObsContext;
  const keys = (currentObsContext.selectedStudentKeys && currentObsContext.selectedStudentKeys.length > 0)
    ? currentObsContext.selectedStudentKeys
    : (currentObsContext.selectedStudentKey ? [currentObsContext.selectedStudentKey] : []);

  const text = document.getElementById('obsMemoInput').value.trim();
  if (keys.length === 0) return showToast('학생을 1명 이상 먼저 선택해 주세요.');
  if (!text) return showToast('관찰 메모 내용을 입력해 주세요.');

  if (!appState.observations[className]) appState.observations[className] = {};

  keys.forEach((studentKey) => {
    if (!appState.observations[className][studentKey]) appState.observations[className][studentKey] = [];
    appState.observations[className][studentKey].push({
      id: `obs_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      date: date || getTodayISO(),
      topic: topic || '',
      text
    });
  });

  document.getElementById('obsMemoInput').value = '';
  savePersonalLocal();
  renderObsModalStudents();
  if (!document.getElementById('tab-eval').classList.contains('hidden')) renderEvalTab();
  showToast(`총 ${keys.length}명에게 관찰·기록이 누적 저장되었습니다.`);
}

// ==================== 엑셀 불러오기 (병합 옵션 & 안전한 날짜 태그 분리) ====================
function parseImportedObsCell(rawText) {
  const trimmed = String(rawText || '').trim();
  if (!trimmed) return [];
  const hasDateTags = /\[\d{4}-\d{2}-\d{2}\]/.test(trimmed);
  if (!hasDateTags) {
    return [{ id: `obs_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`, date: getTodayISO(), topic: '', text: trimmed }];
  }
  const chunks = trimmed.split(/(?=\[\d{4}-\d{2}-\d{2}\])/).map((p) => p.trim()).filter(Boolean);
  return chunks.map((part) => {
    const m = part.match(/^\[(\d{4}-\d{2}-\d{2})\]\s*([\s\S]*)$/);
    const cleanText = (m ? m[2] : part).replace(/\s*\/\s*$/, '').trim();
    return {
      id: `obs_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      date: m ? m[1] : getTodayISO(),
      topic: '',
      text: cleanText
    };
  }).filter((item) => item.text);
}

function openExcelImportModal() {
  const cls = document.getElementById('evalClassSelect').value;
  if (!cls) return showToast('먼저 [학교설정]에서 담당 학급을 등록해 주세요.');
  const lbl = document.getElementById('excelImportClassLabel');
  if (lbl) lbl.textContent = `대상 학급: ${cls} — 불러올 항목을 선택하세요.`;
  openModal('excelImportModal');
}

function triggerExcelImport(mode) {
  const inputId = mode === 'score' ? 'evalScoreExcelInput' : 'evalObsExcelInput';
  const el = document.getElementById(inputId);
  if (el) {
    el.value = '';
    el.click();
  }
}

function importEvalExcel(event, mode) {
  if (typeof XLSX === 'undefined') return showToast('엑셀 라이브러리를 불러오지 못했습니다.');
  const file = event.target.files?.[0];
  if (!file) return;
  const cls = document.getElementById('evalClassSelect').value;
  if (!cls) return;

  const reader = new FileReader();
  reader.onload = (e) => {
    try {
      const data = new Uint8Array(e.target.result);
      const wb = XLSX.read(data, { type: 'array' });
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json(sheet, { defval: '' });
      if (!rows || rows.length === 0) return showToast('엑셀 파일에 데이터가 없습니다.');

      if (mode === 'score') {
        const criteria = getCriteriaForClass(cls);
        if (!appState.evalScores[cls]) appState.evalScores[cls] = {};
        let importedCount = 0;
        let clampedCount = 0;

        rows.forEach((row) => {
          const num = String(row['번호'] ?? '').trim();
          const name = String(row['이름'] ?? '').trim();
          if (!name) return;
          const stKey = `${num}_${name}`;
          if (!appState.evalScores[cls][stKey]) appState.evalScores[cls][stKey] = {};

          criteria.forEach((c) => {
            const colKey = `${c.name}(${c.maxScore})`;
            const rawVal = row[colKey] !== undefined ? row[colKey] : row[c.name];
            if (rawVal !== undefined && String(rawVal).trim() !== '') {
              let n = Number(rawVal);
              if (!isNaN(n)) {
                if (n < 0) { n = 0; clampedCount++; }
                else if (c.maxScore > 0 && n > c.maxScore) { n = c.maxScore; clampedCount++; }
                appState.evalScores[cls][stKey][c.id] = n;
              }
            }
          });
          importedCount++;
        });

        savePersonalLocal();
        closeModal('excelImportModal');
        renderEvalTab();
        const extra = clampedCount > 0 ? ` (범위 초과 ${clampedCount}건 조정됨)` : '';
        showToast(`${cls} 수행평가 점수 ${importedCount}명을 불러왔습니다.${extra}`);
      } else {
        const mergeCheckbox = document.getElementById('excelImportMergeObs');
        const shouldMerge = mergeCheckbox ? mergeCheckbox.checked : true;
        if (!appState.observations[cls]) appState.observations[cls] = {};
        let importedCount = 0;

        rows.forEach((row) => {
          const num = String(row['번호'] ?? '').trim();
          const name = String(row['이름'] ?? '').trim();
          const obsRaw = String(row['관찰·기록'] ?? '').trim();
          if (!name || !obsRaw) return;
          const stKey = `${num}_${name}`;
          const parsedEntries = parseImportedObsCell(obsRaw);
          if (parsedEntries.length === 0) return;

          if (shouldMerge && Array.isArray(appState.observations[cls][stKey])) {
            const existing = appState.observations[cls][stKey];
            const seen = new Set(existing.map((it) => `${it.date}|${it.text}`));
            parsedEntries.forEach((it) => {
              const sig = `${it.date}|${it.text}`;
              if (!seen.has(sig)) {
                existing.push(it);
                seen.add(sig);
              }
            });
          } else {
            appState.observations[cls][stKey] = parsedEntries;
          }
          importedCount++;
        });

        savePersonalLocal();
        closeModal('excelImportModal');
        renderEvalTab();
        showToast(`${cls} 관찰·기록 ${importedCount}명을 ${shouldMerge ? '병합' : '덮어쓰기'} 불러왔습니다.`);
      }
    } catch (err) {
      console.error('엑셀 불러오기 오류:', err);
      showToast('엑셀 파일을 읽는 중 오류가 발생했습니다.');
    } finally {
      event.target.value = '';
    }
  };
  reader.readAsArrayBuffer(file);
}