"use strict";

function createKanaData(){
  /* ============================= SCRIPT DATA ============================= */
  /* Each script (hiragana, katakana, ...future kanji) owns its own row list,
     its own progressive unlock gate, and its own daily new-character budget.
     Mastering one script never affects another's pacing — "lessons always
     separated" is enforced structurally here, not just in the UI. */

  const HIRAGANA_ROWS = [
    {id:'vowels', label:'あ行 vowels', items:[['あ','a'],['い','i'],['う','u'],['え','e'],['お','o']]},
    {id:'k', label:'か行 k-row', items:[['か','ka'],['き','ki'],['く','ku'],['け','ke'],['こ','ko']]},
    {id:'s', label:'さ行 s-row', items:[['さ','sa'],['し','shi'],['す','su'],['せ','se'],['そ','so']]},
    {id:'t', label:'た行 t-row', items:[['た','ta'],['ち','chi'],['つ','tsu'],['て','te'],['と','to']]},
    {id:'n', label:'な行 n-row', items:[['な','na'],['に','ni'],['ぬ','nu'],['ね','ne'],['の','no']]},
    {id:'h', label:'は行 h-row', items:[['は','ha'],['ひ','hi'],['ふ','fu'],['へ','he'],['ほ','ho']]},
    {id:'m', label:'ま行 m-row', items:[['ま','ma'],['み','mi'],['む','mu'],['め','me'],['も','mo']]},
    {id:'y', label:'や行 y-row', items:[['や','ya'],['ゆ','yu'],['よ','yo']]},
    {id:'r', label:'ら行 r-row', items:[['ら','ra'],['り','ri'],['る','ru'],['れ','re'],['ろ','ro']]},
    {id:'wn', label:'わ・ん', items:[['わ','wa'],['を','wo'],['ん','n']]},
    {id:'g', label:'が行 dakuten', items:[['が','ga'],['ぎ','gi'],['ぐ','gu'],['げ','ge'],['ご','go']]},
    {id:'z', label:'ざ行 dakuten', items:[['ざ','za'],['じ','ji'],['ず','zu'],['ぜ','ze'],['ぞ','zo']]},
    {id:'d', label:'だ行 dakuten', items:[['だ','da'],['ぢ','ji'],['づ','zu'],['で','de'],['ど','do']]},
    {id:'b', label:'ば行 dakuten', items:[['ば','ba'],['び','bi'],['ぶ','bu'],['べ','be'],['ぼ','bo']]},
    {id:'p', label:'ぱ行 handakuten', items:[['ぱ','pa'],['ぴ','pi'],['ぷ','pu'],['ぺ','pe'],['ぽ','po']]},
    {id:'youon', label:'Youon', extra:true, items:[
      ['きゃ','kya'],['きゅ','kyu'],['きょ','kyo'],['しゃ','sha'],['しゅ','shu'],['しょ','sho'],
      ['ちゃ','cha'],['ちゅ','chu'],['ちょ','cho'],['にゃ','nya'],['にゅ','nyu'],['にょ','nyo'],
      ['ひゃ','hya'],['ひゅ','hyu'],['ひょ','hyo'],['みゃ','mya'],['みゅ','myu'],['みょ','myo'],
      ['りゃ','rya'],['りゅ','ryu'],['りょ','ryo']
    ]},
    {id:'youon2', label:'Youon dakuten', extra:true, items:[
      ['ぎゃ','gya'],['ぎゅ','gyu'],['ぎょ','gyo'],
      ['じゃ','ja'],['じゅ','ju'],['じょ','jo'],['びゃ','bya'],['びゅ','byu'],['びょ','byo'],
      ['ぴゃ','pya'],['ぴゅ','pyu'],['ぴょ','pyo']
    ]}
  ];

  const KATAKANA_ROWS = [
    {id:'vowels', label:'ア行 vowels', items:[['ア','a'],['イ','i'],['ウ','u'],['エ','e'],['オ','o']]},
    {id:'k', label:'カ行 k-row', items:[['カ','ka'],['キ','ki'],['ク','ku'],['ケ','ke'],['コ','ko']]},
    {id:'s', label:'サ行 s-row', items:[['サ','sa'],['シ','shi'],['ス','su'],['セ','se'],['ソ','so']]},
    {id:'t', label:'タ行 t-row', items:[['タ','ta'],['チ','chi'],['ツ','tsu'],['テ','te'],['ト','to']]},
    {id:'n', label:'ナ行 n-row', items:[['ナ','na'],['ニ','ni'],['ヌ','nu'],['ネ','ne'],['ノ','no']]},
    {id:'h', label:'ハ行 h-row', items:[['ハ','ha'],['ヒ','hi'],['フ','fu'],['ヘ','he'],['ホ','ho']]},
    {id:'m', label:'マ行 m-row', items:[['マ','ma'],['ミ','mi'],['ム','mu'],['メ','me'],['モ','mo']]},
    {id:'y', label:'ヤ行 y-row', items:[['ヤ','ya'],['ユ','yu'],['ヨ','yo']]},
    {id:'r', label:'ラ行 r-row', items:[['ラ','ra'],['リ','ri'],['ル','ru'],['レ','re'],['ロ','ro']]},
    {id:'wn', label:'ワ・ン', items:[['ワ','wa'],['ヲ','wo'],['ン','n']]},
    {id:'g', label:'ガ行 dakuten', items:[['ガ','ga'],['ギ','gi'],['グ','gu'],['ゲ','ge'],['ゴ','go']]},
    {id:'z', label:'ザ行 dakuten', items:[['ザ','za'],['ジ','ji'],['ズ','zu'],['ゼ','ze'],['ゾ','zo']]},
    {id:'d', label:'ダ行 dakuten', items:[['ダ','da'],['ヂ','ji'],['ヅ','zu'],['デ','de'],['ド','do']]},
    {id:'b', label:'バ行 dakuten', items:[['バ','ba'],['ビ','bi'],['ブ','bu'],['ベ','be'],['ボ','bo']]},
    {id:'p', label:'パ行 handakuten', items:[['パ','pa'],['ピ','pi'],['プ','pu'],['ペ','pe'],['ポ','po']]},
    {id:'youon', label:'Youon', extra:true, items:[
      ['キャ','kya'],['キュ','kyu'],['キョ','kyo'],['シャ','sha'],['シュ','shu'],['ショ','sho'],
      ['チャ','cha'],['チュ','chu'],['チョ','cho'],['ニャ','nya'],['ニュ','nyu'],['ニョ','nyo'],
      ['ヒャ','hya'],['ヒュ','hyu'],['ヒョ','hyo'],['ミャ','mya'],['ミュ','myu'],['ミョ','myo'],
      ['リャ','rya'],['リュ','ryu'],['リョ','ryo']
    ]},
    {id:'youon2', label:'Youon dakuten', extra:true, items:[
      ['ギャ','gya'],['ギュ','gyu'],['ギョ','gyo'],
      ['ジャ','ja'],['ジュ','ju'],['ジョ','jo'],['ビャ','bya'],['ビュ','byu'],['ビョ','byo'],
      ['ピャ','pya'],['ピュ','pyu'],['ピョ','pyo']
    ]}
  ];

  /* Core ~100 kanji, grouped into logical study rows rather than by JLPT
     level or frequency rank — a beginner unlocking rows in order should
     feel like "numbers, then calendar, then people..." not an arbitrary
     sequence. Cross-referenced against multiple independent N5 compilations
     and MEXT's Grade 1 Kyōiku kanji list (see the research audit for
     sourcing); each character appears in exactly one row even where it has
     dual uses (前/後 mean both "before/after" and "front/back" — filed under
     Direction only, not duplicated into Time, since a card can only belong
     to one row's unlock-progression without corrupting that logic). */
  const KANJI_ROWS = [
    {id:'num1', label:'Numbers I', items:[['一','ichi','one/1'],['二','ni','two/2'],['三','san','three/3'],['四','yon','four/4'],['五','go','five/5']]},
    {id:'num2', label:'Numbers II', items:[['六','roku','six/6'],['七','nana','seven/7'],['八','hachi','eight/8'],['九','kyuu','nine/9'],['十','juu','ten/10']]},
    {id:'num3', label:'Numbers III', items:[['百','hyaku','hundred/one hundred/100'],['千','sen','thousand/one thousand/1000'],['万','man','ten thousand/10000'],['円','en','yen/circle']]},
    {id:'days', label:'Days of the Week', items:[['日','nichi','day/sun'],['月','getsu','moon/month'],['火','ka','fire'],['水','sui','water'],['木','moku','tree/wood'],['金','kin','gold/money/metal'],['土','do','earth/soil/ground/dirt']]},
    {id:'time1', label:'Time I', items:[['年','nen','year'],['今','ima','now'],['時','ji','time/hour/o\'clock'],['間','kan','interval/between/space/gap'],['分','fun','minute/part/divide']]},
    {id:'time2', label:'Time II', items:[['半','han','half'],['週','shuu','week'],['先','sen','previous/ahead/prior/earlier/last'],['午','go','noon/midday']]},
    {id:'people1', label:'People I', items:[['人','hito','person/people/human'],['男','otoko','man/male'],['女','onna','woman/female'],['子','ko','child/kid']]},
    {id:'people2', label:'People II', items:[['父','chichi','father/dad'],['母','haha','mother/mom/mum'],['友','tomo','friend'],['名','na','name']]},
    {id:'adj1', label:'Adjectives I', items:[['大','ookii','big/large'],['小','chiisai','small/little'],['高','takai','tall/high/expensive'],['安','yasui','cheap/inexpensive/safe/peaceful'],['新','atarashii','new']]},
    {id:'adj2', label:'Adjectives II', items:[['古','furui','old'],['長','nagai','long/chief'],['多','ooi','many/much/lots/a lot'],['少','sukunai','few/a little']]},
    {id:'colors', label:'Colors', items:[['白','shiro','white'],['赤','aka','red'],['青','ao','blue/green']]},
    {id:'dir1', label:'Direction I', items:[['上','ue','up/above/top/over'],['下','shita','down/below/under/bottom'],['中','naka','inside/middle/center/centre/within'],['左','hidari','left'],['右','migi','right']]},
    {id:'dir2', label:'Direction II', items:[['前','mae','front/before/ago/in front'],['後','ushiro','back/after/behind/later/rear'],['東','higashi','east'],['西','nishi','west'],['南','minami','south'],['北','kita','north']]},
    {id:'nature', label:'Nature', items:[['山','yama','mountain/mount'],['川','kawa','river/stream'],['天','ten','heaven/sky'],['気','ki','spirit/energy/mind/mood/feeling'],['雨','ame','rain'],['花','hana','flower/blossom'],['空','sora','sky/empty']]},
    {id:'body', label:'Body', items:[['耳','mimi','ear'],['手','te','hand'],['足','ashi','foot/leg/feet/legs'],['目','me','eye/eyes'],['口','kuchi','mouth/opening']]},
    {id:'verbs1', label:'Verbs I', items:[['行','iku','go'],['見','miru','see/look/watch/view'],['食','taberu','eat/food/meal'],['飲','nomu','drink'],['買','kau','buy/purchase']]},
    {id:'verbs2', label:'Verbs II', items:[['入','hairu','enter/go in/come in'],['出','deru','exit/leave/go out/come out'],['言','iu','say/tell'],['立','tatsu','stand/stand up/rise'],['会','au','meet/meeting']]},
    {id:'verbs3', label:'Verbs III', items:[['読','yomu','read'],['書','kaku','write'],['話','hanasu','speak/talk/story'],['聞','kiku','hear/listen/ask'],['休','yasumu','rest/break/day off/holiday'],['来','kuru','come/next']]},
    {id:'places1', label:'Places I', items:[['駅','eki','station/train station'],['電','den','electricity/electric/electrical'],['車','kuruma','car/vehicle'],['店','mise','shop/store'],['国','kuni','country/nation']]},
    {id:'places2', label:'Places II', items:[['学','gaku','study/learn/learning'],['校','kou','school'],['道','michi','road/way/path/street'],['社','sha','company/shrine/society'],['外','soto','outside/foreign/outer'],['本','hon','book/origin/main/source']]},
    {id:'misc', label:'Everyday Words', items:[['私','watashi','I/me/myself/private'],['語','go','language/word'],['何','nani','what'],['毎','mai','every/each']]},
    /* Several of these sit at N4 in most curricula — a notch past "core
       beginner" — but showed up so consistently across travel/signage
       sources that a traveler will meet them within an hour of landing.
       Modeled as whole compound words (like 危険, not 危 and 険 separately),
       since that's how they're actually encountered on real signs. */
    {id:'travel', label:'Travel & Signage', branch:true, items:[   // a branch: open from the start, beside the main path
      ['危険','kiken','danger/dangerous/hazard'],['禁止','kinshi','prohibited/forbidden/banned/prohibition/not allowed'],['非常口','hijouguchi','emergency exit/fire exit'],['注意','chuui','caution/attention/warning/careful/be careful/beware'],
      ['案内','annai','information/info/guide/guidance'],['切符','kippu','ticket'],['両替','ryougae','currency exchange/money exchange/exchange/change money'],['立入禁止','tachiirikinshi','no entry/keep out/no trespassing/do not enter/no admittance/off limits']
    ]}
  ];
  /* Kanji meaning cards (see the kanji meaning section): pairs never offered
     as each other's wrong choice because either meaning could fairly answer
     for the other, and topics for wrong choices beyond a kanji's own row. */
  const MEANING_CLASH = {};
  ('天空 小少 先前 言話 人男 中間 危険注意 禁止立入禁止 非常口出 ' +           // either could answer for the other
   '言語 話語 時間 気電 金円 両替金 両替円 学校 外国 半分 高上 来後 ' +   // compounds and near-senses: unfair as wrong choices
   '行出 入来 入立入禁止 外出 会社 午中').split(' ').forEach(p=>{
    const ks = [...p], items = kanjiPairSplit(ks);
    (MEANING_CLASH[items[0]] = MEANING_CLASH[items[0]] || []).push(items[1]);
    (MEANING_CLASH[items[1]] = MEANING_CLASH[items[1]] || []).push(items[0]);
  });
  /* Two entries written together ("危険注意"): split where the first known entry ends. */
  function kanjiPairSplit(chars){
    const known = new Set(KANJI_ROWS.flatMap(r=> r.items.map(it=> it[0])));
    for(let i = 1; i < chars.length; i++){
      const a = chars.slice(0, i).join(''), b = chars.slice(i).join('');
      if(known.has(a) && known.has(b)) return [a, b];
    }
    return [chars[0], chars.slice(1).join('')];
  }
  /* Topic of each kanji, for wrong choices on the same subject. The travel
     signs are only ever choices for each other (a sign among single words
     would stand out). */
  const KANJI_TOPICS = {};
  Object.entries({
    num:'一二三四五六七八九十百千万', money:'円金', element:'日月火水木金土',
    time:'年今時間分半週先午毎', person:'人男女子父母友私', adj:'大小高安新古長多少',
    color:'白赤青金', dir:'上下中左右前後東西南北外', nature:'山川天気雨花空', body:'耳手足目口',
    verb:'行見食飲買入出言立会読書話聞休来学', place:'駅店国校道社', thing:'電車本名語', question:'何'
  }).forEach(([topic, ks])=> [...ks].forEach(k=> (KANJI_TOPICS[k] = KANJI_TOPICS[k] || []).push(topic)));

  /* Kanji reuses the exact same card/scheduling engine as kana — each row
     entry is a [character(s), reading] pair just like a youon combo can be
     multi-character. The one deliberate difference is the default answer
     method (see DEFAULT_SETTINGS): kanji defaults to tap-grid rather than
     freehand drawing, since correctly hand-drawing a kanji from memory is a
     meaningfully harder skill than tracing a kana glyph — freehand is still
     available as an opt-in per-script setting for anyone who wants it. */
  const SCRIPT_DEFS = {
    hiragana: { id:'hiragana', label:'Hiragana', enabled:true, hasYouon:true, rows:HIRAGANA_ROWS },
    katakana: { id:'katakana', label:'Katakana', enabled:true, hasYouon:true, rows:KATAKANA_ROWS },
    kanji:    { id:'kanji',    label:'Kanji',    enabled:true, hasYouon:false, rows:KANJI_ROWS }
  };
  const SCRIPT_ORDER = ['hiragana','katakana','kanji'];
  const ENABLED_SCRIPTS = SCRIPT_ORDER.filter(id=>SCRIPT_DEFS[id].enabled);

  /* Every character across every enabled script, flattened, each tagged
     with which script it belongs to. Kana text itself is unique per script
     (か and カ are different Unicode characters), so card keys never collide
     across scripts even without an explicit script prefix — but cards still
     carry .script explicitly for filtering. */
  const ALL_KANA_LIST = [];
  ENABLED_SCRIPTS.forEach(scriptId=>{
    const def = SCRIPT_DEFS[scriptId];
    def.rows.forEach((row, ri)=>{
      row.items.forEach(([kana, romaji, meaning])=>{
        ALL_KANA_LIST.push({ kana, romaji, meaning, script:scriptId, rowId:row.id, rowIndex:ri, rowLabel:row.label, extra:!!row.extra, branch:!!row.branch });
      });
    });
  });
  function kanaListForScript(scriptId){ return ALL_KANA_LIST.filter(k=>k.script===scriptId); }

  /* Every row is part of the plan. Youon and the travel kanji used to sit
     behind on/off settings; since v1.62 they are always in: youon rows
     (extra) come after the dakuten rows and don't count toward "All
     hiragana/katakana"; Travel & Signage is a branch, open from the start and
     never holding up the main path. Kept as a function so callers read the same. */
  function isRowEnabled(){ return true; }
  /* Rows shown by their label (Youon, Travel & Signage) rather than their characters. */
  function rowNamed(row){ return !!(row.extra || row.branch); }

  /* Kunrei/Nihon-shiki alternates that are genuinely ambiguous with another
     character's Hepburn reading get scoped to the specific kana rather than
     the romaji string, since じ/ぢ (and their katakana equivalents ジ/ヂ)
     share a Hepburn romaji (ji) but do NOT share the same Kunrei-shiki
     alternate (じ/ジ=zi, ぢ/ヂ=di). Applying these as a blanket romaji-level
     pair would incorrectly accept "di" for じ or "du" for ず. */
  const KANA_SPECIFIC_ALTS = {
    'じ':['zi'], 'ぢ':['di'], 'づ':['du'],
    'ジ':['zi'], 'ヂ':['di'], 'ヅ':['du'],
    /* Kanji: the other common reading of the character on its own (the
       stored one is the weekday or compound reading), so it isn't marked wrong. */
    '日':['hi'], '月':['tsuki'], '火':['hi'], '水':['mizu'], '木':['ki'], '金':['kane'], '土':['tsuchi'],
    '七':['shichi'], '九':['ku'], '四':['shi'], '先':['saki'], '何':['nan'], '名':['mei'], '後':['ato']
  };

  /* Other real readings of a kanji (on, kun and the usual okurigana form).
     Kept apart from KANA_SPECIFIC_ALTS: these are accepted for their own
     kanji, but never make another kanji's vowel-length leniency stricter. */
  const KANJI_READINGS = {};
  ('一:hitotsu 二:futatsu 三:mittsu 四:yottsu 五:itsutsu 六:muttsu 七:nanatsu 八:yattsu 九:kokonotsu 十:tou ' +
   '日:jitsu 月:gatsu 木:boku 土:to 年:toshi 今:kon 時:toki 間:aida,ma 分:bun,wakaru 人:jin,nin 男:dan 女:jo 子:shi ' +
   '父:fu 母:bo 友:yuu 大:dai,tai 小:shou 高:kou 安:an 新:shin 古:ko 長:chou 多:ta 少:shou ' +
   '白:haku,shiroi 赤:akai,seki 青:aoi,sei 上:jou 下:ka,ge 中:chuu 左:sa 右:u,yuu 前:zen 後:go 東:tou 西:sei,sai 南:nan 北:hoku ' +
   '山:san 川:sen 雨:u 花:ka 空:kuu 耳:ji 手:shu 足:soku 目:moku 口:kou 行:kou,okonau 見:ken 食:shoku 飲:in 買:bai ' +
   '入:iru,nyuu 出:shutsu 言:gen 立:ritsu 会:kai 読:doku 書:sho 話:hanashi,wa 聞:bun 休:yasumi,kyuu 来:rai ' +
   '車:sha 店:ten 国:koku 学:manabu 道:dou 社:yashiro 外:gai,hoka 本:moto 私:watakushi,shi 語:kataru')
    .split(' ').forEach(e=>{ const [k, list] = e.split(':'); KANJI_READINGS[k] = list.split(','); });
  function acceptedReadings(r, kana){ return altSpellings(r, kana).concat(KANJI_READINGS[kana] || []); }

  function altSpellings(r, kana){
    const pairs = [['shi','si'],['chi','ti'],['tsu','tu'],['fu','hu'],
      ['sha','sya'],['shu','syu'],['sho','syo'],['cha','tya'],['chu','tyu'],['cho','tyo'],
      ['ja','zya'],['ju','zyu'],['jo','zyo'],
      // what people type on a Japanese keyboard
      ['cha','cya'],['chu','cyu'],['cho','cyo'],['ja','jya'],['ju','jyu'],['jo','jyo']];
    const set = new Set([r]);
    pairs.forEach(([a,b])=>{ if(r===a) set.add(b); if(r===b) set.add(a); });
    if(r==='n') set.add('nn');
    if(r==='wo') set.add('o');
    if(kana && KANA_SPECIFIC_ALTS[kana]) KANA_SPECIFIC_ALTS[kana].forEach(a=>set.add(a));
    return [...set];
  }

  /* Kanji meanings are stored as a single string with "/" separating
     genuinely common alternate senses (e.g. "front/before" for 前) —
     split here so typing any one of them is accepted. */
  function acceptedMeanings(meaning){
    if(!meaning) return [];
    return meaning.split('/').map(s=>s.trim().toLowerCase()).filter(Boolean);
  }

  /* ---------- Typed-answer matching ----------
     Exact matching marked reasonable answers wrong: "kyū" or "kyu" for 九
     (stored as "kyuu"), "to go" for 行, "ten  thousand" with a stray space.
     These helpers normalize both sides before comparing. */
  const MACRONS = { 'ā':'aa','â':'aa','ī':'ii','î':'ii','ū':'uu','û':'uu','ē':'ee','ê':'ee','ō':'ou','ô':'ou' };
  function normalizeRomaji(s){
    return String(s||'').toLowerCase().normalize('NFC')
      .replace(/[āâīîūûēêōô]/g, ch => MACRONS[ch])
      .replace(/[\s'’\-]/g, '');
  }
  /* Ignores vowel length: "kyuu", "kyu" and "kyū" all become "kyu", and
     "ou"/"oo" both become "o". Used for kanji readings only. Kana answers
     are single sounds, where a doubled vowel would just be a wrong answer. */
  function lengthless(s){
    return s.replace(/ou/g, 'o').replace(/([aeiou])\1+/g, '$1');
  }
  function normalizeMeaning(s){
    return String(s||'').normalize('NFKC').toLowerCase().trim()   // NFKC: full-width ５ from a Japanese keyboard
      .replace(/^(to|a|an|the)\s+/, '')
      .replace(/[.,'’!?]/g, '')
      .replace(/[\s\-]/g, '');
  }
  /* Returns { correct, exact }. exact is false when the answer was only
     accepted thanks to the vowel-length leniency, so the feedback can show
     the stored spelling. */
  /* The reading card asks for the reading only (since v1.73 a kanji's
     meaning has its own card, so "five" no longer passes for 五). */
  function checkTypedAnswer(card, raw, allowTypos = true){
    if(card.direction === 'meaning') return checkMeaningAnswer(card, raw, allowTypos);
    const val = normalizeRomaji(raw);
    const readings = acceptedReadings(card.romaji, card.kana).map(normalizeRomaji);
    if(readings.includes(val)) return { correct:true, exact:true };
    /* Vowel length is forgiven, unless the answer is exactly another kanji's
       reading (ko is 子, kou is 校). */
    const otherReadings = card.script === 'kanji'
      ? kanjiItems().filter(i=> i.kana !== card.kana).flatMap(i=> altSpellings(i.romaji, i.kana).map(normalizeRomaji))
      : [];
    if(card.script === 'kanji' && readings.map(lengthless).includes(lengthless(val)) && !otherReadings.includes(val)){
      return { correct:true, exact:false };
    }
    /* Kunrei spellings inside a word (hijouguti, tukue): as Hepburn. */
    if(card.script === 'kanji'){
      const h = hepburn(val);
      if(h !== val && (readings.includes(h) || readings.map(lengthless).includes(lengthless(h)))) return { correct:true, exact:false };
    }
    /* One slip in a long kanji reading (atarashii, hijouguchi) still counts,
       unless the answer is as close to another kanji's reading. */
    if(allowTypos && card.script === 'kanji' && val.length >= 6){
      const d = Math.min(...readings.map(r=> editDistance(r, val)));
      const rivals = kanjiItems().filter(i=> i.kana !== card.kana).map(i=> normalizeRomaji(i.romaji));
      if(d <= 1 && !rivals.some(r=> editDistance(r, val) <= d)) return { correct:true, exact:false };
    }
    return { correct:false, exact:false };
  }

  // Only after the requested answer fails. Allow alternate readings and
  // senses, but a near miss on the opposite task is still an ordinary miss.
  function matchesOtherTask(card, raw){
    if(card.script !== 'kanji' || !['production','meaning'].includes(card.direction)) return false;
    const direction = card.direction === 'meaning' ? 'production' : 'meaning';
    return checkTypedAnswer({...card,direction}, raw, false).correct;
  }

  function hepburn(s){
    return s.replace(/sy([auo])/g, 'sh$1').replace(/ty([auo])/g, 'ch$1').replace(/cy([auo])/g, 'ch$1').replace(/[zj]y([auo])/g, 'j$1')
      .replace(/si/g, 'shi').replace(/ti/g, 'chi').replace(/tu/g, 'tsu').replace(/zi/g, 'ji')
      .replace(/(^|[^sc])hu/g, '$1fu');
  }

  /* ---------- Kanji meaning cards ----------
     Knowing a kanji means linking its shape to its sound AND its meaning
     (Nation, Learning Vocabulary in Another Language); the two are learned
     as separate links, so each gets its own card. The meaning card follows
     the receptive-to-recall order of Laufer & Goldstein (2004): first pick
     the meaning from four, then, once it has held for MEANING_TYPED_AFTER
     days, type it from memory (recall makes stronger memories than
     recognition: Karpicke & Roediger 2008). Wrong choices are plausible
     (same reading, look-alike, same topic), since close competitors are what
     make multiple choice real retrieval practice (Little, Bjork et al. 2012),
     and every miss shows the right answer at once, which stops a wrong
     choice from being learned (Butler & Roediger 2008). A meaning that
     another kanji's meaning shares, or that is close to it, is never offered
     as a wrong choice (MEANING_CLASH). */
  const MEANING_TYPED_AFTER = 7;
  function meaningTyped(card){ return card.phase === 'review' && card.interval >= MEANING_TYPED_AFTER; }
  function kanjiItems(){ return ALL_KANA_LIST.filter(k=> k.script === 'kanji'); }
  function kanjiItem(kana){ return ALL_KANA_LIST.find(k=> k.script === 'kanji' && k.kana === kana); }
  /* The current meaning list (a saved card keeps the string from when it was made). */
  function meaningOf(card){ const it = kanjiItem(card.kana); return it ? it.meaning : (card.meaning || ''); }
  function meaningSenses(meaning){ return String(meaning || '').split('/').map(s=> s.trim()).filter(Boolean); }
  /* Shown: the first two senses, leaving out digits ("five", not "five / 5");
     every sense is accepted when typed. */
  function meaningText(meaning){
    const words = meaningSenses(meaning).filter(s=> !/^\d+$/.test(s));
    /* Skip a second sense that only repeats the first ("one hundred"). */
    const second = words.slice(1).find(w=> !w.toLowerCase().includes(words[0].toLowerCase()));
    return second ? words[0] + ' / ' + second : (words[0] || '');
  }
  function firstMeaning(meaning){ return meaningSenses(meaning)[0] || ''; }
  /* A kanji as a set, the way feedback shows it: "五 = five (go)"; short
     (first meaning only) for the one picked or typed by mistake. */
  function kanjiSet(item, short){
    return item.kana + ' = ' + (short ? firstMeaning(item.meaning) : meaningText(item.meaning)) + ' (' + item.romaji + ')';
  }

  /* Optimal string alignment distance: a swapped pair of letters is one slip. */
  function editDistance(a, b){
    const m = a.length, n = b.length, d = [];
    for(let i = 0; i <= m; i++){ d[i] = [i]; }
    for(let j = 0; j <= n; j++) d[0][j] = j;
    for(let i = 1; i <= m; i++) for(let j = 1; j <= n; j++){
      const cost = a[i-1] === b[j-1] ? 0 : 1;
      d[i][j] = Math.min(d[i-1][j] + 1, d[i][j-1] + 1, d[i-1][j-1] + cost);
      if(i > 1 && j > 1 && a[i-1] === b[j-2] && a[i-2] === b[j-1]) d[i][j] = Math.min(d[i][j], d[i-2][j-2] + 1);
    }
    return d[m][n];
  }
  /* Slips allowed in a meaning: none up to 3 letters (ear/eat); 1 from 4,
     but at 4 only when no other kanji's meaning is within 2 (four/hour, east/eat);
     2 from 8; digits exact. */
  function slipsAllowed(m){ return /\d/.test(m) ? 0 : m.length >= 8 ? 2 : m.length >= 4 ? 1 : 0; }

  /* Returns { correct, exact, matched, rival }. matched is the sense the
     answer was taken as (shown when spelled differently); rival is another
     kanji whose meaning was typed, to name in the feedback. */
  function checkMeaningAnswer(card, raw, allowTypos){
    const val = normalizeMeaning(raw);
    if(!val) return { correct:false, exact:false };
    const senses = meaningSenses(meaningOf(card));
    const norm = senses.map(normalizeMeaning);
    const hit = norm.indexOf(val);
    if(hit >= 0) return { correct:true, exact:true, matched:senses[hit] };
    /* Plurals: "eyes" for eye. */
    const plural = val === 'news' ? -1 : norm.findIndex(m=> m.length >= 3 && (val === m + 's' || val === m + 'es'));   // not "is" for I, not "news" for new
    const others = kanjiItems().filter(i=> i.kana !== card.kana)
      .flatMap(i=> meaningSenses(i.meaning).map(s=> ({ kana:i.kana, sense:s, norm:normalizeMeaning(s) })));
    const exactRival = others.find(o=> o.norm === val || val === o.norm + 's' || val === o.norm + 'es');
    if(plural >= 0 && !exactRival) return { correct:true, exact:false, matched:senses[plural] };
    if(exactRival) return { correct:false, exact:false, rival:exactRival };
    if(!allowTypos) return { correct:false, exact:false };
    /* A misspelling counts when it is within the slips allowed for that
       sense and no other kanji's meaning is as close. */
    let best = -1, bestD = Infinity;
    norm.forEach((m, i)=>{ const d = editDistance(m, val); if(d <= slipsAllowed(m) && d < bestD){ best = i; bestD = d; } });
    const margin = best >= 0 && norm[best].length <= 4 ? 1 : 0;
    if(best >= 0 && !others.some(o=> editDistance(o.norm, val) <= bestD + margin)) return { correct:true, exact:false, matched:senses[best] };
    return { correct:false, exact:false };
  }

  /* Three wrong choices for a meaning card, the most confusable first: a
     kanji with the same reading (五 go: 午 noon, 語 language), a look-alike
     (木: 本 book), one on the same topic (numbers, body...), then any. */
  function meaningClash(a, b){
    const A = meaningSenses(a.meaning).map(normalizeMeaning), B = meaningSenses(b.meaning).map(normalizeMeaning);
    if(A.some(x=> B.includes(x))) return true;
    return (MEANING_CLASH[a.kana] || []).includes(b.kana);
  }
  function meaningChoices(card, met){
    const me = kanjiItem(card.kana);
    if(!me) return [];
    const sign = i=> { const row = rowById('kanji', i.rowId); return !!(row && row.branch); };
    const pool = kanjiItems().filter(i=> i.kana !== me.kana && sign(i) === sign(me) && !meaningClash(me, i));

    const myTopics = KANJI_TOPICS[me.kana] || [];
    const tiers = [
      pool.filter(i=> normalizeRomaji(i.romaji) === normalizeRomaji(me.romaji)),
      pool.filter(i=> lookAlikesOf(me.kana).includes(i.kana)),
      pool.filter(i=> (KANJI_TOPICS[i.kana] || []).some(t=> myTopics.includes(t))),
      pool.filter(i=> i.rowId === me.rowId),
      pool.filter(met),
      pool
    ];
    const picks = [];
    tiers.forEach(t=>{
      const list = t.slice(); shuffle(list);
      list.forEach(i=>{ if(picks.length < 3 && !picks.includes(i) && !picks.some(p=> meaningClash(p, i))) picks.push(i); });
    });
    const options = picks.concat(me);
    shuffle(options);
    return options;
  }

  /* ============================= SETTINGS ============================= */
  const DEFAULT_SETTINGS = {
    newPerDay: { hiragana:5, katakana:5, kanji:3 },      // unused since v1.70 (pace below sets the new-character budget); kept so old saves load as before
    pace: { hiragana:'standard', katakana:'standard', kanji:'standard' },   // per script: 'gentle' | 'standard' | 'fast' (PACES)
    reviewCap: { hiragana:10, katakana:10, kanji:8 },    // per script — this is now a genuine TOTAL session cap (see buildSession), not just a partial one, so keep it small for quick, frequent sittings
    kanaInputMode: { hiragana:'draw', katakana:'draw', kanji:'select' }, // per script: 'draw' (freehand, self-graded) | 'select' (tap grid)
    directionMode: 'both',      // 'both' | 'recognition' | 'production' — shared across scripts
    gridScope: 'unlocked',      // 'unlocked' (only unlocked rows) | 'all' (every character in that script) — shared
    theme: 'dark',              // 'dark' | 'light'
    showKana: true,
    studyScript: 'hiragana',
    mixedScripts: ENABLED_SCRIPTS.slice()
  };


  function rowById(scriptId, rowId){ return SCRIPT_DEFS[scriptId].rows.find(r=>r.id===rowId); }

  function shuffle(arr){
    for(let i=arr.length-1;i>0;i--){
      const j = Math.floor(Math.random()*(i+1));
      [arr[i],arr[j]] = [arr[j],arr[i]];
    }
  }


  /* Look-alikes: shapes learners commonly confuse. They are never introduced
     in the same batch (buildSession), sometimes come back to back in reviews
     so they can be told apart (pairLookAlikes), and a wrong answer that
     matches one says so (showFeedback). */
  const LOOK_ALIKE_PAIRS = ('あお いり きさ さち ぬめ ねれ れわ ねわ はほ けは るろ まも たな こに ' +
    'シツ ソン シン ツソ クタ クケ ウワ ワフ コユ スヌ チテ ナメ アマ ルレ ' +
    '人入 日目 大天 右左 木本 白百 間聞 東車 ' +
    '小少 毎母 八人 八入 西四 午千 午年 千十 上土 白日 右友 左友 右古 出山 今会 食飲 読語 話語 読話').split(' ');
  const LOOK_ALIKES = {};
  LOOK_ALIKE_PAIRS.forEach(p=>{ const [a, b] = [...p]; (LOOK_ALIKES[a] = LOOK_ALIKES[a] || []).push(b); (LOOK_ALIKES[b] = LOOK_ALIKES[b] || []).push(a); });
  function lookAlikesOf(kana){ return LOOK_ALIKES[kana] || []; }

  return Object.freeze({
    SCRIPT_DEFS, SCRIPT_ORDER, ENABLED_SCRIPTS, ALL_KANA_LIST, DEFAULT_SETTINGS,
    kanaListForScript, isRowEnabled, rowNamed, rowById, shuffle, lookAlikesOf,
    altSpellings, acceptedReadings, acceptedMeanings, normalizeRomaji, checkTypedAnswer, matchesOtherTask, meaningTyped,
    kanjiItem, meaningOf, meaningText, kanjiSet, meaningChoices
  });
}
