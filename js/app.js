// ==================== 탭 전환 ====================
function switchTab(tabName) {
  if (!appState.settings.myTeacher) {
    openLoginModal();
    return;
  }
  document.querySelectorAll('.tab-section').forEach((sec) => sec.classList.add('hidden'));
  document.getElementById(`tab-${tabName}`)?.classList.remove('hidden');
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tabName);
  });

  const ttHeaderBtn = document.getElementById('headerTimetableBtn');
  ttHeaderBtn?.classList.toggle('ring-2', tabName === 'timetable');
  ttHeaderBtn?.classList.toggle('ring-amber-400', tabName === 'timetable');

  if (tabName === 'today') renderTodayTab();
  if (tabName === 'timetable') renderTimetableTab();
  if (tabName === 'progress') renderProgressTab();
  if (tabName === 'eval') {
    populateEvalClassSelect();
    if (currentEvalSubTab === 'obs') selectClassByCurrentPeriod(false);
    else renderEvalTab();
  }
  if (tabName === 'resources') renderResourcesTab();
  if (tabName === 'tools') renderToolsTab();
}

// ==================== 초기 실행 ====================
window.addEventListener('DOMContentLoaded', () => {
  updateHeaderInfo();
  applyAuthView();

  ['loginSchoolCodeInput', 'loginNameInput', 'loginPinInput'].forEach((id) => {
    document.getElementById(id)?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') handleTeacherLogin();
    });
  });

  if (!appState.settings.myTeacher) {
    openLoginModal();
  } else {
    resetTodayDate();
    renderTimetableTab();
    renderProgressTab();
    populateEvalClassSelect();
    renderEvalTab();
    renderResourcesTab();
    renderToolsTab();
    pullSharedFromFirebase(false);
    pullTeacherDataFromFirebase(false);
    startTeacherRealtimeSync();
  }

  restoreTimerState();
  restoreStopwatchState();
  if (typeof restoreScoreboardState === 'function') restoreScoreboardState();

  window.addEventListener('pagehide', () => flushPendingFirebaseSaves(true));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') flushPendingFirebaseSaves(true);
  });
});