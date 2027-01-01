"use strict";

function createScreens(data, progress, study, stickers, {renderStats, renderSettings, renderReference, answerHintHtml, recallHintHtml}){
  const {SCRIPT_DEFS, SCRIPT_ORDER, ENABLED_SCRIPTS, ALL_KANA_LIST, kanaListForScript, isRowEnabled,
         rowNamed, rowById, shuffle, lookAlikesOf, normalizeRomaji, checkTypedAnswer, matchesOtherTask, meaningTyped,
         kanjiItem, meaningOf, meaningText, kanjiSet, meaningChoices} = data;
  const {state, streakDays, weekDotsHtml, cardKey, rolloverDay, unlockedRowIndexes,
         directionsForMode, gateDirection, homophonesOf, gridPool, isEarlyUnlocked} = progress;
  const {learnedKeySet, unlockedKeySet, milestonesBetween, readiness, resumable, resumeSession,
         startSession, startRowPreview, characterTier, isLeech, leechCount, startLeechDrill,
         startFreeStudy, dueCount, dueParts, nextAvailableAt, nextStudyInfo, fuzzyWhen, introKind} = study;
  const {stickerById, stickerName, isCreator, setCreator, askTiltPermission, stickerArtHtml,
         hydrateStickerTiles, openStickerSheet, gachaFinish, renderStickers} = stickers;

  /* ============================= RENDERING ============================= */
  const $main = document.getElementById('main');
  let route = 'home';

  /* Set when a new app version has taken over (see the service worker code
     at the bottom). The reload is held back until the person leaves the
     study screen, so an update can never wipe out a session in progress. */
  let updateReady = false;
  let swRefreshing = false;
  function applyPendingUpdate(){
    if(!updateReady || swRefreshing || route === 'study') return;
    swRefreshing = true;
    window.location.reload();
  }

  /* One document-level key handler; each screen that wants shortcuts sets
     keyHandler while it is showing. setRoute() clears it, so a handler
     from an old screen can never fire on a new one. */
  let keyHandler = null;
  document.addEventListener('keydown', (e)=>{
    if(!previousSheet.open && keyHandler && !e.ctrlKey && !e.metaKey && !e.altKey) keyHandler(e);
  });

  function scrollCardToTop(){
    const bar = document.querySelector('.session-bar');
    if(bar) window.scrollTo(0, bar.getBoundingClientRect().top + window.scrollY - 8);
  }

  if(window.visualViewport){
    /* The keyboard opening or closing resizes the visible area (and iOS
       scrolls the page on its own); put the card back under the top edge. */
    window.visualViewport.addEventListener('resize', ()=>{
      if(document.body.classList.contains('typing')) scrollCardToTop();
    });
  }

  function notifyUpdate(){ updateReady = true; applyPendingUpdate(); }
  function goBack(){
    if(pageHelpOpen()){ togglePageHelp(false); return; }
    if(route === 'stickers' && stickers.backToHub()) return;
    study.clearSession();
    setRoute('home');
  }
  document.getElementById('backBtn').onclick = goBack;

  const mascotEnabled = ()=>state.settings.showKana !== false;
  function setRoute(r){
    if(r === 'stickers' && !mascotEnabled()) r = 'home';
    cancelHintDelay();
    if(r !== 'study' && r !== 'end') previousMiss = null;
    if(r === 'end') study.endSession();
    if(r === 'stickers' && route !== 'stickers') stickers.resetStickerView();
    if(r === 'progress' && route !== 'progress') lessonPlanStart();      // Lesson plan opens on the script being studied
    route = r;
    const desk = ['home','progress','reference','stats','settings'].includes(r);
    document.body.classList.toggle('desk', desk);
    document.body.classList.toggle('studying', r === 'study' || r === 'end');
    if(r !== 'stickers') document.body.classList.remove('album-open','counter-open');
    keyHandler = null;
    document.body.classList.remove('typing');
    document.querySelectorAll('.menu-panel button[data-route]').forEach(b=>{
      const isActive = b.dataset.route === r || (b.dataset.route==='home' && (r==='study' || r==='end' || r==='progress'));
      b.classList.toggle('active', isActive);
    });
    closeMenu();
    const back = document.getElementById('backBtn');
    if(back) back.hidden = !['stats','reference','settings','stickers','progress'].includes(r);
    homeHelpBtn.hidden = r !== 'home';
    const pageTitle = r === 'reference' ? 'Answer key' : r === 'stats' ? 'Stats' : '';
    document.getElementById('appTitle').textContent = pageTitle || 'Kana Trainer';
    pageHelpBtn.hidden = !pageTitle;
    pageHelpBtn.setAttribute('aria-label', pageTitle ? pageTitle + ' help' : 'Help');
    pageHelpBtn.setAttribute('aria-expanded','false');
    if(r === 'home') disarmBack(); else armBack();
    if(desk || r === 'study' || r === 'end') window.scrollTo(0,0);
    try { sessionStorage.setItem('kanaTrainerRoute', r === 'study' && study.session?.preview ? 'home' : r); } catch(e){}
    render();
    applyPendingUpdate();
  }

  /* ---------- System back ----------
     Android's back gesture pops browser history, which would close the
     installed app. While anything other than the plain home screen is
     showing, one extra history entry sits on top ("armed"). Back pops it,
     and the app handles it instead: close the open sheet or menu, end a
     session (to the summary), or return home. At plain home the entry is
     gone, so back leaves the app as usual. */
  let ignoreNextPop = false;
  function armBack(){
    if(!history.state || history.state.kt !== 'top') history.pushState({ kt:'top' }, '');
  }
  function disarmBack(){
    if(history.state && history.state.kt === 'top' && !ignoreNextPop){ ignoreNextPop = true; history.back(); }
  }
  /* After a sheet or menu closes: back at plain home should leave the app. */
  function maybeDisarm(){
    if(route === 'home' && !openOverlays().length) disarmBack();
  }
  function openOverlays(){
    if(previousSheet.open) return [previousSheet];
    if(mixSheet.open) return [mixSheet];
    if(setSheet.open) return [setSheet];
    return ['gachaSheet','stickerSheet','rowSheet','infoSheet','stInfoSheet','menuPanel','pageHelp']
      .map(id=> document.getElementById(id)).filter(el=> el && !el.hidden);
  }
  function closeTopOverlay(){
    const open = openOverlays();
    if(!open.length) return false;
    const el = open[0];
    if(el.id === 'infoSheet') closeInfo();
    else if(el.id === 'pageHelp') togglePageHelp(false);
    else if(el.id === 'stInfoSheet') closeStInfo();
    else if(el.id === 'stickerSheet') stickers.closeStickerSheet();
    else if(el.id === 'menuPanel') closeMenu();
    else if(el === mixSheet || el === setSheet || el === previousSheet) el.close();
    else if(el.id === 'gachaSheet') gachaFinish();   // back = Skip: straight to the sticker
    else el.hidden = true;
    return true;
  }
  window.addEventListener('popstate', ()=>{
    if(ignoreNextPop){
      ignoreNextPop = false;
      // Something may have opened while the pop was in flight: re-arm for it.
      if(route !== 'home' || openOverlays().length) armBack();
      return;
    }
    if(closeTopOverlay()){ /* sheet or menu closed */ }
    else if(route === 'study') setRoute('end');
    else if(route !== 'home') goBack();
    if(route !== 'home' || openOverlays().length) armBack();
  });

  const menuBtn = document.getElementById('menuBtn');
  const menuPanel = document.getElementById('menuPanel');
  function openMenu(){
    document.querySelector('.menu-panel [data-route="stickers"]').hidden = !mascotEnabled();
    armBack();
    menuPanel.hidden = false;
    menuBtn.setAttribute('aria-expanded','true');
  }
  function closeMenu(){ menuPanel.hidden = true; menuBtn.setAttribute('aria-expanded','false'); maybeDisarm(); }
  menuBtn.onclick = (e)=>{ e.stopPropagation(); menuPanel.hidden ? openMenu() : closeMenu(); };
  document.querySelectorAll('.menu-panel button[data-route]').forEach(b=>{
    b.onclick = ()=> setRoute(b.dataset.route);
  });
  document.addEventListener('click', (e)=>{
    if(!menuPanel.hidden && !menuPanel.contains(e.target) && e.target !== menuBtn) closeMenu();
  });

  /* Keep the current search, selection and sort while page help is open. */
  const pageHelpBtn = document.getElementById('pageHelpBtn');
  const pageHelpOpen = ()=>document.getElementById('pageHelp')?.hidden === false;
  function togglePageHelp(open){
    const panel = document.getElementById('pageHelp');
    panel.hidden = !open;
    pageHelpBtn.setAttribute('aria-expanded',String(open));
    if(open){
      const close = document.getElementById('pageHelpClose');
      close.onclick = ()=>togglePageHelp(false);
      close.focus({preventScroll:true});
    } else pageHelpBtn.focus({preventScroll:true});
  }
  pageHelpBtn.onclick = ()=>togglePageHelp(!pageHelpOpen());
  document.addEventListener('keydown', e=>{
    if(e.key !== 'Escape' || !pageHelpOpen() || !infoSheet.hidden) return;
    if(!menuPanel.hidden) closeMenu();
    else togglePageHelp(false);
  });

  /* ---------- Info sheet ---------- */
  const infoBtn = document.getElementById('infoBtn');
  const homeHelpBtn = document.getElementById('homeHelpBtn');
  const infoSheet = document.getElementById('infoSheet');
  let infoOpener;
  function openInfo(event){
    infoOpener = event?.currentTarget === homeHelpBtn ? homeHelpBtn : menuBtn;
    document.getElementById('creatorFlag').hidden = !mascotEnabled();
    infoSheet.hidden = false;
    closeMenu();
    armBack();
    showAppVersion();
    infoSheet.querySelector('.sheet').scrollTop = 0;
    document.getElementById('infoCloseBtn').focus({preventScroll:true});
  }
  /* The version is the service worker's cache name, asked from the worker
     that is serving this page, so it shows what is actually running. */
  function showAppVersion(){
    const el = document.getElementById('appVersion');
    const show = name => { const m = /v[\d.]+$/.exec(name || ''); if(m) el.textContent = m[0]; };
    const sw = navigator.serviceWorker;
    if(sw && sw.controller){
      const ch = new MessageChannel();
      ch.port1.onmessage = e => show(e.data && e.data.version);
      sw.controller.postMessage({ type:'version' }, [ch.port2]);
    }
    if(window.caches && !el.textContent){
      caches.keys().then(keys=>{ if(!el.textContent) show(keys.find(k=>k.startsWith('kana-trainer-'))); }).catch(()=>{});
    }
  }
  function closeInfo(){ infoSheet.hidden = true; infoOpener.focus({preventScroll:true}); maybeDisarm(); }
  /* 7 quick taps on the version line toggle creator mode. */
  (function(){
    const row = document.getElementById('appVerRow');
    const flag = document.getElementById('creatorFlag');
    const showFlag = ()=>{ flag.textContent = isCreator() ? ' · Creator mode' : ''; };
    let taps = 0, last = 0;
    row.addEventListener('click', ()=>{
      if(!mascotEnabled()) return;
      const now = Date.now();
      taps = (now - last < 1500) ? taps + 1 : 1;
      last = now;
      if(taps >= 7){
        taps = 0;
        setCreator(!isCreator());
        showFlag();
        if(route === 'stickers') renderStickers();
      }
    });
    showFlag();
  })();
  infoBtn.onclick = openInfo;
  homeHelpBtn.onclick = openInfo;
  document.getElementById('infoCloseBtn').onclick = closeInfo;
  infoSheet.addEventListener('click', e=>{ if(e.target === infoSheet) closeInfo(); });
  /* Shortcut from the info sheet straight to the Answer format setting. */
  document.getElementById('infoAnswerByBtn').onclick = ()=>{
    infoSheet.hidden = true;
    setRoute('settings');
    const f = document.getElementById('answerByField');
    if(f){
      f.scrollIntoView({ block:'center' });
      f.classList.add('flash');
      setTimeout(()=> f.classList.remove('flash'), 1500);
    }
  };
  document.addEventListener('keydown', e=>{ if(e.key === 'Escape' && !infoSheet.hidden) closeInfo(); });

  /* ---------- Sticker Gacha help ---------- */
  const stInfoSheet = document.getElementById('stInfoSheet');
  let stInfoOpener;
  function openStInfo(event){
    if(!mascotEnabled()) return;
    stInfoOpener = event?.currentTarget || document.activeElement;
    closeMenu();
    armBack();
    stInfoSheet.hidden = false;
    stInfoSheet.querySelector('.sheet').scrollTop = 0;
    document.getElementById('stInfoCloseBtn').focus({preventScroll:true});
  }
  function closeStInfo(){
    stInfoSheet.hidden = true;
    const opener = stInfoOpener?.isConnected ? stInfoOpener : document.getElementById('stInfoBtn');
    opener?.focus();
    stInfoOpener = null;
    maybeDisarm();
  }
  document.getElementById('stInfoCloseBtn').onclick = closeStInfo;
  stInfoSheet.addEventListener('click', e=>{ if(e.target === stInfoSheet) closeStInfo(); });
  document.addEventListener('keydown', e=>{ if(e.key === 'Escape' && !stInfoSheet.hidden) closeStInfo(); });

  const previousSheet = document.getElementById('previousSheet');
  document.getElementById('previousClose').onclick = ()=>previousSheet.close();
  previousSheet.addEventListener('click', e=>{
    if(e.target !== previousSheet) return;
    const box = previousSheet.getBoundingClientRect();
    if(e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) previousSheet.close();
  });
  previousSheet.addEventListener('close', ()=>{
    syncHintDelay();
    if(route === 'study') document.getElementById('romajiInput')?.focus({preventScroll:true});
  });

  const mixSheet = document.getElementById('mixSheet');
  const setSheet = document.getElementById('setSheet');
  const mixStart = document.getElementById('mixStart');
  mixSheet.addEventListener('close', maybeDisarm);
  document.getElementById('mixClose').onclick = ()=>mixSheet.close();
  mixSheet.addEventListener('click', e=>{
    if(e.target !== mixSheet) return;
    const box = mixSheet.getBoundingClientRect();
    if(e.clientX < box.left || e.clientX > box.right || e.clientY < box.top || e.clientY > box.bottom) mixSheet.close();
  });

  let homeCountdownTimer = null;
  function render(){
    if(homeCountdownTimer){ clearInterval(homeCountdownTimer); homeCountdownTimer = null; }
    if(route==='home') renderHome();
    else if(route==='study') renderCard();
    else if(route==='progress') renderProgress();
    else if(route==='stats') renderStats();
    else if(route==='settings') renderSettings();
    else if(route==='reference') renderReference();
    else if(route==='end') renderSessionEnd();
    else if(route==='stickers') renderStickers();
  }

  /* ---------- Study tab ---------- */
  function rowProgressHtml(scriptId){
    const def = SCRIPT_DEFS[scriptId];
    const unlocked = unlockedRowIndexes(scriptId);
    const activeRows = def.rows.filter(isRowEnabled);
    const directions = directionsForMode(scriptId);
    const items = kanaListForScript(scriptId);

    /* Only the started rows and the next locked one are shown; the other
       locked rows sit behind "Show all rows". */
    const firstLocked = activeRows.find(r=> !unlocked.has(r.id));
    const overrides = (state.rowOverrides && state.rowOverrides[scriptId]) || {};
    /* A row unlocks on its own once all but one character in each row before
       it has passed its first next-day review (rowStillToPass), so the hint
       counts the characters still needed. */
    let unlockHint = '';
    if(firstLocked && overrides[firstLocked.id] !== 'lock'){
      const before = activeRows.slice(0, activeRows.indexOf(firstLocked)).filter(r=> !r.branch);
      const short = before.reduce((n, row)=> n + progress.rowStillToPass(row), 0);
      if(short > 0) unlockHint = `${short} more to unlock`;
    }
    const lines = activeRows.map(row=>{
      const isUnlocked = unlocked.has(row.id);
      const rowItems = items.filter(k=>k.rowId===row.id);
      const stages = characterStages(rowItems, directions);
      const detailId = 'row-detail-' + scriptId + '-' + row.id;
      const chips = isUnlocked ? rowItems.map(item=>{
        const tier = displayTier(item, directions);
        return `<div class="char-chip ${tier}">
          <div class="cc-k jp">${item.kana}</div>
          <div class="cc-label">${study.TIER_LABEL[tier]}</div>
        </div>`;
      }).join('') : '';

      const early = isUnlocked && isEarlyUnlocked(scriptId, row.id);
      return `<div class="row-block">
        <button class="row-line" ${isUnlocked?`data-row-detail="${detailId}" aria-controls="${detailId}" aria-expanded="false"`:`data-locked-row="${row.id}" data-script="${scriptId}" aria-haspopup="dialog"`}>
          <span class="rk ${rowNamed(row)?'label':'jp'}">${rowTitle(row)}</span>
          ${isUnlocked ? `<span class="pct">${stages.learned} / ${stages.total}</span>
            ${deskIcon('down')}
            ${stageBarHtml(stages)}` : `
            <span class="unlock-hint">${row === firstLocked ? unlockHint : ''}</span>
            ${deskIcon('lock')}`}
        </button>
        ${isUnlocked ? `<div class="row-detail" id="${detailId}" hidden>${chips}${early ? `<button class="reset-one row-lock-btn" type="button" data-lock-row="${row.id}" data-script="${scriptId}">Lock</button>` : ''}</div>` : ''}
      </div>`;
    });
    const shown = [], rest = [];
    activeRows.forEach((row,i)=> (unlocked.has(row.id) || row === firstLocked ? shown : rest).push(lines[i]));
    if(!rest.length) return shown.join('');
    return shown.join('') + `
      <div id="moreRows" class="more-rows" ${showAllRows ? '' : 'hidden'}>${rest.join('')}</div>
      <button class="muted-btn rows-toggle" type="button" data-rows-toggle aria-controls="moreRows" aria-expanded="${showAllRows}">${showAllRows ? 'Hide' : 'Show all rows'}</button>`;
  }
  let showAllRows = false;

  /* ---------- Locked row: Preview / Unlock ----------
     Preview: one practice round of the row built from throwaway card
     objects. Nothing is saved: no card records, totals, daily budget or
     unlock progress change. Unlock: the same early unlock as Settings >
     Advanced (rowOverrides 'unlock'). */
  function rowTitle(row){ return rowNamed(row) ? row.label : row.items.map(i=>i[0]).join(''); }

  function openRowSheet(scriptId, rowId){
    const row = rowById(scriptId, rowId);
    if(!row) return;
    let el = document.getElementById('rowSheet');
    if(!el){
      el = document.createElement('div');
      el.id = 'rowSheet';
      el.className = 'sheet-backdrop';
      document.body.appendChild(el);
      el.addEventListener('click', e=>{ if(e.target === el){ el.hidden = true; maybeDisarm(); } });
    }
    el.innerHTML = `
      <div class="sheet" role="dialog" aria-modal="true" aria-labelledby="rowSheetTitle">
        <h2 id="rowSheetTitle" class="${rowNamed(row)?'':'jp'}">${rowTitle(row)}</h2>
        <div class="row-sheet-actions">
          <button class="desk-primary" id="rowPreviewBtn" type="button">Preview</button>
          <button class="muted-btn" id="rowUnlockBtn" type="button">Unlock</button>
          <button class="muted-btn" id="rowCancelBtn" type="button">Cancel</button>
        </div>
        <p class="help" style="margin:10px 0 0;">Previews don't affect your progress.</p>
      </div>`;
    armBack();
    el.hidden = false;
    document.getElementById('rowPreviewBtn').focus();
    document.getElementById('rowCancelBtn').onclick = ()=>{ el.hidden = true; maybeDisarm(); };
    document.getElementById('rowPreviewBtn').onclick = ()=>{ el.hidden = true; startRowPreview(scriptId, rowId); };
    document.getElementById('rowUnlockBtn').onclick = ()=>{
      el.hidden = true;
      progress.setRowOverride(scriptId, rowId, 'unlock');
      render();   // Home or Progress
    };
  }
  document.addEventListener('keydown', e=>{
    const el = document.getElementById('rowSheet');
    if(e.key === 'Escape' && el && !el.hidden) el.hidden = true;
  });


  function mascotSettingHtml(welcome = false){
    const label = welcome ? 'Show the mascot and sticker collection?' : 'Mascot &amp; stickers';
    return `<div class="mascot-setting" role="group" aria-labelledby="mascotLabel" aria-describedby="mascotHelp">
      <span id="mascotLabel">${label}</span>
      <div class="choice-row">
        <button type="button" data-mascot="on" aria-pressed="${mascotEnabled()}">On</button>
        <button type="button" data-mascot="off" aria-pressed="${!mascotEnabled()}">Off</button>
      </div>
      <p id="mascotHelp">You’ll still earn tokens and stickers when this is off.</p>
    </div>`;
  }
  function wireMascotSetting(redraw){
    document.querySelectorAll('[data-mascot]').forEach(b=> b.onclick = e=>{
      const showKana = b.dataset.mascot === 'on';
      if(showKana === mascotEnabled()) return;
      progress.updateSettings({showKana});
      redraw();
      if(e?.detail === 0) document.querySelector('[data-mascot][aria-pressed="true"]')?.focus({preventScroll:true});
    });
  }

  /* ---------- Kana's daily tip ----------
     One tip a day on Home, said by Kana in a speech bubble. Each tip names a
     pose; her picture for it is mascot/kana-<pose>.png (2:3, feet 40 px up
     from the bottom; see mascot/README.md). Until a pose's picture exists the bubble
     shows alone. Settings controls whether she appears. The
     lines were approved by M. v1.74 rewrote them plainer, each Japanese word
     shown with its reading and meaning. New or changed ones need approval too. */
  const KANA_TIPS = [
    [`Spaced reviews work better than cramming for long-term memory. Short, regular sessions are best.`, 'wave'],
    [`Five minutes every day does more than an hour once a week.`, 'stopwatch'],
    [`Rereading feels productive, but it mostly builds familiarity. Testing yourself builds memory.`, 'book'],
    [`Drawing a character from memory works better than picking it from a list. Recalling it is what makes it stick.`, 'write'],
    [`Writing new characters by hand helps you remember their shapes better than typing.`, 'write'],
    [`Before you reveal the answer, take a few seconds to really try to remember.`, 'stopwatch'],
    [`Guess before you look. Even a wrong guess helps the right answer stick.`, 'thumbs'],
    [`Keep reviewing characters you already know. Practice after you've learned something still strengthens it.`, 'book'],
    [`Feeling rusty after a break is normal. Relearning is faster than learning the first time.`, 'wave'],
    [`Reviewing similar kana together trains you to tell them apart.`, 'playful'],
    [`Say the reading out loud. Words you say are remembered better than words you only read.`, 'wave'],
    [`Linking each kana to a simple picture makes a new shape easier to recall.`, 'write'],
    [`A short review before bed helps. Sleep strengthens what you learned that day.`, 'pillow'],
    [`Kana are written 仮名 (kana, "borrowed characters"). Kanji were once called 真名 (mana, "true characters").`, 'book'],
    [`漢字 (kanji, "Han characters") means Chinese characters. They came to Japan from China.`, 'book'],
    [`Hiragana developed from kanji written in a fast, cursive style, around the 9th century.`, 'write'],
    [`Katakana came from parts of kanji used for their sound: カ (ka) from 加 (ka), イ (i) from 伊 (i), ア (a) from 阿 (a).`, 'book'],
    [`Hiragana was once called 女手 (onnade, "women's hand"), because women writers in the Heian period used it widely.`, 'write'],
    [`ゐ (wi) and ゑ (we) were dropped from standard spelling in 1946. You can still see ヰ (wi) on some whisky labels.`, 'wave'],
    [`々 repeats the kanji before it: 人々 (hitobito, "people"), 時々 (tokidoki, "sometimes").`, 'write'],
    [`Japanese is written without spaces. The switch between kanji and kana helps show where words start and end.`, 'book'],
    [`Small kana printed beside a kanji are called ふりがな (furigana). They show how to read it.`, 'playful'],
    [`Japanese has five vowels, あ い う え お (a, i, u, e, o), and every row of the kana chart follows that order.`, 'playful'],
    [`ふ (fu) is said with the lips close together but not touching, so it sounds between "fu" and "hu".`, 'wave'],
    [`The Japanese r is a quick tap of the tongue, somewhere between an English r, l and d.`, 'thumbs'],
    [`Some kanji were created in Japan, not China, such as 働 (hataraku, "to work") and 峠 (tōge, "mountain pass").`, 'playful'],
    [`The official list of everyday kanji, 常用漢字 (jōyō kanji, "regular-use kanji"), has 2,136 characters.`, 'thumbs'],
    [`"Emoji" is a Japanese word: 絵 (e, "picture") + 文字 (moji, "character"). It isn't related to "emotion".`, 'wave'],
    [`"Karaoke" mixes Japanese and English: カラ (kara, "empty") + オケ (oke, short for "orchestra").`, 'thumbs'],
    [`The 〒 postal mark comes from テ (te), for 逓信 (teishin, "communications"), the old ministry that ran the post.`, 'playful']
  ];
  /* A fixed shuffled order (seeded, so it is the same for everyone and every visit); each tip comes back once a month. */
  const KANA_TIP_ORDER = (()=>{
    const order = KANA_TIPS.map((_, i)=> i);
    let seed = 20261209;
    for(let i = order.length - 1; i > 0; i--){
      seed = seed * 16807 % 2147483647;
      const j = seed % (i + 1);
      [order[i], order[j]] = [order[j], order[i]];
    }
    return order;
  })();
  function kanaTipOfTheDay(){
    const d = new Date();
    const day = Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
    const [text, pose] = KANA_TIPS[KANA_TIP_ORDER[(day + kanaTipStep) % KANA_TIPS.length]];
    return { text, pose };
  }
  /* Which poses have a picture. Remembered between visits (its own key, not
     progress) so Kana is drawn with the first render instead of popping in and
     pushing the page down; checked again each visit in case art was added or
     removed. */
  const KANA_ART_KEY = 'kanaTrainerMascot';
  const kanaArt = (()=>{ try { return JSON.parse(localStorage.getItem(KANA_ART_KEY)) || {}; } catch(e){ return {}; } })();
  const kanaChecked = {};   // poses probed this visit
  function setKanaArt(pose, ok){
    kanaArt[pose] = ok;
    try { localStorage.setItem(KANA_ART_KEY, JSON.stringify(kanaArt)); } catch(e){}
  }
  /* Double-tapping Kana-chan cycles tips for this visit only. */
  let kanaTipStep = 0;
  let kanaHop = false;   // hop on the next draw
  function kanaTipHtml(){
    if(!state.seenWelcome) return '';
    const { pose } = kanaTipOfTheDay();
    const art = mascotEnabled() && kanaArt[pose];
    const hop = kanaHop;
    kanaHop = false;
    return `<div class="kana-tip${art ? ' has-art' : ''}" id="kanaTip" data-pose="${pose}">
        <div class="kana-bubble"><div class="daily-label">Daily message</div><span id="kanaTipText"></span></div>
        ${art ? `<img class="kana-fig${hop ? ' hop' : ''}" id="kanaFig" src="mascot/kana-${pose}.png" alt="" draggable="false">` : ''}
      </div>`;
  }
  function kanaNextTip(){
    kanaTipStep++;
    kanaHop = true;
    renderHome();
  }
  /* Check each pose's picture once a visit (also warms the cache, so a
     double-tap shows the next pose at once). If the current pose's picture
     turns out to exist or not, Home redraws to match. */
  function kanaProbe(pose){
    if(kanaChecked[pose]) return;
    kanaChecked[pose] = true;
    const img = new Image();
    const settle = ok=>{
      const was = kanaArt[pose];
      setKanaArt(pose, ok);
      const box = document.getElementById('kanaTip');
      if(was !== ok && mascotEnabled() && route === 'home' && box && box.dataset.pose === pose) renderHome();
    };
    img.onload = ()=> settle(true);
    img.onerror = ()=> settle(false);
    img.src = `mascot/kana-${pose}.png`;
  }
  /* Fill in the daily message, wire double-tap and check the pictures. */
  function wireKanaTip(){
    if(!state.seenWelcome) return;
    const tip = kanaTipOfTheDay();
    const text = document.getElementById('kanaTipText');
    if(text) text.textContent = tip.text;
    if(!mascotEnabled()) return;
    const fig = document.getElementById('kanaFig');
    if(fig){
      let last = 0;
      fig.addEventListener('pointerup', e=>{
        if(e.timeStamp - last < 350){ last = 0; kanaNextTip(); }
        else last = e.timeStamp;
      });
    }
    kanaProbe(tip.pose);
    new Set(KANA_TIPS.map(t=> t[1])).forEach(kanaProbe);
  }

  /* ---------- Home dashboard ---------- */
  const SCRIPT_NATIVE = { hiragana:'ひらがな', katakana:'カタカナ', kanji:'漢字' };
  /* Every active direction needs a successful due review to count as learned. */
  function displayTier(item, dirs){
    const tier = characterTier(item, dirs);
    // A new direction on an already studied character is still work in progress.
    if(tier === 'new' && dirs.some(dir=>{
      const c = state.cards[cardKey(item.kana, dir)];
      return c && c.phase !== 'new';
    })) return 'learning';
    return tier;
  }
  function scriptStages(scriptId){
    return characterStages(kanaListForScript(scriptId), directionsForMode(scriptId));
  }
  function characterStages(items, dirs){
    let learned = 0, going = 0;
    items.forEach(it=>{
      const t = displayTier(it, dirs);
      if(study.TIER_RANK[t] >= study.TIER_RANK.young) learned++;
      else if(t === 'learning') going++;
    });
    return { learned, going, total: items.length };
  }
  function stageBarHtml(st){
    const remaining = st.total - st.learned - st.going;
    const parts = [['learned',st.learned], ['learning',st.going], ['unstarted',remaining]];
    const segments = parts.filter(([,n])=>n > 0).map(([name,n])=>
      `<i class="stage-${name}" style="flex:${n}"></i>`).join('');
    return `<span class="dash-bar" role="img" aria-label="${st.learned} learned, ${st.going} in progress, ${remaining} not started">${segments}</span>`;
  }
  /* The main-path row being learned now: the first open row with a character
     not yet graduated. Kanji rows by their name, kana rows by their characters. */
  function currentRow(scriptId){
    const dirs = directionsForMode();   // the reading/writing cards: a kanji's meaning card doesn't hold its row back here
    const unlocked = unlockedRowIndexes(scriptId);
    const items = kanaListForScript(scriptId);
    return SCRIPT_DEFS[scriptId].rows.find(r=> !r.branch && unlocked.has(r.id) && items.some(k=> k.rowId === r.id && !dirs.every(d=>{
      const c = state.cards[cardKey(k.kana, d)];
      return c && c.phase === 'review';
    }))) || null;
  }
  /* The next main-path row still locked (for "Practice lesson", a preview). */
  function nextLockedRow(scriptId){
    const unlocked = unlockedRowIndexes(scriptId);
    return SCRIPT_DEFS[scriptId].rows.find(r=> !r.branch && !unlocked.has(r.id)) || null;
  }

  const scriptSigns = {hiragana:'あ', katakana:'ア', kanji:'字'};
  const deskPaths = {
    shuffle:'M3 6h3c5 0 7 12 12 12h3m-3-3 3 3-3 3M3 18h3c1.6 0 3-1.5 4-3m4-6c1.4-2 2.5-3 4-3h3m-3-3 3 3-3 3',
    arrow:'M4 12h16m-7-7 7 7-7 7',
    right:'m9 5 7 7-7 7',
    down:'m6 9 6 6 6-6',
    check:'m5 12 4 4 10-10',
    lock:'M7 10V7a5 5 0 0 1 10 0v3M6 10h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2Zm6 5v2',
    flag:'M5 21V4c5-5 9 4 15-1v10c-6 5-10-4-15 1',
    sticker:'M21 12a9 9 0 1 0-9 9c2 0 9-7 9-9ZM12 21v-5q0-4 4-4h5M7 9h.2M13 8h.2M6.5 13q1 2 3 2',
    fire:'M12 2c1 6-8 7-8 13a8 8 0 0 0 16-1q0-3-3-6 0 3-2 3c1-4-1-7-3-9ZM9 18q0-2 3-4 3 2 3 4a3 3 0 1 1-6 0Z'
  };
  function deskIcon(name){
    return `<svg class="desk-icon" viewBox="0 0 24 24" aria-hidden="true"><path d="${deskPaths[name]}"/></svg>`;
  }

  function openMixedReview(){
    const plan = study.mixedReviewPlan();
    const options = document.getElementById('mixOptions');
    const dueBtn = document.getElementById('mixDue');
    const practiceBtn = document.getElementById('mixPractice');
    const selected = new Set(state.settings.mixedScripts);
    let practice;
    const available = ()=>Array.from(options.querySelectorAll('input:checked'), input=>input.value);
    function refresh(){
      const current = study.mixedReviewPlan(available());
      const n = practice ? current.practiceSize : current.queue.length;
      mixStart.disabled = !n;
      mixStart.textContent = n ? (practice ? 'Start practice' : 'Start review') + ' · ' + n : 'Select a script';
    }
    function chooseMode(extra){
      practice = extra;
      dueBtn.setAttribute('aria-pressed',String(!practice));
      practiceBtn.setAttribute('aria-pressed',String(practice));
      document.getElementById('mixNote').textContent = practice
        ? 'Studied characters only. Review dates stay the same.'
        : 'Review only. No new characters.';
      const counts = practice ? plan.practiceCounts : plan.counts;
      options.innerHTML = ENABLED_SCRIPTS.map(id=>`
        <label class="mix-option">
          <span class="mix-sign jp" aria-hidden="true">${scriptSigns[id]}</span>
          <span>${SCRIPT_DEFS[id].label}<small>${counts[id]} ${practice?'studied':'ready'}</small></span>
          <input type="checkbox" value="${id}" ${counts[id] && selected.has(id)?'checked':''} ${counts[id]?'':'disabled'}>
        </label>`).join('');
      refresh();
    }
    options.onchange = ({target})=>{
      if(target.checked) selected.add(target.value);
      else selected.delete(target.value);
      refresh();
    };
    dueBtn.disabled = !plan.total;
    dueBtn.onclick = ()=>chooseMode(false);
    practiceBtn.onclick = ()=>chooseMode(true);
    chooseMode(!plan.total);
    mixStart.onclick = ()=>{
      const scripts = available();
      if(!scripts.length || (resumable() && !window.confirm('Start over?'))) return;
      progress.updateSettings({mixedScripts:ENABLED_SCRIPTS.filter(id=>selected.has(id))});
      mixSheet.close();
      if(practice) startFreeStudy('mixed','all',false,scripts);
      else startSession(false,'mixed',scripts);
    };
    armBack();
    mixSheet.showModal();
  }

  function selectScript(id, focus){
    if(!ENABLED_SCRIPTS.includes(id) || id === state.settings.studyScript) return;
    progress.updateSettings({studyScript:id});
    renderHome();
    if(focus) $main.querySelector('.desk-tabs [aria-pressed="true"]')?.focus({preventScroll:true});
  }

  function scriptTabs(selected, label = 'Study mode'){
    const tabs = ENABLED_SCRIPTS.map(id=>`
      <button data-study="${id}" aria-pressed="${id===selected}">
        <span aria-hidden="true" class="jp">${scriptSigns[id]}</span>${SCRIPT_DEFS[id].label}
      </button>`).join('');
    return `<div class="desk-tabs" role="group" aria-label="${label}">${tabs}</div>`;
  }

  function deskStreak(){
    return `<div class="desk-streak">
      <strong>${deskIcon('fire')} ${streakDays()}-day streak</strong>
      <div class="week-dots">${weekDotsHtml()}</div>
    </div>`;
  }

  function wireScriptTabs(current, select){
    const area = document.getElementById('lessonOverview');
    area.querySelectorAll('[data-study]').forEach(button=>{
      button.onclick = e=>select(button.dataset.study, e.detail === 0);
    });
    let drag = null;
    area.onpointerdown = e=>{
      if(!e.isPrimary || e.button !== 0 || e.target.closest('[data-study]')) return;
      drag = {x:e.clientX, y:e.clientY, id:e.pointerId};
      // Keep taps on the summary button. A swipe replaces it with the next script.
      (e.target.closest('#dashCard') || area).setPointerCapture(e.pointerId);
    };
    area.onpointercancel = ()=>{ drag = null; };
    area.onpointerup = e=>{
      if(!drag || drag.id !== e.pointerId) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag = null;
      if(Math.abs(dx) < 36 || Math.abs(dx) < Math.abs(dy)*1.4) return;
      const i = ENABLED_SCRIPTS.indexOf(current);
      const n = ENABLED_SCRIPTS.length;
      select(ENABLED_SCRIPTS[(i + (dx < 0 ? 1 : -1) + n) % n]);
    };
  }

  function lessonTiles(id){
    const row = currentRow(id);
    if(!row) return '';
    // Keep a five-character window on longer rows (including combinations).
    const dirs = directionsForMode();
    const items = row.items.map(item=>item[0]);
    const next = items.findIndex(k=>dirs.some(dir=>state.cards[cardKey(k,dir)]?.phase !== 'review'));
    const start = Math.max(0, Math.min(next, items.length - 5));
    const tiles = items.slice(start,start+5).map(k=>`<span class="${k.length>1?'compound':''}">${k}</span>`);
    return `<span class="lesson-tiles jp" aria-label="Now learning">${tiles.join('')}</span>`;
  }

  function renderHome(){
    if(homeCountdownTimer){ clearInterval(homeCountdownTimer); homeCountdownTimer = null; }
    rolloverDay();
    const scriptMode = state.settings.studyScript;
    const parts = dueParts(scriptMode);
    const { reviewAt, lessonAt } = nextStudyInfo(scriptMode);
    const introduced = Object.values(state.cards).some(c=>c.phase!=='new' && c.script===scriptMode);
    const status = (parts.fresh || parts.prompts) && !parts.full ? 'lesson' : parts.reviews ? 'review' : 'done';
    const stages = scriptStages(scriptMode);
    const mixed = study.mixedReviewPlan();
    const pending = resumable() ? state.pendingSession : null;
    let detail = parts.reviews === 1 ? '1 review' : `${parts.reviews} reviews`;
    if(status === 'lesson'){
      detail += parts.freshCharacters ? ` · ${parts.freshCharacters} new`
        : ` · ${parts.prompts} new prompt${parts.prompts===1?'':'s'}`;
    }
    if(status === 'done') detail = 'All caught up';
    let note = '';
    if(status !== 'lesson' && parts.waiting){
      if(lessonAt !== null) note = 'More new characters tomorrow';
      else if(parts.full || parts.reviews) note = 'Reviews first';
      else if(readiness(scriptMode) === 0) note = 'More review needed before the next lesson';
    }
    if(!note && status === 'done'){
      if(lessonAt !== null && (reviewAt === null || reviewAt >= lessonAt)) note = 'Next lesson tomorrow';
      else if(reviewAt !== null) note = `Next review ${fuzzyWhen(reviewAt)}`;
    }
    let actions;
    if(pending){
      const label = sessionTitle(pending);
      actions = `<button class="desk-primary" id="resumeBtn">Resume session ${deskIcon('arrow')}</button>
        <div class="desk-row"><span>${label} · ${pending.finishedKeys.length} of ${pending.uniqueTotal} finished</span>
        <button id="restartBtn" class="desk-link">Start over</button></div>`;
    } else if(status !== 'done'){
      actions = `<button class="desk-primary" id="startBtn">${status === 'lesson' ? 'Start lesson' : 'Start review'} ${deskIcon('arrow')}</button>`;
    } else {
      const preview = nextLockedRow(scriptMode);
      const btns = [
        introduced ? '<button class="muted-btn" id="practiceReviewBtn" type="button">Practice review</button>' : '',
        preview ? '<button class="muted-btn" id="practiceLessonBtn" type="button">Practice lesson</button>' : ''
      ].filter(Boolean);
      actions = btns.length ? `<div class="home-practice">${btns.join('')}</div>`
        : '<button class="desk-primary" disabled>Nothing to study yet</button>';
    }

    /* First-run guide: what a session is, and the one choice that matters
       most on day one (drawing is self-graded and surprises people). */
    const kanaMethod = state.settings.kanaInputMode.hiragana;
    const welcomeHtml = state.seenWelcome ? '' : `
      <div class="welcome">
        <h2>Welcome to Kana Trainer</h2>
        <p class="help" style="margin:0 0 10px;">Start with short daily sessions.</p>
        <p class="help" style="margin:0 0 8px;">Choose how you'd like to practice kana. Drawing is recommended for retention.</p>
        <div class="choice-row">
          <button data-welcome-method="draw" class="${kanaMethod==='draw'?'active':''}">Drawing</button>
          <button data-welcome-method="select" class="${kanaMethod==='select'?'active':''}">Multiple choice</button>
        </div>
        ${mascotSettingHtml(true)}
        <button class="muted-btn" id="welcomeDoneBtn" style="margin-top:12px;">OK</button>
      </div>`;

    $main.innerHTML = `
      ${welcomeHtml}
      ${deskStreak()}
      ${kanaTipHtml()}
      <section class="lesson-desk">
        <div id="lessonOverview">
          ${scriptTabs(scriptMode)}
          <button type="button" id="dashCard" class="desk-plan">
            <span class="desk-row">
              <span class="desk-link">Lesson plan ${deskIcon('right')}</span>
              <span aria-live="polite">${detail}</span>
            </span>
            ${lessonTiles(scriptMode)}
            <span class="dash-learned">${stages.learned} of ${stages.total} learned</span>
            ${stageBarHtml(stages)}
            ${note ? `<span class="dash-note">${note}</span>` : ''}
          </button>
        </div>
        ${actions}
        ${mixed.practiceSize ? `<button class="desk-mixed" id="mixedBtn" aria-haspopup="dialog">
          ${deskIcon('shuffle')} Mixed review <small>${mixed.total ? mixed.total + ' ready' : 'Practice'}</small>${deskIcon('right')}</button>` : ''}
        ${mascotEnabled() ? `<button class="desk-collection" id="collectionBtn">${deskIcon('sticker')} Collection ${stickers.tokenBalanceHtml()}</button>` : ''}
      </section>
      ${progress.exportReminderDue() ? `<div class="export-reminder"><span>Save a copy of your progress?</span>
        <button class="muted-btn" id="exportNowBtn" type="button">Export</button>
        <button class="desk-link" id="exportLaterBtn" type="button">Later</button></div>` : ''}
    `;
    wireScriptTabs(scriptMode, selectScript);
    if(mixed.practiceSize) document.getElementById('mixedBtn').onclick = openMixedReview;
    if(pending){
      document.getElementById('resumeBtn').onclick = resumeSession;
      document.getElementById('restartBtn').onclick = ()=>{
        if(!window.confirm('Start over?')) return;
        study.discardPendingSession();
        renderHome();
      };
    }
    const btn = document.getElementById('startBtn');
    if(btn) btn.onclick = ()=>{
      // Starting a session counts as having read the guide.
      progress.dismissWelcome();
      startSession(false, scriptMode);
    };
    const pr = document.getElementById('practiceReviewBtn');
    if(pr) pr.onclick = ()=> startFreeStudy(scriptMode, 'all');
    const pl = document.getElementById('practiceLessonBtn');
    if(pl) pl.onclick = ()=>{ const r = nextLockedRow(scriptMode); if(r) startRowPreview(scriptMode, r.id); };
    document.getElementById('dashCard').onclick = ()=>setRoute('progress');
    if(mascotEnabled()) document.getElementById('collectionBtn').onclick = ()=> setRoute('stickers');

    if(progress.exportReminderDue()){
      document.getElementById('exportNowBtn').onclick = ()=>{ progress.exportProgress(); renderHome(); };
      document.getElementById('exportLaterBtn').onclick = ()=>{ progress.snoozeExport(); renderHome(); };
    }
    if(!state.seenWelcome) wireMascotSetting(renderHome);
    document.querySelectorAll('[data-welcome-method]').forEach(b=> b.onclick = ()=>{
      const method = b.dataset.welcomeMethod;
      progress.updateSettings({kanaInputMode:{...state.settings.kanaInputMode, hiragana:method, katakana:method}});
      renderHome();
    });
    const welcomeDone = document.getElementById('welcomeDoneBtn');
    if(welcomeDone) welcomeDone.onclick = ()=>{ progress.dismissWelcome(); renderHome(); };
    wireKanaTip();


    /* Redraw once something new is ready, so the status catches up without a reload. */
    const nextAt = Math.min(lessonAt ?? Infinity, nextAvailableAt('mixed') ?? Infinity);
    if(Number.isFinite(nextAt)){   // e.g. the next review, or midnight for tomorrow's lesson
      homeCountdownTimer = setInterval(()=>{ if(Date.now() >= nextAt) renderHome(); }, 30000);
    }
  }

  /* ---------- Lesson plan ----------
     From the Home lesson link (route 'progress'). One writing system at a time, picked
     with the switcher (starts on the one being studied; looking at another
     doesn't change study settings): progress, Trouble spots, Free study, the
     rows (with the Travel & Signage branch in kanji), and the stats card. */
  let lessonScript = 'hiragana';
  function lessonPlanStart(){
    const s = state.settings.studyScript;
    lessonScript = SCRIPT_DEFS[s] && SCRIPT_DEFS[s].enabled ? s : ENABLED_SCRIPTS[0];
  }
  /* One script at a time works best for new characters: hiragana and
     katakana share their sounds, so learning both shapes at once makes
     recall harder. Once 80% of a script's main path is solid (its reading
     card holding a gap of 7+ days), the Lesson plan suggests the next
     script, if that one hasn't been started. */
  function solidShare(scriptId){
    const gate = gateDirection();
    const items = kanaListForScript(scriptId).filter(k=>{ const row = rowById(scriptId, k.rowId); return row && isRowEnabled(row) && !row.branch && !row.extra; });
    if(!items.length) return 0;
    return items.filter(k=>{ const c = state.cards[cardKey(k.kana, gate)]; return c && c.phase === 'review' && c.interval >= 7; }).length / items.length;
  }
  function nextScriptSuggestion(scriptId){
    const next = SCRIPT_ORDER[SCRIPT_ORDER.indexOf(scriptId) + 1];
    if(!next || !ENABLED_SCRIPTS.includes(next)) return null;
    if(Object.values(state.cards).some(c=> c.script === next && c.phase !== 'new')) return null;
    return solidShare(scriptId) >= 0.8 ? next : null;
  }

  function renderProgress(){
    rolloverDay();
    keyHandler = null;
    const sc = lessonScript;
    const st = scriptStages(sc);
    const ready = dueCount(sc);   // for the script being viewed
    const leeches = leechCount(sc);
    const introduced = Object.values(state.cards).some(c=> c.phase!=='new' && c.script===sc);
    const unlocked = unlockedRowIndexes(sc);
    const freeOptions = [{id:'all', label:'All studied characters'}].concat(
      SCRIPT_DEFS[sc].rows.filter(r=> unlocked.has(r.id)).map(r=>({ id:r.id, label:rowTitle(r) }))
    );
    const next = nextScriptSuggestion(sc);
    $main.innerHTML = `
      ${deskStreak()}
      <section class="lesson-desk lesson-plan" aria-labelledby="planTitle">
        <div class="plan-heading">
          <h2 id="planTitle">Lesson plan</h2>
          <span><strong>${ready}</strong> ready</span>
        </div>
        <div id="lessonOverview">
          ${scriptTabs(sc)}
          <div class="dash-script">
            <span class="jp">${SCRIPT_NATIVE[sc]}</span>
            <span class="dash-learned" aria-live="polite">${st.learned} of ${st.total} learned</span>
          </div>
          ${stageBarHtml(st)}
          <div class="lp-legend"><span><i class="stage-learned"></i>Learned</span><span><i class="stage-learning"></i>In progress</span><span><i class="stage-unstarted"></i>Not started</span></div>
        </div>
        ${next ? `<div class="lp-nudge"><span>Most ${SCRIPT_DEFS[sc].label.toLowerCase()} now have at least a week between reviews.</span>
          <button class="muted-btn" id="nextScriptBtn" type="button">Start ${SCRIPT_DEFS[next].label.toLowerCase()}</button></div>` : ''}
        ${introduced ? `
          <div class="free-study-wrap">
            <button class="desk-primary" id="freeStudyToggle" aria-expanded="false" aria-controls="freeStudyMenu">Free study ${deskIcon('down')}</button>
            <div class="sub-menu" id="freeStudyMenu" hidden>
              ${freeOptions.map(o=>`<button data-scope="${o.id}">${o.label}${deskIcon('right')}</button>`).join('')}
            </div>
          </div>` : ''}
        ${leeches > 0 ? `<button class="desk-mixed" id="leechBtn">${deskIcon('flag')} Trouble spots <small>${leeches}</small>${deskIcon('right')}</button>` : ''}
        <div class="row-progress"><h3>Rows</h3>${rowProgressHtml(sc)}</div>
      </section>
    `;
    wireScriptTabs(sc, (id, focus)=>{
      if(id === lessonScript) return;
      lessonScript = id;
      renderProgress();
      if(focus) $main.querySelector('.desk-tabs [aria-pressed="true"]')?.focus({preventScroll:true});
    });
    const nextBtn = document.getElementById('nextScriptBtn');
    if(nextBtn) nextBtn.onclick = ()=>{
      progress.updateSettings({studyScript:next});
      lessonScript = next;
      setRoute('home');
    };
    const leechBtn = document.getElementById('leechBtn');
    if(leechBtn) leechBtn.onclick = ()=> startLeechDrill(sc);
    const toggle = document.querySelector('[data-rows-toggle]');
    if(toggle) toggle.onclick = ()=>{
      showAllRows = !showAllRows;
      document.getElementById('moreRows').hidden = !showAllRows;
      toggle.setAttribute('aria-expanded',String(showAllRows));
      toggle.textContent = showAllRows ? 'Hide' : 'Show all rows';
    };
    document.querySelectorAll('[data-row-detail]').forEach(rowBtn=>{
      rowBtn.onclick = ()=>{
        const panel = document.getElementById(rowBtn.dataset.rowDetail);
        if(!panel) return;
        const nowOpen = panel.hidden;
        panel.hidden = !nowOpen;
        rowBtn.setAttribute('aria-expanded', nowOpen ? 'true' : 'false');
      };
    });
    document.querySelectorAll('[data-locked-row]').forEach(b=>{
      b.onclick = ()=> openRowSheet(b.dataset.script, b.dataset.lockedRow);
    });
    /* Lock only removes the early unlock. The row goes back to unlocking
       on progress; its cards and their history are kept untouched. */
    document.querySelectorAll('[data-lock-row]').forEach(b=>{
      b.onclick = ()=>{
        progress.setRowOverride(b.dataset.script, b.dataset.lockRow, null);
        renderProgress();
      };
    });
    const freeToggle = document.getElementById('freeStudyToggle');
    const freeMenu = document.getElementById('freeStudyMenu');
    if(freeToggle){
      keyHandler = e=>{
        if(e.key === 'Escape' && !freeMenu.hidden){
          freeMenu.hidden = true;
          freeToggle.setAttribute('aria-expanded','false');
          freeToggle.focus();
        }
      };
      freeToggle.onclick = (e)=>{ e.stopPropagation(); freeMenu.hidden = !freeMenu.hidden; freeToggle.setAttribute('aria-expanded',String(!freeMenu.hidden)); };
      freeMenu.querySelectorAll('[data-scope]').forEach(b=>{
        b.onclick = ()=> startFreeStudy(sc, b.dataset.scope);
      });
    }
  }

  /* One document-level listener for the Free Study dropdown. This used to be
     added inside renderHome(), so a new listener piled up on every render. */
  document.addEventListener('click', (e)=>{
    const freeMenu = document.getElementById('freeStudyMenu');
    const freeToggle = document.getElementById('freeStudyToggle');
    if(freeToggle && freeMenu && !freeMenu.hidden && !freeMenu.contains(e.target) && !freeToggle.contains(e.target)){
      freeMenu.hidden = true;
      freeToggle.setAttribute('aria-expanded','false');
    }
  });

  function sessionTitle(session){
    if(session.scriptMode === 'mixed') return session.practice ? 'Mixed practice' : 'Mixed review';
    const script = SCRIPT_DEFS[session.scriptMode]?.label || '';
    const mode = session.preview ? 'Practice lesson' : !session.scheduled ? 'Practice'
      : session.lesson ? 'Lesson' : 'Review';
    return script ? script + ' · ' + mode : mode;
  }

  const RIGHT_MS = 1200, WRONG_MS = 5000;
  // Keep just the last miss in this view. Typed text and ink stay out of saves.
  let previousMiss = null;
  function rememberMiss(card,info){
    const kanji = card.script === 'kanji';
    const picking = card.direction === 'recognition';
    const drawing = picking && state.settings.kanaInputMode[card.script] === 'draw';
    const correct = kanji ? kanjiSet(kanjiItem(card.kana) || card) : card.kana + ' = ' + card.romaji;
    const task = drawing ? 'Drawing' : picking ? 'Multiple choice' : card.direction === 'meaning' ? 'Meaning' : 'Reading';
    const prompt = picking ? (kanji ? meaningText(meaningOf(card)) + ' (' + card.romaji + ')' : card.romaji) : card.kana;
    let response = info.typed || info.chosen || 'I don’t know';
    if(info.chosen){
      const item = ALL_KANA_LIST.find(i=>i.kana === info.chosen);
      if(item) response = kanji ? kanjiSet(item,true) : item.kana + ' = ' + item.romaji;
    }else if(info.rival){
      response += ' (' + info.rival.kana + ' · ' + kanjiItem(info.rival.kana).romaji + ')';
    }else if(info.typed && card.direction === 'production'){
      const twins = lookAlikesOf(card.kana);
      const twin = ALL_KANA_LIST.find(i=>twins.includes(i.kana) &&
        normalizeRomaji(i.romaji) === normalizeRomaji(info.typed));
      if(twin) response += ' (' + (kanji ? kanjiSet(twin,true) : twin.kana) + ')';
    }
    const other = kanji && kanjiItem(info.chosen || info.rival?.kana);
    const explanation = other && other.romaji === card.romaji ? 'Both are read ' + card.romaji + '.' : '';
    const ink = document.getElementById('previousInk');
    ink.hidden = !drawing || info.pass === true;
    if(!ink.hidden){
      ink.width = 240;
      ink.getContext('2d').drawImage(document.getElementById('drawCanvas'),0,0,ink.width,ink.height);
      response = '';
    }
    previousMiss = {session:study.session, card, task, prompt, response, correct, explanation};
  }

  function previousButton(){
    if(!previousMiss || previousMiss.session !== study.session) return '';
    return '<button type="button" id="previousBtn" aria-haspopup="dialog"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5 3 11l6 6M4 11h10a6 6 0 0 1 6 6v2"/></svg>Previous answer</button>';
  }

  function wirePreviousButton(onReview){
    const button = document.getElementById('previousBtn');
    if(!button || !previousMiss || previousMiss.session !== study.session) return;
    button.onclick = ()=>{
      const {card,task,prompt,response,correct,explanation} = previousMiss;
      document.getElementById('previousTask').textContent = task;
      document.getElementById('previousPrompt').textContent = prompt;
      document.getElementById('previousResponse').textContent = response;
      document.getElementById('previousCorrect').textContent = correct;
      document.getElementById('previousExplanation').textContent = explanation;
      const slot = document.getElementById('previousHint');
      slot.textContent = '';
      offerHint(slot,card);
      if(onReview){
        const opened = Date.now();
        previousSheet.addEventListener('close',()=>onReview(Date.now()-opened),{once:true});
      }
      previousSheet.showModal();
      syncHintDelay();
    };
  }

  function sessionBarHtml(showPrevious = true){
    const session = study.session;
    const done = session.finishedKeys.size;
    const pct = session.uniqueTotal ? Math.round(100*done/session.uniqueTotal) : 0;
    const first = Object.values(session.firstResult).filter(Boolean).length;
    return `
      <div class="session-bar">
        <strong>${sessionTitle(session)}</strong>
        <div class="session-actions">${showPrevious ? previousButton() : ''}
          <button class="end-session-btn" id="endSessionBtn" type="button">End</button>
        </div>
        <div class="track"><div class="fill" style="width:${pct}%"></div></div>
        <span>${done} / ${session.uniqueTotal} finished</span>
        <span>First try · ${first}</span>
      </div>`;
  }

  function wireEndSessionButton(onReview){
    const b = document.getElementById('endSessionBtn');
    if(b) b.onclick = ()=> setRoute('end');
    wirePreviousButton(onReview);
  }

  /* A small canvas for tracing: the character faint behind, strokes on top. */
  function wireTraceCanvas(canvas, kana){
    const SIZE = 220, dpr = window.devicePixelRatio || 1, ctx = canvas.getContext('2d');
    canvas.width = Math.round(SIZE * dpr); canvas.height = Math.round(SIZE * dpr);
    ctx.scale(dpr, dpr);
    const ink = getComputedStyle(document.documentElement).getPropertyValue('--ink').trim() || '#26241F';
    let traced = false;
    const paint = ()=>{ ctx.clearRect(0, 0, SIZE, SIZE); drawGhostKana(ctx, SIZE, kana, ink); };
    paint();
    document.fonts.load(`400 ${Math.round(SIZE * 0.78)}px "KanaTrainer JP"`, kana).then(()=>{ if(!traced) paint(); }, ()=>{});   // repaint in the real font, unless tracing has begun
    ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; ctx.strokeStyle = ink;
    let drawing = false, lx = 0, ly = 0;
    const pos = e=>{ const r = canvas.getBoundingClientRect(), p = e.touches ? e.touches[0] : e; return [(p.clientX - r.left) * SIZE / r.width, (p.clientY - r.top) * SIZE / r.height]; };
    const start = e=>{ e.preventDefault(); drawing = true; traced = true; [lx, ly] = pos(e); };
    const move = e=>{ if(!drawing) return; e.preventDefault(); const [x, y] = pos(e); ctx.beginPath(); ctx.moveTo(lx, ly); ctx.lineTo(x, y); ctx.stroke(); [lx, ly] = [x, y]; };
    const end = ()=>{ drawing = false; };
    ['mousedown','touchstart'].forEach(ev=> canvas.addEventListener(ev, start));
    ['mousemove','touchmove'].forEach(ev=> canvas.addEventListener(ev, move));
    ['mouseup','mouseleave','touchend'].forEach(ev=> canvas.addEventListener(ev, end));
    return { clear:paint };
  }
  /* The character drawn faintly as a tracing guide. */
  function drawGhostKana(ctx, size, kana, ink){
    ctx.save();
    ctx.globalAlpha = 0.18;
    ctx.fillStyle = ink;
    ctx.font = `400 ${Math.round(size * 0.78)}px "KanaTrainer JP","Hiragino Sans","Yu Gothic","Noto Sans JP",sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(kana, size / 2, size / 2 + size * 0.04);
    ctx.restore();
  }

  const hintIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 17c0-4-4-4-4-9a7 7 0 0 1 14 0c0 5-4 5-4 9zM10 20h4m-3 2h2"/></svg>';
  function lessonHint(card, cue = answerHintHtml(card)){
    return `<div class="lesson-hint">
      ${hintIcon}
      <span>${cue}</span>
    </div>`;
  }

  function offerHint(container, card, onOpen){
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'show-hint';
    button.textContent = 'Show hint';
    button.onclick = e=>{
      e.stopPropagation();
      button.hidden = true;
      const panel = document.createElement('div');
      panel.setAttribute('role','note');
      panel.tabIndex = -1;
      panel.innerHTML = lessonHint(card);
      container.appendChild(panel);
      if(onOpen) onOpen();
      panel.focus({preventScroll:true});
      panel.scrollIntoView({block:'nearest'});
    };
    container.appendChild(button);
  }

  function renderIntroScreen(card, cardKeyStr){
    document.body.classList.remove('typing');
    window.scrollTo(0,0);
    const kind = introKind(card, cardKeyStr) || 'new';
    const trace = state.settings.kanaInputMode[card.script] === 'draw';
    const label = kind === 'draw' ? 'Trace the character' : kind === 'again' ? 'Character review' : 'New character';
    $main.innerHTML = `
      ${sessionBarHtml()}
      <div class="card intro-card"><div class="card-inner">
        <div class="prompt-label">${label}</div>
        <div class="prompt-kana jp">${card.kana}</div>
        <div class="prompt-romaji">${card.romaji}</div>
        ${card.script === 'kanji' ? `<p class="help">${meaningText(meaningOf(card))}</p>` : ''}
        <div id="introHint">${kind === 'new' ? lessonHint(card) : ''}</div>
        ${trace ? `<div class="trace-wrap">
          <canvas id="traceCanvas" class="draw-canvas" width="220" height="220" aria-label="Trace ${card.kana}"></canvas>
          <div class="draw-tools"><button id="traceClearBtn" type="button">Clear</button></div>
        </div>` : ''}
        <button class="start-btn" id="introContinueBtn">Continue</button>
      </div></div>
    `;
    wireEndSessionButton();
    if(kind !== 'new') offerHint(document.getElementById('introHint'), card);
    if(trace){
      const t = wireTraceCanvas(document.getElementById('traceCanvas'), card.kana);
      document.getElementById('traceClearBtn').onclick = t.clear;
    }
    const contBtn = document.getElementById('introContinueBtn');
    contBtn.onclick = ()=>{
      study.acknowledgeIntro(card, cardKeyStr, kind);
      renderCard();
    };
    contBtn.focus({ preventScroll:true });
  }

  /* The task in one glance (v1.75): a coloured chip with an icon instead of a
     small grey line, and the same colour along the card's top edge. Reading
     (blue, sound): type how it's said. Meaning (gold, speech bubble): pick or
     type the English. Kanji choices carry the task above the grid instead.
     Green and red stay for right and wrong. */
  const TASK_ICONS = {
    reading: '<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16 9a4 4 0 0 1 0 6"/><path d="M18.5 6.5a8 8 0 0 1 0 11"/>',
    meaning: '<path d="M4 5h16v11H9l-5 4V5z"/><path d="M8 10h8"/><path d="M8 13h5"/>',
    kanji: '<path d="M4 4h16v16H4z M8 10h8 M12 7v10"/>',
    char: '<path d="M4 20l4-1 11-11-3-3L5 16l-1 4z"/><path d="M14 7l3 3"/>'
  };
  function taskChip(kind, card){
    const script = SCRIPT_DEFS[card.script].label;
    const task = kind === 'reading' ? 'Reading' : kind === 'meaning' ? 'Meaning' : '';
    const label = !task ? script : study.session.scriptMode === 'mixed' ? script + ' · ' + task : task;
    return `<div class="task-chip t-${kind}"><svg viewBox="0 0 24 24" aria-hidden="true">${TASK_ICONS[kind]}</svg>${label}</div>`;
  }

  function choiceGrid(card, options){
    const meaning = card.direction === 'meaning';
    const buttons = options.map(o=>meaning
      ? `<button data-kana="${o.kana}">${meaningText(o.meaning)}</button>`
      : `<button data-kana="${o.kana}" data-romaji="${o.romaji}">${o.kana}</button>`
    ).join('');
    const grid = `<div class="grid${meaning ? ' mc' : ''}" id="grid">${buttons}</div>`;
    if(card.script !== 'kanji') return grid;
    const icon = meaning ? TASK_ICONS.meaning : TASK_ICONS.kanji;
    return `<div class="kanji-choices" role="group" aria-labelledby="choiceTask">
      <div id="choiceTask"><svg viewBox="0 0 24 24" aria-hidden="true">${icon}</svg>${meaning ? 'Pick the English meaning' : 'Pick the kanji'}</div>
      ${grid}
    </div>`;
  }

  // Only the active question owns a timer. Background time doesn't count.
  let cancelHintDelay = ()=>{}, syncHintDelay = ()=>{};
  function delayHint(button){
    let remaining = 8000, started, timer;
    function stop(){
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', sync);
      syncHintDelay = cancelHintDelay = ()=>{};
    }
    function sync(){
      if(document.hidden || previousSheet.open){
        if(timer != null) remaining -= Date.now() - started;
        clearTimeout(timer);
        timer = null;
      } else if(timer == null){
        started = Date.now();
        timer = setTimeout(()=>{
          stop();
          button.disabled = false;
          button.classList.add('ready');
        }, remaining);
      }
    }
    syncHintDelay = sync;
    cancelHintDelay = stop;
    document.addEventListener('visibilitychange', sync);
    sync();
  }

  function renderCard(){
    cancelHintDelay();
    const session = study.session;
    if(!session || session.pos >= session.queue.length){
      setRoute('end');
      return;
    }
    const card = session.queue[session.pos];
    const cardKeyStr = card.kana + '|' + card.direction;

    const iKind = introKind(card, cardKeyStr);
    if(iKind && study.introAcknowledgedKey !== cardKeyStr + ':' + iKind){
      renderIntroScreen(card, cardKeyStr);
      return;
    }
    keyHandler = null;

    let body = '';
    const drawMode = (card.direction === 'recognition' && state.settings.kanaInputMode[card.script] === 'draw');
    const homophones = (card.direction === 'recognition') ? homophonesOf(card.kana) : [];
    /* Kanji that share a reading (五/午/語 are all "go") are different
       characters, so only one is correct; their prompt is the meaning
       (pickPrompt below), which has exactly one answer. */
    const homophoneNote = homophones.length
      ? `<p class="help" style="margin-top:2px;">${homophones.join(' / ')} ${homophones.length>1?'are':'is'} also read "${card.romaji}" — either is correct here.</p>`
      : '';
    /* A kanji to write or pick is asked for by its meaning, with the reading
       under it (v1.73): the link from meaning to shape is the one reading
       needs, and the reading keeps near-synonyms (天/空 sky) apart. */
    const pickPrompt = card.script === 'kanji'
      ? `<div class="prompt-meaning">${meaningText(meaningOf(card))}</div><p class="help" style="margin-top:4px;">${card.romaji}</p>`
      : `<div class="prompt-romaji">${card.romaji}</div>`;
    /* Fixed when the card is drawn: grading changes the card's interval. */
    const typedMode = card.direction === 'production' || (card.direction === 'meaning' && meaningTyped(card));
    const cue = recallHintHtml(card);
    const help = `<div class="recall-help" id="recallHelp">
      ${cue ? `<button class="show-hint delayed" id="recallHint" type="button" disabled>${hintIcon}Show hint</button>` : ''}
      ${drawMode ? '<button id="clearBtn" type="button">Clear</button>' :
        '<button class="pass-btn" id="passBtn" type="button">I don’t know</button>'}
    </div><div id="recallNote" role="status"></div>`;

    if(typedMode){
      const meaningCard = card.direction === 'meaning';
      const language = card.script === 'kanji' ? (meaningCard ? 'English' : 'Romaji') : '';
      const field = `<input type="text" id="romajiInput" class="romaji-input" aria-label="${meaningCard ? 'Meaning' : 'Reading'}"
        ${language ? 'aria-describedby="entryLanguage"' : 'placeholder="type it in romaji"'}
        autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" inputmode="text" enterkeyhint="go">`;
      body = `
        <div class="auto-bar" id="autoBar"></div>
        <div class="feedback top" id="feedback" role="status"></div>
        ${taskChip(meaningCard ? 'meaning' : 'reading', card)}
        <div class="prompt-kana jp">${card.kana}</div>
        <div class="answer-area">
          ${language ? `<label class="kanji-entry"><span id="entryLanguage">${language}</span>${field}</label>` : field}
          <div id="taskReminder" role="status"></div>
          <div class="submit-row"><button class="submit-btn" id="submitBtn">Check</button></div>
          ${help}
        </div>
      `;
    } else if(card.direction === 'meaning'){
      const options = meaningChoices(card, study.hasStudiedDirection);
      body = `
        <div class="prompt-kana jp">${card.kana}</div>
        <div class="answer-area">
          ${choiceGrid(card, options)}
          ${help}
          <div class="kbd-hint">1–4</div>
        </div>
        <div class="feedback" id="feedback" role="status"></div>
      `;
    } else if(drawMode){
      body = `
        ${taskChip('char', card)}
        ${pickPrompt}
        <div class="draw-wrap" id="drawWrap">
          <div class="draw-pair" style="--glyph-count:${[...card.kana].length}">
            <div class="draw-slot">
              <canvas id="drawCanvas" aria-label="Draw" class="draw-canvas" width="220" height="220"></canvas>
              <span class="draw-guide jp" id="drawGuide" aria-hidden="true" hidden></span>
            </div>
            <div class="draw-slot answer-slot">
              <div class="answer-box"><span class="answer-kana jp">${card.kana}</span></div>
            </div>
          </div>
          ${help}
          <div class="draw-review">
            <button id="drawOverlay" type="button" aria-label="Overlay" aria-pressed="true">Overlay</button>
          </div>
        </div>
        <div class="thumb-zone">
          <button class="reveal-big" id="revealBtn" type="button">Reveal</button>
          <button class="grade-big no" id="selfNo" type="button">Wrong</button>
          <button class="grade-big yes" id="selfYes" type="button">Right</button>
        </div>
        <div class="kbd-hint">Space: reveal · 1: wrong · 2: right</div>
      `;
    } else {
      const pool = gridPool(card, session.previewItems);
      const options = pool.slice();
      shuffle(options);
      body = `
        ${card.script === 'kanji' ? '' : taskChip('char', card)}
        ${pickPrompt}
        <div class="answer-area">
          ${choiceGrid(card, options)}
          ${help}
          <div class="kbd-hint">Arrows · Enter</div>
        </div>
        <div class="feedback" id="feedback" role="status"></div>
      `;
    }

    const touchTyping = typedMode && matchMedia('(hover:none)').matches;
    if(!touchTyping) window.scrollTo(0,0);
    document.body.classList.toggle('typing', touchTyping);
    $main.innerHTML = `
      ${sessionBarHtml()}
      <div class="card task-${card.direction === 'meaning' ? 'meaning' : card.direction === 'production' ? 'reading' : 'char'}"><div class="card-inner">${body}</div></div>
    `;
    let reviewMs = 0;
    wireEndSessionButton(ms=>reviewMs+=ms);

    const {takeSnapshot, restoreSnapshot, applyAnswer, useHint} = study.cardActions(card, cardKeyStr);
    let answered = false;
    const helpRow = document.getElementById('recallHelp');
    const hintButton = document.getElementById('recallHint');
    const note = document.getElementById('recallNote');
    function displayHint(){
      hintButton.hidden = true;
      note.innerHTML = lessonHint(card, cue);
    }
    if(cue && session.hintAt === session.pos) displayHint();
    else if(cue) delayHint(hintButton);
    if(cue) hintButton.onclick = ()=>{
      if(answered || hintButton.disabled || hintButton.hidden) return;
      useHint();
      displayHint();
      note.scrollIntoView({block:'nearest'});
    };
    if(!drawMode) document.getElementById('passBtn').onclick = ()=>finish(false, {pass:true});

    function refreshSessionBar(){
      const bar = document.querySelector('.session-bar');
      if(bar){ bar.outerHTML = sessionBarHtml(false); wireEndSessionButton(); }
    }

    function showFeedback(correct, info, prevDueDate){
      const fb = document.getElementById('feedback');
      if(!fb) return;
      fb.className = 'feedback ' + (fb.classList.contains('top') ? 'top ' : '') + (correct?'good':'bad');
      let text;
      if(info.homophoneChosen){
        text = 'Correct — ' + info.homophoneChosen + ' is also read "' + card.romaji + '"';
      } else if(correct){
        /* Only mention the next review when this answer actually moved it.
           Practice on a card that wasn't due yet leaves the schedule alone. */
        const next = card.phase==='review' && card.dueDate !== prevDueDate
          ? ' — next review in ' + card.interval + ' day' + (card.interval===1?'':'s') : '';
        if(card.script === 'kanji'){
          /* Kanji: complete the set (kanji, meaning, reading) that the card
             didn't show: "Correct · five (go)". The pick card showed it all. */
          const meaning = info.inexact && card.direction === 'meaning' ? info.matched : meaningText(meaningOf(card));
          text = 'Correct' + (card.direction === 'recognition' ? '' : ' · ' + meaning + ' (' + card.romaji + ')') + next;
        } else {
          text = 'Correct' + (info.inexact ? ' · ' + card.romaji : next);
        }
      } else if(card.script === 'kanji'){
        /* A kanji miss: the right set at once, then what the answer was:
           "五 = five (go) · you picked 午 = noon (go)". */
        text = kanjiSet(kanjiItem(card.kana) || card);
        const picked = info.chosen && kanjiItem(info.chosen);
        const typedTwin = card.direction === 'production' && info.typed && lookAlikesOf(card.kana).map(kanjiItem).filter(Boolean)
          .find(t=> normalizeRomaji(t.romaji) === normalizeRomaji(info.typed));
        if(picked) text += ' · you picked ' + kanjiSet(picked, true);
        else if(info.rival) text += ' · you typed ' + info.typed + ' (that\'s ' + info.rival.kana + ' = ' + info.rival.sense + ' (' + kanjiItem(info.rival.kana).romaji + '))';   // the sense typed, not the first one
        else if(typedTwin) text += ' · you typed ' + info.typed + ' (that\'s ' + kanjiSet(typedTwin, true) + ')';
        else if(info.typed) text += ' · you typed ' + info.typed;
      } else {
        text = card.kana + ' = ' + card.romaji;
        /* Name the mix-up when the answer belongs to a look-alike. */
        const twins = lookAlikesOf(card.kana).map(k=> ALL_KANA_LIST.find(i=> i.kana === k)).filter(Boolean);
        const typedTwin = info.typed && twins.find(t=> normalizeRomaji(t.romaji) === normalizeRomaji(info.typed));
        const pickedTwin = info.chosen && twins.find(t=> t.kana === info.chosen);
        if(typedTwin) text += ' · you typed ' + info.typed + ' (that\'s ' + typedTwin.kana + ')';
        else if(info.typed) text += ' · you typed ' + info.typed;
        else if(pickedTwin) text += ' · you picked ' + pickedTwin.kana + ' (' + pickedTwin.romaji + ')';
      }
      fb.textContent = '';
      const message = document.createElement('div');
      message.textContent = text;
      fb.appendChild(message);
      if(homophoneNote && !info.homophoneChosen) fb.insertAdjacentHTML('beforeend',homophoneNote);
    }

    // Let the learner study the answer for as long as needed after a pass
    // or an assisted attempt, with no auto-advance or typo override.
    function showAnswer(label){
      keyHandler = null;
      document.body.classList.remove('typing');
      $main.innerHTML = `${sessionBarHtml(false)}
        <div class="card intro-card"><div class="card-inner">
          <div class="prompt-label">${label}</div>
          <div class="prompt-kana jp">${card.kana}</div>
          <div class="prompt-romaji">${card.romaji}</div>
          ${card.script === 'kanji' ? `<p class="help">${meaningText(meaningOf(card))}</p>` : ''}
          ${lessonHint(card)}
          <button class="start-btn" id="answerContinueBtn" type="button">Continue</button>
        </div></div>`;
      wireEndSessionButton();
      window.scrollTo(0,0);
      const cont = document.getElementById('answerContinueBtn');
      cont.onclick = renderCard;
      cont.focus({preventScroll:true});
    }

    function finish(correct, info){
      if(answered) return;
      answered = true;
      cancelHintDelay();
      helpRow.hidden = true;
      info = info || {};
      const assisted = session.hintAt === session.pos;
      const snapshot = takeSnapshot();
      applyAnswer(correct,reviewMs);
      previousMiss = null;
      if(!correct) rememberMiss(card,info);
      if(info.advance){ renderCard(); return; } // draw mode: grading is the last step
      if(info.pass || assisted){
        showAnswer(info.pass ? 'Answer' : correct ? 'With hint' : 'Incorrect');
        return;
      }
      showFeedback(correct, info, snapshot.card.dueDate);
      refreshSessionBar();
      if(typedMode){ finishTyped(correct, snapshot); return; }
      document.querySelectorAll('.grid button, #submitBtn, #romajiInput, #clearBtn, #revealBtn, #selfYes, #selfNo').forEach(el=> el.disabled = true);

      const el = document.querySelector('.card');
      const bar = document.createElement('div');
      bar.className = 'auto-bar';
      el.prepend(bar);
      const ms = correct ? RIGHT_MS : WRONG_MS;
      el.classList.add(correct ? 'graded-good' : 'graded-bad');
      bar.style.animation = `autoBar ${ms}ms linear forwards`;
      const advance = ()=>{
        clearTimeout(timer);
        if(el.isConnected && route === 'study') renderCard();
      };
      const timer = setTimeout(advance, ms);
      const cont = document.createElement('button');
      cont.className = 'next-btn';
      cont.textContent = 'Continue';
      cont.onclick = advance;
      el.querySelector('.card-inner').appendChild(cont);
      if(!correct){
        const feedback = document.getElementById('feedback');
        offerHint(feedback, card, ()=>{
          clearTimeout(timer);
          bar.style.animation = 'none';
        });
        cont.scrollIntoView({block:'nearest'});
      }
      cont.focus({preventScroll:true});
    }

    /* Typed answers move on by themselves: the grade shows big at the top of
       the card (above the keyboard) with a bar counting down, longer after a
       miss. The input keeps focus so the phone keyboard stays up between
       cards. Enter or a tap on the card skips the wait. */
    let autoTimer = null;
    function finishTyped(correct, snapshot){
      const cardEl = document.querySelector('.card');
      let readingHint = false;
      const input = document.getElementById('romajiInput');
      const submitBtn = document.getElementById('submitBtn');
      const bar = document.getElementById('autoBar');
      input.readOnly = true;
      submitBtn.disabled = true;
      const advance = ()=>{
        clearTimeout(autoTimer);
        if(cardEl.isConnected) renderCard();
      };
      const schedule = (ok)=>{
        clearTimeout(autoTimer);
        const ms = ok ? RIGHT_MS : WRONG_MS;
        cardEl.classList.remove('graded-good','graded-bad');
        cardEl.classList.add('graded', ok ? 'graded-good' : 'graded-bad');
        bar.style.animation = 'none'; void bar.offsetWidth;
        bar.style.animation = `autoBar ${ms}ms linear forwards`;
        autoTimer = setTimeout(advance, ms);
      };
      schedule(correct);
      if(!correct){
        const typo = document.createElement('button');
        typo.className = 'typo-btn';
        typo.type = 'button';
        typo.textContent = 'Count as right';
        /* pointerdown default would move focus off the input and drop the keyboard */
        typo.addEventListener('pointerdown', e=> e.preventDefault());
        typo.onclick = (e)=>{
          e.stopPropagation();
          readingHint = false;
          restoreSnapshot(snapshot);
          applyAnswer(true,reviewMs);
          previousMiss = null;
          showFeedback(true, {}, snapshot.card.dueDate);
          refreshSessionBar();
          schedule(true);
        };
        const feedback = document.getElementById('feedback');
        feedback.appendChild(typo);
        offerHint(feedback, card, ()=>{
          readingHint = true;
          clearTimeout(autoTimer);
          bar.style.animation = 'none';
          const cont = document.createElement('button');
          cont.type = 'button';
          cont.className = 'next-btn';
          cont.textContent = 'Continue';
          cont.onclick = advance;
          feedback.appendChild(cont);
        });
      }
      /* Added after this event: when Check was clicked, the same click is still
         bubbling up to the card and would count as the skip tap. */
      setTimeout(()=> cardEl.addEventListener('click', ()=>{ if(!readingHint && cardEl.classList.contains('graded')) advance(); }), 0);
      input.addEventListener('keydown', e=>{ if(e.key === 'Enter'){ e.preventDefault(); advance(); } });
      input.focus({ preventScroll:true });
    }

    if(typedMode){
      const input = document.getElementById('romajiInput');
      const submitBtn = document.getElementById('submitBtn');
      if(touchTyping) scrollCardToTop();
      input.focus();
      input.addEventListener('focus', ()=>{
        setTimeout(()=> touchTyping ? scrollCardToTop() : input.scrollIntoView({ block:'center', behavior:'smooth' }), 250);
      });
      const reminder = document.getElementById('taskReminder');
      const chip = document.querySelector('.task-chip');
      function clearReminder(){
        reminder.textContent = '';
        chip.classList.remove('reminded');
      }
      input.addEventListener('input',clearReminder);
      function submit(){
        if(answered) return;
        const raw = input.value.trim();
        if(!raw) return;
        const res = checkTypedAnswer(card, raw);
        if(!res.correct && matchesOtherTask(card,raw)){
          reminder.textContent = card.direction === 'meaning'
            ? 'That’s the reading. Try the English meaning.'
            : 'That’s the meaning. Try the reading in romaji.';
          chip.classList.add('reminded');
          input.focus({preventScroll:true});
          input.select();
          return;
        }
        clearReminder();
        finish(res.correct, { inexact: res.correct && !res.exact, typed: raw, matched: res.matched, rival: res.rival });
      }
      submitBtn.onclick = submit;
      input.addEventListener('keydown', e=>{ if(e.key==='Enter'){ e.preventDefault(); submit(); } });
    } else if(drawMode){
      const canvas = document.getElementById('drawCanvas');
      const ctx = canvas.getContext('2d');
      /* Back the canvas with real device pixels so strokes stay sharp on
         high-resolution screens; all drawing below is in CSS pixels. */
      const SIZE = 220;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(SIZE * dpr);
      canvas.height = Math.round(SIZE * dpr);
      ctx.scale(dpr, dpr);
      ctx.lineWidth = 6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = getComputedStyle(document.documentElement).getPropertyValue('--ink').trim() || '#26241F';

      function drawGuides(){
        const guideColor = getComputedStyle(document.documentElement).getPropertyValue('--paper-line').trim() || '#888';
        ctx.save();
        ctx.strokeStyle = guideColor;
        ctx.lineWidth = 1;
        ctx.setLineDash([4,5]);
        ctx.beginPath();
        ctx.moveTo(SIZE/2, 0); ctx.lineTo(SIZE/2, SIZE);
        ctx.moveTo(0, SIZE/2); ctx.lineTo(SIZE, SIZE/2);
        ctx.stroke();
        ctx.restore();
      }
      drawGuides();

      let drawing = false, hasInk = false, lastX=0, lastY=0;

      function pos(e){
        const r = canvas.getBoundingClientRect();
        const scale = SIZE / r.width;
        const cx = (e.touches ? e.touches[0].clientX : e.clientX) - r.left;
        const cy = (e.touches ? e.touches[0].clientY : e.clientY) - r.top;
        return [cx*scale, cy*scale];
      }
      function start(e){
        e.preventDefault();
        if(wrap.classList.contains('revealed')) return;
        drawing = true; [lastX,lastY] = pos(e);
      }
      function move(e){
        if(!drawing) return;
        e.preventDefault();
        const [x,y] = pos(e);
        if(x === lastX && y === lastY) return;
        hasInk = true;
        ctx.beginPath(); ctx.moveTo(lastX,lastY); ctx.lineTo(x,y); ctx.stroke();
        [lastX,lastY] = [x,y];
      }
      function end(){ drawing = false; }
      ['mousedown','touchstart'].forEach(ev=> canvas.addEventListener(ev, start));
      ['mousemove','touchmove'].forEach(ev=> canvas.addEventListener(ev, move));
      ['mouseup','mouseleave','touchend'].forEach(ev=> canvas.addEventListener(ev, end));

      function clearPad(){
        hasInk = false;
        ctx.clearRect(0,0,SIZE,SIZE);
        drawGuides();
      }
      document.getElementById('clearBtn').onclick = clearPad;

      /* Reveal swaps the page in place: the drawing shrinks to the left, the
         correct character appears beside it, and the
         Reveal button in the thumb zone becomes Wrong / Right. Grading goes
         straight to the next card, with no Continue step. */
      const wrap = document.getElementById('drawWrap');
      const revealBtn = document.getElementById('revealBtn');
      const zone = document.querySelector('.thumb-zone');
      const guide = document.getElementById('drawGuide');
      const overlay = document.getElementById('drawOverlay');
      // Keep the guide independent of the canvas so toggling it preserves every stroke.
      overlay.onclick = ()=>{
        guide.hidden = !guide.hidden;
        overlay.setAttribute('aria-pressed',String(!guide.hidden));
      };
      function reveal(){
        if(answered || wrap.classList.contains('revealed')) return;
        drawing = false;
        if(!hasInk){ finish(false, {pass:true}); return; }
        cancelHintDelay();
        helpRow.hidden = true;
        wrap.classList.add('revealed');
        zone.classList.add('revealed');
        if(homophoneNote) wrap.insertAdjacentHTML('beforeend',homophoneNote);
        if(session.hintAt === session.pos) note.innerHTML = '<strong>With hint</strong>' + lessonHint(card);
        else offerHint(wrap, card);
        guide.textContent = card.kana;
        guide.hidden = false;
      }
      function grade(correct){
        if(answered || !wrap.classList.contains('revealed')) return;
        finish(correct, { advance:true });
      }
      revealBtn.onclick = reveal;
      document.getElementById('selfYes').onclick = ()=> grade(true);
      document.getElementById('selfNo').onclick = ()=> grade(false);

      keyHandler = (e)=>{
        if(answered) return;
        const revealed = wrap.classList.contains('revealed');
        if(!revealed && (e.key === ' ' || e.key === 'Enter')){
          if(e.target && e.target.tagName === 'BUTTON' && e.target !== revealBtn) return;
          e.preventDefault();
          reveal();
        } else if(revealed && e.key === '1'){
          e.preventDefault(); grade(false);
        } else if(revealed && e.key === '2'){
          e.preventDefault(); grade(true);
        }
      };
    } else {
      const gridButtons = Array.from(document.querySelectorAll('#grid button'));
      gridButtons.forEach(btn=>{
        btn.onclick = ()=>{
          if(answered) return;
          const chosen = btn.dataset.kana;
          const isExactMatch = chosen === card.kana;
          const isHomophoneMatch = card.script !== 'kanji' && btn.dataset.romaji === card.romaji;
          const correct = isExactMatch || isHomophoneMatch;
          if(correct){
            btn.classList.add('correct');
          } else {
            btn.classList.add('incorrect');
            gridButtons.forEach(b=>{
              if(b.dataset.kana === card.kana) b.classList.add('reveal');
            });
          }
          /* Meaning choices: once answered, each shows its kanji and reading,
             so all four come away as sets ("noon  午 go"). */
          if(card.direction === 'meaning') gridButtons.forEach(b=>{
            const it = kanjiItem(b.dataset.kana);
            if(it) b.insertAdjacentHTML('beforeend', `<span class="mc-k"><span class="jp">${it.kana}</span> ${it.romaji}</span>`);
          });
          finish(correct, { homophoneChosen: isHomophoneMatch && !isExactMatch ? chosen : null, chosen });
        };
      });

      /* Arrow keys move between tiles; Enter or Space picks the focused one
         (native button behaviour). The first arrow press focuses tile one. */
      keyHandler = (e)=>{
        if(answered || !gridButtons.length) return;
        /* Meaning choices: 1–4 pick one. */
        if(card.direction === 'meaning' && /^[1-9]$/.test(e.key) && gridButtons[+e.key - 1]){
          e.preventDefault(); gridButtons[+e.key - 1].click(); return;
        }
        const moves = { ArrowLeft:-1, ArrowRight:1, ArrowUp:'up', ArrowDown:'down' };
        if(!(e.key in moves)) return;
        e.preventDefault();
        const i = gridButtons.indexOf(document.activeElement);
        if(i < 0){ gridButtons[0].focus(); return; }
        const top = gridButtons[0].offsetTop;
        const cols = Math.max(1, gridButtons.filter(b=>b.offsetTop === top).length);
        let next = i;
        if(moves[e.key] === 'up') next = i - cols;
        else if(moves[e.key] === 'down') next = i + cols;
        else next = i + moves[e.key];
        if(next >= 0 && next < gridButtons.length) gridButtons[next].focus();
      };
    }
  }

  function renderSessionEnd(){
    const session = study.session;
    if(!session){ setRoute('home'); return; }
    /* Scored on each card's FIRST answer this session, out of the distinct
       cards actually answered. Retries of missed cards no longer inflate
       the total, and ending early scores only what was answered. */
    const answeredKeys = Object.keys(session.firstResult);
    const firstTryRight = answeredKeys.filter(k=>session.firstResult[k]).length;
    const pct = answeredKeys.length ? Math.round(100*firstTryRight/answeredKeys.length) : 0;
    /* After a lesson or review, "Keep studying" continues its script even if
       the study mode was changed mid-session. Other sessions (previews, free
       study and trouble spots, which may be in a script only being browsed)
       follow the study mode. */
    const mixed = session.scriptMode === 'mixed';
    const scriptMode = mixed ? 'mixed' : (session.scheduled && session.scriptMode) || state.settings.studyScript;
    // Start exactly the capped round shown on the button, even if more
    // reviews become available while the summary is open.
    const nextRound = session.practice ? null : study.buildSession(false,scriptMode,session.mixedScripts);
    const moreDue = nextRound?.total || 0;
    const offerPractice = mixed && !session.practice && !moreDue && study.mixedReviewPlan(session.mixedScripts).practiceSize > 0;
    const summary = answeredKeys.length
      ? `${firstTryRight} / ${answeredKeys.length} first try`
      : '';
    const retries = session.answers - answeredKeys.length;
    /* Rewards: only for real sessions (previews save nothing). */
    let rewardsHtml = '';
    const perfect = answeredKeys.length > 0 && firstTryRight === answeredKeys.length;
    if(!session.preview && answeredKeys.length){
      const learnedNow = learnedKeySet();
      const newlyLearned = [...learnedNow].filter(k=> !(session.startLearned && session.startLearned.has(k)));
      const unlockedNow = unlockedKeySet();
      const newlyUnlocked = [...unlockedNow].filter(k=> session.startUnlocked && !session.startUnlocked.has(k));
      const milestones = session.startLearned ? milestonesBetween(session.startLearned, learnedNow) : [];
      const streak = streakDays();
      const chip = k=>{ const kana = k.split('|')[1]; return `<span class="end-chip jp">${kana}</span>`; };
      // sessionRewards records achievements even when the collection is hidden.
      const earned = study.sessionRewards(perfect && answeredKeys.length >= 10);
      const newStickers = mascotEnabled() ? earned.filter(stickerById) : [];
      rewardsHtml = `
        ${newStickers.length ? `<div class="end-group"><div class="end-label">New sticker</div><div class="end-stickers">${newStickers.map(id=>{ const st = stickerById(id); return `<button class="st-tile" data-sticker="${id}" type="button">${stickerArtHtml(st,false)}<span class="st-name">${stickerName(st)}</span></button>`; }).join('')}</div></div>` : ''}
        ${mascotEnabled() && session.creditGain ? `<div class="end-credit">+${session.creditGain} token${session.creditGain>1?'s':''}</div>` : ''}
        ${milestones.map(m=>`<div class="end-milestone">${m}</div>`).join('')}
        ${streak > 0 ? `<div class="end-streak"><div class="streak-num"><strong>${streak}</strong> day streak</div><div class="week-dots">${weekDotsHtml()}</div></div>` : ''}
        ${newlyUnlocked.length ? `<div class="end-group"><div class="end-label">Unlocked</div>${newlyUnlocked.map(k=>{ const [s,id] = k.split('|'); const row = rowById(s,id); return row ? `<span class="end-chip ${rowNamed(row)?'':'jp'}">${rowTitle(row)}</span>` : ''; }).join('')}</div>` : ''}
        ${newlyLearned.length ? `<div class="end-group"><div class="end-label">Learned</div>${newlyLearned.map(chip).join('')}</div>` : ''}
      `;
    }
    const continueLabel = session.practice && answeredKeys.length ? 'Keep studying'
      : offerPractice ? 'Practice review' : moreDue > 0 ? `Keep studying (${moreDue})` : '';
    const scoreClass = perfect || pct >= 90 ? 'great' : '';
    $main.innerHTML = `
      <div class="session-end">
        <div class="result-title">${sessionTitle(session)}</div>
        <div class="num ${scoreClass}">${!answeredKeys.length ? '—' : perfect ? 'Perfect' : pct + '%'}</div>
        <p>${summary}</p>
        ${previousButton()}
        ${rewardsHtml}
        ${retries > 0 ? `<p class="help">${retries} retr${retries===1?'y':'ies'}</p>` : ''}
        ${!session.preview && !(mixed && session.practice) && session.carriedOver?.size ? `<p class="help">${session.carriedOver.size} card${session.carriedOver.size === 1 ? '' : 's'} still in progress</p>` : ''}
        ${continueLabel ? `<button class="start-btn" id="continueBtn">${continueLabel}</button>` : ''}
        <button class="start-btn" id="doneBtn">Home</button>
      </div>
    `;
    wirePreviousButton();
    const continueBtn = document.getElementById('continueBtn');
    if(continueBtn) continueBtn.onclick = session.practice || offerPractice
      ? ()=> startFreeStudy(session.scriptMode || scriptMode, 'all', !!session.practice, session.mixedScripts)   // the next practice round
      : ()=> study.startPlannedSession(nextRound,scriptMode);
    if(mascotEnabled()){
      document.querySelectorAll('.session-end [data-sticker]').forEach(b=> b.onclick = ()=>{ askTiltPermission(); openStickerSheet(b.dataset.sticker, true); });
      const endBox = document.querySelector('.session-end'); if(endBox) hydrateStickerTiles(endBox);
    }
    document.getElementById('doneBtn').onclick = goBack;
  }

  return Object.freeze({
    get route(){ return route; },
    setRoute, notifyUpdate, armBack, maybeDisarm, openStInfo, renderHome, scriptTabs, deskIcon,
    mascotSettingHtml, wireMascotSetting
  });
}
