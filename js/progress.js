// ==================== 3. 수업 진도 탭 ====================
let _matrixTopicTimer = null;

function getAvailableGradesAndClasses() {
  const map = {};
  (appState.settings.classes || []).forEach((cls) => {
    const gKey = getGradeKeyFromClass(cls);
    if (!map[gKey]) map[gKey] = [];
    map[gKey].push(cls);
  });
  return map;
}

function formatGradeLabel(gKey) {
  if (!gKey) return '학급 없음';
  return /^\d+$/.test(gKey) ? `${gKey}학년` : gKey.replace(/^club_/, '');
}

function renderProgressTab() {
  const gradeMap = getAvailableGradesAndClasses();
  const gradeKeys = Object.keys(gradeMap).sort();

  const gradeSel = document.getElementById('progressGradeSelect');
  const tplSel = document.getElementById('progressTemplateSelect');
  const headEl = document.getElementById('progressMatrixHead');
  const bodyEl = document.getElementById('progressMatrixBody');

  tplSel.innerHTML = appState.templates.map((t) =>
    `<option value="${escapeHtml(t.id)}">${escapeHtml(t.name)} (${t.items.length}차시)</option>`
  ).join('');

  if (gradeKeys.length === 0) {
    gradeSel.innerHTML = '<option value="">등록된 학급 없음</option>';
    headEl.innerHTML = '<tr class="bg-slate-800 text-white"><th class="py-2.5 px-3 text-left font-bold">안내</th></tr>';
    bodyEl.innerHTML = `
      <tr>
        <td class="py-12 text-center text-slate-500 text-xs sm:text-sm">
          먼저 상단 <strong>[학교설정]</strong>에서 담당 학급·동아리를 등록해 주세요.
        </td>
      </tr>`;
    return;
  }

  const prevGrade = gradeSel.value;
  gradeSel.innerHTML = gradeKeys.map((g) => `<option value="${escapeHtml(g)}">${escapeHtml(formatGradeLabel(g))}</option>`).join('');
  if (prevGrade && gradeKeys.includes(prevGrade)) gradeSel.value = prevGrade;

  const selectedGrade = gradeSel.value || gradeKeys[0];
  const gradeClasses = gradeMap[selectedGrade] || [];

  if (!appState.progressMatrix[selectedGrade]) appState.progressMatrix[selectedGrade] = [];
  const rows = appState.progressMatrix[selectedGrade];

  headEl.innerHTML = `
    <tr class="bg-slate-800 text-white">
      <th class="sticky top-0 left-0 z-40 bg-slate-800 py-2.5 px-2 sm:px-3 text-left font-bold w-[132px] min-w-[132px] max-w-[140px] sm:w-auto sm:min-w-[290px] sm:max-w-[380px] border-b border-r border-slate-700 shadow-[2px_0_4px_-2px_rgba(0,0,0,0.25)]">
        <span class="sm:hidden text-[11px]">차시 · 내용</span>
        <span class="hidden sm:inline">차시 / 수업 내용 / 기본 수업 장소</span>
      </th>
      ${gradeClasses.map((cls) => `<th class="sticky top-0 z-30 bg-slate-800 py-2.5 px-1 sm:px-2 text-center font-extrabold min-w-[52px] sm:min-w-[88px] text-[11px] sm:text-xs whitespace-nowrap border-b border-r border-slate-700">${escapeHtml(cls)}</th>`).join('')}
      <th class="sticky top-0 z-30 bg-slate-800 py-2.5 px-1 sm:px-2 w-9 sm:w-12 text-center font-bold text-[10px] sm:text-xs border-b border-slate-700">삭제</th>
    </tr>
  `;

  if (rows.length === 0) {
    bodyEl.innerHTML = `
      <tr>
        <td colspan="${gradeClasses.length + 2}" class="py-12 text-center text-slate-400 text-xs sm:text-sm">
          등록된 진도 항목이 없습니다. 위에서 <strong>수업 템플릿 불러오기</strong> 또는 <strong>수업 1차시 직접 추가</strong>를 눌러주세요.
        </td>
      </tr>`;
    return;
  }

  const venues = appState.settings.venues || [];

  bodyEl.innerHTML = rows.map((row, idx) => {
    const venueOpts = ['<option value="">장소</option>', ...venues.map((v) =>
      `<option value="${escapeHtml(v)}" ${row.venue === v ? 'selected' : ''}>${escapeHtml(v)}</option>`
    )].join('');

    const classCells = gradeClasses.map((cls) => {
      const checkedDate = row.checks?.[cls] || '';
      if (checkedDate) {
        const shortDate = checkedDate.slice(5).replace('-', '/');
        return `
          <td data-grade="${escapeHtml(selectedGrade)}" data-rowid="${escapeHtml(row.id)}" data-cls="${escapeHtml(cls)}" onclick="toggleMatrixCheck(this.dataset.grade, this.dataset.rowid, this.dataset.cls)" class="p-1 sm:p-2 text-center border-b border-r border-slate-200 cursor-pointer bg-emerald-50 hover:bg-emerald-100 transition select-none">
            <div class="inline-flex flex-col items-center">
              <span class="text-emerald-600 font-black text-sm sm:text-base leading-none"><i class="fa-solid fa-circle-check"></i></span>
              <span class="text-[9px] sm:text-[10px] font-bold text-emerald-800 mt-0.5">${escapeHtml(shortDate)}</span>
            </div>
          </td>`;
      }
      return `
        <td data-grade="${escapeHtml(selectedGrade)}" data-rowid="${escapeHtml(row.id)}" data-cls="${escapeHtml(cls)}" onclick="toggleMatrixCheck(this.dataset.grade, this.dataset.rowid, this.dataset.cls)" class="p-1 sm:p-2 text-center border-b border-r border-slate-200 cursor-pointer hover:bg-sky-50 transition select-none">
          <span class="sm:hidden text-slate-300 text-sm"><i class="fa-regular fa-circle"></i></span>
          <span class="hidden sm:inline text-slate-300 text-xs font-bold hover:text-sky-500">미완료</span>
        </td>`;
    }).join('');

    return `
      <tr class="hover:bg-slate-50/70">
        <td class="sticky left-0 z-10 bg-white py-1.5 sm:py-2 px-1.5 sm:px-3 border-b border-r border-slate-200 shadow-[2px_0_4px_-2px_rgba(15,23,42,0.08)]">
          <div class="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-1.5">
            <div class="flex items-center gap-1 flex-1 min-w-0">
              <span class="text-[10px] sm:text-[11px] font-extrabold text-sky-700 bg-sky-100 px-1 py-0.5 rounded shrink-0">${idx + 1}</span>
              <input type="text" value="${escapeHtml(row.topic)}" data-grade="${escapeHtml(selectedGrade)}" data-rowid="${escapeHtml(row.id)}" oninput="updateMatrixFieldDebounced(this.dataset.grade, this.dataset.rowid, 'topic', this.value)" onchange="updateMatrixField(this.dataset.grade, this.dataset.rowid, 'topic', this.value)" class="flex-1 min-w-0 px-1 sm:px-2 py-0.5 sm:py-1 rounded border border-transparent hover:border-slate-300 focus:border-sky-500 focus:bg-white bg-transparent text-[11px] sm:text-sm font-semibold text-slate-800 focus:outline-none" />
            </div>
            <select data-grade="${escapeHtml(selectedGrade)}" data-rowid="${escapeHtml(row.id)}" onchange="updateMatrixField(this.dataset.grade, this.dataset.rowid, 'venue', this.value)" class="self-start sm:self-auto px-1 sm:px-1.5 py-0.5 sm:py-1 rounded border border-slate-200 bg-emerald-50/70 text-emerald-900 text-[10px] sm:text-[11px] font-bold shrink-0 focus:outline-none focus:ring-1 focus:ring-emerald-500">
              ${venueOpts}
            </select>
          </div>
        </td>
        ${classCells}
        <td class="py-1.5 sm:py-2 px-1 sm:px-2 text-center border-b border-slate-200">
          <button data-grade="${escapeHtml(selectedGrade)}" data-rowid="${escapeHtml(row.id)}" onclick="deleteMatrixRow(this.dataset.grade, this.dataset.rowid)" class="text-slate-300 hover:text-rose-500 p-1" title="차시 삭제"><i class="fa-solid fa-trash text-xs"></i></button>
        </td>
      </tr>
    `;
  }).join('');
}

function toggleMatrixCheck(gradeKey, rowId, cls) {
  const rows = appState.progressMatrix[gradeKey] || [];
  const row = rows.find((r) => r.id === rowId);
  if (!row) return;
  if (!row.checks) row.checks = {};
  if (row.checks[cls]) delete row.checks[cls];
  else row.checks[cls] = getTodayISO();
  saveState(['progressMatrix', gradeKey]);
  renderProgressTab();
}

function updateMatrixFieldDebounced(gradeKey, rowId, field, value) {
  const rows = appState.progressMatrix[gradeKey] || [];
  const row = rows.find((r) => r.id === rowId);
  if (!row) return;
  row[field] = value;
  clearTimeout(_matrixTopicTimer);
  _matrixTopicTimer = setTimeout(() => {
    saveState(['progressMatrix', gradeKey]);
  }, 300);
}

function updateMatrixField(gradeKey, rowId, field, value) {
  clearTimeout(_matrixTopicTimer);
  const rows = appState.progressMatrix[gradeKey] || [];
  const row = rows.find((r) => r.id === rowId);
  if (row) {
    row[field] = value;
    saveState(['progressMatrix', gradeKey]);
  }
}

function addMatrixRow() {
  const gradeKey = document.getElementById('progressGradeSelect').value;
  if (!gradeKey) return showToast('먼저 [학교설정]에서 담당 학급을 등록해 주세요.');
  if (!appState.progressMatrix[gradeKey]) appState.progressMatrix[gradeKey] = [];
  const rows = appState.progressMatrix[gradeKey];
  const lastRow = rows.length > 0 ? rows[rows.length - 1] : null;
  const inheritedVenue = (lastRow && lastRow.venue) ? lastRow.venue : (appState.settings.venues[0] || '');

  rows.push({
    id: `pm_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    topic: '새 수업 활동 내용',
    venue: inheritedVenue,
    checks: {}
  });
  saveState(['progressMatrix', gradeKey]);
  renderProgressTab();
}

function deleteMatrixRow(gradeKey, rowId) {
  const rows = appState.progressMatrix[gradeKey] || [];
  const target = rows.find((r) => r.id === rowId);
  if (!target) return;
  const checkCount = target.checks ? Object.keys(target.checks).length : 0;
  const warn = checkCount > 0
    ? `'${target.topic}' 차시를 삭제하시겠습니까?\n※ 체크 기록 ${checkCount}건(타 교사 반 포함)도 함께 삭제됩니다.`
    : `'${target.topic}' 차시를 삭제하시겠습니까?`;
  if (!confirm(warn)) return;

  appState.progressMatrix[gradeKey] = rows.filter((r) => r.id !== rowId);
  saveState(['progressMatrix', gradeKey]);
  renderProgressTab();
  showToast('차시가 삭제되었습니다.');
}

function applyTemplateToMatrix(mode) {
  const gradeKey = document.getElementById('progressGradeSelect').value;
  if (!gradeKey) return showToast('먼저 [학교설정]에서 담당 학급을 등록해 주세요.');
  const tplId = document.getElementById('progressTemplateSelect').value;
  const tpl = appState.templates.find((t) => t.id === tplId);
  if (!tpl) return;

  const newRows = normalizeTemplateItems(tpl.items).map((item, i) => ({
    id: `pm_${Date.now()}_${i}`,
    topic: item.topic,
    venue: item.venue || '',
    checks: {}
  }));

  if (mode === 'replace') {
    const existingRows = appState.progressMatrix[gradeKey] || [];
    const myClassSet = new Set(appState.settings.classes || []);
    const otherClasses = new Set();
    let otherCheckCount = 0;
    let totalCheckCount = 0;

    existingRows.forEach((r) => {
      Object.keys(r.checks || {}).forEach((cls) => {
        totalCheckCount++;
        if (!myClassSet.has(cls)) {
          otherClasses.add(cls);
          otherCheckCount++;
        }
      });
    });

    let msg = `현재 '${formatGradeLabel(gradeKey)}' 진도표를 '${tpl.name}'(${tpl.items.length}차시)로 새로 덮어쓰시겠습니까?\n기존 체크 기록 ${totalCheckCount}건이 모두 초기화됩니다.`;
    if (otherCheckCount > 0) {
      msg = `[주의: 학교 공용 진도표]\n다른 교사 담당 반(${Array.from(otherClasses).join(', ')})의 체크 기록 ${otherCheckCount}건이 포함되어 있습니다.\n\n` + msg;
    }
    if (!confirm(msg)) return;
    appState.progressMatrix[gradeKey] = newRows;
  } else {
    if (!appState.progressMatrix[gradeKey]) appState.progressMatrix[gradeKey] = [];
    appState.progressMatrix[gradeKey].push(...newRows);
  }

  saveState(['progressMatrix', gradeKey]);
  renderProgressTab();
  showToast(`'${tpl.name}'(${tpl.items.length}차시) 템플릿이 적용되었습니다.`);
}

// ==================== 수업 템플릿 관리 ====================
function openTemplateManagerModal() {
  const sel = document.getElementById('editTemplateSelect');
  if (appState.templates.length === 0) {
    appState.templates.push({ id: 'tpl_' + Date.now(), name: '새 수업 템플릿', items: [{ topic: '1차시 내용', venue: '' }] });
    saveState(['templates']);
  }
  sel.innerHTML = appState.templates.map((t) => `<option value="${escapeHtml(t.id)}">${escapeHtml(t.name)} (${t.items.length}차시)</option>`).join('');
  loadTemplateForEdit();
  openModal('templateModal');
}

function loadTemplateForEdit() {
  const id = document.getElementById('editTemplateSelect').value;
  const tpl = appState.templates.find((t) => t.id === id);
  if (!tpl) return;
  document.getElementById('editTemplateName').value = tpl.name;
  const norm = normalizeTemplateItems(tpl.items);
  document.getElementById('editTemplateCount').value = norm.length;
  renderTemplateEditRows(norm);
}

function renderTemplateEditRows(items) {
  const venues = appState.settings.venues || [];
  document.getElementById('editTemplateRows').innerHTML = items.map((item, idx) => {
    const venueOpts = ['<option value="">장소</option>', ...venues.map((v) =>
      `<option value="${escapeHtml(v)}" ${item.venue === v ? 'selected' : ''}>${escapeHtml(v)}</option>`
    )].join('');
    return `
      <div class="flex items-center gap-2 tpl-edit-row">
        <span class="w-10 text-center text-xs font-extrabold text-slate-500 shrink-0">${idx + 1}차시</span>
        <input type="text" value="${escapeHtml(item.topic)}" class="flex-1 min-w-0 px-3 py-1.5 rounded-lg border border-slate-300 text-xs sm:text-sm tpl-topic-input" placeholder="수업 내용" />
        <select class="px-2 py-1.5 rounded-lg border border-slate-300 bg-emerald-50/70 text-emerald-900 text-xs font-bold shrink-0 tpl-venue-input">
          ${venueOpts}
        </select>
      </div>
    `;
  }).join('');
}

function resizeTemplateRows() {
  const newCount = Math.max(1, Math.min(40, Number(document.getElementById('editTemplateCount').value) || 1));
  const currentItems = Array.from(document.querySelectorAll('#editTemplateRows .tpl-edit-row')).map((row) => ({
    topic: row.querySelector('.tpl-topic-input').value,
    venue: row.querySelector('.tpl-venue-input').value
  }));
  if (newCount < currentItems.length) {
    if (!confirm(`차시 수를 ${currentItems.length}차시에서 ${newCount}차시로 줄이면 뒤쪽 내용이 삭제됩니다. 계속할까요?`)) {
      document.getElementById('editTemplateCount').value = currentItems.length;
      return;
    }
    renderTemplateEditRows(currentItems.slice(0, newCount));
  } else {
    const nextItems = [...currentItems];
    while (nextItems.length < newCount) {
      nextItems.push({ topic: `${nextItems.length + 1}차시 수업 내용`, venue: '' });
    }
    renderTemplateEditRows(nextItems);
  }
}

function createNewTemplate() {
  const countStr = prompt('새 템플릿을 몇 차시로 만들까요? (1~40)', '8');
  if (countStr === null) return;
  const parsed = parseInt(countStr, 10);
  if (isNaN(parsed) || parsed < 1 || parsed > 40) {
    return showToast('차시 수는 1~40 사이의 숫자로 입력해 주세요.');
  }
  const newId = 'tpl_' + Date.now();
  appState.templates.push({
    id: newId,
    name: `새 수업 템플릿 (${parsed}차시)`,
    items: Array.from({ length: parsed }, (_, i) => ({ topic: `${i + 1}차시 수업 활동 내용`, venue: '' }))
  });
  saveState(['templates']);
  openTemplateManagerModal();
  document.getElementById('editTemplateSelect').value = newId;
  loadTemplateForEdit();
}

function deleteCurrentTemplate() {
  if (appState.templates.length <= 1) return showToast('최소 1개의 템플릿은 유지되어야 합니다.');
  const id = document.getElementById('editTemplateSelect').value;
  const target = appState.templates.find((t) => t.id === id);
  if (!target) return;
  if (!confirm(`'${target.name}' 템플릿을 삭제하시겠습니까?`)) return;
  appState.templates = appState.templates.filter((t) => t.id !== id);
  saveState(['templates']);
  openTemplateManagerModal();
  showToast('템플릿이 삭제되었습니다.');
}

function saveEditedTemplate() {
  const id = document.getElementById('editTemplateSelect').value;
  const tpl = appState.templates.find((t) => t.id === id);
  if (!tpl) return;
  tpl.name = document.getElementById('editTemplateName').value.trim() || tpl.name;
  tpl.items = Array.from(document.querySelectorAll('#editTemplateRows .tpl-edit-row')).map((row) => ({
    topic: row.querySelector('.tpl-topic-input').value,
    venue: row.querySelector('.tpl-venue-input').value
  }));
  saveState(['templates']);
  closeModal('templateModal');
  renderProgressTab();
  showToast(`'${tpl.name}' (${tpl.items.length}차시) 템플릿이 저장되었습니다.`);
}