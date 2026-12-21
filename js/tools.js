// ==================== 6. 수업도구 탭 ====================
    let audioCtx = null;
    function playWhistle(type) {
      try {
        if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
        if (audioCtx.state === 'suspended') audioCtx.resume();
        const blow = (delay, duration) => {
          const osc = audioCtx.createOscillator();
          const mod = audioCtx.createOscillator();
          const modGain = audioCtx.createGain();
          const gain = audioCtx.createGain();
          osc.type = 'sine';
          osc.frequency.setValueAtTime(2850, audioCtx.currentTime + delay);
          mod.type = 'sine';
          mod.frequency.setValueAtTime(42, audioCtx.currentTime + delay);
          modGain.gain.setValueAtTime(140, audioCtx.currentTime + delay);
          mod.connect(modGain); modGain.connect(osc.frequency);
          gain.gain.setValueAtTime(0.001, audioCtx.currentTime + delay);
          gain.gain.exponentialRampToValueAtTime(0.85, audioCtx.currentTime + delay + 0.03);
          gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + delay + duration);
          osc.connect(gain); gain.connect(audioCtx.destination);
          osc.start(audioCtx.currentTime + delay); mod.start(audioCtx.currentTime + delay);
          osc.stop(audioCtx.currentTime + delay + duration); mod.stop(audioCtx.currentTime + delay + duration);
        };
        if (type === 'short') blow(0, 0.35);
        else if (type === 'long') blow(0, 1.35);
        else if (type === 'double') { blow(0, 0.28); blow(0.38, 0.28); }
      } catch (e) { showToast('호루라기 신호!'); }
    }

    // ---- 타이머 (새로고침 복구 지원) ----
    const TIMER_STORE_KEY = 'PEMATE_TIMER_STATE';
    let timerSeconds = 300, timerInitial = 300, timerEndTime = null, timerInterval = null;

    function saveTimerState(isRunning) {
      localStorage.setItem(TIMER_STORE_KEY, JSON.stringify({
        isRunning,
        timerInitial,
        timerSeconds,
        timerEndTime
      }));
    }

    function updateTimerDisplay() {
      const el = document.getElementById('timerDisplay');
      if (!el) return;
      const sec = Math.max(0, timerSeconds);
      el.textContent = `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;
    }

    function setTimerPreset(sec) {
      pauseTimer();
      timerInitial = sec;
      timerSeconds = sec;
      timerEndTime = null;
      updateTimerDisplay();
      saveTimerState(false);
    }

    function startTimer() {
      if (timerInterval) return;
      if (timerSeconds <= 0) timerSeconds = timerInitial;
      timerEndTime = Date.now() + timerSeconds * 1000;
      saveTimerState(true);
      timerInterval = setInterval(() => {
        const remain = Math.ceil((timerEndTime - Date.now()) / 1000);
        if (remain > 0) {
          timerSeconds = remain;
          updateTimerDisplay();
        } else {
          timerSeconds = 0;
          updateTimerDisplay();
          pauseTimer();
          playWhistle('long');
          showToast('타이머가 종료되었습니다!');
        }
      }, 250);
    }

    function pauseTimer() {
      clearInterval(timerInterval);
      timerInterval = null;
      timerEndTime = null;
      saveTimerState(false);
    }

    function resetTimer() {
      pauseTimer();
      timerSeconds = timerInitial;
      updateTimerDisplay();
      saveTimerState(false);
    }

    function restoreTimerState() {
      try {
        const saved = JSON.parse(localStorage.getItem(TIMER_STORE_KEY) || 'null');
        if (!saved) return;
        timerInitial = saved.timerInitial || 300;
        if (saved.isRunning && saved.timerEndTime) {
          const remain = Math.ceil((saved.timerEndTime - Date.now()) / 1000);
          if (remain > 0) {
            timerSeconds = remain;
            updateTimerDisplay();
            startTimer();
          } else {
            timerSeconds = 0;
            updateTimerDisplay();
            saveTimerState(false);
          }
        } else {
          timerSeconds = saved.timerSeconds ?? timerInitial;
          updateTimerDisplay();
        }
      } catch (e) {}
    }

    // ---- 스탑워치 (새로고침 복구 지원) ----
    const SW_STORE_KEY = 'PEMATE_SW_STATE';
    let swElapsedMs = 0, swStartTime = 0, swInterval = null, swLaps = [];

    function saveSwState(isRunning) {
      localStorage.setItem(SW_STORE_KEY, JSON.stringify({
        isRunning,
        swElapsedMs,
        swStartTime,
        swLaps
      }));
    }

    function formatSw(ms) {
      const totalSec = Math.floor(ms / 1000);
      return `${String(Math.floor(totalSec / 60)).padStart(2, '0')}:${String(totalSec % 60).padStart(2, '0')}.${String(Math.floor((ms % 1000) / 10)).padStart(2, '0')}`;
    }

    function renderSwLaps() {
      const box = document.getElementById('stopwatchLaps');
      if (!box) return;
      if (swLaps.length === 0) {
        box.innerHTML = '<p class="text-slate-400 text-center">랩타임 기록이 여기에 표시됩니다.</p>';
      } else {
        box.innerHTML = swLaps.map((l) => `<div class="flex justify-between px-2 py-0.5 bg-white rounded border border-slate-200 font-mono font-bold text-slate-700"><span>${l}</span></div>`).join('');
      }
    }

    function startStopwatch() {
      if (swInterval) return;
      swStartTime = Date.now() - swElapsedMs;
      saveSwState(true);
      swInterval = setInterval(() => {
        swElapsedMs = Date.now() - swStartTime;
        const el = document.getElementById('stopwatchDisplay');
        if (el) el.textContent = formatSw(swElapsedMs);
      }, 30);
    }

    function pauseStopwatch() {
      clearInterval(swInterval);
      swInterval = null;
      saveSwState(false);
    }

    function lapStopwatch() {
      if (swElapsedMs === 0) return;
      swLaps.unshift(`#${swLaps.length + 1} · ${formatSw(swElapsedMs)}`);
      renderSwLaps();
      saveSwState(Boolean(swInterval));
    }

    function resetStopwatch() {
      pauseStopwatch();
      swElapsedMs = 0;
      swStartTime = 0;
      swLaps = [];
      const el = document.getElementById('stopwatchDisplay');
      if (el) el.textContent = '00:00.00';
      renderSwLaps();
      saveSwState(false);
    }

    function restoreStopwatchState() {
      try {
        const saved = JSON.parse(localStorage.getItem(SW_STORE_KEY) || 'null');
        if (!saved) return;
        swLaps = Array.isArray(saved.swLaps) ? saved.swLaps : [];
        renderSwLaps();
        if (saved.isRunning && saved.swStartTime) {
          swElapsedMs = Date.now() - saved.swStartTime;
          const el = document.getElementById('stopwatchDisplay');
          if (el) el.textContent = formatSw(swElapsedMs);
          startStopwatch();
        } else {
          swElapsedMs = saved.swElapsedMs || 0;
          const el = document.getElementById('stopwatchDisplay');
          if (el) el.textContent = formatSw(swElapsedMs);
        }
      } catch (e) {}
    }

    function resetToolsUiState() {
      const sel = document.getElementById('teamClassSelect');
      if (sel) {
        sel.innerHTML = '';
        sel.value = '';
        sel.dataset.sessionTeacher = '';
      }
      const container = document.getElementById('teamResultContainer');
      if (container) {
        container.innerHTML = `
          <div class="col-span-full text-center py-6 text-xs text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-300">
            학급과 성별 편성 방식을 선택한 뒤 [편성] 버튼을 눌러주세요.
          </div>`;
      }
    }

    function renderToolsTab() {
  const sel = document.getElementById('teamClassSelect');
  if (!sel) return;
  const myTeacher = (appState.settings.myTeacher || '').trim();
  const classes = appState.settings.classes || [];
  const prev = sel.value;
  const isSameTeacher = sel.dataset.sessionTeacher === myTeacher;

  sel.innerHTML = classes.length > 0
    ? classes.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('')
    : '<option value="">등록된 학급 없음</option>';

  if (isSameTeacher && prev && classes.includes(prev)) {
    sel.value = prev;
  } else if (!isSameTeacher) {
    const container = document.getElementById('teamResultContainer');
    if (container) {
      container.innerHTML = `
        <div class="col-span-full text-center py-6 text-xs text-slate-400 bg-slate-50 rounded-xl border border-dashed border-slate-300">
          학급과 성별 편성 방식을 선택한 뒤 [편성] 버튼을 눌러주세요.
        </div>`;
    }
  }
  sel.dataset.sessionTeacher = myTeacher;
}

function shuffleArray(arr) {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

function generateRandomTeams() {
  const cls = document.getElementById('teamClassSelect').value;
  const mode = document.getElementById('teamGenderMode').value;
  const teamCount = Math.max(2, Math.min(12, Number(document.getElementById('teamCountInput').value) || 4));
  const roster = cls ? (appState.rosters[cls] || []) : [];
  const container = document.getElementById('teamResultContainer');

  if (!cls || roster.length < 2) {
    container.innerHTML = `<div class="col-span-full text-center py-6 text-xs text-rose-600 font-bold bg-rose-50 rounded-xl">학급을 선택하고 명단에 최소 2명 이상의 학생이 등록되어야 합니다.</div>`;
    return;
  }

  let teams = [];
  if (mode === 'mixed') {
    teams = Array.from({ length: teamCount }, (_, i) => ({ title: `${i + 1}팀 (혼성)`, members: [] }));
    const boys = shuffleArray(roster.filter((s) => normalizeGender(s.gender) === '남'));
    const girls = shuffleArray(roster.filter((s) => normalizeGender(s.gender) === '여'));
    const others = shuffleArray(roster.filter((s) => normalizeGender(s.gender) === ''));
    let ptr = 0;
    [...boys, ...girls, ...others].forEach((st) => {
      teams[ptr % teamCount].members.push(st);
      ptr++;
    });
  } else if (mode === 'separate') {
    const boys = shuffleArray(roster.filter((s) => normalizeGender(s.gender) === '남'));
    const girls = shuffleArray(roster.filter((s) => normalizeGender(s.gender) === '여'));
    const others = shuffleArray(roster.filter((s) => normalizeGender(s.gender) === ''));

    const bCnt = boys.length > 0 ? Math.min(boys.length, Math.max(1, Math.round(teamCount / 2))) : 0;
    const gCnt = girls.length > 0 ? Math.min(girls.length, Math.max(1, teamCount - bCnt)) : 0;

    if (bCnt > 0) {
      const bTeams = Array.from({ length: bCnt }, (_, i) => ({ title: `남학생 ${i + 1}팀`, members: [] }));
      boys.forEach((st, idx) => bTeams[idx % bCnt].members.push(st));
      teams.push(...bTeams);
    }
    if (gCnt > 0) {
      const gTeams = Array.from({ length: gCnt }, (_, i) => ({ title: `여학생 ${i + 1}팀`, members: [] }));
      girls.forEach((st, idx) => gTeams[idx % gCnt].members.push(st));
      teams.push(...gTeams);
    }
    if (others.length > 0) {
      teams.push({ title: '성별 미지정 팀', members: others });
    }
  } else {
    teams = Array.from({ length: teamCount }, (_, i) => ({ title: `${i + 1}팀`, members: [] }));
    shuffleArray(roster).forEach((st, idx) => teams[idx % teamCount].members.push(st));
  }

  container.innerHTML = teams.map((t) => {
    const b = t.members.filter((m) => normalizeGender(m.gender) === '남').length;
    const g = t.members.filter((m) => normalizeGender(m.gender) === '여').length;
    const u = t.members.length - b - g;
    const countSub = u > 0 ? `남${b}/여${g}/미지정${u}` : `남${b}/여${g}`;
    const badges = t.members.map((m) => {
      const norm = normalizeGender(m.gender);
      const color = norm === '남' ? 'text-blue-700' : (norm === '여' ? 'text-rose-700' : 'text-slate-600');
      return `<span class="inline-block px-2 py-0.5 rounded bg-white border border-slate-200 text-xs font-bold mr-1 mb-1 ${color}">${m.num}.${escapeHtml(m.name)}(${escapeHtml(norm || '미지정')})</span>`;
    }).join('');
    return `<div class="bg-slate-50 border border-slate-200 rounded-xl p-3 space-y-2"><div class="flex items-center justify-between"><span class="font-extrabold text-xs sm:text-sm text-indigo-800">${escapeHtml(t.title)}</span><span class="text-[11px] font-bold text-slate-500">총 ${t.members.length}명 (${countSub})</span></div><div>${badges || '<span class="text-xs text-slate-400">배정 인원 없음</span>'}</div></div>`;
  }).join('');
}

// ---- 점수판 (새로고침 복구 지원) ----
const SCORE_STORE_KEY = 'PEMATE_SCORE_STATE';
let scores = { home: 0, away: 0 };

function saveScoreboardState() {
  try {
    localStorage.setItem(SCORE_STORE_KEY, JSON.stringify({
      home: scores.home,
      away: scores.away,
      homeName: document.getElementById('scoreHomeName')?.value ?? '청팀 (HOME)',
      awayName: document.getElementById('scoreAwayName')?.value ?? '백팀 (AWAY)'
    }));
  } catch (e) {}
}

function restoreScoreboardState() {
  try {
    const saved = JSON.parse(localStorage.getItem(SCORE_STORE_KEY) || 'null');
    if (!saved) return;
    scores.home = Math.max(0, Number(saved.home) || 0);
    scores.away = Math.max(0, Number(saved.away) || 0);
    const homeEl = document.getElementById('scoreHome');
    const awayEl = document.getElementById('scoreAway');
    const homeNameEl = document.getElementById('scoreHomeName');
    const awayNameEl = document.getElementById('scoreAwayName');
    if (homeEl) homeEl.textContent = scores.home;
    if (awayEl) awayEl.textContent = scores.away;
    if (homeNameEl && saved.homeName !== undefined) homeNameEl.value = saved.homeName;
    if (awayNameEl && saved.awayName !== undefined) awayNameEl.value = saved.awayName;
  } catch (e) {}
}

function changeScore(team, delta) {
  scores[team] = Math.max(0, (scores[team] || 0) + delta);
  const el = document.getElementById(team === 'home' ? 'scoreHome' : 'scoreAway');
  if (el) el.textContent = scores[team];
  saveScoreboardState();
}

function resetScoreboard() {
  scores.home = 0;
  scores.away = 0;
  const homeEl = document.getElementById('scoreHome');
  const awayEl = document.getElementById('scoreAway');
  if (homeEl) homeEl.textContent = '0';
  if (awayEl) awayEl.textContent = '0';
  saveScoreboardState();
  showToast('점수가 초기화되었습니다.');
}