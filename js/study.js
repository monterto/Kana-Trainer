"use strict";

function createStudy(data, progress, {showStudy, grantCredits, awardAchievements}){
  const {ENABLED_SCRIPTS, kanaListForScript, isRowEnabled, meaningTyped, rowById, shuffle, lookAlikesOf} = data;
  const {state, markStudiedToday, persistState, cardKey, ensureCard, rolloverDay, unlockedRowIndexes,
         directionsForMode, gateDirection, passedNextDay, activeKanaList, isForceUnlocked} = progress;

  /* ============================= SCHEDULING ============================= */
  const RECALL_GAP = 4;         // other prompts between appearances of a character
  const LEARN_STEPS_REQUIRED = 2; // correct answers needed to graduate
  const MAX_INTERVAL_DAYS = 60;   // cap how far reviews can stretch, so even fully-mastered
                                   // characters get touched at least occasionally rather than
                                   // drifting to months-long silence as ease compounds over time

  function graded(card, correct, latencyMs, assisted){
    session.creditGain += grantCredits(card.script, markStudiedToday());
    state.lastStudied[card.script] = Date.now();
    state.totals.reviews++;
    card.reviewsCount++;
    card.lastLatency = latencyMs;
    if(correct && !assisted){ state.totals.correct++; card.correctCount++; }

    // Extra mixed practice counts towards accuracy but never advances a lesson or due date.
    if(session.practice && session.scriptMode === 'mixed'){
      return;
    }

    if(card.phase === 'new'){
      card.phase = 'learning';
      card.learnProgress = 0;
    }

    // A nearby prompt gave the answer away. Keep the review ready
    // for a later sitting without adding another prompt to this one.
    if(correct && card.phase === 'review' && recentlyCued(card)) return;

    // Leave assisted successes ready for another session without adding a lapse.
    if(correct && assisted) return;

    if(card.phase === 'learning' || card.phase === 'relearning'){
      if(correct){
        card.learnProgress = (card.learnProgress||0) + 1;
        if(card.learnProgress >= LEARN_STEPS_REQUIRED){
          card.phase = 'review';
          card.reps = 1;
          card.interval = 1;
          card.ease = card.ease || 2.5;
          /* Due the next day, after a night's sleep: past midnight and at
             least 8 hours from now (so learning at 8 pm is due next morning,
             not at 8 pm). */
          card.dueDate = Math.max(nextLocalMidnight(), Date.now() + 8 * 3600000);
        }
      } else {
        card.learnProgress = 0;
      }
      return;
    }

    if(card.phase === 'review'){
      // Early answers in Free study and Trouble spots count for stats.
      // Only a due review can change the interval or record a lapse.
      const wasActuallyDue = card.dueDate <= Date.now();
      if(!wasActuallyDue){
        return;
      }
      if(correct){
        /* Only a quick typed answer grows the ease. Picking is easier than
           recalling, and drawing time says nothing about memory. A slow right
           answer is still right, so it never lowers the ease. */
        const typed = card.direction === 'production' || (card.direction === 'meaning' && meaningTyped(card));
        const quick = typed && latencyMs < 3000;
        /* Early gaps grow gently (1, 3, 7 days, then x ease), since forgetting
           is fastest just after learning; it used to jump from 1 day to 6. A
           card answered right while overdue gets credit for half the extra
           wait. Intervals of 3+ days vary by up to 10% so reviews don't all
           land on the same day. */
        card.passed = true;   // has held over a gap at least once (passedNextDay)
        const overdueDays = Math.max(0, Math.floor((Date.now() - card.dueDate) / 86400000));   // due at midnight, so the same day isn't late
        const held = card.interval + overdueDays / 2;
        card.reps++;
        if(card.reps === 1) card.interval = 1;
        else if(card.reps === 2) card.interval = Math.max(3, Math.round(held));
        else if(card.reps === 3) card.interval = Math.max(7, Math.round(held));
        else card.interval = Math.round(held * card.ease);
        if(card.interval >= 3) card.interval = Math.round(card.interval * (0.9 + Math.random() * 0.2));
        card.interval = Math.max(1, Math.min(MAX_INTERVAL_DAYS, card.interval));
        if(quick) card.ease += 0.1;
        else if(card.ease < 2.5) card.ease = Math.min(2.5, card.ease + 0.05);   // recovers after misses
        card.dueDate = localMidnight(card.interval);   // ready all day, whatever time it was answered
      } else {
        card.lapses++;
        card.ease = Math.max(1.3, card.ease - 0.2);
        card.heldDays = 0;
        card.phase = 'relearning';
        card.learnProgress = 0;
        card.interval = Math.max(1, Math.round(card.interval*0.5));
      }
    }
  }

  // One answer per planned prompt. Learning steps and misses carry over
  // to a future round, even when there is only one prompt in this one.
  function applySessionLimits(s){
    s.carriedOver = new Set();
    s.uniqueTotal = s.queue.length;
    s.finishedKeys = new Set();
    s.firstResult = {};          // cardKey -> true/false, the first answer this session
    s.misses = {};               // cardKey -> misses this session; at 2 the intro screen comes back (introKind)
    s.reintroShown = new Set();  // cardKeys that have had that second look this session
    s.answers = 0;
    // What was learned/unlocked at the start, so the end screen can show what changed.
    s.startLearned = learnedKeySet();
    s.startUnlocked = unlockedKeySet();
    s.startLeeches = Object.values(state.cards).filter(isLeech).map(c=> cardKey(c.kana, c.direction));
    s.creditGain = 0;
    return s;
  }

  /* "Learned" = every active direction passed its first due review, the same
     rule as the home count. Keys are "script|kana". */
  function learnedKeySet(){
    const out = new Set();
    ENABLED_SCRIPTS.forEach(s=> kanaListForScript(s).filter(isRowEnabled).forEach(item=>{
      const t = characterTier(item, directionsForMode(s));
      if(TIER_RANK[t] >= TIER_RANK.young) out.add(s + '|' + item.kana);
    }));
    return out;
  }
  function unlockedKeySet(){
    const out = new Set();
    ENABLED_SCRIPTS.forEach(s=> unlockedRowIndexes(s).forEach(id=> out.add(s + '|' + id)));
    return out;
  }
  /* Milestone lines for crossing a learned count, or finishing a script. */
  const LEARNED_MILESTONES = [10, 25, 50];
  function milestonesBetween(before, after){
    const out = [];
    LEARNED_MILESTONES.forEach(n=>{ if(before.size < n && after.size >= n) out.push(n + ' learned'); });
    [['hiragana','All hiragana'],['katakana','All katakana']].forEach(([s,label])=>{
      if(!ENABLED_SCRIPTS.includes(s)) return;
      const all = kanaListForScript(s).filter(i=> !i.extra && !i.branch).map(i=> s + '|' + i.kana);   // base rows, like the stickers
      const done = set => all.every(k=> set.has(k));
      if(all.length && !done(before) && done(after)) out.push(label);
    });
    return out;
  }

  /* ============================= SESSION ============================= */
  let session = null; // { queue:[card,...], pos, correctCount, total, ... }

  function scriptsForMode(scriptMode){
    return scriptMode === 'mixed' ? ENABLED_SCRIPTS.slice() : [scriptMode];
  }

  /* Mixed mode deliberately never introduces new characters — only reviews
     what's already unlocked across every script. New-character introduction
     always happens inside a specific script's own mode, so there's never an
     ambiguous "which script's new-card budget wins today" question. */
  /* ---------- Pace of new characters (per script) ----------
     New characters come in small batches (PACES: per sitting, per day), and
     only when the script is ready for more. readiness() looks at four
     signals and the most cautious one wins, so good accuracy can't hide a
     big backlog:
       - accuracy of the last RECENT_N first tries   90%+ / 80-89% / under 80%
       - characters still being learned               0-2 / 3-4 / 5+
       - reviews waiting                              up to one sitting / more
       - days since this script was studied           under 2 / 2-6 / 7+
     giving 1 (full batch), 0.5 (half, rounded up) or 0 (none this sitting).
     Spacing and sleep do the rest: a row opens only once every character's
     reading has passed its first next-day review (naturallyUnlockedRowIds),
     and drawing a character from memory waits for that review too
     (heldForDrawing), since recognising a shape comes before producing it. */
  const PACES = {
    /* One sitting can use the whole day's characters (v1.101), so studying
       once a day isn't half the speed of twice. Fast keeps a limit of 4. */
    gentle:   { kana:[2, 2], kanji:[1, 1] },   // [per sitting, per day]
    standard: { kana:[4, 4], kanji:[2, 2] },
    fast:     { kana:[4, 6], kanji:[3, 3] }
  };
  const RECENT_N = 20;
  function paceOf(scriptId){
    const p = PACES[state.settings.pace && state.settings.pace[scriptId]] || PACES.standard;
    return scriptId === 'kanji' ? p.kanji : p.kana;
  }
  function readiness(scriptId){
    let f = 1;
    const recent = state.recent[scriptId] || [];
    /* Only cards a session can actually show: this script's active rows, in
       the directions being studied. Others (a relocked row, a direction
       switched off) would otherwise hold new characters back for good. */
    const directions = directionsForMode(scriptId);
    const active = new Set(activeKanaList(scriptId).map(a=> a.kana));
    const now = Date.now(), cards = Object.values(state.cards).filter(c=> c.script === scriptId && active.has(c.kana) && directions.includes(c.direction));
    // A past direction or a hidden row must not strand the learner.
    if(cards.some(c=>c.phase !== 'new') && recent.length >= 5){
      const acc = recent.filter(Boolean).length / recent.length;
      f = Math.min(f, acc >= 0.9 ? 1 : acc >= 0.8 ? 0.5 : 0);
    }
    const shaky = new Set(cards.filter(c=> c.phase === 'learning' || c.phase === 'relearning').map(c=> c.kana)).size;
    f = Math.min(f, shaky <= 2 ? 1 : shaky <= 4 ? 0.5 : 0);
    const due = cards.filter(c=> c.phase === 'review' && c.dueDate <= now).length;
    if(due > state.settings.reviewCap[scriptId]) f = 0;
    /* Time away only slows things while there are reviews to catch up on;
       with nothing due, coming back after a break starts new characters as normal. */
    const last = state.lastStudied && state.lastStudied[scriptId];
    if(last && due > 0){
      const days = (now - last) / 86400000;
      f = Math.min(f, days < 2 ? 1 : days < 7 ? 0.5 : 0);
    }
    return f;
  }
  /* How many new characters this sitting may introduce (unlimited = full backlog). */
  function newAllowance(scriptId, unlimited){
    const [perSitting, perDay] = paceOf(scriptId);
    const daily = Math.max(0, perDay - state.newIntroducedToday[scriptId]);
    const f = readiness(scriptId);
    if(!f) return 0;
    return Math.min(daily, unlimited ? daily : Math.ceil(perSitting * f));
  }
  /* Drawing a character from memory (direction 'recognition' in draw mode)
     waits until its reading has passed a next-day review. */
  function heldForDrawing(c){
    if(c.direction !== 'recognition' || c.phase !== 'new') return false;
    if(state.settings.kanaInputMode[c.script] !== 'draw') return false;
    if(!directionsForMode().includes('production')) return false;
    return !passedNextDay(state.cards[cardKey(c.kana, 'production')]);
  }
  // A session can end after just one direction. Remaining directions belong
  // to a known character even when the first answer was a meaning or a grid pick.
  function hasStudiedDirection(c){
    return ['production','recognition','meaning'].some(d=>{
      const other = state.cards[cardKey(c.kana,d)];
      return other && other.phase !== 'new';
    });
  }
  function isDrawStart(c){
    return c.direction !== 'meaning' && c.phase === 'new' && !heldForDrawing(c) && hasStudiedDirection(c);
  }
  const DRAW_STARTS_PER_SESSION = 3;
  /* A kanji meaning card whose character is already known by its reading
     or writing (it was studied before meaning cards existed): it starts
     without the intro and outside the new-character budget. */
  function isMeaningStart(c){
    if(c.direction !== 'meaning' || c.phase !== 'new') return false;
    return hasStudiedDirection(c);
  }
  const MEANING_STARTS_PER_SESSION = 3;
  /* After the shuffle: half the time, pull a known look-alike in this
     session up to sit right after its partner. New characters are left alone. */
  function pairLookAlikes(queue){
    for(let i = 0; i < queue.length - 1; i++){
      const a = queue[i];
      if(a.phase === 'new' || Math.random() < 0.5) continue;
      const others = lookAlikesOf(a.kana);
      if(!others.length) continue;
      const j = queue.findIndex((c, k)=> k > i + 1 && c.phase !== 'new' && others.includes(c.kana));
      if(j > 0) queue.splice(i + 1, 0, queue.splice(j, 1)[0]);
    }
  }

  // Preserve the shuffle whenever possible. On a collision, place characters
  // with the most directions left first so their last prompts have room.
  // For short decks, prefer the least recently seen character when all
  // candidates are too close. No filler cards and no change to the cap.
  function orderPrompts(queue, pair=false){
    shuffle(queue);
    if(pair) pairLookAlikes(queue);
    const groups = new Map();
    let collision = false;
    queue.forEach((card, i)=>{
      if(!groups.has(card.kana)) groups.set(card.kana, {last:-Infinity, cards:[]});
      const {cards} = groups.get(card.kana);
      if(cards.length && i - cards.at(-1).i <= RECALL_GAP) collision = true;
      cards.push({card,i});
    });
    if(!collision) return;
    // Let an actual review go first when a new or learning sibling would
    // otherwise keep it from ever getting an independent try in a small deck.
    const now = Date.now();
    const ready = ({card})=> card.phase === 'review' && card.dueDate <= now;
    for(const {cards} of groups.values()) cards.sort((a,b)=>ready(b)-ready(a));
    for(let i=0; i<queue.length; i++){
      let best, oldest;
      for(const group of groups.values()){
        if(i - group.last <= RECALL_GAP){
          if(!oldest || group.last < oldest.last) oldest = group;
          continue;
        }
        if(!best || group.cards.length > best.cards.length ||
          (group.cards.length === best.cards.length && group.cards[0].i < best.cards[0].i)) best = group;
      }
      const chosen = best || oldest;
      queue[i] = chosen.cards.shift().card;
      chosen.last = i;
      if(!chosen.cards.length) groups.delete(queue[i].kana);
    }
  }

  function recentlyCued(card){
    const {queue,pos} = session;
    return queue.slice(Math.max(0,pos - RECALL_GAP),pos).some(c=>c.kana === card.kana);
  }

  // Interleave before taking a short round so one script's backlog can't fill it.
  function interleaveScripts(cards){
    const positions = new Map();
    return cards.map(card=>{
      const i = positions.get(card.script) || 0;
      positions.set(card.script, i+1);
      return {card,i};
    }).sort((a,b)=>a.i-b.i).map(entry=>entry.card);
  }

  // The picker and the session share the same eligibility rules. A mixed
  // review never adds a new direction or an early trouble-spot drill.
  function mixedReviewPlan(selected = ENABLED_SCRIPTS, unlimited = false){
    const now = Date.now();
    const scripts = ENABLED_SCRIPTS.filter(id=>selected.includes(id));
    const counts = {}, practiceCounts = {}, pool = [];
    const underway = [], due = [];
    for(const id of scripts){
      counts[id] = 0;
      const characters = new Set();
      const directions = directionsForMode(id);
      for(const item of activeKanaList(id)){
        for(const dir of directions){
          const card = state.cards[cardKey(item.kana, dir)];
          if(!card || card.script !== id || card.phase === 'new') continue;
          pool.push(card);
          characters.add(card.kana);
          if(card.phase === 'learning' || card.phase === 'relearning') underway.push(card);
          else if(card.phase === 'review' && card.dueDate <= now) due.push(card);
          else continue;
          counts[id]++;
        }
      }
      practiceCounts[id] = characters.size;
    }
    const overdue = c=>(now - c.dueDate) / Math.max(1, c.interval || 1);
    due.sort((a,b)=>overdue(b) - overdue(a));
    const cards = underway.concat(due);
    const cap = Math.max(0, ...scripts.map(id=>state.settings.reviewCap[id]));
    const practiceSize = Math.min(PRACTICE_ROUND, Object.values(practiceCounts).reduce((n,v)=>n+v,0));
    return {scripts, counts, total:cards.length, queue:unlimited ? cards : interleaveScripts(cards).slice(0,cap),
      pool, practiceCounts, practiceSize};
  }

  function buildSession(unlimited, scriptMode, selection = state.settings.mixedScripts){
    rolloverDay();
    if(scriptMode === 'mixed'){
      const {scripts,queue} = mixedReviewPlan(selection, unlimited);
      orderPrompts(queue, true);
      return {queue, mixedScripts:scripts, pos:0, correctCount:0, total:queue.length, naturalSliceByScript:{}};
    }
    const scripts = scriptsForMode(scriptMode);

    const activeByScript = {};
    scripts.forEach(scriptId=>{
      activeByScript[scriptId] = activeKanaList(scriptId);
      activeByScript[scriptId].forEach(item => directionsForMode(scriptId).forEach(dir => ensureCard(item, dir)));
    });

    const now = Date.now();
    const dueReview = [];
    const dueLearning = [];
    const freshNew = [];
    const drawStarts = [];
    const meaningStarts = [];

    Object.values(state.cards).forEach(c=>{
      if(!scripts.includes(c.script)) return;
      if(!activeByScript[c.script].find(a=>a.kana===c.kana)) return;
      if(!directionsForMode(c.script).includes(c.direction)) return;
      if(c.phase === 'review' && c.dueDate <= now) dueReview.push(c);
      else if(c.phase === 'learning' || c.phase === 'relearning') dueLearning.push(c);
      else if(isDrawStart(c)) drawStarts.push(c);
      else if(isMeaningStart(c)) meaningStarts.push(c);
      else if(c.phase === 'new' && !heldForDrawing(c)) freshNew.push(c);
    });

    /* Most overdue for its interval first, so after a break the cards most
       at risk of being forgotten lead (the queue is shuffled again below). */
    const overdueRatio = c=> (now - c.dueDate) / (Math.max(1, c.interval) * 86400000);
    dueReview.sort((a, b)=> overdueRatio(b) - overdueRatio(a));
    shuffle(drawStarts);
    shuffle(freshNew);
    const effectiveReviewCap = state.settings.reviewCap[scriptMode];
    const reviewSlice = unlimited ? dueReview : dueReview.slice(0, effectiveReviewCap);

    let newSlice = [];
    const naturalSliceByScript = {};
    {
      /* Manually force-unlocked rows bypass the daily new-card pacing cap
         entirely for their own script — forcing a row open is already an
         explicit request to study it now. */
      const forcedNew = freshNew.filter(c=>isForceUnlocked(c.script, c.rowId));
      const naturalNew = freshNew.filter(c=>!isForceUnlocked(c.script, c.rowId));

      /* newPerDay is labeled (and should behave as) "characters per day," but
         naturalNew is a list of CARDS — each character contributes one card
         per active direction. Budgeting/counting by raw card count instead
         of unique character count meant the daily budget didn't reliably
         mean what its own label promised. Group by character so both the
         selection and the newIntroducedToday accounting are in the same
         units as the setting itself. */
      const byChar = {};
      naturalNew.forEach(c=>{ (byChar[c.kana] = byChar[c.kana] || []).push(c); });
      const uniqueChars = Object.keys(byChar);
      shuffle(uniqueChars);
      /* The main path first; a branch (Travel & Signage) fills spare daily slots. */
      const branchChar = k=>{ const c = byChar[k][0]; const row = rowById(c.script, c.rowId); return row && row.branch ? 1 : 0; };
      uniqueChars.sort((a, b)=> branchChar(a) - branchChar(b));

      /* The daily budget always applies, even for "unlimited"
         sessions — unlimited lifts the per-session caps, not the daily pace.
         Previously it introduced every remaining character in all unlocked
         rows at once, which both ignored newPerDay and disagreed with the
         "N more due" count shown on the button. */
      /* The pace and the readiness check decide how many (newAllowance);
         look-alikes never arrive in the same batch. */
      const sessionBudgetChars = newAllowance(scriptMode, unlimited);
      const selectedChars = [];
      for(const k of uniqueChars){
        if(selectedChars.length >= sessionBudgetChars) break;
        if(selectedChars.some(s=> lookAlikesOf(s).includes(k))) continue;
        selectedChars.push(k);
      }
      const naturalSlice = selectedChars.flatMap(k => byChar[k]);
      newSlice = forcedNew.concat(naturalSlice);
      naturalSliceByScript[scriptMode] = selectedChars; // character keys, not cards — see startSession()
    }

    const queue = [];
    dueLearning.forEach(c=>queue.push(c));
    reviewSlice.forEach(c=>queue.push(c));
    newSlice.forEach(c=>queue.push(c));
    /* Drawing starts after the new characters, so the session cap below
       trims them first and "Lesson ready" on Home always means new characters. */
    (unlimited ? drawStarts : drawStarts.slice(0, DRAW_STARTS_PER_SESSION)).forEach(c=>queue.push(c));
    /* Meaning cards for kanji already known by their reading (saves from
       before v1.73) join a few at a time, like drawing starts. */
    shuffle(meaningStarts);
    meaningStarts.slice(0, MEANING_STARTS_PER_SESSION).forEach(c=>queue.push(c));   // 3 even in Keep studying, so a big backlog stays short sittings

    // Cap the whole queue in priority order. Early reviews of trouble
    // spots belong in optional practice, even when the session has room.
    let finalQueue = queue;
    if(!unlimited){
      finalQueue = queue.slice(0, effectiveReviewCap);
    }
    orderPrompts(finalQueue, true);

    /* Only charge the daily new-character budget for characters that
       actually survived the session cap above. New cards sit near the end of
       the priority order, so on a review-heavy day they were often sliced
       off — yet still counted as "introduced today", silently burning the
       budget for characters the person never saw. */
    Object.keys(naturalSliceByScript).forEach(scriptId=>{
      const shown = new Set(finalQueue.filter(c=>c.script===scriptId && c.phase==='new').map(c=>c.kana));
      naturalSliceByScript[scriptId] = naturalSliceByScript[scriptId].filter(k=>shown.has(k));
    });

    return { queue:finalQueue, pos:0, correctCount:0, total:finalQueue.length, naturalSliceByScript };
  }

  // Keep queue identities, including retries, tied to the canonical saved cards.
  const sessionSets = ['carriedOver','finishedKeys','reintroShown','startLearned','startUnlocked'];
  function checkpoint(){
    if(!session || session.preview) return;
    const saved = {...session, queue:session.queue.map(c=>cardKey(c.kana,c.direction)),
      practiceSeen:[...practiceSeen], practiceCards:[...practiceCards], introAcknowledgedKey};
    for(const field of sessionSets) saved[field] = [...session[field]];
    state.pendingSession = saved;
    persistState();
  }
  function resumable(){
    const s = state.pendingSession;
    return s && Array.isArray(s.queue) && Number.isInteger(s.pos) && s.pos >= 0 && s.pos <= s.queue.length &&
      s.queue.every(k=>Object.hasOwn(state.cards,k)) && sessionSets.every(k=>Array.isArray(s[k]));
  }
  function resumeSession(){
    if(!resumable()) return;
    const saved = state.pendingSession;
    // Older checkpoints can include repeats before and after the cursor.
    // Preserve recorded results, but only ask each unanswered prompt once.
    const keys = [...new Set(saved.queue)];
    const answered = new Set(saved.queue.slice(0,saved.pos));
    session = {...saved, queue:keys.map(k=>state.cards[k]), pos:answered.size,
      total:keys.length, uniqueTotal:keys.length};
    for(const field of sessionSets) session[field] = new Set(saved[field]);
    if(keys.length !== saved.queue.length){
      if(saved.queue[saved.pos] && !answered.has(saved.queue[saved.pos]) && saved.hintAt === saved.pos){
        session.hintAt = session.pos;
      }else delete session.hintAt;
      for(const key of answered) finishPrompt(state.cards[key],key);
    }
    for(const [target,values] of [[practiceSeen,saved.practiceSeen],[practiceCards,saved.practiceCards]]){
      target.clear();
      for(const v of values || []) target.add(v);
    }
    introAcknowledgedKey = saved.introAcknowledgedKey;
    showStudy();
  }
  function beginSession(){
    introAcknowledgedKey = null;
    checkpoint();
    showStudy();
  }
  function startSession(unlimited, scriptMode, selection){
    startPlannedSession(buildSession(unlimited, scriptMode, selection), scriptMode);
  }
  function startPlannedSession(plan, scriptMode){
    session = applySessionLimits(plan);
    session.scriptMode = scriptMode;
    session.lesson = session.queue.some(c=>c.phase === 'new');
    session.scheduled = true;   // a regular lesson or review: its first tries feed readiness()
    beginSession();
  }

  // Single-script free study also permits manually unlocked rows.
  // Mixed practice only draws from directions that have already been studied.
  function buildFreeStudySession(scriptMode, rowId, selection = state.settings.mixedScripts){
    rolloverDay();
    if(scriptMode === 'mixed'){
      const {pool,scripts} = mixedReviewPlan(selection);
      const queue = pickPracticeRound(pool);
      return {queue, pos:0, correctCount:0, total:queue.length, practice:true, mixedScripts:scripts};
    }
    const scripts = scriptsForMode(scriptMode);

    const activeByScript = {};
    scripts.forEach(scriptId=>{
      activeByScript[scriptId] = activeKanaList(scriptId);
      activeByScript[scriptId].forEach(item => directionsForMode(scriptId).forEach(dir => ensureCard(item, dir)));
    });

    const pool = Object.values(state.cards).filter(c=>{
      if(!scripts.includes(c.script)) return false;
      if(c.phase === 'new' && (!isForceUnlocked(c.script, c.rowId) || heldForDrawing(c))) return false;
      if(!activeByScript[c.script].find(a=>a.kana===c.kana)) return false;
      if(!directionsForMode(c.script).includes(c.direction)) return false;
      if(rowId && rowId !== 'all' && c.rowId !== rowId) return false;
      return true;
    });
    /* Practising everything comes in short rounds (one row is short already). */
    const practice = !rowId || rowId === 'all';
    const queue = practice ? pickPracticeRound(pool) : pool;
    if(!practice) orderPrompts(queue);
    return { queue, pos:0, correctCount:0, total:queue.length, naturalSliceByScript:{}, practice };
  }

  /* Practice rounds: PRACTICE_ROUND cards, the weakest first (leeches, then
     cards still being learned, then ones often missed, then the review cards
     nearest their due date), one direction per character. "Keep studying"
     carries on with characters not yet practised in this sitting
     (practiceSeen); once all have had a turn it starts over, now preferring
     the direction each one hasn't had (practiceCards). Starting from Home is
     a new sitting. */
  const PRACTICE_ROUND = 10;
  const practiceSeen = new Set(), practiceCards = new Set();
  function practiceRank(c){
    if(isLeech(c)) return 0;
    if(c.phase !== 'review') return 1;
    const acc = c.reviewsCount ? c.correctCount / c.reviewsCount : 1;
    return c.lapses > 0 || acc < 0.8 ? 2 : 3;
  }
  function pickPracticeRound(pool){
    const key = c=> cardKey(c.kana, c.direction);
    const order = pool.map(c=> ({ c, r:practiceRank(c), d:c.dueDate || 0, j:Math.random() }))
      .sort((a, b)=> (a.r - b.r) || (a.r === 3 ? a.d - b.d : 0) || (a.j - b.j))
      .map(o=> o.c);
    /* One card per character, weakest character first: its weakest card,
       unless that direction was already practised this sitting. */
    const best = new Map();
    order.forEach(c=>{
      const cur = best.get(c.kana);
      if(!cur || (practiceCards.has(key(cur)) && !practiceCards.has(key(c)))) best.set(c.kana, c);
    });
    const chars = interleaveScripts([...best.values()]);
    const round = chars.filter(c=> !practiceSeen.has(c.kana)).slice(0, PRACTICE_ROUND);
    if(round.length < PRACTICE_ROUND){   // every character has had a turn: start over
      practiceSeen.clear();
      round.push(...chars.filter(c=> !round.includes(c)).slice(0, PRACTICE_ROUND - round.length));
    }
    round.forEach(c=>{ practiceSeen.add(c.kana); practiceCards.add(key(c)); });
    shuffle(round);
    return round;
  }

  // Older saves know the upcoming interval but not the gap actually passed.
  function masteryTier(card){
    if(!card || card.phase === 'new') return 'new';
    if(card.phase === 'learning' || card.phase === 'relearning') return 'learning';
    if(card.phase === 'review'){
      // reps starts at 1 after both learning and relearning. The unlock
      // flag alone doesn't show recall since the latest lapse.
      if((card.reps || 0) < 2) return 'learning';
      return card.heldDays >= 30 ? 'mature' : card.heldDays >= 7 ? 'established' : 'young';
    }
    return 'new';
  }
  const TIER_RANK = { new:0, learning:1, young:2, established:3, mature:4 };
  const TIER_LABEL = {new:'New', learning:'Learning', young:'Learned', established:'Established', mature:'Mastered'};
  /* A single representative tier per character (rather than per card) for
     the compact per-character chips — uses the WEAKER of its directions, so
     a character isn't shown as "mastered" while one direction still lags. */
  function characterTier(item, directions){
    let worst = 'mature';
    directions.forEach(dir=>{
      const c = state.cards[cardKey(item.kana, dir)];
      const t = masteryTier(c);
      if(TIER_RANK[t] < TIER_RANK[worst]) worst = t;
    });
    return worst;
  }

  /* Leech detection: a card that keeps getting forgotten despite review is a
     different problem than a card that's simply due — it needs deliberate
     extra attention, not just another routine pass through the normal queue.
     Uses data already tracked by the SRS engine (lapses, reps) rather than
     adding new bookkeeping. A card is an active leech once it has failed 3+
     times as a review card; it self-resolves once answered correctly 3 times
     since its last failure, using `reps` (which the scheduler already resets
     to 1 on re-graduating from relearning) as that "clean streak" signal —
     no manual dismiss/unflag action needed. */
  const LEECH_LAPSE_THRESHOLD = 3;
  const LEECH_RECOVERY_REPS = 3;
  function isLeech(card){
    if(!card || card.lapses < LEECH_LAPSE_THRESHOLD) return false;
    if(card.phase === 'relearning') return true;
    if(card.phase === 'review') return card.reps < LEECH_RECOVERY_REPS;
    return false;
  }

  function leechCount(scriptMode){
    const scripts = scriptsForMode(scriptMode);
    const activeByScript = {};
    scripts.forEach(scriptId=> activeByScript[scriptId] = activeKanaList(scriptId));
    return Object.values(state.cards).filter(c=>{
      if(!scripts.includes(c.script)) return false;
      if(!activeByScript[c.script].find(a=>a.kana===c.kana)) return false;
      if(!directionsForMode(c.script).includes(c.direction)) return false;
      return isLeech(c);
    }).length;
  }

  /* Same "ignore due dates, drill it now" spirit as Free Study, but scoped
     to only the currently-active leeches rather than everything studied. */
  function buildLeechSession(scriptMode){
    const scripts = scriptsForMode(scriptMode);
    const activeByScript = {};
    scripts.forEach(scriptId=> activeByScript[scriptId] = activeKanaList(scriptId));
    const pool = Object.values(state.cards).filter(c=>{
      if(!scripts.includes(c.script)) return false;
      if(!activeByScript[c.script].find(a=>a.kana===c.kana)) return false;
      if(!directionsForMode(c.script).includes(c.direction)) return false;
      return isLeech(c);
    });
    orderPrompts(pool);
    return { queue:pool, pos:0, correctCount:0, total:pool.length, naturalSliceByScript:{} };
  }

  function startLeechDrill(scriptMode){
    session = applySessionLimits(buildLeechSession(scriptMode));
    session.scriptMode = scriptMode;
    beginSession();
  }

  function startFreeStudy(scriptMode, rowId, cont, selection){
    if(!cont){ practiceSeen.clear(); practiceCards.clear(); }   // a new sitting; "Keep studying" passes cont
    session = applySessionLimits(buildFreeStudySession(scriptMode, rowId, selection));
    session.scriptMode = scriptMode;
    beginSession();
  }

  /* Count cards for scheduling. Home also needs the number of distinct
     new characters, independent of how many directions the user studies. */
  function dueCount(scriptMode, selection){ const p = dueParts(scriptMode, selection); return p.reviews + p.prompts + p.fresh; }
  function dueParts(scriptMode, selection = state.settings.mixedScripts){
    rolloverDay();
    if(scriptMode === 'mixed') return {reviews:mixedReviewPlan(selection).total, prompts:0, fresh:0};
    const directions = directionsForMode(scriptMode);
    const now = Date.now();
    let reviews = 0, meaningStarts = 0, drawStarts = 0, forcedFreshTotal = 0;
    const forced = new Set(), natural = new Set();
    for(const item of activeKanaList(scriptMode)){
      for(const dir of directions){
        const c = ensureCard(item,dir);
        if((c.phase==='review' && c.dueDate<=now) || c.phase==='learning' || c.phase==='relearning'){
          reviews++;
        } else if(isDrawStart(c)) drawStarts++;
        else if(isMeaningStart(c)) meaningStarts++;
        else if(c.phase==='new' && !heldForDrawing(c)){
          if(isForceUnlocked(scriptMode,c.rowId)){
            forcedFreshTotal++;
            forced.add(c.kana);
          } else natural.add(c.kana);
        }
      }
    }
    const prompts = drawStarts + Math.min(meaningStarts, MEANING_STARTS_PER_SESSION);
    const naturalFreshTotal = natural.size;
    const newBudget = newAllowance(scriptMode, false);
    /* A new character brings one card per direction (a kanji also its
       meaning card), except that drawing waits (heldForDrawing). */
    const drawHeld = directionsForMode().length > 1 && state.settings.kanaInputMode[scriptMode] === 'draw';
    return { reviews, prompts, full:reviews >= state.settings.reviewCap[scriptMode], waiting:naturalFreshTotal > 0,
      freshCharacters:forced.size + Math.min(newBudget, naturalFreshTotal),
      fresh:forcedFreshTotal + Math.min(newBudget, naturalFreshTotal) * (directions.length - (drawHeld ? 1 : 0)) };
  }

  /* When nothing is due right now, figure out WHEN the next thing becomes
     available, so the Study tab can show a live countdown instead of a
     flat "check back later." Two possible sources: the earliest not-yet-due
     review card, or (single-script modes only) the next daily-budget reset
     if there are still fresh characters waiting behind today's cap. Mixed
     mode never introduces new cards, so only review dates apply there.
     Returns a timestamp (ms), or null if there's genuinely nothing left
     scheduled or waiting (e.g. everything currently unlocked is mastered). */
  function localMidnight(days){
    const now = new Date();
    return new Date(now.getFullYear(), now.getMonth(), now.getDate()+days, 0, 0, 0, 0).getTime();
  }
  function nextLocalMidnight(){ return localMidnight(1); }

  function nextAvailableAt(scriptMode){
    const { reviewAt, lessonAt } = nextStudyInfo(scriptMode);
    if(reviewAt === null) return lessonAt;
    if(lessonAt === null) return reviewAt;
    return Math.min(reviewAt, lessonAt);
  }
  /* The two sources apart: the next review coming due (reviewAt), and
     midnight if new characters are waiting behind today's cap (lessonAt). */
  function nextStudyInfo(scriptMode){
    const now = Date.now();
    const checkLesson = scriptMode !== 'mixed' && state.newIntroducedToday[scriptMode] >= paceOf(scriptMode)[1];
    let earliest = null, lessonAt = null;
    // Check each active card as we get it, including on first launch.
    for(const scriptId of scriptsForMode(scriptMode)){
      const directions = directionsForMode(scriptId);
      for(const item of activeKanaList(scriptId)){
        for(const dir of directions){
          const c = ensureCard(item, dir);
          if(c.phase === 'review' && c.dueDate > now && (earliest === null || c.dueDate < earliest)){
            earliest = c.dueDate;
          }
          if(checkLesson && lessonAt === null && c.phase === 'new' && !isForceUnlocked(scriptId, c.rowId) &&
             !heldForDrawing(c) && !isDrawStart(c) && !isMeaningStart(c)){
            lessonAt = nextLocalMidnight();
          }
        }
      }
    }

    return { reviewAt:earliest, lessonAt };
  }
  /* A rough window instead of a clock: Home says "Next review this evening", not 3h 12m. */
  function fuzzyWhen(ts){
    const now = new Date(), d = new Date(ts);
    if(ts - now.getTime() < 3600e3) return 'soon';
    const days = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
    if(days <= 0) return d.getHours() >= 17 ? 'this evening' : 'later today';
    if(days === 1) return 'tomorrow';
    return 'in ' + days + ' days';
  }


  function startRowPreview(scriptId, rowId){
    const items = kanaListForScript(scriptId).filter(k=>k.rowId===rowId);
    const queue = [];
    items.forEach(item=> directionsForMode(scriptId).forEach(direction=>{
      queue.push({
        kana:item.kana, romaji:item.romaji, meaning:item.meaning, script:item.script,
        rowId:item.rowId, rowIndex:item.rowIndex, direction,
        phase:'new', interval:0, ease:2.5, reps:0, lapses:0, dueDate:null,
        reviewsCount:0, correctCount:0, lastLatency:null
      });
    }));
    orderPrompts(queue);
    session = applySessionLimits({ queue, pos:0, correctCount:0, total:queue.length, naturalSliceByScript:{} });
    session.scriptMode = scriptId;
    session.preview = true;
    session.previewItems = items;
    session.previewSeen = new Set();
    beginSession();
  }

  // Introduce a character once across directions and trace before its first
  // drawing. Even trouble spots start reviews from memory. Only older
  // checkpoints can contain multiple misses for one prompt.
  function introKind(card, cardKeyStr){
    if(session && session.preview) return session.previewSeen.has(card.kana) ? null : 'new';
    const everSeenBefore = ['production','recognition','meaning'].some(d=>{ const c = d === card.direction ? card : state.cards[cardKey(card.kana, d)]; return c && c.reviewsCount > 0; });
    if(!everSeenBefore) return 'new';
    if(card.direction === 'recognition' && card.reviewsCount === 0 && state.settings.kanaInputMode[card.script] === 'draw') return 'draw';
    if(session && session.misses && session.misses[cardKeyStr] >= 2 && !session.reintroShown.has(cardKeyStr)) return 'again';
    return null;
  }

  let introAcknowledgedKey = null;

  function acknowledgeIntro(card, cardKeyStr, kind){
    introAcknowledgedKey = cardKeyStr + ':' + kind;
    if(session.preview) session.previewSeen.add(card.kana);
    if(kind === 'again' && session.reintroShown) session.reintroShown.add(cardKeyStr);
    checkpoint();
  }

  function finishPrompt(card, key){
    if(!session.preview && !(session.practice && session.scriptMode === 'mixed') &&
        (card.phase === 'learning' || card.phase === 'relearning')) session.carriedOver.add(key);
    else session.carriedOver.delete(key);
    session.finishedKeys.add(key);
  }

  function cardActions(card, cardKeyStr){
    const startTime = Date.now();
    // Store the position so resuming cannot turn a hint into unaided recall.
    const round = session, position = session.pos;
    function useHint(){
      session.hintAt = session.pos;
      checkpoint();
    }
    /* Everything one answer changes, so a typed answer marked wrong can be
       undone and re-graded as correct ("I typed it right"). */
    function takeSnapshot(){
      return {
        card: JSON.parse(JSON.stringify(card)),
        totals: Object.assign({}, state.totals),
        pos: session.pos,
        correctCount: session.correctCount,
        carriedOver: new Set(session.carriedOver),
        finishedKeys: new Set(session.finishedKeys),
        firstResult: Object.assign({}, session.firstResult),
        misses: Object.assign({}, session.misses),
        recent: (state.recent[card.script] || []).slice(),
        recall: state.recall.slice(),
        answers: session.answers
      };
    }
    function restoreSnapshot(snap){
      Object.keys(card).forEach(k=>{ if(!(k in snap.card)) delete card[k]; });
      Object.assign(card, snap.card);
      state.totals = Object.assign({}, snap.totals);
      session.pos = snap.pos;
      session.correctCount = snap.correctCount;
      session.carriedOver = new Set(snap.carriedOver);
      session.finishedKeys = new Set(snap.finishedKeys);
      session.firstResult = Object.assign({}, snap.firstResult);
      session.misses = Object.assign({}, snap.misses);
      state.recent[card.script] = snap.recent.slice();
      state.recall = snap.recall.slice();
      session.answers = snap.answers;
    }

    function applyAnswer(correct, reviewMs = 0){
      if(session !== round || session.pos !== position || session.queue[position] !== card) return;
      // Reading the previous answer shouldn't change this card's review interval.
      const latency = Math.max(0, Date.now() - startTime - reviewMs);
      const assisted = session.hintAt === session.pos;
      const recalled = correct && !assisted;
      // One observation per scheduled review. A hinted answer can leave
      // the date unchanged, even across sessions. Ignore subsequent tries.
      if(session.scheduled && card.phase === 'review' && card.dueDate <= Date.now() &&
          card.lastRecallDate !== card.dueDate && !session.finishedKeys.has(cardKeyStr) && !recentlyCued(card)){
        card.lastRecallDate = card.dueDate;
        if(!assisted){
          // Credit the gap just demonstrated, never the next scheduled gap.
          const gap = card.interval + (Date.now() - card.dueDate) / 86400000;
          if(correct) card.heldDays = Math.max(card.heldDays || 0, Math.floor(gap));
          const mode = card.direction === 'production' ? 'reading' : card.direction === 'meaning' ? 'meaning'
            : state.settings.kanaInputMode[card.script] === 'draw' ? 'drawing' : 'choice';
          state.recall.push({mode,correct});
          if(state.recall.length > progress.RECALL_WINDOW) state.recall.shift();
        }
      }
      if(session.scheduled && card.phase === 'new'){
        rolloverDay();
        const list = session.naturalSliceByScript[card.script] || [];
        const i = list.indexOf(card.kana);
        if(i >= 0){
          list.splice(i,1); // a second direction or typo override cannot charge twice
          state.newIntroducedToday[card.script]++;
        }
      }
      if(!session.preview) graded(card, correct, latency, assisted);
      session.pos++;
      session.answers++;
      if(recalled) session.correctCount++;
      if(!(cardKeyStr in session.firstResult)){
        session.firstResult[cardKeyStr] = recalled;
        /* The script's recent first tries, for readiness(): regular lessons and
           reviews only (practice rounds pick the weakest cards on purpose). */
        if(session.scheduled){
          const r = state.recent[card.script] || (state.recent[card.script] = []);
          r.push(recalled);
          if(r.length > RECENT_N) r.splice(0, r.length - RECENT_N);
        }
      }
      if(!correct) session.misses[cardKeyStr] = (session.misses[cardKeyStr] || 0) + 1;
      finishPrompt(card,cardKeyStr);
      checkpoint();
    }
    return {takeSnapshot, restoreSnapshot, applyAnswer, useHint};
  }

  function endSession(){
    if(!session || session.preview) return;
    delete state.pendingSession;
    if(!session.answers) persistState();
  }
  function clearSession(){
    session = null;
    introAcknowledgedKey = null;
  }
  function discardPendingSession(){
    clearSession();
    delete state.pendingSession;
    persistState();
  }
  function sessionRewards(perfect10){
    /* Award once per session, even if this screen is drawn again. */
    if(!session.stickersAwarded){
      session.stickersAwarded = true;
      const comeback = (session.startLeeches || []).some(k=>{ const c = state.cards[k]; return c && !isLeech(c) && c.phase === 'review'; });
      const awarded = awardAchievements({ perfect10, comeback });
      session.newStickers = awarded.stickers;
      session.creditGain += awarded.credits;
    }
    return session.newStickers || [];
  }

  return Object.freeze({
    get session(){ return session; },
    get introAcknowledgedKey(){ return introAcknowledgedKey; },
    buildSession, startSession, startPlannedSession, startFreeStudy, startLeechDrill, startRowPreview, endSession, clearSession,
    resumable, resumeSession, discardPendingSession, introKind, acknowledgeIntro, cardActions, sessionRewards,
    mixedReviewPlan, readiness, hasStudiedDirection, masteryTier, TIER_RANK, TIER_LABEL, characterTier, isLeech, leechCount,
    learnedKeySet, unlockedKeySet, milestonesBetween, dueCount, dueParts, nextAvailableAt, nextStudyInfo, fuzzyWhen
  });
}
