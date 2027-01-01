"use strict";

// Shared by the page and the short-lived worker for capsule rewards.
function createStickerRenderer(stiCanvas){
  const stiClamp = (v, a = -1, b = 1)=> Math.max(a, Math.min(b, v));
  /* Crop an image to its non-transparent pixels, scaled to at most max px. */
  function stiTrim(img, max){
    const k = Math.min(1, max / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * k)), h = Math.max(1, Math.round(img.height * k));
    const c = stiCanvas(w, h), x = c.getContext('2d', { willReadFrequently:true });
    x.drawImage(img, 0, 0, w, h);
    const p = x.getImageData(0, 0, w, h).data;
    let x0 = w, y0 = h, x1 = -1, y1 = -1;
    for(let y = 0; y < h; y++) for(let X = 0; X < w; X++) if(p[(y * w + X) * 4 + 3] > 12){ if(X < x0) x0 = X; if(X > x1) x1 = X; if(y < y0) y0 = y; if(y > y1) y1 = y; }
    if(x1 < 0) return null;
    const t = stiCanvas(x1 - x0 + 1, y1 - y0 + 1);
    t.getContext('2d').drawImage(c, -x0, -y0);
    return t;
  }
  /* Grow a white silhouette by r px, drawn at offsets around a circle. */
  function stiDilate(src, r){
    const c = stiCanvas(src.width, src.height), x = c.getContext('2d');
    for(const rr of [r, r * 0.66, r * 0.33]){
      const n = Math.max(16, Math.round(rr * 2));
      for(let i = 0; i < n; i++){ const a = i / n * Math.PI * 2; x.drawImage(src, Math.cos(a) * rr, Math.sin(a) * rr); }
    }
    x.drawImage(src, 0, 0);
    return c;
  }
  /* The die-cut shape: the silhouette grown by r, with narrow gaps and inner
     corners filled in smooth curves, as a real cutter would (grown by r + e,
     then shrunk back by e). Measured with an exact distance transform, so the
     outline is continuous and crisp: stamping the silhouette around a circle
     left feathered streaks off thin hair strands. Done on a padded grid so the
     shrink also works at the canvas edges. */
  const STI_FAR = 1e20;
  /* Squared Euclidean distance transform in place (Felzenszwalb and
     Huttenlocher): f holds 0 on the source pixels and STI_FAR elsewhere. */
  function stiEDT(f, W, H){
    const n = Math.max(W, H), v = new Int32Array(n), z = new Float64Array(n + 1), g = new Float64Array(n), d = new Float64Array(n);
    const pass = len=>{
      let k = 0; v[0] = 0; z[0] = -STI_FAR; z[1] = STI_FAR;
      for(let q = 1; q < len; q++){
        let s = ((g[q] + q * q) - (g[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]);
        while(s <= z[k]){ k--; s = ((g[q] + q * q) - (g[v[k]] + v[k] * v[k])) / (2 * q - 2 * v[k]); }
        k++; v[k] = q; z[k] = s; z[k + 1] = STI_FAR;
      }
      k = 0;
      for(let q = 0; q < len; q++){ while(z[k + 1] < q) k++; const t = q - v[k]; d[q] = t * t + g[v[k]]; }
    };
    for(let x = 0; x < W; x++){ for(let y = 0; y < H; y++) g[y] = f[y * W + x]; pass(H); for(let y = 0; y < H; y++) f[y * W + x] = d[y]; }
    for(let y = 0; y < H; y++){ const o = y * W; for(let x = 0; x < W; x++) g[x] = f[o + x]; pass(W); for(let x = 0; x < W; x++) f[o + x] = d[x]; }
    return f;
  }
  function stiDieCut(sil, r){
    const e = Math.round(r * 1.5), p = r + e + 2, W = sil.width, H = sil.height, PW = W + p * 2, PH = H + p * 2;
    const a = sil.getContext('2d', { willReadFrequently:true }).getImageData(0, 0, W, H).data;
    const f = new Float64Array(PW * PH).fill(STI_FAR);
    /* Faint pixels count too: shrunk to a 256 px tile, a thin line (A021's
       bowstring) is only partly opaque, and leaving it out opens up the area it encloses. */
    for(let y = 0; y < H; y++) for(let x = 0; x < W; x++) if(a[(y * W + x) * 4 + 3] >= 32) f[(y + p) * PW + x + p] = 0;
    stiEDT(f, PW, PH);
    const R2 = (r + e) * (r + e);
    for(let i = 0; i < f.length; i++) f[i] = f[i] <= R2 ? STI_FAR : 0;   // now: 0 outside the grown shape
    /* Fill holes: background that doesn't reach the edge (inside a tennis racket,
       between a basket's weave) becomes sticker paper, as on a real die-cut sticker. */
    const seen = new Uint8Array(f.length), q = new Int32Array(f.length);
    let qh = 0, qt = 0;
    const push = i=>{ if(!seen[i] && f[i] === 0){ seen[i] = 1; q[qt++] = i; } };
    for(let x = 0; x < PW; x++){ push(x); push((PH - 1) * PW + x); }
    for(let y = 0; y < PH; y++){ push(y * PW); push(y * PW + PW - 1); }
    while(qh < qt){
      const i = q[qh++], x = i % PW;
      if(x > 0) push(i - 1);
      if(x < PW - 1) push(i + 1);
      if(i >= PW) push(i - PW);
      if(i < f.length - PW) push(i + PW);
    }
    for(let i = 0; i < f.length; i++) if(f[i] === 0 && !seen[i]) f[i] = STI_FAR;
    stiEDT(f, PW, PH);
    const out = stiCanvas(W, H), ox = out.getContext('2d'), img = ox.createImageData(W, H), od = img.data;
    for(let y = 0; y < H; y++) for(let x = 0; x < W; x++){
      const i = (y * W + x) * 4;
      od[i] = od[i + 1] = od[i + 2] = 255;
      od[i + 3] = Math.round(stiClamp(Math.sqrt(f[(y + p) * PW + x + p]) - e + 0.5, 0, 1) * 255);
    }
    ox.putImageData(img, 0, 0);
    return out;
  }
  /* Art placed on a square canvas with room for the die-cut edge, plus its white silhouette. */
  function stiPlace(src, S){
    const pad = S * 0.07, k = Math.min((S - pad * 2) / src.width, (S - pad * 2) / src.height);
    const w = src.width * k, h = src.height * k;
    const art = stiCanvas(S, S); art.getContext('2d').drawImage(src, (S - w) / 2, (S - h) / 2, w, h);
    const sil = stiCanvas(S, S), sx = sil.getContext('2d', { willReadFrequently:true });
    sx.drawImage(art, 0, 0); sx.globalCompositeOperation = 'source-in'; sx.fillStyle = '#fff'; sx.fillRect(0, 0, S, S);
    return { art, sil };
  }
  /* The keyline: a soft dark line just outside the art. Gaps narrower than
     about 2c (between a racket's strings) are sealed first, so the line runs
     round them instead of filling them and hiding the paper behind. */
  function stiKeyline(sil, r, c){
    const W = sil.width, H = sil.height, p = Math.ceil(c) + 2, PW = W + p * 2, PH = H + p * 2;
    const seal = stiCanvas(W, H), sx = seal.getContext('2d', { willReadFrequently:true });
    sx.drawImage(sil, 0, 0);
    const img = sx.getImageData(0, 0, W, H), a = img.data;
    const f = new Float64Array(PW * PH).fill(STI_FAR);
    for(let y = 0; y < H; y++) for(let x = 0; x < W; x++) if(a[(y * W + x) * 4 + 3] >= 32) f[(y + p) * PW + x + p] = 0;
    stiEDT(f, PW, PH);
    for(let i = 0; i < f.length; i++) f[i] = f[i] <= c * c ? STI_FAR : 0;   // 0 outside the silhouette grown by c
    stiEDT(f, PW, PH);
    /* Shrunk back by c, that's the silhouette with narrow gaps closed. Only its
       inside is made solid (1.5 px in from its edge), so the outer edge stays soft. */
    for(let y = 0; y < H; y++) for(let x = 0; x < W; x++) if(Math.sqrt(f[(y + p) * PW + x + p]) - c > 1.5) a[(y * W + x) * 4 + 3] = 255;
    sx.putImageData(img, 0, 0);
    const key = stiDilate(seal, r), kx = key.getContext('2d');
    kx.globalCompositeOperation = 'destination-out'; kx.drawImage(seal, 0, 0);
    return key;
  }

  /* Everything the inspect view needs for one sticker: the art (1024 px) and,
     at 512 px, the die-cut shape (and its mirror for the back), a thin ring
     for the edge light, a keyline between art and edge, the dark linework for
     spot gloss, the effects mask (eases off on the art's brightest areas so
     highlights keep their detail), glint spots, and where the back text fits.
     Return blobs to the page so their URLs outlive the rendering worker. */
  async function stiBuild(src){
    const S = 1024, M = 512;
    const art = stiPlace(src, S).art;
    const { art:artM, sil } = stiPlace(src, M);
    const shape = stiDieCut(sil, Math.round(M * 0.032));
    const back = stiCanvas(M, M), bx = back.getContext('2d');
    bx.translate(M, 0); bx.scale(-1, 1); bx.drawImage(shape, 0, 0);
    const out = stiCanvas(M, M), ox = out.getContext('2d');
    ox.fillStyle = '#fff'; ox.fillRect(0, 0, M, M); ox.globalCompositeOperation = 'destination-out'; ox.drawImage(shape, 0, 0);
    const ring = stiDilate(out, 3), rx = ring.getContext('2d');
    rx.globalCompositeOperation = 'destination-in'; rx.drawImage(shape, 0, 0);
    const key = stiKeyline(sil, 1.6, M * 0.006);
    const lines = stiCanvas(M, M), lx = lines.getContext('2d'), fxm = stiCanvas(M, M), fx = fxm.getContext('2d');
    const ad = artM.getContext('2d', { willReadFrequently:true }).getImageData(0, 0, M, M).data;
    const sd = shape.getContext('2d', { willReadFrequently:true }).getImageData(0, 0, M, M).data;
    const ld = lx.createImageData(M, M), fd = fx.createImageData(M, M);
    for(let i = 0; i < ad.length; i += 4){
      const L = (ad[i] * 0.3 + ad[i + 1] * 0.59 + ad[i + 2] * 0.11) / 255, A = ad[i + 3] / 255;
      ld.data[i] = ld.data[i + 1] = ld.data[i + 2] = 255;
      ld.data[i + 3] = A * 255 * stiClamp((0.34 - L) / 0.12, 0, 1);
      const hi = stiClamp((L - 0.62) / 0.28, 0, 1);
      fd.data[i] = fd.data[i + 1] = fd.data[i + 2] = 255;
      fd.data[i + 3] = sd[i + 3] * (1 - A * hi * hi * 0.8);
    }
    lx.putImageData(ld, 0, 0); fx.putImageData(fd, 0, 0);
    /* For the back text: each row's widest solid run of the mirrored shape,
       on a 96-row grid (stiFitBack places the text inside it). */
    const RG = 96, rs = stiCanvas(RG, RG), rx2 = rs.getContext('2d', { willReadFrequently:true });
    rx2.drawImage(back, 0, 0, RG, RG);
    const rd = rx2.getImageData(0, 0, RG, RG).data, runs = [];
    for(let y = 0; y < RG; y++){
      let bs = 0, bl = 0, s = -1;
      for(let x = 0; x <= RG; x++){
        if(x < RG && rd[(y * RG + x) * 4 + 3] > 200){ if(s < 0) s = x; }
        else if(s >= 0){ if(x - s > bl){ bl = x - s; bs = s; } s = -1; }
      }
      runs.push([bs, bs + bl]);
    }
    /* Coarse 48×48 map of the art for the Legendary glint spots. */
    const G = 48, small = stiCanvas(G, G), mx = small.getContext('2d', { willReadFrequently:true });
    mx.drawImage(artM, 0, 0, G, G);
    const ad2 = mx.getImageData(0, 0, G, G).data, pts = [];
    for(let i = 0; i < G * G; i++) if(ad2[i * 4 + 3] > 200) pts.push([(i % G + 0.5) / G * 100, (Math.floor(i / G) + 0.5) / G * 100]);
    const blobs = await Promise.all([art, shape, back, ring, key, lines, fxm].map(c=>
      c.convertToBlob ? c.convertToBlob() :
        new Promise((ok,no)=>c.toBlob(b=>b ? ok(b) : no(new Error('toBlob')), 'image/png'))
    ));
    return {blobs, pts, runs};
  }
  return {stiClamp, stiTrim, stiPlace, stiDieCut, stiKeyline, stiBuild};
}

if(typeof DedicatedWorkerGlobalScope !== 'undefined' && self instanceof DedicatedWorkerGlobalScope){
  const renderer = createStickerRenderer((w,h)=>new OffscreenCanvas(w,h));
  self.onmessage = async ({data:bitmap})=>{
    try {
      const trimmed = renderer.stiTrim(bitmap,1024);
      self.postMessage(trimmed ? await renderer.stiBuild(trimmed) : null);
    } catch {
      self.postMessage(null);
    } finally {
      bitmap.close();
    }
  };
}

function createStickers(data, progress, {learnedKeySet, armBack, maybeDisarm, openStInfo}){
  const {SCRIPT_DEFS, ENABLED_SCRIPTS, kanaListForScript, isRowEnabled} = data;
  const {state, streakDays, todayStr, persistState} = progress;
  const $main = document.getElementById('main');

  /* ============================= STICKERS =============================
     Two kinds:
     - Achievement stickers, earned by meeting a goal (checked at the end of
       each real session). Grouped in sets; each has a rarity (a difficulty
       proxy), an unlock hint, and a flavor line (empty until the art exists).
     - Collection stickers, pulled at random with credits. The first answer of
       the day in each script gives credits (SCRIPT_CREDITS: hiragana 1,
       katakana 2, kanji 2; DAILY_CREDITS at most), plus 1 on every 7th streak day. A pull costs
       PULL_COST. Repeats refund tokens and increase luck.
     Art: stickers/<id>.png (transparent cutouts). Until a file exists a
     placeholder tile is shown; locked stickers show the art as a silhouette.
     To add a name or flavor line, fill in the fields below. */
  const STICKER_SETS = [
    { id:'kana',     label:'Kana-chan' },
    { id:'general',  label:'General' },
    { id:'hiragana', label:'Hiragana' },
    { id:'katakana', label:'Katakana' },
    { id:'kanji',    label:'Kanji' }
  ];
  const RARITY_LABEL = { common:'Common', uncommon:'Uncommon', rare:'Rare', ssr:'SSR', legendary:'Legendary' };
  const RARITY_ORDER = ['common','uncommon','rare','ssr','legendary'];

  function scriptLearnedCount(ctx, script){ return [...ctx.learned].filter(k=> k.startsWith(script + '|')).length; }
  function scriptAllLearned(ctx, script){
    if(!ENABLED_SCRIPTS.includes(script)) return false;
    /* Base rows only, so turning on an extra row never takes this out of reach. */
    const baseRows = new Set(SCRIPT_DEFS[script].rows.filter(r=> !r.extra && !r.branch).map(r=> r.id));
    const all = kanaListForScript(script).filter(i=> baseRows.has(i.rowId));
    return all.length > 0 && all.every(i=> ctx.learned.has(script + '|' + i.kana));
  }
  /* Every character in one row (used for the youon rows and the travel branch). */
  function rowAllLearned(ctx, script, rowId){
    if(!ENABLED_SCRIPTS.includes(script)) return false;
    const items = kanaListForScript(script).filter(i=> i.rowId === rowId);
    return items.length > 0 && items.every(i=> ctx.learned.has(script + '|' + i.kana));
  }
  function scriptRowLearned(ctx, script){
    if(!ENABLED_SCRIPTS.includes(script)) return false;
    const items = kanaListForScript(script);
    return SCRIPT_DEFS[script].rows.filter(isRowEnabled).some(row=>{
      const rowItems = items.filter(i=> i.rowId === row.id);
      return rowItems.length > 0 && rowItems.every(i=> ctx.learned.has(script + '|' + i.kana));
    });
  }

  const ACHIEVEMENT_STICKERS = [
    { id:'A001',             set:'general', name:'First steps',  rarity:'common',   hint:'Finish a session',          flavor:'', test: c=> c.sessions >= 1 },
    { id:'A002',             set:'general', name:'3 days',       rarity:'common',   hint:'Study 3 days in a row',     flavor:'', test: c=> c.streak >= 3 },
    { id:'A003',             set:'general', name:'7 days',       rarity:'uncommon', hint:'Study 7 days in a row',     flavor:'', test: c=> c.streak >= 7 },
    { id:'A004',             set:'general', name:'30 days',      rarity:'ssr',      hint:'Study 30 days in a row',    flavor:'', test: c=> c.streak >= 30 },
    { id:'A005',             set:'general', name:'Perfect',      rarity:'uncommon', hint:'Get every card right first try (10+ cards)', flavor:'', test: c=> c.perfect10 },
    { id:'A006',             set:'general', name:'Comeback',     rarity:'rare',     hint:'Clear a trouble spot',      flavor:'', test: c=> c.comeback },
    { id:'A007',             set:'general', name:'100 reviews',  rarity:'common',   hint:'Answer 100 cards',          flavor:'', test: c=> c.reviews >= 100 },
    /* Added later, so their codes come after A023; listed here to keep the review ladder in order. */
    { id:'A024',             set:'general', name:'250 reviews',  rarity:'uncommon', hint:'Answer 250 cards',          flavor:'', test: c=> c.reviews >= 250 },
    { id:'A025',             set:'general', name:'500 reviews',  rarity:'uncommon', hint:'Answer 500 cards',          flavor:'', test: c=> c.reviews >= 500 },
    { id:'A026',             set:'general', name:'750 reviews',  rarity:'rare',     hint:'Answer 750 cards',          flavor:'', test: c=> c.reviews >= 750 },
    { id:'A008',             set:'general', name:'1000 reviews', rarity:'ssr',      hint:'Answer 1,000 cards',        flavor:'', test: c=> c.reviews >= 1000 },
    { id:'A009',             set:'hiragana', name:'First row',    rarity:'common',   hint:'Learn a full hiragana row', flavor:'', test: c=> scriptRowLearned(c,'hiragana') },
    { id:'A010',             set:'hiragana', name:'10 learned',   rarity:'uncommon',   hint:'Learn 10 hiragana',         flavor:'', test: c=> scriptLearnedCount(c,'hiragana') >= 10 },
    { id:'A011',             set:'hiragana', name:'25 learned',   rarity:'rare', hint:'Learn 25 hiragana',         flavor:'', test: c=> scriptLearnedCount(c,'hiragana') >= 25 },
    { id:'A012',             set:'hiragana', name:'All hiragana', rarity:'legendary', hint:'Learn every hiragana',      flavor:'', test: c=> scriptAllLearned(c,'hiragana') },
    { id:'A013',             set:'hiragana', name:'Youon',        rarity:'rare',     hint:'Learn every hiragana youon', flavor:'', test: c=> rowAllLearned(c,'hiragana','youon') && rowAllLearned(c,'hiragana','youon2') },
    { id:'A014',             set:'katakana', name:'First row',    rarity:'common',   hint:'Learn a full katakana row', flavor:'', test: c=> scriptRowLearned(c,'katakana') },
    { id:'A015',             set:'katakana', name:'10 learned',   rarity:'uncommon',   hint:'Learn 10 katakana',         flavor:'', test: c=> scriptLearnedCount(c,'katakana') >= 10 },
    { id:'A016',             set:'katakana', name:'25 learned',   rarity:'rare', hint:'Learn 25 katakana',         flavor:'', test: c=> scriptLearnedCount(c,'katakana') >= 25 },
    { id:'A017',             set:'katakana', name:'All katakana', rarity:'legendary', hint:'Learn every katakana',      flavor:'', test: c=> scriptAllLearned(c,'katakana') },
    { id:'A018',             set:'katakana', name:'Youon',        rarity:'rare',     hint:'Learn every katakana youon', flavor:'', test: c=> rowAllLearned(c,'katakana','youon') && rowAllLearned(c,'katakana','youon2') },
    { id:'A019',             set:'kanji',   name:'First kanji',  rarity:'uncommon',   hint:'Learn a kanji',             flavor:'', test: c=> scriptLearnedCount(c,'kanji') >= 1 },
    { id:'A020',             set:'kanji',   name:'10 learned',   rarity:'rare', hint:'Learn 10 kanji',            flavor:'', test: c=> scriptLearnedCount(c,'kanji') >= 10 },
    { id:'A021',             set:'kanji',   name:'25 learned',   rarity:'rare',     hint:'Learn 25 kanji',            flavor:'', test: c=> scriptLearnedCount(c,'kanji') >= 25 },
    { id:'A022',             set:'kanji',   name:'All kanji',    rarity:'legendary',      hint:'Learn every kanji',         flavor:'', test: c=> scriptAllLearned(c,'kanji') },
    { id:'A023',             set:'kanji',   name:'Travel kanji', rarity:'ssr',      hint:'Learn every travel kanji',  flavor:'', test: c=> rowAllLearned(c,'kanji','travel') }
  ];
  /* Collection pool: 16 Common, 8 Uncommon, 3 Rare, 3 SSR, 1 Legendary
     (G001–G016, G017–G024, G025–G027, G028–G030, G031). Names and flavor
     come with the art; until then they show as numbers. */
  const GACHA_STICKERS = Array.from({ length:31 }, (_, i)=>({
    id: 'G' + String(i+1).padStart(3,'0'),
    num: i + 1,
    rarity: i < 16 ? 'common' : i < 24 ? 'uncommon' : i < 27 ? 'rare' : i < 30 ? 'ssr' : 'legendary',
    name: '',
    flavor: ''
  }));
  /* Luck and refunds are applied by pullSticker below. */
  const GACHA_WEIGHTS = { common:60, uncommon:25, rare:12, ssr:3, legendary:1 };
  /* Kana-chan set: her Home poses, owned from the start (granted, and marked seen,
     by ensureStickerState). The art is her Home picture, mascot/kana-<pose>.png,
     so there is no separate file in stickers/. */
  const KANA_STICKERS = [
    ['K001', "I'm Kana!",    'wave'],
    ['K002', 'Nice!',        'thumbs'],
    ['K003', 'Five minutes', 'stopwatch'],
    ['K004', 'Bedtime',      'pillow'],
    ['K005', 'Study time',   'book'],
    ['K006', 'Taking notes', 'write'],
    ['K007', 'Guess what?',  'playful']
  ].map(([id, name, pose])=> ({ id, set:'kana', name, pose, rarity:'common', hint:'', flavor:'' }));
  const ALL_STICKERS = [...KANA_STICKERS, ...ACHIEVEMENT_STICKERS, ...GACHA_STICKERS];
  function stickerById(id){ return ALL_STICKERS.find(s=> s.id === id); }
  function stickerSrc(st){ return st.pose ? `mascot/kana-${st.pose}.png` : `stickers/${st.id}.png`; }
  function isGacha(st){ return st.id[0] === 'G'; }
  function stickerName(st){ return st.name || (isGacha(st) ? '#' + st.num : ''); }

  /* save=false grants the Kana-chan set in memory only (start-up, so a save
     that failed to load is never overwritten before the user does anything). */
  function ensureStickerState(save = true, target = state){
    if(!target.stickers || typeof target.stickers !== 'object') target.stickers = {};
    const s = target.stickers;
    if(!s.earned || typeof s.earned !== 'object') s.earned = {};
    if(typeof s.credits !== 'number') s.credits = 0;
    if(typeof s.sessions !== 'number') s.sessions = 0;
    if(typeof s.luck !== 'number') s.luck = 0;   // repeats since the last new Collection sticker
    if(!s.seen || typeof s.seen !== 'object') s.seen = {};
    const missing = KANA_STICKERS.filter(st=> !s.earned[st.id]);
    if(missing.length){
      const t = Date.now();
      missing.forEach(st=>{ s.earned[st.id] = t; s.seen[st.id] = t; });
      if(save) persistState();
    }
    return s;
  }

  /* Creator mode: shows every sticker and replays the unlock moment. Kept in
     its own localStorage key, so it is never part of progress or Export. */
  function isCreator(){ try { return localStorage.getItem('kanaTrainerCreator') === '1'; } catch(e){ return false; } }
  function setCreator(on){ try { on ? localStorage.setItem('kanaTrainerCreator','1') : localStorage.removeItem('kanaTrainerCreator'); } catch(e){} }

  /* Called when a day's first graded answer is recorded. */
  /* Credits: the day's first answer in each script earns that script's
     amount (they stack), and every 7th streak day adds 1. A pull costs
     PULL_COST. Study earns DAILY_CREDITS at most; the streak bonus is extra. */
  const SCRIPT_CREDITS = { hiragana:1, katakana:2, kanji:2 };
  const DAILY_CREDITS = 2;      // most that study earns in a day, so the collection lasts
  const WELCOME_CREDITS = 5;    // one pull, for finishing the very first session
  const PULL_COST = 5;
  function grantCredits(script, firstToday){
    const s = ensureStickerState();
    const streak = firstToday ? streakDays() : 0;
    let earned = streak > 0 && streak % 7 === 0 ? 1 : 0;
    if(!s.scriptDays || typeof s.scriptDays !== 'object') s.scriptDays = {};
    const today = todayStr();
    if(s.scriptDays[script] !== today){
      const earnedToday = ()=> Math.min(DAILY_CREDITS, ENABLED_SCRIPTS.reduce((n, id)=> n + (s.scriptDays[id] === today ? SCRIPT_CREDITS[id] : 0), 0));
      const before = earnedToday();
      s.scriptDays[script] = today;
      earned += earnedToday() - before;
    }
    s.credits += earned;
    return earned;
  }

  /* End of a real session: count it and award every achievement now met.
     Returns the new stickers, and the welcome credits after the first one. */
  function awardAchievements(info){
    const s = ensureStickerState();
    s.sessions++;
    const credits = s.sessions === 1 ? WELCOME_CREDITS : 0;
    s.credits += credits;
    const ctx = {
      sessions: s.sessions,
      streak: streakDays(),
      perfect10: !!info.perfect10,
      comeback: !!info.comeback,
      reviews: state.totals.reviews,
      learned: learnedKeySet()
    };
    const fresh = [];
    ACHIEVEMENT_STICKERS.forEach(st=>{
      if(!s.earned[st.id] && st.test(ctx)){ s.earned[st.id] = Date.now(); fresh.push(st.id); }
    });
    persistState();
    return { stickers:fresh, credits };
  }

  /* A pull draws from all 31 Collection stickers at the usual odds (60/25/12/3/1
     by rarity, split evenly inside a rarity), so repeats happen. Each repeat
     adds LUCK_STEP to the chance that the next pull is one not yet owned, and
     gives credits back by rarity (GACHA_REFUND); a new sticker resets the luck.
     In practice a fifth pull in a row is always new. Simulated: about 55 pulls
     to finish (was 31), never more than 4 repeats in a row.
     preview (Creator mode): the same draw, but free, and nothing is saved.
     Returns { st, dup, refund } or null. */
  const LUCK_STEP = 0.25;
  const GACHA_REFUND = { common:1, uncommon:2, rare:3, ssr:4, legendary:5 };
  function pullSticker(preview){
    const s = ensureStickerState();
    if(!preview && s.credits < PULL_COST) return null;
    const locked = GACHA_STICKERS.filter(st=> !s.earned[st.id]);
    if(!preview && !locked.length) return null;   // collection complete: nothing left to pull for
    const weight = st=> GACHA_WEIGHTS[st.rarity] / GACHA_STICKERS.filter(g=> g.rarity === st.rarity).length;
    const sum = list=> list.reduce((n, st)=> n + weight(st), 0);
    const total = sum(GACHA_STICKERS), lockedW = sum(locked);
    const luck = preview ? 0 : (s.luck || 0);
    const isNew = locked.length > 0 && Math.random() < Math.min(1, lockedW / total + LUCK_STEP * luck);
    const pool = isNew ? locked : GACHA_STICKERS.filter(st=> s.earned[st.id]);
    let roll = Math.random() * sum(pool), st = pool[pool.length - 1];
    for(const g of pool){ roll -= weight(g); if(roll < 0){ st = g; break; } }
    const refund = isNew ? 0 : GACHA_REFUND[st.rarity];
    if(preview) return { st, dup: !isNew, refund };
    s.credits -= PULL_COST;
    if(isNew){ s.earned[st.id] = Date.now(); s.luck = 0; }
    else { s.luck = luck + 1; s.credits += refund; }
    persistState();
    return { st, dup: !isNew, refund };
  }

  /* iOS only sends tilt after the user allows it, and only asks from a tap
     (a click or touch end). Asked on the first sticker tap or pull; if iOS
     refuses because the call wasn't from a tap, the next tap asks again. */
  let tiltAsked = false;
  function askTiltPermission(){
    if(tiltAsked) return;
    tiltAsked = true;
    if(window.DeviceOrientationEvent && typeof DeviceOrientationEvent.requestPermission === 'function'){
      DeviceOrientationEvent.requestPermission().catch(e=>{ if(e && e.name === 'NotAllowedError') tiltAsked = false; });
    }
  }

  /* Gallery and end-screen tiles. Drawn as placeholders first; once a
     sticker's art loads, hydrateStickerTiles() swaps in a small die-cut. */
  function stickerArtHtml(st, locked){
    return `<div class="st-art r-${st.rarity} ${locked?'locked':''}">
      <span class="st-ph">${locked ? '?' : '★'}</span>
      ${locked ? `<span class="st-lock">${albumIcon('lock')}</span>` : ''}
    </div>`;
  }

  /* ---------- Sticker inspect ----------
     Tapping a sticker opens it full screen as a physical die-cut sticker:
     drag (or tilt the phone) to move the light across it, hold to pick it
     up, flick sideways to spin it, double-tap to turn it over. The die-cut
     edge and the effect masks are worked out from stickers/<id>.png when a
     sticker is first opened (the last few are kept); a sticker without art
     gets a plain ★ badge. */
  const STI_MONTHS = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
  const stiReduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function stiCanvas(w, h){ const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
  function stiLoad(src){ return new Promise((ok, no)=>{ const i = new Image(); i.onload = ()=> ok(i); i.onerror = no; i.src = src; }); }
  const stiNextFrame = ()=> new Promise(r=> setTimeout(r, 0));

  /* Stand-in art for a sticker whose PNG doesn't exist yet. */
  function stiPlaceholder(){
    const c = stiCanvas(600, 600), x = c.getContext('2d');
    x.fillStyle = '#3E5A7E'; x.beginPath(); x.arc(300, 300, 270, 0, Math.PI * 2); x.fill();
    x.lineWidth = 14; x.strokeStyle = '#2A2430'; x.stroke();
    x.fillStyle = '#E9E4D8'; x.font = '700 300px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.fillText('★', 300, 318);
    return c;
  }
  const {stiClamp, stiTrim, stiPlace, stiDieCut, stiKeyline, stiBuild} = createStickerRenderer(stiCanvas);

  function stiUrls({blobs, pts, runs}){
    const urls = blobs.map(blob=>URL.createObjectURL(blob));
    const [uArt, uShape, uBack, uRing, uKey, uLines, uFxm] = urls;
    return { art:uArt, shape:uShape, back:uBack, ring:uRing, key:uKey, lines:uLines, fxm:uFxm, urls, pts, runs };
  }
  /* Where the back text goes: the largest scale (and the spot nearest the
     middle at that scale) at which a w×h box, as a fraction of the sticker,
     fits wholly inside the shape. null if it doesn't fit even tiny. */
  function stiFitBack(runs, w, h){
    const N = runs.length;
    const place = s=>{
      const bh = Math.ceil(h * s * N), bw = w * s * N;
      if(bh < 1 || bh > N) return null;
      let best = null;
      for(let y = 0; y + bh <= N; y++){
        let lo = 0, hi = N;
        for(let yy = y; yy < y + bh && hi - lo >= bw; yy++){ lo = Math.max(lo, runs[yy][0]); hi = Math.min(hi, runs[yy][1]); }
        if(hi - lo < bw) continue;
        const d = Math.abs(y + bh / 2 - N / 2);
        if(!best || d < best.d) best = { d, x:(lo + hi) / 2 / N * 100, y:(y + bh / 2) / N * 100 };
      }
      return best;
    };
    let lo = 0, hi = 1.2, got = null;
    for(let i = 0; i < 14; i++){
      const mid = (lo + hi) / 2, p = place(mid);
      if(p){ lo = mid; got = Object.assign(p, { s:mid }); } else hi = mid;
    }
    return got;
  }
  /* Built stickers, most recent last. Only a few are kept; the placeholder
     (shared by every sticker without art) is kept for the whole visit. */
  const stiCache = new Map();
  const STI_KEEP = 3;
  function stiForget(key){
    const p = stiCache.get(key);
    stiCache.delete(key);
    if(p) p.then(b=>{ if(b && !b.shared) b.urls.forEach(u=> URL.revokeObjectURL(u)); }, ()=>{});
  }
  let stiPlaceholderBuild = null;
  function stiPlaceholderArt(){
    if(!stiPlaceholderBuild) stiPlaceholderBuild = stiBuild(stiPlaceholder()).then(stiUrls).then(b=>{ b.shared = true; return b; }, e=>{ stiPlaceholderBuild = null; throw e; });
    return stiPlaceholderBuild;
  }
  // Transfer only the drawn reward. The page owns the cached blob URLs and
  // can still use the original image if the browser blocks workers or canvas.
  async function stiRenderReward(img){
    const bitmap = await createImageBitmap(img);
    let worker, timer;
    try {
      worker = new Worker('js/stickers.js');
      return await new Promise(resolve=>{
        worker.onmessage = e=>resolve(e.data);
        worker.onerror = worker.onmessageerror = ()=>resolve(null);
        timer = setTimeout(()=>resolve(null),5000);
        worker.postMessage(bitmap,[bitmap]);
      });
    } finally {
      clearTimeout(timer);
      worker?.terminate();
      bitmap.close();
    }
  }
  async function stiRender(img, reward){
    if(!img) return null;
    if(reward && typeof Worker === 'function' && typeof createImageBitmap === 'function'
        && typeof OffscreenCanvas === 'function' && OffscreenCanvas.prototype.convertToBlob){
      const result = await stiRenderReward(img).catch(()=>null);
      if(result) return stiUrls(result);
    }
    const trimmed = stiTrim(img,1024);
    return trimmed ? stiUrls(await stiBuild(trimmed)) : null;
  }
  function stiArt(st, ready){
    const src = stickerSrc(st);
    if(stiCache.has(src)){ const p = stiCache.get(src); stiCache.delete(src); stiCache.set(src, p); return p; }
    const p = Promise.all([stiLoad(src).catch(()=>null), ready])
      .then(([img])=> stiRender(img, Boolean(ready)))
      .catch(()=> null)
      .then(b=>{ if(!b){ stiCache.delete(src); return stiPlaceholderArt(); } return b; });
    stiCache.set(src, p);
    for(const k of [...stiCache.keys()].slice(0, Math.max(0, stiCache.size - STI_KEEP))) stiForget(k);
    return p;
  }

  /* Small die-cut for gallery and end-screen tiles: the edge in its rarity's
     colour, keyline, art and a fixed gloss band, baked into one image. Locked
     stickers are a dark silhouette. null when the sticker has no art yet.
     Tiles are baked one at a time so a full gallery never stalls the phone. */
  const stiTileCache = {};
  function stiBakeTile(src, rarity, locked){
    const T = 256, { art, sil } = stiPlace(src, T);
    const shape = stiDieCut(sil, Math.round(T * 0.032));
    const out = stiCanvas(T, T), o = out.getContext('2d');
    const fill = (mask, style, alpha = 1)=>{
      const t = stiCanvas(T, T), tx = t.getContext('2d');
      tx.drawImage(mask, 0, 0); tx.globalCompositeOperation = 'source-in'; tx.fillStyle = style; tx.fillRect(0, 0, T, T);
      o.globalAlpha = alpha; o.drawImage(t, 0, 0); o.globalAlpha = 1;
    };
    if(locked){ fill(shape, '#3A434C'); fill(sil, '#20262C'); return out.toDataURL(); }
    let paper = '#FBFAF6';
    if(rarity === 'ssr' || rarity === 'legendary'){
      paper = o.createLinearGradient(0, 0, T, T);
      const stops = rarity === 'ssr' ? ['#C9D1DA','#FFFFFF','#7D8794','#E6EBF0','#B4BEC9'] : ['#9C7420','#F6DC8A','#B8872A','#FFF1B8','#C9962E'];
      stops.forEach((c, i)=> paper.addColorStop(i / (stops.length - 1), c));
    }
    fill(shape, paper);
    const key = stiKeyline(sil, 1, T * 0.006);
    fill(key, '#2A2430', 0.5);
    o.drawImage(art, 0, 0);
    const gloss = o.createLinearGradient(0, 0, T, T);
    gloss.addColorStop(0.3, 'rgba(255,255,255,0)'); gloss.addColorStop(0.42, 'rgba(255,255,255,0.28)'); gloss.addColorStop(0.54, 'rgba(255,255,255,0)');
    fill(shape, gloss);
    return out.toDataURL();
  }
  let stiTileQueue = Promise.resolve();
  function stiTileUrl(st, locked, art){
    const src = stickerSrc(st), k = src + ':' + st.rarity + (locked ? ':L' : '');
    if(k in stiTileCache) return Promise.resolve(stiTileCache[k]);
    // A page change can retire a whole batch. Cache only finished tiles so
    // a later visit can request the same artwork again.
    stiTileQueue = stiTileQueue.then(async ()=>{
      // The hub stays connected underneath the animation. It is redrawn
      // after the pull, so leave any unfinished thumbnails for that render.
      if(!art.isConnected || activePull) return null;
      if(k in stiTileCache) return stiTileCache[k];
      await stiNextFrame();
      if(!art.isConnected || activePull) return null;
      try {
        const img = await stiLoad(src);
        if(!art.isConnected || activePull) return null;
        const c = stiTrim(img, 320);
        if(!c) return null;
        const url = stiBakeTile(c, st.rarity, locked);
        stiTileCache[k] = url;
        return url;
      } catch(e){ return null; }
    });
    return stiTileQueue;
  }
  function hydrateStickerTiles(root){
    root.querySelectorAll('[data-sticker]').forEach(tile=>{
      const art = tile.querySelector('.st-art'), st = stickerById(tile.dataset.sticker);
      if(!art || !st) return;
      const locked = art.classList.contains('locked');
      stiTileUrl(st, locked, art).then(url=>{
        if(!url || !art.isConnected) return;
        art.className = 'st-art cut' + (locked ? ' locked' : '');
        art.innerHTML = `<img src="${url}" alt="">${locked ? `<span class="st-lock">${albumIcon('lock')}</span>` : ''}`;
      });
    });
  }

  /* SSR textures: grey facets (each a different brightness, coloured by the
     moving rainbow), sparse glitter, and a faint repeating 仮. */
  async function stiTextures(el){
    const N = 6, T = 240, cell = T / N, c = stiCanvas(T, T), x = c.getContext('2d');
    let seed = 7; const rnd = ()=> (seed = seed * 16807 % 2147483647) / 2147483647;
    const jit = []; for(let i = 0; i < N; i++){ jit[i] = []; for(let j = 0; j < N; j++) jit[i][j] = [(rnd() - 0.5) * cell * 0.7, (rnd() - 0.5) * cell * 0.7]; }
    const P = (i, j)=> [i * cell + jit[i % N][j % N][0], j * cell + jit[i % N][j % N][1]];
    for(let i = -1; i <= N; i++) for(let j = -1; j <= N; j++){
      const ii = (i + N) % N, jj = (j + N) % N, ox = (i - ii) * cell, oy = (j - jj) * cell;
      const q = [P(ii, jj), P(ii + 1, jj), P(ii + 1, jj + 1), P(ii, jj + 1)].map(p=> [p[0] + ox, p[1] + oy]);
      for(const tri of [[q[0], q[1], q[2]], [q[0], q[2], q[3]]]){
        const g = Math.round(40 + rnd() * 215); x.fillStyle = x.strokeStyle = `rgb(${g},${g},${g})`;
        x.beginPath(); x.moveTo(...tri[0]); x.lineTo(...tri[1]); x.lineTo(...tri[2]); x.closePath(); x.fill(); x.lineWidth = 1; x.stroke();
      }
    }
    el.style.setProperty('--facets', `url(${c.toDataURL()})`);
    const glit = "<svg xmlns='http://www.w3.org/2000/svg' width='220' height='220'><filter id='g'><feTurbulence type='fractalNoise' baseFrequency='1.3' numOctaves='2' seed='4' stitchTiles='stitch'/><feColorMatrix values='0 0 0 0 1 0 0 0 0 1 0 0 0 0 1 9 0 0 0 -5.6'/></filter><rect width='100%' height='100%' filter='url(#g)'/></svg>";
    el.style.setProperty('--glit', `url("data:image/svg+xml,${encodeURIComponent(glit)}")`);
    try { await document.fonts.load('600 54px "KanaTrainer JP"', '仮'); } catch(e){}
    const k = stiCanvas(152, 152), kx = k.getContext('2d');
    kx.fillStyle = 'rgba(255,255,255,0.75)'; kx.font = '600 54px "KanaTrainer JP", sans-serif'; kx.textAlign = 'center'; kx.textBaseline = 'middle';
    for(const [px, py] of [[38, 38], [114, 114], [114, -38], [-38, 114], [190, 38], [38, 190]]) kx.fillText('仮', px, py);
    el.style.setProperty('--kanjitex', `url(${k.toDataURL()})`);
  }

  /* Motion state for the open sticker, and the elements the frame loop touches. */
  const sti = { el:null, raf:0, tx:0, ty:0, cx:0.3, cy:-0.2, held:false, hover:false, idleAt:0, motion:0,
    lift:0, lv:0, fl:0, flv:0, face:0, tgt:null, spinning:false, flip:null, flipLift:0, tk:2.5, build:null, trail:[], downAt:0, lastTap:0, locked:false, gyro:null,
    opener:null, items:null, index:0, tilt:null, shadow:null, front:null, back:null, tws:[], vars:'', showFront:true };


  /* Phone tilt. The angle the phone is held at when a sticker opens counts as
     flat. Once the phone has stayed within a few degrees of one angle for a
     moment, the baseline drifts very slowly (about 7 s) to that grip, so the
     sticker eases back to level. */
  window.addEventListener('deviceorientation', e=>{
    if(!sti.el || sti.el.hidden || e.gamma == null || e.beta == null) return;
    const now = performance.now();
    let g = sti.gyro;
    if(!g) g = sti.gyro = { bg:e.gamma, bb:e.beta, ag:e.gamma, ab:e.beta, g0:e.gamma, b0:e.beta, still:now, x:0, y:0 };
    /* Some browsers (Brave) send readings that never change. Only let the gyro
       drive the sticker once it has really moved; until then the idle sway runs. */
    if(!sti.gyroOk && Math.hypot(e.gamma - g.g0, e.beta - g.b0) > 1.5) sti.gyroOk = true;
    sti.gyroSeen = now; sti.gyroB = e.beta; sti.gyroG = e.gamma;
    if(Math.hypot(e.gamma - g.ag, e.beta - g.ab) > 2.5){ g.ag = e.gamma; g.ab = e.beta; g.still = now; }
    if(now - g.still > 1800){ g.bg += (e.gamma - g.bg) * 0.0025; g.bb += (e.beta - g.bb) * 0.0025; }
    g.x = stiClamp((e.gamma - g.bg) * sti.tk / 28); g.y = stiClamp((e.beta - g.bb) * sti.tk / 28);
  }, { passive:true });
  /* How strongly phone tilt moves the sticker: 28° of tilt ÷ this gives the
     full swing. Tuned with the slider in Creator mode and kept in its own
     localStorage key (never part of progress or Export). */
  const TILT_KEY = 'kanaTrainerTilt', TILT_DEFAULT = 2.5;
  function tiltStrength(){
    try { const v = parseFloat(localStorage.getItem(TILT_KEY)); return v >= 1 && v <= 5 ? v : TILT_DEFAULT; } catch(e){ return TILT_DEFAULT; }
  }
  function setTiltStrength(v){
    sti.tk = stiClamp(v, 1, 5);
    try { localStorage.setItem(TILT_KEY, String(sti.tk)); } catch(e){}
  }
  sti.tk = tiltStrength();

  function stiKick(v){
    sti.tgt = null; sti.flip = null;
    if(stiReduce){ sti.fl = sti.face + Math.round((sti.fl - sti.face) / 360) * 360; sti.flv = 0; sti.spinning = false; return; }
    sti.flv += v; sti.spinning = true;
  }
  /* Double-tap: a clean, timed half-turn to the other face (no coasting).
     It rises a little mid-turn, like a sticker turned over by hand. */
  function stiFlipOver(){
    if(sti.locked) return;
    sti.face = 180 - sti.face;
    // Only a deliberate flip changes the caption. A flick can cross either face many times.
    const back = sti.face === 180;
    sti.el.classList.toggle('turned', back);
    sti.el.querySelector('.st-flip').setAttribute('aria-pressed', String(back));
    sti.spinning = false; sti.flv = 0; sti.tgt = null;
    const dir = sti.face ? 1 : -1;
    let d = ((dir * (sti.face - sti.fl)) % 360 + 360) % 360;
    if(d > 180) d -= 360;   // mid-spin, past the face: take the short way
    if(Math.abs(d) < 1) d = 0;
    if(stiReduce || !d){ sti.fl += dir * d; sti.flip = null; return; }
    sti.flip = { from:sti.fl, to:sti.fl + dir * d, t0:performance.now(), dur:520, lift0:sti.flipLift };
  }
  /* Legendary glints: a few sparkle spots on the art (on, or cleared). */
  function stiGlints(b, on){
    const box = sti.el && sti.el.querySelector('.sti-tws');
    if(!box) return;
    box.innerHTML = '';
    sti.tws = [];
    if(!on || !b || !b.pts || !b.pts.length) return;
    box.innerHTML = Array.from({ length:14 }, ()=>{
      const [px, py] = b.pts[Math.floor(Math.random() * b.pts.length)];
      return `<span class="sti-tw" style="left:${px}%;top:${py}%"></span>`;
    }).join('');
    sti.tws = [...box.children].map(n=> ({ el:n, ax:(Math.random() * 2 - 1) * 0.7, ay:(Math.random() * 2 - 1) * 0.5, hot:0 }));
  }
  function stiClose(){
    if(!sti.el || sti.el.hidden) return;
    sti.el.close();
    sti.el.hidden = true;
    maybeDisarm();
    const {items,index} = sti;
    sti.items = null;
    if(items && stickerView === 'all'){
      const page = Math.floor(index / PAGE_SIZE);
      if(page !== albumPage) return showAlbumPage(page, `[data-sticker="${items[index].id}"]`);
    }
    if(items) sti.opener = $main.querySelector(`[data-sticker="${items[index].id}"]`) || sti.opener;
    if(sti.opener && sti.opener.isConnected) try { sti.opener.focus({ preventScroll:true }); } catch(e){}
  }

  function stiMove(delta){
    const next = sti.items?.[sti.index + delta];
    if(next) openStickerSheet(next.id, false, false, sti.items);
  }

  function stiEnsure(){
    if(sti.el) return sti.el;
    const el = document.createElement('dialog');
    el.id = 'stickerSheet';
    el.className = 'sti';
    el.hidden = true;
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-labelledby', 'stiName');
    el.innerHTML = `
      <div class="sti-top">
        <span class="sti-set"></span><span class="sti-position"></span>
        <button class="album-round" type="button" aria-label="Close sticker">×</button>
      </div>
      <div class="sti-showcase">
        <div class="sti-stage" aria-hidden="true">
          <div class="sti-drop">
            <img class="sti-shadow" alt="">
            <div class="sti-tilt">
              <div class="sti-edge" data-mask="shape" style="transform:translateZ(-1px)"></div>
              <div class="sti-edge" data-mask="shape" style="transform:translateZ(0)"></div>
              <div class="sti-edge" data-mask="shape" style="transform:translateZ(1px)"></div>
              <div class="sti-face sti-front">
                <div class="sti-paper" data-mask="shape"></div>
                <div class="sti-keyline" data-mask="key"></div>
                <img class="sti-art" alt="">
                <div class="sti-fx" data-mask="fxm"></div>
                <div class="sti-spot" data-mask="lines"></div>
                <div class="sti-kanji" data-mask="fxm"></div>
                <div class="sti-glare" data-mask="fxm"></div>
                <div class="sti-rim" data-mask="ring"></div>
                <div class="sti-tws"></div>
              </div>
              <div class="sti-face sti-back">
                <div class="sti-backing" data-mask="back"></div>
                <div data-mask="back">
                  <div class="sti-bt">
                    <span class="mark">仮</span><span class="brand">Kana Trainer</span>
                    <span class="nm"></span><span class="cd"></span>
                    <span class="rule"></span>
                    <span class="hw hw-date"></span><span class="hw hw-num"></span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
        <span class="sti-lock" aria-hidden="true">${albumIcon('lock')}</span>
        <button class="album-round sti-prev" type="button" aria-label="Previous sticker">${albumIcon('left')}</button>
        <button class="album-round sti-next" type="button" aria-label="Next sticker">${albumIcon('right')}</button>
      </div>
      <div class="sti-info"></div>`;
    document.body.appendChild(el);
    el.querySelector('.sti-top button').onclick = stiClose;
    el.querySelector('.sti-prev').onclick = ()=>stiMove(-1);
    el.querySelector('.sti-next').onclick = ()=>stiMove(1);
    el.addEventListener('cancel', e=>{ e.preventDefault(); stiClose(); });
    el.addEventListener('keydown', e=>{
      if(e.target.type === 'range' || e.altKey || e.metaKey || e.ctrlKey || !sti.items) return;
      if(e.key === 'ArrowLeft' || e.key === 'ArrowRight'){
        e.preventDefault();
        stiMove(e.key === 'ArrowRight' ? 1 : -1);
      }
    });
    Object.assign(sti, { el, tilt:el.querySelector('.sti-tilt'), shadow:el.querySelector('.sti-shadow'),
      front:el.querySelector('.sti-front'), back:el.querySelector('.sti-back') });
    stiTextures(el);
    const stage = el.querySelector('.sti-stage');
    const aim = e=>{
      const r = stage.getBoundingClientRect();
      sti.tx = stiClamp((e.clientX - r.left) / r.width * 2 - 1);
      sti.ty = stiClamp((e.clientY - r.top) / r.height * 2 - 1);
    };
    stage.addEventListener('pointerdown', e=>{
      sti.held = true; sti.downAt = e.timeStamp;
      try { stage.setPointerCapture(e.pointerId); } catch(_){}
      sti.trail = [{ x:e.clientX, y:e.clientY, t:e.timeStamp }];
      aim(e);
    });
    stage.addEventListener('pointermove', e=>{
      if(sti.held){ sti.trail.push({ x:e.clientX, y:e.clientY, t:e.timeStamp }); if(sti.trail.length > 8) sti.trail.shift(); }
      if(sti.held || e.pointerType === 'mouse'){ sti.hover = e.pointerType === 'mouse'; aim(e); }
    });
    const release = e=>{
      if(!sti.held) return;
      sti.held = false; sti.idleAt = performance.now() + 1400;
      if(e.type === 'pointerup') askTiltPermission();
      const tr = sti.trail, last = tr[tr.length - 1], first = tr.find(p=> last.t - p.t < 90) || last, dt = Math.max(1, last.t - first.t);
      const vx = (last.x - first.x) / dt, vy = (last.y - first.y) / dt;
      /* A sideways flick spins it; it always lands on the face it started on. */
      if(Math.abs(vx) > 0.7 && Math.abs(vx) > Math.abs(vy) * 1.3){ stiKick(stiClamp(vx * 16, -42, 42)); return; }
      /* A quick tap: two in a row turn it over. */
      const moved = Math.hypot(last.x - tr[0].x, last.y - tr[0].y);
      if(e.type === 'pointerup' && moved < 12 && e.timeStamp - sti.downAt < 300){
        if(e.timeStamp - sti.lastTap < 320){ sti.lastTap = 0; stiFlipOver(); }
        else sti.lastTap = e.timeStamp;
      }
    };
    stage.addEventListener('pointerup', release);
    stage.addEventListener('pointercancel', release);
    stage.addEventListener('pointerleave', e=>{ if(e.pointerType === 'mouse'){ sti.hover = false; if(!sti.held) sti.idleAt = performance.now() + 1400; } });
    document.addEventListener('visibilitychange', ()=>{ if(!document.hidden) stiStart(); });
    return el;
  }

  function stiStart(){ if(!sti.raf && sti.el && !sti.el.hidden && !document.hidden) sti.raf = requestAnimationFrame(stiLoop); }
  function stiLoop(t){
    sti.raf = 0;
    if(!sti.el || sti.el.hidden || document.hidden) return;
    stiFrame(t);
    sti.raf = requestAnimationFrame(stiLoop);
  }
  function stiFrame(t){
    if(!sti.held && !sti.hover && t > sti.idleAt){
      if(sti.gyro && sti.gyroOk){ sti.tx = sti.gyro.x; sti.ty = sti.gyro.y; }
      else if(stiReduce){ sti.tx = 0.3; sti.ty = -0.2; }
      else { const s = t / 1000; sti.tx = Math.sin(s * 0.55) * 0.55; sti.ty = Math.sin(s * 0.8 + 1.3) * 0.35; }
    }
    const pcx = sti.cx, pcy = sti.cy;
    /* Follow live input (phone tilt, finger, mouse) almost at once, so the
       finish moves with the hand; ease slowly only when nothing drives it
       (the idle sway, or settling after a release). The delayed return to
       level for phone tilt is the baseline drift in the deviceorientation
       handler. Rates are per 60 Hz frame and scaled by frame time, so 120 Hz
       screens feel the same. */
    const dt = sti.lastT ? Math.min(50, Math.max(1, t - sti.lastT)) : 16.7;
    sti.lastT = t;
    const live = sti.held || sti.hover || (sti.gyro && sti.gyroOk && t > sti.idleAt);
    const k = 1 - Math.pow(1 - (live ? 0.5 : 0.1), dt / 16.7);
    sti.cx += (sti.tx - sti.cx) * k; sti.cy += (sti.ty - sti.cy) * k;
    const cx = sti.cx, cy = sti.cy;
    /* Pick-up: a springy lift with a little overshoot. */
    if(stiReduce) sti.lift = sti.held ? 1 : 0;
    else { sti.lv = (sti.lv + ((sti.held ? 1 : 0) - sti.lift) * 0.2) * 0.74; sti.lift += sti.lv; }
    /* Spin: momentum with friction, then a spring onto the next whole turn
       in the direction it was going (so it never swings back). */
    if(sti.flip){
      const f = sti.flip, p = Math.min(1, Math.max(0, (t - f.t0) / f.dur));
      const e = p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
      sti.fl = f.from + (f.to - f.from) * e;
      sti.flipLift = Math.max(Math.sin(Math.PI * p) * 0.4, f.lift0 * (1 - p));
      if(p >= 1){ sti.fl = f.to; sti.flip = null; sti.flipLift = 0; }
    } else if(sti.flipLift){
      /* A flick cut the flip short: settle back down smoothly. */
      sti.flipLift = sti.flipLift < 0.003 ? 0 : sti.flipLift * 0.82;
    }
    if(sti.spinning){
      sti.fl += sti.flv;
      if(sti.tgt === null && Math.abs(sti.flv) > 7) sti.flv *= 0.955;
      else {
        if(sti.tgt === null){
          const turns = (sti.fl - sti.face) / 360;
          sti.tgt = sti.face + (sti.flv >= 0 ? Math.ceil(turns) : Math.floor(turns)) * 360;
        }
        sti.flv = (sti.flv + (sti.tgt - sti.fl) * 0.06) * 0.84;
        if(Math.abs(sti.tgt - sti.fl) < 0.15 && Math.abs(sti.flv) < 0.08){ sti.fl = sti.tgt; sti.flv = 0; sti.tgt = null; sti.spinning = false; }
      }
    }
    /* Legendary glints: each catches the light at its own angle, only while it moves. */
    sti.motion += (Math.min(1, Math.hypot(cx - pcx, cy - pcy) * 80) - sti.motion) * 0.12;
    for(const s of sti.tws){
      const v = Math.max(0, 1 - Math.hypot(cx - s.ax, cy - s.ay) / 0.26) * sti.motion;
      if(Math.abs(v - s.hot) < 0.002 && v < 0.002) continue;
      s.hot = v;
      s.el.style.opacity = v.toFixed(3);
      s.el.style.transform = `scale(${(0.3 + v * 0.9).toFixed(3)}) rotate(${(v * 60).toFixed(1)}deg)`;
    }
    /* The finish's CSS variables, written on the sticker only when they change. */
    const vars = cx.toFixed(3) + ',' + cy.toFixed(3);
    if(vars !== sti.vars){
      sti.vars = vars;
      const st = sti.tilt.style;
      st.setProperty('--px', cx.toFixed(3)); st.setProperty('--py', cy.toFixed(3));
      st.setProperty('--mx', (50 + cx * 48).toFixed(1) + '%'); st.setProperty('--my', (50 + cy * 48).toFixed(1) + '%');
      st.setProperty('--gx', (50 + cx * 70).toFixed(1) + '%');
      st.setProperty('--sx', (50 + cx * 120).toFixed(1) + '%');
      st.setProperty('--la', (Math.atan2(cx, -cy) * 180 / Math.PI).toFixed(1) + 'deg');
      st.setProperty('--kg', Math.max(0, 1 - Math.hypot(cx - 0.4, cy + 0.25) / 0.35).toFixed(3));
    }
    const lift = sti.lift + sti.flipLift, sl = 1 + lift * 2.4, ry = cx * 24 + sti.fl;
    sti.tilt.style.transform = `translateZ(${(lift * 80).toFixed(1)}px) scale(${(1 + lift * 0.05).toFixed(3)}) rotateX(${(-cy * 20).toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg)`;
    sti.shadow.style.transform = `translate(${((-cx * 18 + 8) * sl).toFixed(1)}px,${((-cy * 18 + 22) * sl).toFixed(1)}px) scale(${(0.96 + lift * 0.12).toFixed(3)})`;
    sti.shadow.style.opacity = (0.6 - lift * 0.34).toFixed(3);
    /* Creator mode: what the tilt sensor is sending, to tell a blocked sensor from a working one. */
    if(t - (sti.sensorAt || 0) > 250){
      sti.sensorAt = t;
      const o = document.getElementById('stiSensor');
      if(o){
        const fresh = sti.gyroSeen && performance.now() - sti.gyroSeen < 2000;
        const deg = fresh ? ' (β ' + Math.round(sti.gyroB) + '°, γ ' + Math.round(sti.gyroG) + '°)' : '';
        o.textContent = 'Tilt sensor: ' + (!fresh ? 'no data' : sti.gyroOk ? 'live' : 'not changing') + deg;
      }
    }
    /* Hide whichever face is turned away (Safari doesn't always honour
       backface-visibility for layers inside it). */
    const showFront = Math.cos(ry * Math.PI / 180) >= 0;
    if(showFront !== sti.showFront){
      sti.showFront = showFront;
      sti.front.style.visibility = showFront ? '' : 'hidden';
      sti.back.style.visibility = showFront ? 'hidden' : '';
    }
  }

  /* "No. n" on the back: the order the sticker was earned in. */
  function stickerOrder(id){
    const earned = ensureStickerState().earned, ts = k=> Number.isFinite(+earned[k]) ? +earned[k] : 0;
    /* Ties (earned together) follow the gallery order, so 250/500/750 reviews come before 1000. */
    const pos = k=> ALL_STICKERS.findIndex(s=> s.id === k);
    const list = Object.keys(earned).filter(stickerById).sort((a, b)=> (ts(a) - ts(b)) || (pos(a) - pos(b)));
    return list.indexOf(id) + 1;
  }
  function stickerDate(ts){
    const d = new Date(+ts);
    return Number.isFinite(+ts) && !isNaN(d) ? `${d.getDate()} ${STI_MONTHS[d.getMonth()]} ${d.getFullYear()}` : '';
  }

  function openStickerSheet(id, celebrate, fromPull, items = null){
    const st = stickerById(id);
    if(!st) return;
    const s = ensureStickerState();
    const creator = isCreator(), earned = !!s.earned[id], owned = earned || creator, gacha = isGacha(st);
    const el = stiEnsure();
    const focused = document.activeElement;
    if(el.hidden){ sti.opener = document.activeElement; sti.gyro = null; }   // level = how the phone is held now
    el.dataset.id = id;
    sti.items = items;
    sti.index = items ? items.indexOf(st) : 0;
    const prev = el.querySelector('.sti-prev'), next = el.querySelector('.sti-next');
    prev.hidden = next.hidden = !items || items.length < 2;
    prev.disabled = sti.index === 0;
    next.disabled = !items || sti.index === items.length - 1;
    el.className = `sti r-${st.rarity}`;
    el.classList.toggle('pull-result',!!fromPull);
    el.querySelector('.sti-set').textContent = fromPull ? (fromPull.dup ? 'Duplicate' : 'New sticker') : setName(stickerSetId(st));
    el.querySelector('.sti-position').textContent = items ? `${sti.index + 1} / ${items.length}` : '';
    el.querySelector('.sti-lock').hidden = owned;
    const name = (gacha && !owned) ? '?' : stickerName(st);
    const date = earned ? stickerDate(s.earned[id]) : '';
    const number = earned ? `No. ${stickerOrder(id)}` : '';
    el.querySelector('.sti-info').innerHTML = `
      <div class="sti-caption" aria-live="polite" aria-atomic="true">
        ${celebrate && !fromPull ? '<div class="st-new">New sticker</div>' : ''}
        ${earned ? `<div class="sti-earned">${date} · ${number}</div>` : ''}
        <div class="sti-tier">${owned ? albumIcon('general') + RARITY_LABEL[st.rarity] : albumIcon('lock') + 'Unlock requirement'}</div>
        <h2 id="stiName">${fromPull ? 'Gacha ' : ''}${name}</h2>
        ${!gacha && st.hint ? `<div class="st-how">${st.hint}</div>` : ''}
        ${gacha && !owned ? '<div class="st-how">Pull from the gacha machine</div>' : ''}
        ${st.flavor && owned ? `<p class="st-flavor">${st.flavor}</p>` : ''}
      </div>
      ${creator ? `<div class="sti-dbg">
        <div class="end-label">Finish</div>
        <div class="sti-chips">${RARITY_ORDER.map(r=> `<button type="button" class="sti-chip${r === st.rarity ? ' on' : ''}" data-fin="${r}" aria-pressed="${r === st.rarity}">${RARITY_LABEL[r]}</button>`).join('')}</div>
        <label class="end-label" for="stiTiltRange">Tilt sensitivity <span id="stiTiltVal">${sti.tk}×</span></label>
        <input type="range" id="stiTiltRange" min="1" max="5" step="0.5" value="${sti.tk}">
        <p class="help" id="stiSensor"></p>
      </div>` : ''}
      ${fromPull ? pullActions(s,fromPull) : ''}
      <div class="sti-actions">
        ${owned ? `<button class="st-flip" type="button" aria-pressed="false">${albumIcon('flip')}Flip</button>` : ''}
        <button class="st-close" type="button">Close</button>
      </div>`;
    if(owned) el.querySelector('.st-flip').onclick = stiFlipOver;
    const closeBtn = el.querySelector('.sti-info .st-close');
    closeBtn.onclick = stiClose;
    const againBtn = el.querySelector('.sti-info .st-again');
    if(againBtn) againBtn.onclick = ()=>{ stiClose(); doPull(); };
    sti.tilt.className = `sti-tilt r-${st.rarity}` + (owned ? '' : ' locked');
    /* Creator mode: preview any finish on this sticker (only the view
       changes), and tune how strongly phone tilt moves it. */
    el.querySelectorAll('.sti-chip').forEach(c=> c.onclick = ()=>{
      el.querySelectorAll('.sti-chip').forEach(o=>{ o.classList.toggle('on', o === c); o.setAttribute('aria-pressed', String(o === c)); });
      sti.tilt.className = `sti-tilt r-${c.dataset.fin}`;
      stiGlints(sti.build, c.dataset.fin === 'legendary');
    });
    const range = el.querySelector('#stiTiltRange');
    if(range) range.oninput = ()=>{ setTiltStrength(+range.value); el.querySelector('#stiTiltVal').textContent = sti.tk + '×'; };
    el.querySelector('.sti-bt .nm').textContent = name;
    el.querySelector('.sti-bt .cd').textContent = `${st.id} · ${RARITY_LABEL[st.rarity]}`;
    el.querySelector('.sti-bt .rule').hidden = !earned;
    el.querySelector('.sti-bt .hw-date').textContent = date;
    el.querySelector('.sti-bt .hw-num').textContent = number;
    Object.assign(sti, { locked:!owned, lastT:0, face:0, fl:0, flv:0, tgt:null, spinning:false, flip:null, flipLift:0, held:false, hover:false, lift:0, lv:0, gyro:null, lastTap:0, idleAt:0, tws:[], vars:'', showFront:false, build:null });
    const drop = el.querySelector('.sti-drop');
    drop.classList.remove('go');
    drop.classList.add('wait');
    el.querySelector('.sti-tws').innerHTML = '';
    stiArt(st).then(async b=>{
      if(el.dataset.id !== id || el.hidden) return;
      el.querySelectorAll('[data-mask]').forEach(m=>{ m.style.webkitMaskImage = m.style.maskImage = `url(${b[m.dataset.mask]})`; });
      el.querySelector('.sti-art').src = b.art;
      sti.shadow.src = b.shape;
      sti.build = b;
      /* Fit the whole back text inside the mirrored shape, once the
         handwriting font is ready. On a narrow shape the printed 仮 and
         "Kana Trainer" lines go first, so the rest can stay readable. */
      try { await Promise.race([document.fonts.load('500 22px "KanaTrainer Hand"'), new Promise(r=> setTimeout(r, 800))]); } catch(e){}
      if(el.dataset.id !== id || el.hidden) return;
      const bt = el.querySelector('.sti-bt'), size = drop.offsetWidth, brand = [...bt.querySelectorAll('.mark, .brand')];
      const fitIn = ()=> size ? stiFitBack(b.runs, bt.offsetWidth * 1.12 / size, bt.offsetHeight * 1.08 / size) : null;
      brand.forEach(n=> n.hidden = false);
      let fit = fitIn();
      if(!fit || fit.s < 0.6){
        brand.forEach(n=> n.hidden = true);
        const lean = fitIn();
        if(lean && (!fit || lean.s > fit.s * 1.15)) fit = lean;
        else brand.forEach(n=> n.hidden = false);
      }
      bt.style.left = (fit ? fit.x : 50) + '%'; bt.style.top = (fit ? fit.y : 50) + '%';
      bt.style.setProperty('--bs', fit ? Math.max(0.35, Math.min(fit.s, 1.05)).toFixed(3) : '0.45');
      /* Glints follow the finish showing now (a Creator preview chip may
         have been tapped before the art finished building). */
      stiGlints(b, owned && sti.tilt.classList.contains('r-legendary'));
    }).catch(()=>{}).then(()=>{
      if(el.dataset.id !== id) return;
      drop.classList.remove('wait');
      if((celebrate || fromPull) && !stiReduce && !el.hidden){ void drop.offsetWidth; drop.classList.add('go'); }
    });
    /* Opening a sticker clears its "new" dot. */
    if(earned && !s.seen[id] && !fromPull?.preview){   // a Creator preview changes nothing
      s.seen[id] = Date.now();
      persistState();
      document.querySelectorAll(`[data-sticker="${id}"] .st-dot`).forEach(d=>{
        const tile = d.closest('.album-tile');
        if(tile) tile.setAttribute('aria-label', tile.getAttribute('aria-label').replace(/, new$/, ''));
        d.remove();
      });
    }
    armBack();
    el.hidden = false;
    if(!el.open) el.showModal();
    el.scrollTop = 0;
    const focus = focused === prev || focused === next ? focused : closeBtn;
    (focus.disabled ? closeBtn : focus).focus({ preventScroll:true });
    stiStart();
  }

  /* ---------- Capsule counter ---------- */
  const coinIcon = '<span class="counter-coin jp" aria-hidden="true">仮</span>';
  const luckIcon = `<svg class="luck-icon" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M11 11Q15 20 21 22" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round"/>
    ${[0,90,180,270].map(a=>`<path transform="rotate(${a} 11 11)" d="M11 10.5C9 9 4.7 5.8 7 2.7Q9 .6 11 3Q13 .6 15 2.7C17.3 5.8 13 9 11 10.5Z"/>`).join('')}
  </svg>`;
  const gachaSheet = document.getElementById('gachaSheet');
  const gachaStage = document.getElementById('gachaStage');
  const gachaOpen = document.getElementById('gachaOpen');
  const gachaSkip = document.getElementById('gachaSkip');
  let activePull = null;

  function tokenText(n){ return n + (n === 1 ? ' token' : ' tokens'); }
  function tokenBalanceHtml(){
    return `<span class="desk-tokens">${coinIcon}${tokenText(ensureStickerState().credits)}</span>`;
  }
  function luckHtml(luck){
    const n = Math.min(4,luck || 0);
    return `<span class="counter-luck">${luckIcon}Luck
      <span role="img" aria-label="${n} of 4">${[0,1,2,3].map(i=>`<i class="${i<n?'lit':''}"></i>`).join('')}</span>
    </span>`;
  }
  function walletHtml(credits,luck){
    return `<span class="counter-amount">${coinIcon}<strong>${credits}</strong>${credits===1?'token':'tokens'}</span>${luckHtml(luck)}`;
  }
  function costHtml(label, preview){
    return preview ? label : `${label}<span class="counter-divider"></span>${coinIcon}${PULL_COST}`;
  }
  function collectionComplete(s){ return GACHA_STICKERS.every(st=>s.earned[st.id]); }
  function pullActions(s, pull){
    const {preview, refund} = pull;
    const credits = preview ? s.credits + refund : s.credits;
    const luck = preview && refund ? (s.luck || 0)+1 : s.luck;
    const reward = refund ? `<div class="counter-line counter-refund">
      <strong>${coinIcon}+${tokenText(refund)} back</strong>${luckHtml(luck)}</div>` : '';
    if(!preview && collectionComplete(s)) return reward;
    if(!preview && credits < PULL_COST){
      return reward + `<p class="counter-left">${tokenText(credits)} left · ${PULL_COST-credits} more for a pull</p>`;
    }
    return reward + `<button type="button" class="counter-action st-again"
      aria-label="${preview?'Pull again':'Pull again for '+tokenText(PULL_COST)}">${costHtml('Pull again',preview)}</button>`;
  }

  const helpIcon = '<svg class="help-icon" aria-hidden="true"><use href="#helpMark"/></svg>';
  document.getElementById('luckSymbol').innerHTML = luckIcon;
  document.getElementById('tokenRates').innerHTML = Object.entries(SCRIPT_CREDITS).map(([script,n])=>
    `<dt>${script[0].toUpperCase()+script.slice(1)}</dt><dd>${coinIcon} +${n}</dd>`).join('');

  /* One inline cabinet moves from the hub into the pull dialog. The pile is
     decorative. Only the capsule that rolls out reflects the actual draw. */
  function machineSvg(credits){
    const colors = ['#f97863','#ffd068','#75b9ed','#86ceb3','#c697df','#f49bad'];
    const pile = [
      [86,94,27,1],[122,89,-38,2],[161,102,7,0],[206,88,26,3],[250,87,-16,0],
      [94,129,80,4],[136,126,-19,3],[180,132,74,1],[223,123,-50,5],[261,125,15,1],
      [72,158,12,0],[112,152,-47,2],[155,161,12,5],[199,155,-19,0],[240,157,37,2]
    ];
    const balls = pile.map(([x,y,a,c],i)=>`<g transform="translate(${x} ${y}) rotate(${a})">
      <use class="g-ball" style="color:${colors[c]};--jump:-${i%4*2+5}px;--delay:${i%5*43}ms" href="#kgball"/></g>`).join('');
    const flies = Array.from({length:PULL_COST},(_,i)=>`<g class="g-fly" style="--delay:${i*113}ms">
      <use href="#kgmoney" x="224" y="199"/></g>`).join('');
    return `<svg class="g-drawing" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 358" aria-hidden="true">
        <defs>
          <linearGradient id="kgglass" x2="0" y2="1"><stop stop-color="#89adc5"/><stop offset=".42" stop-color="#d5f0f5"/><stop offset="1" stop-color="#91afc7"/></linearGradient>
          <linearGradient id="kgcase" x2="0" y2="1"><stop stop-color="#fffef4"/><stop offset="1" stop-color="#ece4d3"/></linearGradient>
          <clipPath id="kgwindow"><rect x="72" y="47" width="196" height="113" rx="13"/></clipPath>
          <g id="kgball" stroke="#2e405a" stroke-width="1.7" stroke-linejoin="round">
            <circle r="21" fill="#fffaf0"/>
            <path d="M-21 0a21 21 0 0 1 42 0q-19 7-42 0" fill="currentColor"/>
            <path d="M-19 5Q-5 23 10 12Q21 3 16-13A21 21 0 1 1-19 5" fill="#344781" stroke="none" opacity=".16"/>
            <path d="M-14 -8Q-11-15-4-15" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" opacity=".84"/>
            <circle cx="2" cy="-15" r="1.7" stroke="none" fill="#fff"/>
            <path d="M-20 3Q1 10 20 3" stroke-width="1" fill="none" opacity=".42"/>
          </g>
          <g id="kgmoney" stroke-linejoin="round" stroke="#734724" stroke-width="1.5">
            <circle r="13" fill="#dc943a"/><circle cy="-1.3" r="12.4" fill="#ffdc78"/>
            <circle cy="-1.3" r="9.5" fill="none" stroke="#dc933c"/>
            <text x="0" y="3.4" text-anchor="middle" font-family="system-ui,sans-serif" font-size="13" font-weight="700" stroke="none" fill="#a75a22">仮</text>
          </g>
          <path id="kgstar" d="M0-13Q1-1 10 0Q1 1 0 13Q-1 1-10 0Q-1-1 0-13" stroke-linejoin="round"/>
        </defs>
        <ellipse cx="171" cy="329" rx="140" ry="12" fill="var(--shadow)"/>
        <g fill="var(--star)">
          <use href="#kgstar" transform="translate(35 98) scale(1.19)"/>
          <use href="#kgstar" transform="translate(53 78) scale(.55)"/>
          <use href="#kgstar" transform="translate(306 190) scale(.82)"/>
          <use href="#kgstar" transform="translate(300 62) scale(.93)"/>
        </g>
        <g fill="var(--accent)"><use href="#kgstar" transform="translate(313 209) scale(.42)"/><use href="#kgstar" transform="translate(29 243) scale(.73)"/><circle cx="42" cy="228" r="2.5"/><circle cx="315" cy="125" r="3"/></g>
        <g class="g-machine" stroke-linejoin="round" stroke-linecap="round" stroke="#29394c" stroke-width="2.6">
          <path d="M78 308h38v18q0 5-6 5H84q-6 0-6-5zM224 308h38v18q0 5-6 5h-26q-6 0-6-5z" fill="#445469"/>
          <rect x="61" y="33" width="218" height="288" rx="22" fill="url(#kgcase)"/>
          <rect x="72" y="47" width="196" height="113" rx="13" fill="url(#kgglass)"/>
          <g clip-path="url(#kgwindow)">
            <path d="M72 100V47h196v53l-13-40H87z" fill="#406285" stroke="none" opacity=".26"/>
            ${balls}
            <path fill="#fff" opacity=".26" stroke="none" d="M64 112 139 37h29L62 143zm12 37L186 39h10L81 154zm128 18 80-80v12l-69 68z"/>
            <path d="M79 80V65q0-10 10-10h55" fill="none" stroke="#fff" opacity=".87" stroke-width="4"/>
          </g>
          <path d="M57 41Q58 15 81 15h178q24 0 24 26v5H57z" fill="#e86751"/>
          <path d="M64 39h212" fill="none" stroke="#b73f32" stroke-width="6"/>
          <path d="M68 30q4-9 15-9h49m7 0h9" stroke="#ffb29a" stroke-width="4" fill="none"/>
          <path d="M61 171h218v126q0 20-23 20H84q-23 0-23-20z" fill="url(#kgcase)"/>
          <path d="M65 176h210v10H65z" fill="#d7d1cb" stroke="none"/>
          <rect x="55" y="157" width="230" height="19" rx="7" fill="#deddd7"/>
          <path d="M60 165h220" stroke="#fffdf3" stroke-width="7"/>
          <rect x="59" y="306" width="222" height="15" rx="6" fill="#e86850"/>
          <path d="M65 311h209" stroke="#ffa087" stroke-width="2"/>
          <rect x="79" y="192" width="45" height="48" rx="8" fill="#ffecbb" stroke-width="1.7" transform="rotate(-7 101 216)"/>
          <g transform="translate(101 213) rotate(-7)" stroke-width="1.6">
            <path d="m0-15 5 9 11 2-8 8 2 11-10-5-10 5 2-11-8-8 11-2z" fill="#ffc74c"/>
            <path d="M-4 0v1M4 0v1M-2 4q2 2 4 0" fill="none"/>
          </g>
          <circle cx="170" cy="229" r="40" fill="#d0cac1" stroke="none"/>
          <circle cx="170" cy="227" r="38" fill="#485771"/>
          <circle cx="170" cy="227" r="32.5" fill="#ffc857" stroke-width="2"/>
          <circle cx="170" cy="228" r="28.5" fill="#a94a39"/>
          <g class="g-crank">
            <circle cx="170" cy="227" r="26.5" fill="#f47961"/>
            <path d="M149 220q4-12 17-14" fill="none" stroke="#ffc9ad" stroke-width="3.6"/>
            <g transform="rotate(-34 170 229)">
              <rect x="141" y="220" width="58" height="21" rx="9" fill="#c7c2b7" stroke-width="2.2"/>
              <rect x="141" y="218" width="58" height="16" rx="7" fill="#fffdf1" stroke-width="2.2"/>
              <path d="M165 222v7m5-7v7m5-7v7" stroke="#c2bbb1" stroke-width="2"/>
            </g>
          </g>
          <g stroke-width="1.9">
            <rect x="211" y="185" width="45" height="33" rx="6" fill="#bdc5cc"/>
            <rect x="215" y="189" width="37" height="24" rx="4" fill="#e7eaeb" stroke="none"/>
            <rect x="221" y="191" width="6" height="19" rx="2" fill="#29394c"/>
            <circle cx="241" cy="200" r="6.5" fill="#ed7862"/>
            <path d="M221 228h30m-30 6h30" stroke="#a9a69d" stroke-width="3"/>
            <path d="M89 260h26m-26 6h26m-26 6h26" stroke="#989994" stroke-width="3"/>
            <rect x="216" y="259" width="29" height="22" rx="4" fill="#485771"/>
            <path d="M215 269h31v9q0 4-4 4h-23q-4 0-4-4z" fill="#c8cbca"/>
          </g>
          <rect x="131" y="272" width="78" height="29" rx="9" fill="#233046"/>
          <path d="M138 274h64v11q0 5-5 5h-54q-5 0-5-5z" fill="#51637b" stroke-width="1.5"/>
          <path d="M161 281h18" stroke="#8493a1" stroke-width="2"/>
        </g>
        <g class="g-stack">${stackSvg(credits)}</g>
      </svg>
      <svg class="g-drawing g-coins" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 340 358" aria-hidden="true">
        ${flies}
      </svg>`;
  }
  function stackSvg(credits){
    if(!credits) return '';
    const stacks = Array.from({length:Math.min(credits-1,14)},(_,i)=>
      `<g transform="translate(${i<7?281:305} ${326-5*(i%7)})" stroke="#7b4b25" stroke-width="1.4">
        <rect x="-17" y="-6" width="34" height="8" rx="4" fill="#e19c3d"/>
        <ellipse cy="-5" rx="17" ry="4" fill="#ffdc78"/>
        <path d="M-10-3v3m4-2v3" stroke="#fff4b8" stroke-width="2"/></g>`).join('');
    return stacks+'<use href="#kgmoney" transform="translate(258 315) scale(1.26) rotate(-16)"/>';
  }

  function capsuleHtml(rarity){
    const tint = {common:'#f57962',uncommon:'#86ceb3',rare:'#75b9ed',ssr:'#ba96ed',legendary:'#ffcf56'};
    return `<button class="g-orb r-${rarity}" type="button" aria-label="Open capsule">
      <svg viewBox="0 0 160 160" aria-hidden="true">
        <g stroke="#29394c" stroke-width="3">
          <g class="g-bottom">
            <path fill="#fffdf0" d="M8 80A72 72 0 0 0 152 80Z"/>
            <path d="M14 97q58 78 130 10c-25 61-108 60-130-10" fill="#daddea" stroke="none"/>
            <path d="M10 88Q80 113 150 88" fill="none" stroke-width="2"/>
          </g>
          <g class="g-top">
            <path d="M8 80a72 72 0 0 1 144 0Q80 105 8 80Z" fill="${tint[rarity]}"/>
            <path stroke="#fffaf0" fill="none" stroke-width="9" stroke-linecap="round" d="M28 55q10-23 37-30m11-2h1" opacity=".8"/>
            <path d="M26 85Q148 94 120 21Q153 43 151 79Q92 102 26 85" stroke="none" fill="#202945" opacity=".15"/>
          </g>
        </g>
      </svg></button>`;
  }

  /* The draw and the refund are already saved before the first frame. Only
     the display waits for the reveal. Skip and Back finish the same draw. */
  function doPull(){
    if(activePull || sti.el?.open) return;
    const preview = isCreator();
    const {credits,luck} = ensureStickerState();
    const draw = pullSticker(preview);
    if(!draw) return;
    askTiltPermission();
    activePull = {...draw, preview};
    if(stiReduce) return gachaFinish();
    const paid = preview ? credits : credits - PULL_COST;
    const scene = $main.querySelector('.counter-scene');
    // Fetch immediately, but build the die-cut and masks in the quiet gap
    // after the last token. Turn and Skip also release this wait if the
    // animation is interrupted or the browser omits animationend.
    const coinsDone = new Promise(resolve=>{
      activePull.finishCoins = resolve;
      scene.querySelector('.g-fly:last-child').addEventListener('animationend',()=>resolve(),{once:true});
    });
    stiArt(draw.st, coinsDone).catch(()=>{});
    scene.querySelector('.g-stack').innerHTML = stackSvg(paid);
    gachaStage.appendChild(scene);
    document.getElementById('gachaWallet').innerHTML = walletHtml(paid,luck);
    armBack();
    gachaSheet.hidden = false;
    gachaSheet.showModal();
    pullPhase('insert');
  }

  function pullPhase(phase){
    const pull = activePull;
    if(!pull) return;
    pull.phase = phase;
    gachaSheet.dataset.phase = phase;
    gachaOpen.disabled = phase !== 'open';
    if(phase === 'insert'){
      gachaOpen.textContent = 'Inserting tokens…';
      pull.timer = setTimeout(()=>pullPhase('turn'),1080);
    } else if(phase === 'turn'){
      pull.finishCoins();
      gachaOpen.textContent = 'Turning…';
      pull.timer = setTimeout(()=>pullPhase('open'),1070);
    } else if(phase === 'open'){
      const scene = gachaStage.querySelector('.counter-scene');
      scene.insertAdjacentHTML('beforeend',capsuleHtml(pull.st.rarity));
      scene.querySelector('.g-orb').onclick = openCapsule;
      gachaOpen.textContent = 'Open capsule';
      if(document.activeElement === gachaSkip) gachaOpen.focus({preventScroll:true});
    } else {
      pull.timer = setTimeout(gachaFinish,330);
    }
  }
  function openCapsule(){
    if(activePull?.phase === 'open') pullPhase('reveal');
  }
  function gachaFinish(){
    const pull = activePull;
    if(!pull) return;
    activePull = null;
    clearTimeout(pull.timer);
    pull.finishCoins?.();
    if(gachaSheet.open) gachaSheet.close();
    gachaSheet.hidden = true;
    gachaStage.replaceChildren();
    renderStickers();
    const opener = document.getElementById('pullBtn') || document.getElementById('allStickersBtn');
    opener.focus({preventScroll:true});
    openStickerSheet(pull.st.id, !pull.dup, pull);
  }
  gachaOpen.onclick = openCapsule;
  gachaSkip.onclick = gachaFinish;
  gachaSheet.addEventListener('cancel',e=>{ e.preventDefault(); gachaFinish(); });

  /* ---------- Collection ---------- */
  let stickerView = 'hub';
  let stickerFilter = 'owned';   // Sticker collection opens on the unlocked ones
  const PAGE_SIZE = 9;
  const albumSets = [{id:'all', label:'All sets'}, ...STICKER_SETS, {id:'gacha', label:'Gacha'}];
  const albumScripts = {hiragana:'あ', katakana:'ア', kanji:'字'};
  let albumSet = 'all';
  let albumPage = 0;
  const setSheet = document.getElementById('setSheet');
  const albumPaths = {
    kana:'M21 12a9 9 0 1 0-9 9c2 0 9-7 9-9ZM12 21v-5q0-4 4-4h5M7 9h.2M13 8h.2M6.5 13q1 2 3 2',
    all:'m12 3 10 5-10 5L2 8z M2 12l10 5 10-5M2 16l10 5 10-5',
    down:'m6 9 6 6 6-6', left:'m15 5-7 7 7 7', right:'m9 5 7 7-7 7',
    lock:'M6 10h12q2 0 2 2v7q0 2-2 2H6q-2 0-2-2v-7q0-2 2-2ZM8 10V7a4 4 0 1 1 8 0v3m-4 5v2',
    general:'M10 3q0 8 8 8-8 0-8 9 0-9-8-9 8 0 8-8Zm9-1v5m-2.5-2.5h5M19 16v5m-2.5-2.5h5',
    flip:'M6 10V4h12v6M6 17v3h12v-3M5 9c-7 2-4 7 7 7s14-5 7-7M9 13l3 3-3 3',
    check:'m4 12 5 5 11-11',
    gacha:'M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0M3 12h6m6 0h6M15 12a3 3 0 1 1-6 0 3 3 0 0 1 6 0'
  };
  function albumIcon(id){
    return `<svg class="desk-icon" aria-hidden="true" viewBox="0 0 24 24"><path d="${albumPaths[id]}"/></svg>`;
  }
  function stickerSetId(st){ return isGacha(st) ? 'gacha' : st.set; }
  function setName(id){ return albumSets.find(set=>set.id === id).label; }
  function inSet(id){ return id === 'all' ? ALL_STICKERS : ALL_STICKERS.filter(st=>stickerSetId(st) === id); }
  function ownedIn(list, earned){ return list.filter(st=>earned[st.id]); }

  function openSets(){
    const {earned} = ensureStickerState();
    const choices = document.getElementById('setChoices');
    choices.innerHTML = albumSets.map(({id,label})=>{
      const list = inSet(id), current = albumSet === id;
      return `<button type="button" data-set="${id}" aria-pressed="${current}">
        <span class="album-symbol jp" aria-hidden="true">${albumScripts[id] || albumIcon(id)}</span>
        ${label} ${current ? albumIcon('check') : ''}
        <small>${ownedIn(list,earned).length} / ${list.length}</small>
      </button>`;
    }).join('');
    choices.querySelectorAll('[data-set]').forEach(b=>b.onclick = ()=>{
      albumSet = b.dataset.set;
      setSheet.close();
      showAlbumPage(0, '#setPicker');
    });
    armBack();
    setSheet.showModal();
  }
  document.getElementById('setClose').onclick = ()=>setSheet.close();
  setSheet.addEventListener('click', e=>{
    if(e.target !== setSheet) return;
    const r = setSheet.getBoundingClientRect();
    if(e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) setSheet.close();
  });
  setSheet.addEventListener('close', maybeDisarm);

  function albumTile(st,s,creator){
    const locked = !creator && !s.earned[st.id];
    const unread = s.earned[st.id] && !s.seen[st.id];
    const name = locked && isGacha(st) ? '?' : stickerName(st);
    const sign = albumSet === 'all' && albumScripts[st.set];
    const sparkle = !locked && ['rare','ssr','legendary'].includes(st.rarity);
    return `<button class="st-tile album-tile r-${st.rarity}${locked?' is-locked':''}" data-sticker="${st.id}" type="button"
        aria-label="${locked && isGacha(st) ? st.num : name}, ${setName(stickerSetId(st))}${locked?', locked':unread?', new':''}">
        ${stickerArtHtml(st,locked)}
        <span class="st-name">${name}</span>
        ${unread?'<span class="st-dot"></span>':''}
        ${sign?`<span class="album-letter jp" aria-hidden="true">${sign}</span>`:''}
        ${sparkle?`<span class="album-spark">${albumIcon('general')}</span>`:''}
      </button>`;
  }

  function showAlbumPage(page, focus){
    albumPage = page;
    renderStickers();
    let target = focus && $main.querySelector(focus);
    if(!target || target.disabled) target = $main.querySelector('[data-sticker]');
    target?.focus({preventScroll:true});
  }

  function renderAlbum(s, creator){
    const set = inSet(albumSet);
    const earned = ownedIn(set, s.earned);
    const unlocked = stickerFilter === 'owned';
    // A stable sort keeps starter poses and simultaneous awards in album order.
    const items = unlocked ? earned.sort((a,b)=>s.earned[b.id]-s.earned[a.id]) : set;
    const pages = Math.max(1, Math.ceil(items.length/PAGE_SIZE));
    albumPage = Math.max(0, Math.min(pages-1,albumPage));
    const start = albumPage*PAGE_SIZE;
    const page = items.slice(start,start+PAGE_SIZE);
    const button = (value,text)=>`<button type="button" data-st-filter="${value}" aria-pressed="${stickerFilter===value}">${text}</button>`;
    $main.innerHTML = `<section class="album" aria-labelledby="albumTitle">
      <div class="album-line">
        <h2 id="albumTitle">Sticker collection</h2>
        <span class="album-count"><strong>${earned.length}</strong> / ${set.length}</span>
      </div>
      <div class="album-meter" aria-hidden="true"><i style="width:${100*earned.length/set.length}%"></i></div>
      <div class="album-tools">
        <div role="group" aria-label="Show stickers">${button('owned','Unlocked')}${button('all','All')}</div>
        <button id="setPicker" type="button" aria-haspopup="dialog">${albumIcon('all')}${setName(albumSet)}${albumIcon('down')}</button>
      </div>
      ${creator ? '<p class="help st-creator">Creator mode</p>' : ''}
      <div class="album-grid">${page.length ? page.map(st=>albumTile(st,s,creator)).join('') :
        `<div class="album-empty">No stickers unlocked yet${button('all','Show all')}</div>`}</div>
      ${pages>1 ? `<div class="album-pages">
        <button class="album-round" id="albumPrev" type="button" aria-label="Previous page" ${albumPage?'':'disabled'}>${albumIcon('left')}</button>
        <span aria-live="polite">${albumPage+1} / ${pages}</span>
        <button class="album-round" id="albumNext" type="button" aria-label="Next page" ${albumPage+1<pages?'':'disabled'}>${albumIcon('right')}</button>
      </div>` : ''}
    </section>`;
    document.getElementById('setPicker').onclick = openSets;
    if(pages>1){
      document.getElementById('albumPrev').onclick = ()=>showAlbumPage(albumPage-1,'#albumPrev');
      document.getElementById('albumNext').onclick = ()=>showAlbumPage(albumPage+1,'#albumNext');
    }
    $main.querySelectorAll('[data-st-filter]').forEach(b=>b.onclick = ()=>{
      stickerFilter = b.dataset.stFilter;
      showAlbumPage(0, `[data-st-filter="${stickerFilter}"]`);
    });
    $main.querySelectorAll('[data-sticker]').forEach(b=>b.onclick = ()=>{
      askTiltPermission();
      openStickerSheet(b.dataset.sticker, creator, false, items);
    });
    hydrateStickerTiles($main);
  }

  function renderStickers(){
    const s = ensureStickerState();
    const creator = isCreator();
    document.body.classList.toggle('album-open',stickerView === 'all');
    document.body.classList.toggle('counter-open',stickerView === 'hub');
    if(stickerView === 'all') return renderAlbum(s,creator);

    const owned = ownedIn(ALL_STICKERS,s.earned);
    const recent = owned.sort((a,b)=>s.earned[b.id]-s.earned[a.id]).slice(0,3);
    const missing = creator ? 0 : Math.max(0,PULL_COST-s.credits);
    const complete = !creator && collectionComplete(s);
    const label = missing ? `${missing} more ${missing===1?'token':'tokens'} to pull` :
      creator ? 'Pull' : `Pull for ${tokenText(PULL_COST)}`;
    const action = missing ? label + helpIcon : costHtml('Pull',creator);
    $main.innerHTML = `<div class="counter">
      ${creator ? '<p class="help st-creator">Creator mode</p>' : ''}
      <div class="counter-scene">${machineSvg(s.credits)}</div>
      <div class="counter-line counter-wallet">
        ${walletHtml(s.credits,s.luck)}
        <button id="stInfoBtn" type="button" aria-label="Sticker Gacha" aria-haspopup="dialog" aria-controls="stInfoSheet">${helpIcon}</button>
      </div>
      ${complete ? '' : `<button class="counter-action" id="pullBtn" type="button" aria-label="${label}"
        ${missing?'aria-haspopup="dialog"':''}>${action}</button>`}
      <button id="allStickersBtn" class="counter-album" type="button">
        <span class="binder-rings" aria-hidden="true"><i></i><i></i><i></i><i></i></span>
        <span class="counter-thumbs" aria-hidden="true">${recent.map(st=>
          `<span data-sticker="${st.id}">${stickerArtHtml(st,false)}</span>`).join('')}</span>
        <span class="binder-label">Sticker collection<small>${owned.length} / ${ALL_STICKERS.length} unlocked</small></span>
        ${albumIcon('right')}
      </button>
    </div>`;
    hydrateStickerTiles($main);
    document.getElementById('allStickersBtn').onclick = ()=>{
      stickerView = 'all';
      renderStickers();
      window.scrollTo(0,0);
      $main.querySelector('[data-st-filter][aria-pressed="true"]').focus({preventScroll:true});
    };
    document.getElementById('stInfoBtn').onclick = openStInfo;
    if(!complete) document.getElementById('pullBtn').onclick = missing ? openStInfo : doPull;
  }

  function resetStickerView(){ stickerView = 'hub'; }
  function backToHub(){
    if(stickerView !== 'all') return false;
    resetStickerView();
    renderStickers();
    document.getElementById('allStickersBtn').focus({preventScroll:true});
    return true;
  }

  return Object.freeze({
    stickerById, stickerName, ensureStickerState, isCreator, setCreator, awardAchievements, grantCredits,
    askTiltPermission, stickerArtHtml, hydrateStickerTiles, openStickerSheet, gachaFinish, tokenBalanceHtml,
    resetStickerView, backToHub, renderStickers, closeStickerSheet:stiClose
  });
}
