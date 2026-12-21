// ==================== 날씨 · 미세먼지 · 급식 연동 (캐시 적용) ====================
// DEFAULT_LAT, DEFAULT_LON, NEIS_API_KEY는 state-and-firebase.js의 공용 상수를 사용합니다.
let _weatherMealReqId = 0;

const MEAL_CACHE_STORAGE_KEY = 'PEMATE_MEAL_CACHE_V1';
const MEAL_CACHE_TTL_MS = 6 * 60 * 60 * 1000;      // 정상 급식: 6시간
const MEAL_EMPTY_TTL_MS = 60 * 60 * 1000;          // 급식 없음(주말·방학 등): 1시간
const MEAL_CACHE_MAX_ENTRIES = 40;

const WEATHER_TODAY_TTL_MS = 15 * 60 * 1000;       // 오늘 실시간 날씨·미세먼지: 15분
const WEATHER_DAILY_TTL_MS = 60 * 60 * 1000;       // 다른 날짜 예보·관측: 60분
const _weatherCache = new Map();

function readMealCacheStore() {
  try {
    const raw = localStorage.getItem(MEAL_CACHE_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return (parsed && typeof parsed === 'object') ? parsed : {};
  } catch (e) {
    return {};
  }
}

function writeMealCacheStore(store) {
  try {
    const now = Date.now();
    const validEntries = Object.entries(store).filter(([, item]) => {
      if (!item || typeof item !== 'object') return false;
      const ttl = item.hasMeal ? MEAL_CACHE_TTL_MS : MEAL_EMPTY_TTL_MS;
      return (now - (item.savedAt || 0)) < ttl;
    });
    validEntries.sort((a, b) => (b[1].savedAt || 0) - (a[1].savedAt || 0));
    const trimmed = Object.fromEntries(validEntries.slice(0, MEAL_CACHE_MAX_ENTRIES));
    localStorage.setItem(MEAL_CACHE_STORAGE_KEY, JSON.stringify(trimmed));
  } catch (e) {
    console.warn('급식 캐시 저장 실패:', e);
  }
}

function getCachedMeal(cacheKey) {
  const store = readMealCacheStore();
  const entry = store[cacheKey];
  if (!entry || typeof entry !== 'object') return null;
  const ttl = entry.hasMeal ? MEAL_CACHE_TTL_MS : MEAL_EMPTY_TTL_MS;
  if ((Date.now() - (entry.savedAt || 0)) >= ttl) return null;
  return entry;
}

function setCachedMeal(cacheKey, payload) {
  const store = readMealCacheStore();
  store[cacheKey] = {
    ...payload,
    savedAt: Date.now()
  };
  writeMealCacheStore(store);
}

function getDustBadgeInfo(type, val, prefix = '') {
  if (val === null || val === undefined || isNaN(val)) {
    return { label: `${prefix}${type} --`, cls: 'bg-slate-100 text-slate-500' };
  }
  const v = Math.round(val);
  if (type === '미세') {
    if (v <= 30) return { label: `${prefix}미세 좋음 ${v}`, cls: 'bg-sky-100 text-sky-700' };
    if (v <= 80) return { label: `${prefix}미세 보통 ${v}`, cls: 'bg-emerald-100 text-emerald-700' };
    if (v <= 150) return { label: `${prefix}미세 나쁨 ${v}`, cls: 'bg-amber-100 text-amber-800' };
    return { label: `${prefix}미세 매우나쁨 ${v}`, cls: 'bg-rose-100 text-rose-700' };
  }
  if (v <= 15) return { label: `${prefix}초미세 좋음 ${v}`, cls: 'bg-sky-100 text-sky-700' };
  if (v <= 35) return { label: `${prefix}초미세 보통 ${v}`, cls: 'bg-emerald-100 text-emerald-700' };
  if (v <= 75) return { label: `${prefix}초미세 나쁨 ${v}`, cls: 'bg-amber-100 text-amber-800' };
  return { label: `${prefix}초미세 매우나쁨 ${v}`, cls: 'bg-rose-100 text-rose-700' };
}

function getWeatherCodeInfo(code) {
  if (code === 0) return { text: '맑음', icon: 'fa-sun text-amber-500' };
  if ([1, 2].includes(code)) return { text: '구름 조금', icon: 'fa-cloud-sun text-sky-500' };
  if (code === 3) return { text: '흐림', icon: 'fa-cloud text-slate-500' };
  if ([45, 48].includes(code)) return { text: '안개', icon: 'fa-smog text-slate-400' };
  if ([51, 53, 55, 61, 63, 65, 80, 81, 82].includes(code)) return { text: '비', icon: 'fa-cloud-rain text-blue-500' };
  if ([71, 73, 75, 77, 85, 86].includes(code)) return { text: '눈', icon: 'fa-snowflake text-sky-400' };
  if ([95, 96, 99].includes(code)) return { text: '뇌우', icon: 'fa-cloud-bolt text-indigo-600' };
  return { text: '날씨 정보', icon: 'fa-cloud-sun text-sky-500' };
}

function setDustBadge(elId, info) {
  const el = document.getElementById(elId);
  if (!el) return;
  el.textContent = info.label;
  el.className = `px-2 py-0.5 rounded-full text-[10px] sm:text-[11px] font-extrabold whitespace-nowrap ${info.cls}`;
}

function applyWeatherView(data) {
  document.getElementById('weatherTemp').textContent = data.tempText;
  document.getElementById('weatherDesc').textContent = data.descText;
  document.getElementById('weatherIcon').innerHTML = data.iconHtml;
  document.getElementById('weatherSub').textContent = data.subText;
  setDustBadge('pm10Badge', data.pm10);
  setDustBadge('pm25Badge', data.pm25);
}

function applyMealView(dateLabel, isToday, mealData) {
  const mealTitleEl = document.getElementById('mealTitle');
  const mealCalEl = document.getElementById('mealCal');
  const mealMenuEl = document.getElementById('mealMenu');
  if (mealData.hasMeal) {
    if (mealTitleEl) mealTitleEl.textContent = `${dateLabel} (${mealData.mealName || '중식'})`;
    if (mealCalEl) mealCalEl.textContent = mealData.calInfo || '';
    if (mealMenuEl) mealMenuEl.textContent = mealData.menuText;
  } else {
    if (mealTitleEl) mealTitleEl.textContent = `${dateLabel} (중식)`;
    if (mealCalEl) mealCalEl.textContent = '';
    if (mealMenuEl) {
      mealMenuEl.textContent = isToday
        ? '오늘은 등록된 급식 정보가 없습니다.'
        : '선택한 날짜에 등록된 급식 정보가 없습니다.';
    }
  }
}

async function loadTodayWeatherAndMeal(targetDateOverride = null, forceRefresh = false) {
  const reqId = ++_weatherMealReqId;
  const lat = Number(appState.settings?.lat) || DEFAULT_LAT;
  const lon = Number(appState.settings?.lon) || DEFAULT_LON;
  const schoolLabel = appState.settings?.schoolName || '기본 위치';

  const selectedDateStr = targetDateOverride || document.getElementById('todayDateInput')?.value || getTodayISO();
  const todayStr = getTodayISO();
  const targetDate = parseLocalDate(selectedDateStr);
  const todayDate = parseLocalDate(todayStr);
  const diffDays = Math.round((targetDate - todayDate) / 86400000);
  const isToday = selectedDateStr === todayStr;

  const dateLabel = isToday ? '오늘의 급식' : `${targetDate.getMonth() + 1}/${targetDate.getDate()} 급식`;

  // ---- 날씨 & 미세먼지 (메모리 캐시 우선) ----
  const weatherCacheKey = `${isToday ? 'today' : 'daily'}_${lat.toFixed(3)}_${lon.toFixed(3)}_${selectedDateStr}`;
  const weatherTtl = isToday ? WEATHER_TODAY_TTL_MS : WEATHER_DAILY_TTL_MS;
  const cachedWeather = !forceRefresh ? _weatherCache.get(weatherCacheKey) : null;

  if (cachedWeather && (Date.now() - cachedWeather.savedAt) < weatherTtl) {
    applyWeatherView({ ...cachedWeather.view, subText: cachedWeather.view.subText.replace(/^.*? · /, `${schoolLabel} · `) });
  } else {
    try {
      if (isToday) {
        const wUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,weather_code,precipitation_probability&timezone=Asia%2FSeoul`;
        const aUrl = `https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=pm10,pm2_5&timezone=Asia%2FSeoul`;
        const [wRes, aRes] = await Promise.all([fetch(wUrl), fetch(aUrl)]);
        if (reqId !== _weatherMealReqId) return;
        const wData = await wRes.json();
        const aData = await aRes.json();

        const temp = Math.round(wData.current?.temperature_2m ?? 0);
        const wInfo = getWeatherCodeInfo(wData.current?.weather_code);
        const rainProb = wData.current?.precipitation_probability ?? 0;

        const view = {
          tempText: `${temp}°`,
          descText: wInfo.text,
          iconHtml: `<i class="fa-solid ${wInfo.icon}"></i>`,
          subText: `${schoolLabel} · 현재 강수확률 ${rainProb}%`,
          pm10: getDustBadgeInfo('미세', aData.current?.pm10),
          pm25: getDustBadgeInfo('초미세', aData.current?.pm2_5)
        };
        _weatherCache.set(weatherCacheKey, { view, savedAt: Date.now() });
        applyWeatherView(view);
      } else if (diffDays >= -7 && diffDays <= 15) {
        const wUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&past_days=7&forecast_days=16&timezone=Asia%2FSeoul`;
        const wRes = await fetch(wUrl);
        if (reqId !== _weatherMealReqId) return;
        const wData = await wRes.json();
        const times = wData.daily?.time || [];
        const idx = times.indexOf(selectedDateStr);

        let view;
        if (idx === -1) {
          view = {
            tempText: '--°',
            descText: '예보 없음',
            iconHtml: '<i class="fa-solid fa-cloud-sun text-sky-500"></i>',
            subText: `${schoolLabel} · 해당 날짜 자료 없음`,
            pm10: { label: '미세 예보없음', cls: 'bg-slate-100 text-slate-500' },
            pm25: { label: '초미세 예보없음', cls: 'bg-slate-100 text-slate-500' }
          };
        } else {
          const wInfo = getWeatherCodeInfo(wData.daily.weather_code?.[idx]);
          const tMin = Math.round(wData.daily.temperature_2m_min?.[idx] ?? 0);
          const tMax = Math.round(wData.daily.temperature_2m_max?.[idx] ?? 0);
          const rainProb = wData.daily.precipitation_probability_max?.[idx];
          const tag = diffDays < 0 ? '관측' : '예보';

          view = {
            tempText: `${tMin}°/${tMax}°`,
            descText: `${wInfo.text} (${tag})`,
            iconHtml: `<i class="fa-solid ${wInfo.icon}"></i>`,
            subText: `${schoolLabel} · ${targetDate.getMonth() + 1}/${targetDate.getDate()} ${rainProb !== null && rainProb !== undefined ? `최대강수 ${rainProb}%` : tag}`,
            pm10: { label: '미세 예보없음', cls: 'bg-slate-100 text-slate-500' },
            pm25: { label: '초미세 예보없음', cls: 'bg-slate-100 text-slate-500' }
          };
        }
        _weatherCache.set(weatherCacheKey, { view, savedAt: Date.now() });
        applyWeatherView(view);
      } else {
        applyWeatherView({
          tempText: '--°',
          descText: '예보 범위 외',
          iconHtml: '<i class="fa-solid fa-calendar-xmark text-slate-400"></i>',
          subText: `${schoolLabel} · 최근 7일~향후 15일만 제공`,
          pm10: { label: '미세 --', cls: 'bg-slate-100 text-slate-500' },
          pm25: { label: '초미세 --', cls: 'bg-slate-100 text-slate-500' }
        });
      }
    } catch (e) {
      if (reqId !== _weatherMealReqId) return;
      document.getElementById('weatherDesc').textContent = '날씨 로드 실패';
      setDustBadge('pm10Badge', { label: '미세 --', cls: 'bg-slate-100 text-slate-500' });
      setDustBadge('pm25Badge', { label: '초미세 --', cls: 'bg-slate-100 text-slate-500' });
    }
  }

  // ---- 급식 (NEIS API · localStorage 캐시 우선) ----
  const mealTitleEl = document.getElementById('mealTitle');
  const mealCalEl = document.getElementById('mealCal');
  const mealMenuEl = document.getElementById('mealMenu');
  const atptCode = appState.settings?.atptCode || '';
  const schulCode = appState.settings?.schulCode || '';

  if (!schulCode || !atptCode) {
    if (mealTitleEl) mealTitleEl.textContent = `${dateLabel} (중식)`;
    if (mealCalEl) mealCalEl.textContent = '';
    if (mealMenuEl) mealMenuEl.textContent = '학교 설정에서 NEIS 학교를 검색·선택하면 급식이 표시됩니다.';
    return;
  }

  const ymd = selectedDateStr.replace(/-/g, '');
  const mealCacheKey = `${atptCode}_${schulCode}_${ymd}`;
  const cachedMeal = !forceRefresh ? getCachedMeal(mealCacheKey) : null;

  if (cachedMeal) {
    applyMealView(dateLabel, isToday, cachedMeal);
    return;
  }

  if (mealTitleEl) mealTitleEl.textContent = `${dateLabel} (중식)`;
  if (mealCalEl) mealCalEl.textContent = '';
  if (mealMenuEl) mealMenuEl.textContent = '급식 정보를 불러오는 중...';

  try {
    const keyParam = NEIS_API_KEY ? `&KEY=${encodeURIComponent(NEIS_API_KEY)}` : '';
    const mUrl = `https://open.neis.go.kr/hub/mealServiceDietInfo?Type=json${keyParam}&ATPT_OFCDC_SC_CODE=${encodeURIComponent(atptCode)}&SD_SCHUL_CODE=${encodeURIComponent(schulCode)}&MLSV_YMD=${ymd}`;

    const mRes = await fetch(mUrl);
    if (reqId !== _weatherMealReqId) return;
    const mData = await mRes.json();
    const row = mData?.mealServiceDietInfo?.[1]?.row?.[0];

    let mealPayload;
    if (!row || !row.DDISH_NM) {
      mealPayload = { hasMeal: false };
    } else {
      const cleanMenu = row.DDISH_NM
        .replace(/<br\s*\/?>/gi, ' · ')
        .replace(/\([^)]*\)/g, '')
        .replace(/\s{2,}/g, ' ')
        .trim();
      mealPayload = {
        hasMeal: true,
        mealName: row.MMEAL_SC_NM || '중식',
        calInfo: row.CAL_INFO || '',
        menuText: cleanMenu
      };
    }

    setCachedMeal(mealCacheKey, mealPayload);
    applyMealView(dateLabel, isToday, mealPayload);
  } catch (e) {
    if (reqId !== _weatherMealReqId) return;
    if (mealMenuEl) mealMenuEl.textContent = '급식 정보를 불러오지 못했습니다.';
  }
}