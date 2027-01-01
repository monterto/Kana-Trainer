"use strict";

function createProgress(data){
  const {SCRIPT_DEFS, ENABLED_SCRIPTS, ALL_KANA_LIST, kanaListForScript, isRowEnabled, DEFAULT_SETTINGS, shuffle, lookAlikesOf} = data;

  /* ============================= STATE ============================= */
  /* LOCAL calendar date, not UTC. toISOString() is always UTC, which made
     the daily new-character budget reset mid-afternoon/evening for anyone
     west of Greenwich (e.g. 4–5pm in US Pacific) instead of at midnight. */
  /* ---------- Streak ----------
     A day counts once any answer is graded that day. The streak runs back
     from today, or from yesterday when today has no answers yet, so it
     isn't shown as broken before the day's first session. */
  function dayStr(d){
    return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
  }
  function markStudiedToday(){
    if(!Array.isArray(state.studyDays)) state.studyDays = [];
    const t = todayStr();
    if(!state.studyDays.includes(t)){
      state.studyDays.push(t);
      if(state.studyDays.length > 400) state.studyDays = state.studyDays.slice(-400);
      return true;
    }
    return false;
  }
  function streakDays(){
    const days = new Set(state.studyDays || []);
    const d = new Date();
    if(!days.has(dayStr(d))) d.setDate(d.getDate() - 1);
    let n = 0;
    while(days.has(dayStr(d))){ n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  /* The last 7 days, ending today on the right. Back-to-back study days are
     joined by a line so a streak reads as one chain. */
  function weekDotsHtml(){
    const days = new Set(state.studyDays || []);
    const today = new Date();
    const letters = ['S','M','T','W','T','F','S'];
    let prevDone = false;
    return Array.from({ length:7 }, (_, i)=>{
      const d = new Date(today); d.setDate(today.getDate() - (6 - i));
      const done = days.has(dayStr(d));
      const cls = [done ? 'done' : '', done && prevDone ? 'link' : '', i === 6 ? 'today' : ''].join(' ');
      prevDone = done;
      return `<span class="week-day ${cls}"><span class="dot"></span>${letters[d.getDay()]}</span>`;
    }).join('');
  }

  function todayStr(){
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth()+1).padStart(2,'0') + '-' + String(d.getDate()).padStart(2,'0');
  }

  /* Object.assign({}, DEFAULT_SETTINGS) is only a SHALLOW copy — the nested
     per-script objects (newPerDay, reviewCap, kanaInputMode) would still be
     the exact same object references as DEFAULT_SETTINGS itself, so any
     later mutation (e.g. changing kanji's daily budget in Settings) would
     silently corrupt the actual defaults for every future reset. */
  function cloneDefaultSettings(){
    return Object.assign({}, DEFAULT_SETTINGS, {
      mixedScripts: DEFAULT_SETTINGS.mixedScripts.slice(),
      newPerDay: Object.assign({}, DEFAULT_SETTINGS.newPerDay),
      pace: Object.assign({}, DEFAULT_SETTINGS.pace),
      reviewCap: Object.assign({}, DEFAULT_SETTINGS.reviewCap),
      kanaInputMode: Object.assign({}, DEFAULT_SETTINGS.kanaInputMode)
    });
  }

  const RECALL_WINDOW = 30;
  function freshState(){
    return {
      settings: cloneDefaultSettings(),
      cards: {},               // key: "kana|direction" -> card record (each tagged with .script)
      newIntroducedToday: { hiragana:0, katakana:0, kanji:0 },
      lastActiveDate: todayStr(),
      totals: { reviews:0, correct:0 },
      recall: [], // most recent scheduled first attempts, across scripts
      rowOverrides: { hiragana:{}, katakana:{}, kanji:{} },  // per script: rowId -> 'unlock' | 'lock'
      seenWelcome: false,      // first-run guide on the Study tab dismissed
      studyDays: [],           // local dates (YYYY-MM-DD) with at least one graded answer, for the streak
      stickers: { earned:{}, seen:{}, credits:0, sessions:0 },  // earned: stickerId -> timestamp; seen: opened since earned (no "new" dot)
      tipHiddenOn: '',         // unused since v1.63 (✕ now turns Kana-chan off: settings.showKana)
      recent: { hiragana:[], katakana:[], kanji:[] },   // per script: the last RECENT_N first tries (true/false), for readiness()
      lastExport: 0,           // ms of the last Export
      exportAskedAt: 0,        // ms the Home export reminder was last put off
      lastStudied: {},         // per script: ms of the last graded answer, for readiness()
      createdAt: Date.now()
    };
  }



  /* One shared migration path for both the autosave-load and file-import
     routes, so old saved progress (from before katakana existed) upgrades
     consistently instead of each load path handling it slightly differently
     — that kind of divergence is exactly what caused bugs before. */
  function migrateState(raw){
    if(!raw || typeof raw !== 'object') return freshState();

    const origSettings = raw.settings || {};
    raw.settings = Object.assign({}, DEFAULT_SETTINGS, origSettings);
    // Older saves could select Mixed as the Home screen itself.
    if(!ENABLED_SCRIPTS.includes(raw.settings.studyScript)) raw.settings.studyScript = DEFAULT_SETTINGS.studyScript;
    const selected = ENABLED_SCRIPTS.filter(id=>Array.isArray(origSettings.mixedScripts) && origSettings.mixedScripts.includes(id));
    raw.settings.mixedScripts = selected.length ? selected : DEFAULT_SETTINGS.mixedScripts.slice();

    /* newPerDay, reviewCap, kanaInputMode all moved from a single shared
       value to a per-script object (so e.g. kanji can default to a slower
       pace / grid-select without dragging hiragana/katakana along with it).
       Old saves have a bare number/string here — apply that old value to
       hiragana+katakana (preserving prior behavior exactly) and let the
       newly-introduced kanji entry take the fresh default, since kanji
       didn't exist when that value was set. */
    function migratePerScript(oldVal, defaults, kind){
      if(typeof oldVal === kind){
        return { hiragana: oldVal, katakana: oldVal, kanji: defaults.kanji };
      }
      if(!oldVal || typeof oldVal !== 'object'){
        return Object.assign({}, defaults);
      }
      return Object.assign({}, defaults, oldVal);
    }
    raw.settings.newPerDay = migratePerScript(origSettings.newPerDay, DEFAULT_SETTINGS.newPerDay, 'number');
    raw.settings.reviewCap = migratePerScript(origSettings.reviewCap, DEFAULT_SETTINGS.reviewCap, 'number');
    raw.settings.kanaInputMode = migratePerScript(origSettings.kanaInputMode, DEFAULT_SETTINGS.kanaInputMode, 'string');
    /* v1.70: a Pace per script replaces "New per day". A value left at the
       old default (5/5/3) becomes Standard; one the person chose maps to the
       nearest pace. */
    if(!origSettings.pace || typeof origSettings.pace !== 'object'){
      raw.settings.pace = {};
      ['hiragana','katakana','kanji'].forEach(id=>{
        const v = raw.settings.newPerDay[id], k = id === 'kanji';
        raw.settings.pace[id] = v === DEFAULT_SETTINGS.newPerDay[id] ? 'standard'
          : v <= (k ? 1 : 2) ? 'gentle' : v <= (k ? 2 : 4) ? 'standard' : 'fast';
      });
    } else raw.settings.pace = Object.assign({}, DEFAULT_SETTINGS.pace, origSettings.pace);


    // Earlier defaults are also valid user choices. Preserve explicit per-script limits.

    if(!raw.rowOverrides){
      raw.rowOverrides = { hiragana:{}, katakana:{}, kanji:{} };
    } else if(!('hiragana' in raw.rowOverrides) && !('katakana' in raw.rowOverrides)){
      /* Old flat shape from before multi-script support: {rowId:'lock'/'unlock'},
         implicitly all-hiragana since that was the only script that existed. */
      raw.rowOverrides = { hiragana: raw.rowOverrides, katakana:{}, kanji:{} };
    } else {
      if(!raw.rowOverrides.hiragana) raw.rowOverrides.hiragana = {};
      if(!raw.rowOverrides.katakana) raw.rowOverrides.katakana = {};
      if(!raw.rowOverrides.kanji) raw.rowOverrides.kanji = {};
    }

    if(Array.isArray(raw.forcedRows)){
      /* Even older deprecated shape, predating the lock/unlock toggle itself. */
      raw.forcedRows.forEach(id => { if(!(id in raw.rowOverrides.hiragana)) raw.rowOverrides.hiragana[id] = 'unlock'; });
      delete raw.forcedRows;
    }

    if(!Array.isArray(raw.studyDays)) raw.studyDays = [];
    if(!raw.stickers || typeof raw.stickers !== 'object') raw.stickers = {};
    if(!raw.stickers.earned || typeof raw.stickers.earned !== 'object') raw.stickers.earned = {};
    /* v1.46 renamed sticker ids to codes (A001…, G001…) that match the art files. */
    const LEGACY_ACH = ['gen-first-steps','gen-streak-3','gen-streak-7','gen-streak-30','gen-perfect','gen-comeback','gen-reviews-100','gen-reviews-1000','hira-first-row','hira-10','hira-25','hira-all','hira-youon','kata-first-row','kata-10','kata-25','kata-all','kata-youon','kanji-first','kanji-10','kanji-25','kanji-all','kanji-travel'];
    for(const id of Object.keys(raw.stickers.earned)){
      const ai = LEGACY_ACH.indexOf(id), gm = /^gacha-(\d+)$/.exec(id);
      const to = ai >= 0 ? 'A' + String(ai+1).padStart(3,'0') : gm ? 'G' + gm[1].padStart(3,'0') : null;
      if(to){ if(!raw.stickers.earned[to]) raw.stickers.earned[to] = raw.stickers.earned[id]; delete raw.stickers.earned[id]; }
    }
    if(typeof raw.stickers.credits !== 'number') raw.stickers.credits = 0;
    if(typeof raw.stickers.sessions !== 'number') raw.stickers.sessions = 0;
    /* v1.48 added "seen" for the new-sticker dot; stickers earned before then count as seen. */
    if(!raw.stickers.seen || typeof raw.stickers.seen !== 'object'){ raw.stickers.seen = {}; Object.keys(raw.stickers.earned).forEach(id=> raw.stickers.seen[id] = 1); }
    if(typeof raw.newIntroducedToday === 'number'){
      raw.newIntroducedToday = { hiragana: raw.newIntroducedToday, katakana: 0, kanji: 0 };
    } else if(!raw.newIntroducedToday){
      raw.newIntroducedToday = { hiragana:0, katakana:0, kanji:0 };
    } else {
      if(typeof raw.newIntroducedToday.hiragana !== 'number') raw.newIntroducedToday.hiragana = 0;
      if(typeof raw.newIntroducedToday.katakana !== 'number') raw.newIntroducedToday.katakana = 0;
      if(typeof raw.newIntroducedToday.kanji !== 'number') raw.newIntroducedToday.kanji = 0;
    }

    if(!raw.cards) raw.cards = {};
    Object.values(raw.cards).forEach(c=>{
      if(!c.script) c.script = 'hiragana'; // every card predating katakana was hiragana
      if(!Number.isFinite(c.learnProgress)) c.learnProgress = 0;
      if(!Number.isFinite(c.heldDays) || c.heldDays < 0) c.heldDays = 0;
      if(!Number.isFinite(c.lastRecallDate)) c.lastRecallDate = null;
    });
    raw.recall = Array.isArray(raw.recall) ? raw.recall.filter(r=>r &&
      ['reading','drawing','choice','meaning'].includes(r.mode) && typeof r.correct === 'boolean'
    ).slice(-RECALL_WINDOW) : [];

    if(!raw.totals) raw.totals = { reviews:0, correct:0 };
    if(!raw.lastActiveDate) raw.lastActiveDate = todayStr();
    if(!raw.createdAt) raw.createdAt = Date.now();
    /* Saves from before the first-run guide existed: anyone who has already
       studied doesn't need it. */
    if(typeof raw.seenWelcome !== 'boolean') raw.seenWelcome = raw.totals.reviews > 0;
    if(typeof raw.tipHiddenOn !== 'string') raw.tipHiddenOn = '';
    if(!raw.recent || typeof raw.recent !== 'object') raw.recent = {};
    ['hiragana','katakana','kanji'].forEach(id=>{ if(!Array.isArray(raw.recent[id])) raw.recent[id] = []; });
    if(!Number.isFinite(raw.lastExport)) raw.lastExport = 0;
    if(!Number.isFinite(raw.exportAskedAt)) raw.exportAskedAt = 0;
    if(!raw.lastStudied || typeof raw.lastStudied !== 'object') raw.lastStudied = {};

    return raw;
  }

  /* ---------- Autosave (localStorage) ---------- */
  const STORAGE_KEY = 'kanaTrainerState';

  const BACKUP_KEY = STORAGE_KEY + ':backup';
  let lastSave = null;
  let unreadableSave = false;
  function saveWarning(message){
    const box = document.getElementById('saveWarning');
    box.hidden = false;
    document.getElementById('saveReason').textContent = message;
    document.getElementById('saveExport').onclick = exportProgress;
    document.getElementById('saveReload').onclick = ()=> location.reload();
  }
  function parseBackup(text){
    try{
      const b = JSON.parse(text);
      if(b && b.data && b.data.cards && b.data.settings && Number.isFinite(b.time)) return b;
    }catch(e){}
    return null;
  }
  function readBackup(){
    try{ return parseBackup(localStorage.getItem(BACKUP_KEY)); }
    catch(e){ return null; }
  }
  // Compare the stored text on every save so a changed or removed backup
  // is noticed. Keep only its timestamp alongside it, never mutable data.
  let backupText, backupTime;
  function hasTodaysBackup(){
    const text = localStorage.getItem(BACKUP_KEY);
    if(text !== backupText){
      backupTime = parseBackup(text)?.time;
      backupText = text;
    }
    return backupTime !== undefined && dayStr(new Date(backupTime)) === todayStr();
  }
  function persistState(){ return save(state, false); }
  function save(candidate, replacing){
    try{
      if(unreadableSave && !replacing){
        saveWarning('Save unreadable. Restore a backup in Settings.');
        return false;
      }
      if(localStorage.getItem(STORAGE_KEY) !== lastSave){
        saveWarning('Progress changed in another tab. Reload before continuing.');
        return false;
      }
      const next = JSON.stringify(candidate);
      if(next === lastSave) return true;
      let backupFailed = false;
      if(lastSave && !unreadableSave){
        try{
          if(replacing || !hasTodaysBackup()){
            const prior = JSON.parse(lastSave);
            if(replacing || prior.totals?.reviews > 0){
              localStorage.setItem(BACKUP_KEY, JSON.stringify({time:Date.now(), data:prior}));
            }
          }
        }catch(e){
          if(replacing){
            saveWarning('Backup failed. Progress unchanged.');
            return false;
          }
          backupFailed = true;
        }
      }
      if(localStorage.getItem(STORAGE_KEY) !== lastSave){
        saveWarning('Progress changed in another tab. Reload before continuing.');
        return false;
      }
      localStorage.setItem(STORAGE_KEY, next);
      lastSave = next;
      unreadableSave = false;
      if(backupFailed) saveWarning('Progress saved. Backup failed.');
      else document.getElementById('saveWarning').hidden = true;
      return true;
    }catch(e){
      saveWarning('Progress not saved. Export before closing.');
      return false;
    }
  }
  function loadPersistedState(){
    try{
      lastSave = localStorage.getItem(STORAGE_KEY);
      if(lastSave === null) return null;
      const parsed = JSON.parse(lastSave);
      if(parsed && parsed.cards && parsed.settings) return migrateState(parsed);
    }catch(e){}
    unreadableSave = true;
    saveWarning('Save unavailable. Check Settings for a backup.');
    return null;
  }
  window.addEventListener('storage', e=>{
    if(e.key !== STORAGE_KEY && e.key !== null) return;
    if(localStorage.getItem(STORAGE_KEY) !== lastSave)
      saveWarning('Progress changed in another tab. Reload before continuing.');
  });

  function cardKey(kana, direction){ return kana + '|' + direction; }

  function ensureCard(item, direction){
    const key = cardKey(item.kana, direction);
    if(!state.cards[key]){
      state.cards[key] = {
        kana:item.kana, romaji:item.romaji, meaning:item.meaning, script:item.script, rowId:item.rowId, rowIndex:item.rowIndex,
        direction,
        phase:'new',        // new -> learning -> review (or relearning)
        interval:0,          // days, once in review
        ease:2.5,
        reps:0,
        lapses:0,
        learnProgress:0, heldDays:0, lastRecallDate:null,
        dueDate:null,        // for review-phase cards, ms epoch
        reviewsCount:0,
        correctCount:0,
        lastLatency:null
      };
    } else if(state.cards[key].rowId !== item.rowId){
      /* The row was split or moved (youon became two rows in v1.62). */
      state.cards[key].rowId = item.rowId; state.cards[key].rowIndex = item.rowIndex;
    }
    /* Meanings gain accepted alternatives over time (v1.73). */
    if(item.meaning && state.cards[key].meaning !== item.meaning) state.cards[key].meaning = item.meaning;
    return state.cards[key];
  }

  /* Reset each script's daily new-card counter if the date has rolled over */
  function rolloverDay(target = state){
    const t = todayStr();
    if(target.lastActiveDate !== t){
      target.lastActiveDate = t;
      ENABLED_SCRIPTS.forEach(s=> target.newIntroducedToday[s] = 0);
    }
  }

  /* Which rows are unlocked in a given script: a row unlocks once every card
     (both directions, respecting current direction mode) in all previously-
     unlocked rows of THAT SCRIPT has graduated into 'review' at least once.
     Purely mastery-based, unaffected by manual overrides, so progress-based
     unlocking keeps working even if a row is toggled off for a while. */
  function naturallyUnlockedRowIds(scriptId){
    const def = SCRIPT_DEFS[scriptId];
    const activeRows = def.rows.filter(isRowEnabled);
    const directions = directionsForMode(scriptId);
    const natural = new Set();
    let sequentialOpen = true;
    for(let i=0;i<activeRows.length;i++){
      const row = activeRows[i];
      if(row.branch){ natural.add(row.id); continue; }   // open from the start; never holds up the rows after it
      /* A row already started stays open, so its cards keep coming up: the
         youon row split in v1.62, and rows opened under the faster rule
         before v1.70. */
      if(!sequentialOpen){
        const started = row.items.some(([kana])=> directions.some(dir=>{ const c = state.cards[cardKey(kana, dir)]; return c && c.phase !== 'new'; }));
        if(started) natural.add(row.id);
        continue;
      }
      natural.add(row.id);
      if(rowStillToPass(row) > 0) sequentialOpen = false;
    }
    return natural;
  }

  /* The next row opens once all but one character here has passed its first
     next-day review, so a single stubborn one can't hold everything up
     (v1.101; v1.70 waited for every one). Returns how many are still needed. */
  const ROW_STRAGGLERS = 1;
  function rowStillToPass(row){
    const gate = gateDirection();
    const waiting = row.items.filter(([kana])=> !passedNextDay(state.cards[cardKey(kana, gate)])).length;
    return Math.max(0, waiting - ROW_STRAGGLERS);
  }

  function unlockedRowIndexes(scriptId){
    const def = SCRIPT_DEFS[scriptId];
    const activeRows = def.rows.filter(isRowEnabled);
    const natural = naturallyUnlockedRowIds(scriptId);
    const overrides = (state.rowOverrides && state.rowOverrides[scriptId]) || {};

    const unlocked = new Set();
    activeRows.forEach(row=>{
      const override = overrides[row.id];
      if(override === 'unlock') unlocked.add(row.id);
      else if(override === 'lock') { /* stays out */ }
      else if(natural.has(row.id)) unlocked.add(row.id);
    });
    return unlocked;
  }

  /* The card directions studied. With a script, kanji also get a 'meaning'
     card (see the kanji meaning section), whatever the direction setting:
     knowing a kanji's sound is not knowing what it means. Without a script
     (gateDirection, drawing) only the reading/writing directions count. */
  function directionsForMode(scriptId){
    const d = state.settings.directionMode === 'recognition' ? ['recognition']
      : state.settings.directionMode === 'production' ? ['production']
      : ['recognition','production'];
    return scriptId === 'kanji' ? d.concat('meaning') : d;
  }

  function activeKanaList(scriptId){
    const unlocked = unlockedRowIndexes(scriptId);
    return kanaListForScript(scriptId).filter(k => isRowEnabled(k) && unlocked.has(k.rowId));
  }

  /* じ/ぢ (and katakana ジ/ヂ) share an identical Hepburn reading — genuinely
     ambiguous when only the romaji is shown, since they're just two spellings
     of the same sound. Kanji reading collisions are a different situation
     entirely: 五/午/語 all read "go" but are completely unrelated characters
     (five / noon / language) that just happen to sound alike — treating them
     as interchangeable would mark genuinely wrong answers as correct, so
     this only ever applies to kana scripts. */
  function homophonesOf(kana){
    const item = ALL_KANA_LIST.find(k=>k.kana===kana);
    if(!item || item.script === 'kanji') return [];
    return ALL_KANA_LIST.filter(k=>k.script===item.script && k.romaji===item.romaji && k.kana!==kana).map(k=>k.kana);
  }

  /* Tap-grid decoys always come from the tested character's own script,
     regardless of whether the session itself is single-script or mixed —
     offering katakana decoys for a hiragana question would add a confusing
     axis of difficulty nobody asked for. */
  const GRID_MAX = 12;
  function gridPool(card, previewItems){
    const pool = gridCandidates(card, previewItems);
    if(pool.length <= GRID_MAX) return pool;
    /* Keep the grid on one phone screen: the answer, its look-alikes, a few
       from its row, then any others. */
    const answer = pool.find(i=> i.kana === card.kana);
    const rest = pool.filter(i=> i !== answer); shuffle(rest);
    const twins = lookAlikesOf(card.kana);
    const row = rest.filter(i=> i.rowId === card.rowId && !twins.includes(i.kana)).slice(0, 4);
    const rank = i=> twins.includes(i.kana) ? 0 : row.includes(i) ? 1 : 2;
    rest.sort((a, b)=> rank(a) - rank(b));
    return (answer ? [answer] : []).concat(rest).slice(0, GRID_MAX);
  }
  function gridCandidates(card, previewItems){
    const scriptId = card.script;
    if(state.settings.gridScope === 'all'){
      return kanaListForScript(scriptId).filter(isRowEnabled);
    }
    const pool = activeKanaList(scriptId);
    /* A preview row is still locked, so its characters aren't in the
       unlocked pool: add them, or the right answer wouldn't be on the grid. */
    if(previewItems){
      previewItems.forEach(it=>{ if(!pool.some(p=>p.kana===it.kana)) pool.push(it); });
      return pool;
    }
    /* Kanji: the wrong choices are kanji already met (v1.73), so an unseen
       one can't be ruled out just for being unfamiliar. At least 6 tiles. */
    if(scriptId === 'kanji'){
      const met = i=> i.kana === card.kana || ['production','recognition','meaning'].some(d=>{ const c = state.cards[cardKey(i.kana, d)]; return c && c.phase !== 'new'; });
      const seen = pool.filter(met);
      if(seen.length >= 6) return seen;
      /* Filler: same row first, then the same length (no 立入禁止 beside 五). */
      const rest = kanaListForScript('kanji').filter(i=> isRowEnabled(i) && !met(i)); shuffle(rest);
      const fit = i=> (i.rowId === card.rowId ? 0 : 2) + ([...i.kana].length === [...card.kana].length ? 0 : 1);
      rest.sort((a, b)=> fit(a) - fit(b));
      return seen.concat(rest.slice(0, 6 - seen.length));
    }
    return pool;
  }

  /* True when a row is open only because it was unlocked early, i.e. it
     wouldn't be open on progress alone. Only these rows offer Lock. */
  function isEarlyUnlocked(scriptId, rowId){
    return isForceUnlocked(scriptId, rowId) && !naturallyUnlockedRowIds(scriptId).has(rowId);
  }

  function isForceUnlocked(scriptId, rowId){
    return !!(state.rowOverrides && state.rowOverrides[scriptId] && state.rowOverrides[scriptId][rowId] === 'unlock');
  }


  /* The card that has to pass a next-day review before a row opens or
     drawing starts: the reading card (direction 'production'), or the only
     direction studied. */
  function gateDirection(){
    const d = directionsForMode();
    return d.includes('production') ? 'production' : d[0];
  }
  /* Passed a next-day review, now or before a lapse. A miss later on never locks a row again. */
  function passedNextDay(card){ return !!card && (!!card.passed || (card.phase === 'review' && (card.reps || 0) >= 2)); }

  function exportProgress(){
    const blob = new Blob([JSON.stringify(state, null, 2)], {type:'application/json'});
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'kana-trainer-progress-' + todayStr() + '.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    state.lastExport = Date.now();
    persistState();
  }
  /* The automatic backup shares the browser's storage, so clearing site data
     loses both. Once there is progress worth keeping, ask once a month. */
  const EXPORT_EVERY = 30 * 86400000, EXPORT_MIN_REVIEWS = 100;
  function exportReminderDue(){
    return state.totals.reviews >= EXPORT_MIN_REVIEWS &&
      Date.now() - Math.max(state.lastExport, state.exportAskedAt) >= EXPORT_EVERY;
  }
  function snoozeExport(){
    state.exportAskedAt = Date.now();
    persistState();
  }

  // Keep one shared identity so a reset or import reaches every view. Commit only
  // after the backup and storage checks succeed. Removed keys must not survive.
  const state = loadPersistedState() || freshState();
  rolloverDay();
  function replaceSavedState(next){
    rolloverDay(next);
    if(!save(next, true)) return false;
    for(const key of Object.keys(state)){
      if(!Object.hasOwn(next, key)) delete state[key];
    }
    Object.defineProperties(state, Object.getOwnPropertyDescriptors(next));
    return true;
  }

  function updateSettings(changes){
    Object.assign(state.settings, changes);
    persistState();
  }
  function dismissWelcome(){
    if(state.seenWelcome) return;
    state.seenWelcome = true;
    persistState();
  }
  function setRowOverride(scriptId, rowId, mode){
    const rows = state.rowOverrides[scriptId] ??= {};
    if(mode) rows[rowId] = mode;
    else delete rows[rowId];
    persistState();
  }

  return Object.freeze({
    updateSettings, dismissWelcome, setRowOverride,
    state, RECALL_WINDOW, freshState, migrateState, replaceSavedState, readBackup, persistState, exportProgress, exportReminderDue, snoozeExport,
    dayStr, todayStr, markStudiedToday, streakDays, weekDotsHtml, rolloverDay,
    cardKey, ensureCard, naturallyUnlockedRowIds, unlockedRowIndexes, directionsForMode,
    gateDirection, passedNextDay, rowStillToPass, activeKanaList, homophonesOf, gridPool, isEarlyUnlocked, isForceUnlocked
  });
}
