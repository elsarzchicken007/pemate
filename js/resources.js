// ==================== 5. 수업자료 탭 (공유/개인 분리) ====================
let currentResScope = 'shared';
let editingResourceCtx = null;

function resetResourcesUiState() {
  currentResScope = 'shared';
  editingResourceCtx = null;
  document.getElementById('res-subtab-shared')?.classList.add('active');
  document.getElementById('res-subtab-personal')?.classList.remove('active');
}

function ensureResourceArrays() {
  if (!Array.isArray(appState.sharedLinks)) {
    const legacy = Array.isArray(appState.resources) ? appState.resources : [];
    appState.sharedLinks = legacy.map((r) => ({ ...r, author: r.author || '' }));
    delete appState.resources;
  }
  if (!Array.isArray(appState.personalLinks)) {
    appState.personalLinks = [];
  }
}

function switchResourceScope(scope) {
  currentResScope = scope;
  document.getElementById('res-subtab-shared')?.classList.toggle('active', scope === 'shared');
  document.getElementById('res-subtab-personal')?.classList.toggle('active', scope === 'personal');
  renderResourcesTab();
}

function renderResourcesTab() {
  ensureResourceArrays();
  const cats = ['전체', '구기·네트', '육상·체력', '표현·무용', '안전·이론', '기타'];
  document.getElementById('resourceCategoryBar').innerHTML = cats.map((c) => `
    <button data-cat="${escapeHtml(c)}" onclick="setResourceFilter(this.dataset.cat)" class="px-3.5 py-1.5 rounded-full text-xs font-extrabold whitespace-nowrap transition ${currentResFilter === c ? 'bg-sky-600 text-white shadow-xs' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}">${escapeHtml(c)}</button>
  `).join('');

  const sourceList = currentResScope === 'shared' ? appState.sharedLinks : appState.personalLinks;
  const list = sourceList.filter((r) => currentResFilter === '전체' || r.category === currentResFilter);
  const grid = document.getElementById('resourcesGrid');
  const myName = (appState.settings.myTeacher || '').trim();

  if (list.length === 0) {
    grid.innerHTML = `<div class="col-span-full py-12 text-center text-slate-400 bg-slate-50 rounded-2xl border border-dashed border-slate-300">등록된 ${currentResScope === 'shared' ? '공유' : '개인'} 수업자료가 없습니다.</div>`;
    return;
  }

  grid.innerHTML = list.map((res) => {
    const isExpanded = expandedResIds.has(res.id);
    const canEdit = currentResScope === 'personal' || (res.author && res.author === myName);
    const safeUrl = sanitizeUrl(res.url);
    const needsExpand = Boolean(res.desc && (res.desc.length > 55 || res.desc.includes('\n')));
    const authorLabel = currentResScope === 'shared'
      ? (res.author ? `<span class="text-[11px] font-bold text-slate-500">작성: ${escapeHtml(res.author)}</span>` : `<span class="text-[11px] font-bold text-slate-400">기존 자료 (읽기 전용)</span>`)
      : `<span class="text-[11px] font-bold text-emerald-700"><i class="fa-solid fa-lock mr-1"></i>내 개인 자료</span>`;

    return `
      <div data-id="${escapeHtml(res.id)}" onclick="toggleResourceExpand(this.dataset.id)" class="bg-white rounded-2xl border border-slate-200 hover:border-sky-300 p-4 shadow-xs cursor-pointer transition flex flex-col justify-between gap-3">
        <div class="space-y-2">
          <div class="flex items-center justify-between gap-2">
            <span class="px-2.5 py-0.5 rounded-full bg-sky-100 text-sky-800 text-[11px] font-extrabold">${escapeHtml(res.category)}</span>
            <div class="flex items-center gap-2">
              ${authorLabel}
              ${canEdit ? `
                <button data-scope="${currentResScope}" data-id="${escapeHtml(res.id)}" onclick="event.stopPropagation(); openEditResourceModal(this.dataset.scope, this.dataset.id)" class="text-slate-400 hover:text-sky-600 text-xs" title="수정"><i class="fa-solid fa-pen"></i></button>
                <button data-scope="${currentResScope}" data-id="${escapeHtml(res.id)}" onclick="event.stopPropagation(); deleteResource(this.dataset.scope, this.dataset.id)" class="text-slate-300 hover:text-rose-500 text-xs" title="삭제"><i class="fa-solid fa-trash"></i></button>
              ` : ''}
            </div>
          </div>
          <h4 class="font-extrabold text-sm sm:text-base text-slate-800 leading-snug break-words">${escapeHtml(res.title)}</h4>
          <p class="text-xs text-slate-600 leading-relaxed whitespace-pre-wrap break-words ${isExpanded ? '' : 'line-clamp-2'}">${escapeHtml(res.desc || '설명이 없습니다.')}</p>
          ${needsExpand ? `<div class="text-[11px] font-bold text-sky-600">${isExpanded ? '▲ 접기' : '▼ 클릭하여 설명 전체보기'}</div>` : ''}
        </div>
        ${safeUrl ? `<div class="pt-2 border-t border-slate-100 flex justify-end"><a href="${escapeHtml(safeUrl)}" target="_blank" rel="noopener noreferrer" onclick="event.stopPropagation()" class="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-bold"><i class="fa-solid fa-arrow-up-right-from-square"></i><span>자료 열기</span></a></div>` : ''}
      </div>`;
  }).join('');
}

function setResourceFilter(cat) { currentResFilter = cat; renderResourcesTab(); }
function toggleResourceExpand(id) { expandedResIds.has(id) ? expandedResIds.delete(id) : expandedResIds.add(id); renderResourcesTab(); }

function openResourceModal() {
  editingResourceCtx = null;
  document.getElementById('resourceModalTitle').textContent = '새 수업자료 등록';
  document.getElementById('resTitleInput').value = '';
  document.getElementById('resUrlInput').value = '';
  document.getElementById('resDescInput').value = '';
  const radio = document.querySelector(`input[name="resScopeRadio"][value="${currentResScope}"]`);
  if (radio) radio.checked = true;
  openModal('resourceModal');
}

function openEditResourceModal(scope, id) {
  ensureResourceArrays();
  const arr = scope === 'shared' ? appState.sharedLinks : appState.personalLinks;
  const item = arr.find((r) => r.id === id);
  if (!item) return;

  const myName = (appState.settings.myTeacher || '').trim();
  if (scope === 'shared' && item.author !== myName) {
    return showToast('작성자 본인만 수정할 수 있습니다.');
  }

  editingResourceCtx = { scope, id };
  document.getElementById('resourceModalTitle').textContent = '수업자료 수정';
  document.getElementById('resCatInput').value = item.category || '기타';
  document.getElementById('resTitleInput').value = item.title || '';
  document.getElementById('resUrlInput').value = item.url || '';
  document.getElementById('resDescInput').value = item.desc || '';
  const radio = document.querySelector(`input[name="resScopeRadio"][value="${scope}"]`);
  if (radio) radio.checked = true;
  openModal('resourceModal');
}

function saveResourceItem() {
  ensureResourceArrays();
  const targetScope = document.querySelector('input[name="resScopeRadio"]:checked')?.value || currentResScope;
  const category = document.getElementById('resCatInput').value;
  const title = document.getElementById('resTitleInput').value.trim();
  const rawUrl = document.getElementById('resUrlInput').value.trim();
  const desc = document.getElementById('resDescInput').value.trim();
  const myName = (appState.settings.myTeacher || '').trim();

  if (!title) return showToast('자료 제목을 입력해 주세요.');
  const safeUrl = rawUrl ? sanitizeUrl(rawUrl) : '';
  if (rawUrl && !safeUrl) {
    return showToast('유효한 http:// 또는 https:// 링크 주소를 입력해 주세요.');
  }

  let preservedAuthor = myName;
  let sharedChanged = false;
  let personalChanged = false;

  if (editingResourceCtx) {
    const oldScope = editingResourceCtx.scope;
    const oldArr = oldScope === 'shared' ? appState.sharedLinks : appState.personalLinks;
    const idx = oldArr.findIndex((r) => r.id === editingResourceCtx.id);
    if (idx === -1) return showToast('수정할 자료를 찾을 수 없습니다.');
    if (oldScope === 'shared' && oldArr[idx].author !== myName) {
      return showToast('작성자 본인만 수정할 수 있습니다.');
    }
    preservedAuthor = oldArr[idx].author || myName;
    oldArr.splice(idx, 1);
    if (oldScope === 'shared') sharedChanged = true;
    else personalChanged = true;
  }

  const payload = {
    id: editingResourceCtx ? editingResourceCtx.id : `res_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
    category,
    title,
    url: safeUrl,
    desc,
    author: preservedAuthor,
    updatedAt: Date.now()
  };

  if (targetScope === 'shared') {
    appState.sharedLinks.unshift(payload);
    sharedChanged = true;
  } else {
    appState.personalLinks.unshift(payload);
    personalChanged = true;
  }

  // 범위 이동(공유↔개인) 시 양쪽 저장소 모두 동기화
  if (personalChanged) {
    savePersonalLocal();
    pushTeacherDataToFirebase();
  }
  if (sharedChanged) {
    saveState(['sharedLinks']);
  }

  closeModal('resourceModal');
  switchResourceScope(targetScope);
  showToast(editingResourceCtx ? '수업자료가 수정되었습니다.' : '새 수업자료가 등록되었습니다.');
}

function deleteResource(scope, id) {
  ensureResourceArrays();
  if (scope === 'shared') {
    const myName = (appState.settings.myTeacher || '').trim();
    const target = appState.sharedLinks.find((r) => r.id === id);
    if (!target || target.author !== myName) return showToast('작성자 본인만 삭제할 수 있습니다.');
    if (!confirm(`'${target.title}' 공유 자료를 삭제하시겠습니까?`)) return;
    appState.sharedLinks = appState.sharedLinks.filter((r) => r.id !== id);
    saveState(['sharedLinks']);
  } else {
    const target = appState.personalLinks.find((r) => r.id === id);
    if (!target) return;
    if (!confirm(`'${target.title}' 개인 자료를 삭제하시겠습니까?`)) return;
    appState.personalLinks = appState.personalLinks.filter((r) => r.id !== id);
    savePersonalLocal();
    pushTeacherDataToFirebase();
  }
  renderResourcesTab();
  showToast('자료가 삭제되었습니다.');
}