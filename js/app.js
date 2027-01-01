"use strict";

function createKanaTrainer(){
  // Only factories are global. Cross-screen callbacks run after all components are ready.
  const $main = document.getElementById('main');
  const data = createKanaData();
  const progress = createProgress(data);
  const study = createStudy(data, progress, {
    showStudy: ()=>screens.setRoute('study'),
    grantCredits: (script, first)=>stickers.grantCredits(script, first),
    awardAchievements: info=>stickers.awardAchievements(info)
  });
  const stickers = createStickers(data, progress, {
    learnedKeySet: study.learnedKeySet,
    armBack: ()=>screens.armBack(), maybeDisarm: ()=>screens.maybeDisarm(), openStInfo: event=>screens.openStInfo(event)
  });
  const screens = createScreens(data, progress, study, stickers, {renderStats, renderSettings, renderReference, answerHintHtml, recallHintHtml});
  const {SCRIPT_DEFS, ENABLED_SCRIPTS, ALL_KANA_LIST, isRowEnabled, rowNamed, acceptedReadings,
         acceptedMeanings, normalizeRomaji, checkTypedAnswer, DEFAULT_SETTINGS} = data;
  const {state, freshState, migrateState, readBackup, persistState, exportProgress,
         naturallyUnlockedRowIds, unlockedRowIndexes, directionsForMode} = progress;
  const {resumeSession, characterTier, isLeech, startFreeStudy, startRowPreview} = study;
  const {ensureStickerState} = stickers;
  const {setRoute} = screens;

  /* ---------- Theme ---------- */
  function applyTheme(){
    const t = state.settings.theme;
    document.documentElement.dataset.theme = (t === 'light') ? 'light' : '';
    /* Keep the browser / status bar colour in step with the theme; it was
       always the dark colour, even in light mode. */
    const meta = document.querySelector('meta[name="theme-color"]');
    if(meta) meta.setAttribute('content', t === 'light' ? '#EFE9DA' : '#14181C');
  }


  /* ---------- Answer key ---------- */
  // Asterisks mark the sound or meaning to emphasize. Only basic kana
  // have a separate origin label. The source of ン is disputed.
  const KANA_HINTS = {
    'あ': ['安', '“*Ah*!” Spot the A hiding inside the loop.'],
    'い': ['以', 'Two *ee*ls. The left one is longer.'],
    'う': ['宇', '“*Ooh*, that’s heavy!” A head above a bent back.'],
    'え': ['衣', 'An *e*nergetic runner, head above two bent legs.'],
    'お': ['於', '“*Oh*!” A drop splashes off the loop to the right.'],
    'か': ['加', '“*Ka*!” A karate chop sends a chip flying to the right.'],
    'き': ['幾', 'A *key* with two teeth and a curved handle.'],
    'く': ['久', 'A *coo*ing dove’s open beak.'],
    'け': ['計', 'Two stalks of *ke*lp sway. A leaf crosses the right one.'],
    'こ': ['己', 'Two slices of *co*conut, one stacked above the other.'],
    'さ': ['左', 'One spoon stirs a bowl of *sa*lsa.'],
    'し': ['之', 'A shepherd’s hook catches a *sheep*.'],
    'す': ['寸', 'A spoon draws a loop in the *soup*.'],
    'せ': ['世', '*Se*t two books upright on a shelf. One slips down.'],
    'そ': ['曽', '*Sew* a zigzag ending in a curl.'],
    'た': ['太', 'Spot a t on the left and a loose a on the right. *Ta*!'],
    'ち': ['知', 'A round *chee*k sticks out below the crossbar.'],
    'つ': ['川', 'A *tsu*nami curls back to the left. Keep the t sound.'],
    'て': ['天', 'A *te*nnis ball hits the top of the net and drops.'],
    'と': ['止', 'A splinter sticks out of a swollen *toe*.'],
    'な': ['奈', 'A *na*cho hangs from a cross by a string of cheese.'],
    'に': ['仁', 'Two books balance on a bent *knee*.'],
    'ぬ': ['奴', 'A *noo*dle with a tiny knot at the end.'],
    'ね': ['祢', 'A butterfly *ne*t. Handle on the left, loop on the right.'],
    'の': ['乃', 'A pig’s *no*se.'],
    'は': ['波', '“*Ha*!” One tooth above a big grin.'],
    'ひ': ['比', 'A wide “*hee hee*” grin.'],
    'ふ': ['不', 'A puff of smoke rises above Mount *Fu*ji.'],
    'へ': ['部', 'A roof points up to *he*aven.'],
    'ほ': ['保', '“*Ho ho*!” Two teeth above Santa’s grin.'],
    'ま': ['末', '*Ma*ma ties her apron. Two straps across, a bow below.'],
    'み': ['美', 'A musical note slips off the staff singing “*mi*!”'],
    'む': ['武', 'A cow’s nose ring. “*Moo*!”'],
    'め': ['女', 'A *me*dal hangs from a crossed ribbon.'],
    'も': ['毛', 'Two barbs on a hook for *mo*re fish.'],
    'や': ['也', 'Two knitting needles poke through a loop of *ya*rn.'],
    'ゆ': ['由', 'A big fish swims straight at *you*. Its tail sticks out.'],
    'よ': ['与', 'A *yo*-yo hangs from a finger pointing right.'],
    'ら': ['良', 'A drop of *ra*men broth falls toward a round bowl.'],
    'り': ['利', 'Two *ree*ds. The right one is longer.'],
    'る': ['留', 'A *ru*by sits in the little loop at the bottom.'],
    'れ': ['礼', 'A *re*d ribbon streams off a post. Its tip flicks up.'],
    'ろ': ['呂', 'A winding *ro*ad with an open end.'],
    'わ': ['和', 'A *wa*sp loops around a post.'],
    'を': ['遠', 'A rolling *O* slips under a cross. The particle sounds like o.'],
    'ん': ['无', 'A lowercase *n* with a long tail.'],
    'ア': ['阿', '“*Ah*!” An arrow hits the roof and bends down.'],
    'イ': ['伊', 'An *ea*gle lands on one leg with a wing still raised.'],
    'ウ': ['宇', '“*Ooh*!” A raindrop lands on the roof.'],
    'エ': ['江', 'An *e*levator shaft with a floor and a ceiling.'],
    'オ': ['於', '“*Oh*!” An oar slips off the left side of the mast.'],
    'カ': ['加', '“*Ka*!” A karate chop cuts clean through a board.'],
    'キ': ['幾', 'A straight *key* with two teeth.'],
    'ク': ['久', 'A bird tips its beak up to *coo*.'],
    'ケ': ['介', 'A *ke*ttle hangs from a bar that sticks out on the right.'],
    'コ': ['己', 'A *co*ld fridge with the left door missing.'],
    'サ': ['散', 'Two *sa*murai swords stick through the same log.'],
    'シ': ['之', '*She* smiles upward, both eyes on the left.'],
    'ス': ['須', 'A skier takes a *su*per jump. One ski kicks out.'],
    'セ': ['世', '*Se*t one book on a shelf with a hooked end.'],
    'ソ': ['曽', '*Sew* down from the top right. One needle, one thread.'],
    'タ': ['多', 'See the crack inside the *ta*co shell?'],
    'チ': ['千', 'A *chee*rleader tilts her baton above the bar.'],
    'ツ': ['川', 'Two drops on top. A *tsu*nami sweeps down from the right.'],
    'テ': ['天', 'A *te*lephone pole carries two level wires.'],
    'ト': ['止', 'A *toe* sticks out of the side of a long leg.'],
    'ナ': ['奈', 'A flat *na*cho chip balances on a slanted stick.'],
    'ニ': ['二', 'Two knitting *nee*dles. The lower one is longer.'],
    'ヌ': ['奴', 'Two *noo*dles cross under a lid.'],
    'ネ': ['祢', 'A *ne*t hangs from a post with a peg on top.'],
    'ノ': ['乃', 'One slash says “*No* entry!”'],
    'ハ': ['八', 'Two feet jump apart. “*Ha*, you missed me!”'],
    'ヒ': ['比', 'A *heel* on the ground, a strap across the ankle.'],
    'フ': ['不', 'A *fu*ton hangs over the edge of a bunk bed.'],
    'ヘ': ['部', 'A single peak points up to *he*aven.'],
    'ホ': ['保', '“*Ho*ld it!” A goalkeeper spreads arms and legs.'],
    'マ': ['末', '*Ma*ma points the way. Flat arm, sharp elbow.'],
    'ミ': ['三', 'Three strings vibrate when you play the note *mi*.'],
    'ム': ['牟', 'A cowbell with a gap at the top. “*Moo*!”'],
    'メ': ['女', 'A *me*ssy X.'],
    'モ': ['毛', 'Two barbs on a square hook catch *mo*re fish.'],
    'ヤ': ['也', 'A knitting needle pokes through a ball of *ya*rn.'],
    'ユ': ['由', 'A sled carries *you* on a long runner.'],
    'ヨ': ['与', 'Three *yo*ga mats stacked against a wall on the right.'],
    'ラ': ['良', 'A chopstick rests across a bowl of *ra*men.'],
    'リ': ['利', 'Two *ree*ds. The right one is longer.'],
    'ル': ['流', 'Two kanga*roo* legs, right foot kicked up.'],
    'レ': ['礼', 'One leg *re*ady to kick.'],
    'ロ': ['呂', 'A *ro*bot’s square mouth.'],
    'ワ': ['和', 'A *wa*ter tank with a short left wall.'],
    'ヲ': ['乎', 'A rolling *O* catches on the middle bar. Say o.'],
    'ン': [null, 'One eye and a rising smile. “*Nn*!”']
  };
  const KANJI_HINTS = {
    '一': '*One* chopstick.',
    '二': '*Two* chopsticks. The lower one is longer.',
    '三': 'A *three*-layer sandwich with a tiny filling.',
    '四': '*Four* walls, two feet. Who’s hiding in the box?',
    '五': 'Spot a squashed *five* tucked between two bars.',
    '六': 'A hat, a head and two legs. It’s *six* and I’m off!',
    '七': 'Flip a lucky *seven* and curl the tip.',
    '八': 'Picture an *eight* split open down the middle.',
    '九': 'A cat’s tail curls up on its *ninth* life.',
    '十': 'Cross both hands and count all *ten* fingers.',
    '百': 'Stack one more plate above the box. That makes a *hundred*.',
    '千': 'A cross wears a tilted hat worth a *thousand* dollars.',
    '万': '*Ten thousand* runners crouch under the starting tape.',
    '円': 'Drop a *yen* coin into the slot between the two walls.',
    '日': 'One cloud slices across the sun. A new *day* begins.',
    '月': 'The crescent *moon* tucks two clouds under its arm.',
    '火': 'The *fire* spits a spark out of each side.',
    '水': 'A stone hits the stream. *Water* splashes left and right.',
    '木': 'A *tree* spreads its branches above two sloping roots.',
    '金': 'Two *gold* nuggets glitter on a shelf under a roof.',
    '土': 'Pack the *earth* flat. The longer bar goes on the bottom.',
    '年': 'Carve a mark on the post for each passing *year*.',
    '今': 'One hand on the clock under the roof. It points to *now*.',
    '時': 'The sun on the left tells the clock on the right the *time*.',
    '間': 'Sunlight shines through the *gap* between two gates.',
    '分': 'A blade cuts one *minute* off the clock.',
    '半': 'Two sparks fly as the blade cuts the board in *half*.',
    '週': 'Take the winding path round the block once a *week*.',
    '先': 'See the two feet racing *ahead* under the finish line?',
    '午': 'At *noon* the clock hand just touches the top bar.',
    '人': 'A *person* stands on two legs. The left stroke starts higher.',
    '男': 'A *man* balances a four-pane window on one bent arm.',
    '女': 'A *woman* crosses her legs on a balance beam.',
    '子': 'A *child* with a big head reaches out for a hug.',
    '父': '*Dad* raises both eyebrows and crosses his arms.',
    '母': 'Two buttons pop off *Mum’s* coat as she laughs “Ha ha!”',
    '友': 'Two hands reach across a gap. Pull your *friend* up!',
    '名': 'A square mouth calls your *name* under a crescent moon.',
    '大': 'Show how *big* the fish was. Stretch both arms wide!',
    '小': 'Pinch the two specks closer to the hook. How *small*?',
    '高': 'Two windows, one above the other. How *tall* is that tower?',
    '安': 'A roof over a seated woman. It’s a *cheap* place to stay.',
    '新': 'Hear the axe on the right chopping wood for a *new* desk.',
    '古': 'A cross marks a box of *old* letters.',
    '長': 'A scarf unwinds from the shelf. Look how *long* it is!',
    '多': 'One crescent moon above another. Too *many* moons!',
    '少': 'A broom sweeps up the last *few* specks under the hook.',
    '白': 'A dab of *white* paint sticks out above the window.',
    '赤': 'Kick up the earth and *red* sparks fly out underneath.',
    '青': 'The moon hangs below three *blue* stripes of sky.',
    '上': 'A sprout peeks *above* the ground. The wide line is below.',
    '下': 'A root hangs *below* the ground. The wide line is above.',
    '中': 'A line through the *middle* of a box.',
    '左': 'Your *left* hand grips the I-shaped handle of a tool.',
    '右': 'Your *right* hand lifts a snack to a square mouth.',
    '前': 'Two headlights shine over the *front* grille of a car.',
    '後': 'See the little steps on the left? Someone’s *behind* you.',
    '東': 'The sun gets caught in a tree as it rises in the *east*.',
    '西': 'A wide hat shades two eyes from the setting sun out *west*.',
    '南': 'A tiny compass hangs from a cross. Its needle points *south*.',
    '北': 'Two hikers turn their backs to the *north* wind.',
    '山': 'Three *mountain* peaks. The middle one is tallest.',
    '川': 'Three streams form a *river*.',
    '天': 'Even a giant with arms out can’t reach past the *sky*.',
    '気': 'A lid rattles. There’s a burst of *energy* trapped inside!',
    '雨': 'Four drops of *rain* slide down a two-pane window.',
    '花': 'Two buds on top reach for the sun. A *flower* opens.',
    '空': 'Lie under the I-beam and peek through a hole at the *sky*.',
    '耳': 'Hang an *ear*ring on the bit below the bar.',
    '手': 'A *hand* fans out its fingers above a crooked wrist.',
    '足': 'A boot sticks out of a box. Whose *foot* is in it?',
    '目': 'Two eyelids in a frame make an *eye*. Count two inner bars.',
    '口': 'A wide-open square *mouth*.',
    '行': 'Pick a lane between the two signposts. Ready, set, *go*!',
    '見': 'An eye grows legs and runs off to *see* the world.',
    '食': 'Everyone crowds under one roof to *eat* at the table.',
    '飲': 'A diner on the left, a friend leaning in for a *drink*.',
    '買': 'A basket above a pile of coins. What can they *buy*?',
    '入': 'Lift the long right flap of the tent and *enter*.',
    '出': 'Two peaks pop *out* of a toaster.',
    '言': 'Words stack up above a square mouth. What will it *say*?',
    '立': 'Two feet land on the floor. Stick the landing and *stand*.',
    '会': 'Two people *meet* under one roof and share a bench.',
    '読': 'A book grows legs beside a stack of words. *Read* fast!',
    '書': 'The brush at the top draws lines as you *write*.',
    '話': 'Words on the left roll off a tongue as you *speak*.',
    '聞': 'Press an ear to the gate. Can you *hear* the secret?',
    '休': 'A walker leans against a tree for a *rest*.',
    '来': 'Two little birds *come* in to land on a tree.',
    '駅': 'A horse with four little feet waits at the *station*.',
    '電': 'A power cord curls out of a raincloud. *Electricity*!',
    '車': 'A *car* seen from above, with axles across both ends.',
    '店': 'A sign hangs above a counter. The *shop* is open!',
    '国': 'Draw a border around a jewel. Now it has its own *country*.',
    '学': 'Three ideas burst through the roof as a child *studies*.',
    '校': 'Find the tree where the paths cross after *school*.',
    '道': 'Follow the winding *road* around the bottom left corner.',
    '社': 'A *company* plants its flag on the ground to the right.',
    '外': 'A signpost *outside* points away from the crescent moon.',
    '本': 'A *book* lies between the roots of a tree. Spot the low bar.',
    '私': 'Who tucked that grain under a bent arm? *I* did.',
    '語': 'Five mouths swap stacks of words in one *language*.',
    '何': 'A person peers into the hanging box. “*What* is it?”',
    '毎': 'Mum puts the little cap on top of her head *every* day.',
    '危険': 'At the top left, a path drops off a cliff. *Danger*!',
    '禁止': 'Two trees block the path. Going past them is *prohibited*.',
    '非常口': 'Three characters. The last square is the *emergency exit*.',
    '注意': 'Three drops on the left splash you. Pay *attention*!',
    '案内': 'A guide waits under a roof by a tree. Ask for *information*.',
    '切符': 'A blade on the first sign snips your *ticket*.',
    '両替': 'See the pair of coins on the left? *Exchange* them here.',
    '立入禁止': 'Two trees block the entrance. *Keep out*.'
  };
  /* Kanji hints above picture the meaning. These cue the reading, in English
     sounds. Shown only with a full hint, never before answering. */
  const KANJI_READING_CUES = {
    '一': '*Itchy* finger? Scratch it once.',
    '二': 'Bend one *knee*, then the other.',
    '三': 'Three rays of *sun*.',
    '四': '*Yawn*. It’s only four o’clock.',
    '五': 'High five and *go*!',
    '七': '*Nana* baked seven pies.',
    '八': '“*Hachi*!” Eight sneezes in a row.',
    '九': '*Queue* up, all nine of you.',
    '十': 'Ten cartons of *ju*ice.',
    '千': '*Sen*d a thousand letters.',
    '円': 'The *en*d of your last yen.',
    '子': 'A *co*zy child in a blanket.',
    '友': 'See you *tomo*rrow, friend.',
    '名': '“*Nah*, guess my name.”',
    '赤': '“*Ah, ca*r!” Stop at the red light.',
    '青': '“*Ow*!” A blue bruise.',
    '上': '“*Oo, eh*… it’s high up here.”',
    '中': '“*Knock, ah*, anyone inside?”',
    '山': '“*Yah, ma*! I climbed the mountain!”',
    '川': '“*Cow! Wah*!” It fell in the river.',
    '雨': '“*Ah, meh*. Rain again.”',
    '花': '*Hannah* picks flowers.',
    '空': '*Soar a*cross the sky.',
    '耳': '*Mimi* the cat pricks up her ears.',
    '手': '*Te*n fingers, two hands.',
    '足': '*Ashy* feet after the campfire.',
    '目': '“*Meh*,” say the sleepy eyes.',
    '口': '*Coochie*-coo! Tickle by the mouth.',
    '駅': '“*Eh, key*?” Dropped it at the station.',
    '何': '“*Nanny*, what is it?”',
    '道': '*Me, chee*rful, on the road.',
    '本': '*Hone* your skills with a book.'
  };
  // Both scripts share these cues. Keep ji and zu distinct by base sound.
  const MARK_HINTS = {
    ka_ga: 'The two marks give the k a voice.',
    ki_gi: 'Use the hard g in “geese”.',
    ku_gu: 'Hear the switch from coo to goo.',
    ke_ge: 'Use the hard g in “get”.',
    ko_go: 'Green light, go!',
    sa_za: 'Turn the hiss into a buzz.',
    shi_ji: 'Think of the start of “jeep”.',
    su_zu: 'Hear the buzz at the start of “zoo”.',
    se_ze: 'Start with the z in “zest”.',
    so_zo: 'Give the s a buzz, as in “zone”.',
    ta_da: 'Change the t to a d.',
    chi_ji: 'The two marks change ch to j.',
    tsu_zu: 'The two marks change ts to z.',
    te_de: 'Think of the start of “desk”.',
    to_do: 'Change the t in “toe” to a d.',
    ha_ba: 'Two marks make a b sound.',
    hi_bi: 'Picture a bee with two tiny wings.',
    fu_bu: 'Two marks give you the b in “boo”.',
    he_be: 'Start with the sound in “bell”.',
    ho_bo: 'Picture a bow with two loose ends.',
    ha_pa: 'Pop the little bubble for p.',
    hi_pi: 'A round green pea makes the p sound.',
    fu_pu: 'Hear the p in a popping bubble.',
    he_pe: 'The circle gives you the p in “pen”.',
    ho_po: 'Picture a round postage stamp.'
  };
  const COMBINATION_EXAMPLES = {
    kyu: 'Think “cue”.',
    shu: 'Think “shoe”.',
    sho: 'Think “show”.',
    chu: 'Think “chew”.',
    cho: 'Start of “chose”.',
    hyu: 'Think “hue”.',
    myu: 'Start of “music”.',
    ju: 'Start of “juice”.',
    jo: 'Start of “joke”.',
    pyu: 'Think “pew”.'
  };
  const SMALL_READINGS = { 'ゃ':'ya', 'ゅ':'yu', 'ょ':'yo', 'ャ':'ya', 'ュ':'yu', 'ョ':'yo' };
  const KANA_MARKS = { '゙':'゛', '゚':'゜' };
  const readings = new Map(ALL_KANA_LIST.map(item=>[item.kana, item.romaji]));

  function answerHint({kana, romaji, script}){
    if(script === 'kanji') return KANJI_HINTS[kana];
    if(KANA_HINTS[kana]) return KANA_HINTS[kana][1];

    // Split a combination before decomposing its first (possibly voiced) kana.
    const [first, small] = kana;
    if(SMALL_READINGS[small]){
      const example = COMBINATION_EXAMPLES[romaji];
      return `${first} (${readings.get(first)}) + small ${small} (${SMALL_READINGS[small]}) → *${romaji}* in one beat.${example ? ' ' + example : ''}`;
    }
    const [base, mark] = kana.normalize('NFD');
    const sound = readings.get(base);
    const cue = MARK_HINTS[sound + '_' + romaji];
    if(cue) return `${base} (${sound}) + ${KANA_MARKS[mark]} → *${romaji}*. ${cue}`;
  }

  function answerHintHtml(item){
    const hint = answerHint(item);
    if(!hint) return '';
    const reading = item.script === 'kanji' && KANJI_READING_CUES[item.kana];
    const text = reading ? `${hint}<span class="hint-reading"><b>${item.romaji}:</b> ${reading}</span>` : hint;
    return text.replace(/\*([^*]+)\*/g, '<strong>$1</strong>')
      .replace(/([ぁ-んァ-ン] \([a-z]+\))/g, '<span class="hint-part">$1</span>');
  }

  // Recall the picture from the lesson without spelling out its sound.
  // Keep these separate from the full mnemonics used after answering.
  const RECALL_PICTURES = {
    'あ':'Find the hidden letter inside the loop.',
    'い':'Two eels. The left one is longer.',
    'う':'Head above a back bent under a heavy load.',
    'え':'Runner with two bent legs.',
    'お':'A drop splashes off the loop to the right.',
    'か':'A chop sends a chip flying to the right.',
    'き':'Two teeth and a curved handle.',
    'く':'A dove’s open beak.',
    'け':'Two stalks. A leaf crosses the right one.',
    'こ':'Two slices of coconut stacked together.',
    'さ':'One spoon stirs a bowl of dip.',
    'し':'A shepherd’s hook.',
    'す':'A spoon draws a loop in the soup.',
    'せ':'Two books on a shelf. One slips down.',
    'そ':'A stitched zigzag ending in a curl.',
    'た':'A cross on the left, two curves on the right.',
    'ち':'A round cheek below the crossbar.',
    'つ':'A wave curls back to the left.',
    'て':'A ball hits the net and drops.',
    'と':'A splinter sticks out of a swollen toe.',
    'な':'A cheese string hangs from a cross.',
    'に':'Two books balance on a bent knee.',
    'ぬ':'A noodle with a tiny knot at the end.',
    'ね':'A butterfly net with its handle on the left.',
    'の':'A pig’s snout.',
    'は':'One tooth above a big grin.',
    'ひ':'A wide grin.',
    'ふ':'Smoke rises above a mountain.',
    'へ':'A roof points up to the sky.',
    'ほ':'Two teeth above Santa’s grin.',
    'ま':'An apron. Two straps across, a bow below.',
    'み':'A musical note slips off the staff.',
    'む':'A cow’s nose ring.',
    'め':'A medal on a crossed ribbon.',
    'も':'A fishhook with two barbs.',
    'や':'Two knitting needles poke through a loop.',
    'ゆ':'A fish swims straight at you. Its tail sticks out.',
    'よ':'A string hangs from a finger pointing right.',
    'ら':'A drop of broth falls toward a round bowl.',
    'り':'Two reeds. The right one is longer.',
    'る':'A gem sits in the little loop at the bottom.',
    'れ':'A ribbon trails from a post. Its tip flicks up.',
    'ろ':'A winding road with an open end.',
    'わ':'An insect loops around a post.',
    'を':'A wheel rolls under a cross.',
    'ん':'A lowercase letter with a long tail.',
    'ア':'An arrow hits the roof and bends down.',
    'イ':'An eagle lands on one leg, wing raised.',
    'ウ':'A raindrop lands on the roof.',
    'エ':'Lift shaft with floor and ceiling.',
    'オ':'An oar slips off the left side of the mast.',
    'カ':'A chop cuts clean through a board.',
    'キ':'Two teeth and a straight handle.',
    'ク':'A bird tips its beak up.',
    'ケ':'A kettle hangs from a bar that sticks out on the right.',
    'コ':'A fridge with the left door missing.',
    'サ':'Two swords stick through the same log.',
    'シ':'Two eyes on the left. The smile sweeps up.',
    'ス':'A skier jumps with one ski kicked out.',
    'セ':'One book on a shelf with a hooked end.',
    'ソ':'One needle at the top. The thread sweeps down.',
    'タ':'A crack inside a crispy shell.',
    'チ':'A cheerleader tilts a baton above the bar.',
    'ツ':'Two drops on top. The wave sweeps down.',
    'テ':'A pole carries two level wires.',
    'ト':'A toe sticks out of a long leg.',
    'ナ':'A flat chip balances on a slanted stick.',
    'ニ':'Two knitting needles. The lower one is longer.',
    'ヌ':'Two noodles cross under a lid.',
    'ネ':'A net hangs from a post with a peg on top.',
    'ノ':'A single slash on a warning sign.',
    'ハ':'Two feet jump apart.',
    'ヒ':'A heel on the ground, a strap across the ankle.',
    'フ':'Bedding hangs over the edge of a bunk.',
    'ヘ':'A single peak points up to the sky.',
    'ホ':'A goalkeeper spreads arms and legs.',
    'マ':'A flat arm with a sharp elbow.',
    'ミ':'Three vibrating strings.',
    'ム':'A cowbell with a gap at the top.',
    'メ':'A crooked X.',
    'モ':'A square fishhook with two barbs.',
    'ヤ':'A knitting needle pokes through a ball of wool.',
    'ユ':'A sled with a long runner.',
    'ヨ':'Three mats stacked against a wall on the right.',
    'ラ':'A chopstick rests across a bowl of noodles.',
    'リ':'Two reeds. The right one is longer.',
    'ル':'Two kangaroo legs. The right foot kicks up.',
    'レ':'One leg poised to kick.',
    'ロ':'A robot’s square mouth.',
    'ワ':'A tank with a short left wall.',
    'ヲ':'A wheel catches on the middle bar.',
    'ン':'One eye on the left. The smile sweeps up.'
  };

  function recallHintHtml({kana, script, direction}){
    // Kanji mnemonics name the English answer. Save them for feedback
    // on meaning cards. The original cue for 母 also says its reading.
    if(direction === 'meaning') return '';
    let cue;
    if(script === 'kanji'){
      cue = kana === '母' ? 'Two buttons pop off Mum’s coat.' : KANJI_HINTS[kana]?.replaceAll('*','');
    }else{
      const [first, small] = kana;
      const [base, mark] = first.normalize('NFD');
      cue = RECALL_PICTURES[base];
      if(!cue) return '';
      if(mark) cue += mark === '\u309a' ? ' Look for the little circle.' : ' Remember the two marks.';
      if(SMALL_READINGS[small]) cue += ' The small character blends into the same beat.';
    }
    if(!cue) return '';
    return cue.replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
  }

  /* Every spelling the typed-answer check accepts for a character, for the
     answer key. Candidates are built here and then run through
     checkTypedAnswer() itself, so the key can never list a spelling the
     check rejects. Case and spacing variants are not listed. */
  function macronize(r){
    return r.replace(/ou|oo/g,'ō').replace(/uu/g,'ū').replace(/aa/g,'ā');
  }
  function acceptedForms(item){
    const card = { kana:item.kana, romaji:item.romaji, meaning:item.meaning, script:item.script };
    const ok = s => checkTypedAnswer(card, s).correct;
    const candidates = acceptedReadings(item.romaji, item.kana);
    if(item.script === 'kanji'){
      /* Short form drops only long-vowel doubles (kyuu → kyu, ookii → okii);
         the check also accepts rarer collapses, which aren't listed. */
      candidates.push(macronize(item.romaji), item.romaji.replace(/ou|oo/g,'o').replace(/uu/g,'u').replace(/aa/g,'a'));
    }
    const readingAlts = [...new Set(candidates)].filter(s => s !== item.romaji && ok(s));
    const meanings = acceptedMeanings(item.meaning);
    const meaningAlts = meanings.slice(1);
    /* Verbs also accept the "to …" form. */
    if(meanings.length && String(item.rowId).startsWith('verbs')){
      const okMeaning = s => checkTypedAnswer(Object.assign({}, card, { direction:'meaning' }), s).correct;
      meanings.forEach(m => { const v = 'to ' + m; if(okMeaning(v)) meaningAlts.push(v); });
    }
    return { reading:item.romaji, readingAlts, meaning:meanings[0] || '', meaningAlts };
  }

  function renderDeskPage(title, content, help){
    $main.innerHTML = `${help ? `<section class="lesson-desk desk-page" id="pageHelp" aria-label="${title} help" hidden>
      ${help}
      <button type="button" id="pageHelpClose" class="desk-primary">Close</button>
    </section>` : ''}
    <section class="lesson-desk desk-page">
      ${help ? '' : `<div class="plan-heading"><h2>${title}</h2></div>`}
      ${content}
    </section>`;
  }

  function renderReference(){
    const current = state.settings.studyScript;
    renderReferenceFor(current);
  }

  /* Kana rows are laid out as a chart: five columns by vowel (a i u e o),
     with blanks where a row has gaps (や, わ), so columns line up down the
     page like a printed chart. ん sits on its own line. Youon rows use
     three columns (ya yu yo). Kanji keep a plain grid. */
  const VOWEL_COL = { a:0, i:1, u:2, e:3, o:4 };
  function chartSlots(row){
    if(rowNamed(row)){ return { cols:3, slots: row.items.slice() }; }
    const slots = [null,null,null,null,null];
    const extra = [];
    row.items.forEach(it=>{
      const last = it[1].slice(-1);
      if(it[1] === 'n') extra.push(it);
      else slots[VOWEL_COL[last]] = it;
    });
    if(extra.length) slots.push(...extra, null, null, null, null);
    return { cols:5, slots };
  }

  function refCellHtml(scriptId, row, it, locked, directions){
    const [kana, romaji, meaning] = it;
    const item = ALL_KANA_LIST.find(k=>k.kana===kana && k.script===scriptId);
    const tier = locked ? 'new' : characterTier(item, directions);
    const label = scriptId === 'kanji' ? acceptedMeanings(meaning)[0] : romaji;
    const forms = acceptedForms(item);
    const search = [kana, romaji, ...forms.readingAlts, forms.meaning, ...forms.meaningAlts].join(' ').toLowerCase();
    return `<button class="ref-cell t-${tier} ${locked?'locked':''}" data-kana="${kana}" data-row="${row.id}" data-search="${search}"><div class="k jp">${kana}</div><div class="r">${label}</div></button>`;
  }

  function renderReferenceFor(scriptId){
    const isKanji = scriptId === 'kanji';
    const def = SCRIPT_DEFS[scriptId];
    const rows = def.rows.filter(isRowEnabled);
    const unlocked = unlockedRowIndexes(scriptId);
    const directions = directionsForMode(scriptId);
    const sections = rows.map(row=>{
      const locked = !unlocked.has(row.id);
      let grid;
      if(isKanji){
        grid = `<div class="ref-grid">${row.items.map(it=>refCellHtml(scriptId,row,it,locked,directions)).join('')}</div>`;
      } else {
        const { cols, slots } = chartSlots(row);
        grid = `<div class="ref-grid chart c${cols}">${slots.map(it=> it ? refCellHtml(scriptId,row,it,locked,directions) : '<div class="ref-blank"></div>').join('')}</div>`;
      }
      return `<div class="ref-section" data-section="${row.id}">
        <h3>${row.label}</h3>
        ${grid}
      </div>`;
    }).join('');

    const helpText = isKanji
      ? 'Tap a kanji to see its reading and meaning.'
      : 'Tap a character to see accepted spellings and hints.';
    const helpHtml = `<p class="help" style="margin:0;">${helpText}</p>`;

    renderDeskPage('Answer key', `
      <div class="ref-top">
        ${screens.scriptTabs(scriptId, 'Answer key')}
        <input type="search" id="refSearch" class="ref-search" aria-label="Search" placeholder="Search" autocomplete="off" autocapitalize="off" spellcheck="false">
        <div class="ref-detail" id="refDetail">${helpHtml}</div>
      </div>
      ${sections}
    `, `
      <h3>Look up a character</h3>
      <p>Search by character, reading or English meaning. Tap a character to see accepted spellings and hints.</p>
      <h3>Practice a row</h3>
      <p>Choose Practice to quiz yourself on that row. You can preview locked rows without changing your progress.</p>
    `);

    document.querySelectorAll('.ref-top [data-study]').forEach(b=>{
      b.onclick = ()=>{
        renderReferenceFor(b.dataset.study);
        window.scrollTo(0,0);
      };
    });

    /* Search hides non-matching cells but keeps chart cells' places
       (visibility), so columns stay lined up; empty sections are hidden. */
    const searchEl = document.getElementById('refSearch');
    searchEl.addEventListener('input', ()=>{
      const q = searchEl.value.trim().toLowerCase();
      const qr = normalizeRomaji(q);
      document.querySelectorAll('.ref-section').forEach(sec=>{
        let any = false;
        sec.querySelectorAll('.ref-cell').forEach(c=>{
          const hay = c.dataset.search;
          const hit = !q || hay.includes(q) || (qr && hay.split(' ').some(w=>normalizeRomaji(w).startsWith(qr)));
          c.classList.toggle('miss', !hit);
          if(hit) any = true;
        });
        sec.hidden = !any;
      });
    });

    const detail = document.getElementById('refDetail');
    document.querySelectorAll('.ref-cell').forEach(btn=>{
      btn.onclick = ()=>{
        if(btn.classList.contains('active')){
          btn.classList.remove('active');
          detail.innerHTML = helpHtml;
          return;
        }
        document.querySelectorAll('.ref-cell.active').forEach(b=>b.classList.remove('active'));
        btn.classList.add('active');
        const kana = btn.dataset.kana;
        const item = ALL_KANA_LIST.find(k=>k.kana===kana && k.script===scriptId);
        const forms = acceptedForms(item);
        const alts = list => list.length ? ' <span class="ref-detail-alts">(' + list.join(', ') + ')</span>' : '';
        const origin = KANA_HINTS[kana]?.[0];
        detail.innerHTML = `
          <div class="ref-detail-kana jp">${kana}</div>
          <div class="ref-detail-body">
            <div class="ref-detail-primary">${forms.reading}${alts(forms.readingAlts)}</div>
            ${forms.meaning ? `<div class="ref-detail-meaning">${forms.meaning}${alts(forms.meaningAlts)}</div>` : ''}
            ${origin ? `<div class="ref-detail-origin">From <span class="jp">${origin}</span></div>` : ''}
          </div>
          <button class="reset-one ref-practice" id="refPracticeBtn" type="button">Practice row</button>
          <div class="ref-detail-hint">${answerHintHtml(item)}</div>
        `;
        /* Unlocked row with studied cards: Free study of that row.
           Locked, or nothing studied yet (Free study would be empty): Preview. */
        document.getElementById('refPracticeBtn').onclick = ()=>{
          const rowId = btn.dataset.row;
          const studied = unlockedRowIndexes(scriptId).has(rowId) && Object.values(state.cards).some(c=>
            c.script===scriptId && c.rowId===rowId && c.phase!=='new' && directions.includes(c.direction));
          if(studied) startFreeStudy(scriptId, rowId);
          else startRowPreview(scriptId, rowId);
        };
      };
    });
  }

  /* ---------- Stats ---------- */
  /* One row per character (its studied directions combined), grouped by
     script. Colour edge = weakest direction's progress tier. */
  let statsSort = 'row';
  function statsChars(){
    const byChar = new Map();
    Object.values(state.cards).forEach(c=>{
      if(c.phase === 'new') return;
      const k = c.script + '|' + c.kana;
      if(!byChar.has(k)) byChar.set(k, { kana:c.kana, romaji:c.romaji, script:c.script, rowIndex:c.rowIndex, rowId:c.rowId, cards:[] });
      byChar.get(k).cards.push(c);
    });
    return [...byChar.values()].map(ch=>{
      const reviews = ch.cards.reduce((n,c)=>n+(c.reviewsCount||0),0);
      const correct = ch.cards.reduce((n,c)=>n+(c.correctCount||0),0);
      const tier = characterTier(ch,directionsForMode(ch.script));
      return Object.assign(ch, {
        acc: reviews ? Math.round(100*correct/reviews) : 0,
        reviews, tier:tier==='new'?'learning':tier,
        leech: ch.cards.some(isLeech),
        due: Math.min(...ch.cards.map(c=>c.dueDate||0)),
        order: (SCRIPT_DEFS[ch.script] ? SCRIPT_DEFS[ch.script].rows.findIndex(r=>r.id===ch.rowId) : 0) * 100
          + (SCRIPT_DEFS[ch.script] ? (SCRIPT_DEFS[ch.script].rows.find(r=>r.id===ch.rowId)||{items:[]}).items.findIndex(it=>it[0]===ch.kana) : 0)
      });
    });
  }
  function relDue(ts){
    const day = d=>{ const x = new Date(d); x.setHours(0,0,0,0); return x.getTime(); };
    const n = Math.round((day(ts) - day(Date.now())) / 86400000);
    if(n <= 0) return 'today';
    if(n === 1) return 'tomorrow';
    return n + 'd';
  }
  function openInAnswerKey(script, kana){
    setRoute('reference');
    renderReferenceFor(script);
    const cell = document.querySelector(`.ref-cell[data-kana="${kana}"]`);
    if(cell){ cell.click(); cell.scrollIntoView({ block:'center' }); }
  }
  function recallSummary(){
    const samples = state.recall;
    if(!samples.length) return '';
    const labels = {reading:'Reading',drawing:'Drawing',choice:'Multiple choice',meaning:'Meaning'};
    const score = rows=>{
      const hits = rows.filter(r=>r.correct).length;
      return `<small>${hits} / ${rows.length}</small><strong>${Math.round(hits*100/rows.length)}%</strong>`;
    };
    return `<section class="recall-summary">
      <div><h3>Remembered</h3>${score(samples)}</div>
      <p>First tries without hints · ${samples.length===progress.RECALL_WINDOW ? 'Last '+progress.RECALL_WINDOW+' reviews' : samples.length+(samples.length===1?' review':' reviews')}</p>
      ${Object.entries(labels).map(([mode,label])=>{
        const rows = samples.filter(r=>r.mode===mode);
        return rows.length ? `<div><span>${label}</span>${score(rows)}</div>` : '';
      }).join('')}
    </section>`;
  }
  function renderStats(){
    const chars = statsChars();
    const totalAcc = state.totals.reviews ? Math.round(100*state.totals.correct/state.totals.reviews) : 0;

    const weak = chars.filter(c=>c.leech || c.acc < 100)
      .sort((a,b)=> (b.leech - a.leech) || (a.acc - b.acc) || (b.reviews - a.reviews))
      .slice(0,5);
    const weakHtml = weak.length ? `
      <h3 class="stats-h">Trouble spots</h3>
      <div class="weak-row">${weak.map(c=>`<button class="char-chip ${c.tier}" data-open="${c.script}|${c.kana}"><span class="cc-k jp">${c.kana}</span><span class="cc-label">${c.acc}%</span></button>`).join('')}</div>` : '';

    const sorters = {
      row: (a,b)=> a.order - b.order,
      acc: (a,b)=> (a.acc - b.acc) || (a.order - b.order),
      due: (a,b)=> (a.due - b.due) || (a.order - b.order)
    };
    const groups = ENABLED_SCRIPTS.concat(Object.keys(SCRIPT_DEFS).filter(s=>!ENABLED_SCRIPTS.includes(s)))
      .map(script=>({ script, list: chars.filter(c=>c.script===script).sort(sorters[statsSort]) }))
      .filter(g=>g.list.length);

    const tables = groups.map(g=>`
      <h3 class="stats-h">${SCRIPT_DEFS[g.script] ? SCRIPT_DEFS[g.script].label : g.script}</h3>
      <table class="stats-table">
        <thead><tr><th></th><th>Reading</th><th>Accuracy</th><th>Next</th></tr></thead>
        <tbody>${g.list.map(c=>`<tr class="t-${c.tier}" data-open="${c.script}|${c.kana}">
          <td class="kn"><button><span class="jp">${c.kana}</span></button></td>
          <td>${c.romaji}<small>${study.TIER_LABEL[c.tier]}</small></td>
          <td>${c.acc}%${c.leech ? ' <span class="leech-mark">⚠</span>' : ''}</td>
          <td>${relDue(c.due)}</td>
        </tr>`).join('')}</tbody>
      </table>`).join('');

    renderDeskPage('Stats', `
      <div class="summary-row">
        <div class="stat-block"><div class="num">${state.totals.reviews}</div><div class="lab">total reviews</div></div>
        <div class="stat-block"><div class="num">${totalAcc}%</div><div class="lab">overall accuracy</div></div>
      </div>
      ${chars.length ? `
        ${recallSummary()}
        ${weakHtml}
        <div class="stats-sort"><span class="help">Sort</span>${choiceRow('data-ss', [['row','Row'],['acc','Accuracy'],['due','Ready']], statsSort)}</div>
        ${tables}
      ` : '<p class="help">No study history yet.</p>'}
    `, `
      <h3>Remembered</h3>
      <p>Of your last ${progress.RECALL_WINDOW} scheduled reviews, how many did you get right on the first try without a hint?</p>
      <h3>Trouble spots</h3>
      <p>Characters you miss most often appear first. Tap one to look it up in the answer key.</p>
    `);

    document.querySelectorAll('[data-ss]').forEach(b=>{
      b.onclick = ()=>{ statsSort = b.dataset.ss; renderStats(); };
    });
    document.querySelectorAll('[data-open]').forEach(el=>{
      el.onclick = ()=>{ const [s,k] = el.dataset.open.split('|'); openInAnswerKey(s,k); };
    });
  }

  /* ---------- Settings ----------
     Basic: what most people change (theme, how to answer, extra rows).
     Advanced: learning-behaviour tweaks, collapsed behind a lock. Each
     advanced setting that differs from its default shows the default and
     a Reset button, and "Restore defaults" resets them all at once. */
  let advancedOpen = false;
  const ADV_LABELS = {
    directionMode: { both:'Both', recognition:'Romaji → kana', production:'Kana → romaji' },
    gridScope: { unlocked:'Unlocked', all:'All' }
  };

  function defaultNote(changed, defaultText, resetAttr){
    return changed
      ? `<div class="default-note">Default: ${defaultText} <button class="reset-one" type="button" ${resetAttr}>Reset</button></div>`
      : '';
  }

  function choiceRow(attr, options, current, extra){
    return `<div class="choice-row">${options.map(([v,label])=>
      `<button ${attr}="${v}" ${extra||''} aria-pressed="${current===v}">${label}</button>`).join('')}</div>`;
  }

  function advancedScriptHtml(scriptId){
    const s = state.settings;
    const def = SCRIPT_DEFS[scriptId];
    const dPace = DEFAULT_SETTINGS.pace[scriptId];
    const dCap = DEFAULT_SETTINGS.reviewCap[scriptId];
    const overrides = (state.rowOverrides && state.rowOverrides[scriptId]) || {};
    const rowsChanged = Object.keys(overrides).length > 0;
    const PACE_LABEL = { gentle:'Gentle', standard:'Standard', fast:'Fast' };
    return `
      <h4 class="adv-script">${def.label}</h4>
      <div class="field">
        <label>Pace</label>
        ${choiceRow('data-pace', Object.entries(PACE_LABEL), s.pace[scriptId], `data-pace-script="${scriptId}"`)}
        ${defaultNote(s.pace[scriptId] !== dPace, PACE_LABEL[dPace], `data-reset-num="pace" data-script="${scriptId}"`)}
      </div>
      <div class="field">
        <label>Cards per session</label>
        <input type="number" class="script-setting" data-field="reviewCap" data-script="${scriptId}" min="5" max="200" value="${s.reviewCap[scriptId]}">
        ${defaultNote(s.reviewCap[scriptId] !== dCap, dCap, `data-reset-num="reviewCap" data-script="${scriptId}"`)}
      </div>
      <div class="field">
        <label>Unlock rows</label>
        <div class="unlock-grid" id="unlockRow-${scriptId}"></div>
        ${rowsChanged ? `<div class="default-note"><button class="reset-one" type="button" data-reset-rows="${scriptId}">Reset</button></div>` : ''}
      </div>
    `;
  }

  function renderSettings(){
    const backup = readBackup();
    function saveSettings(){ persistState(); renderSettings(); }
    const s = state.settings;
    const d = DEFAULT_SETTINGS;
    renderDeskPage('Settings', `
      <h3 class="settings-section">Basic</h3>
      <div class="field" id="answerByField">
        <label>Answer format</label>
        ${ENABLED_SCRIPTS.map(id=>`
          <div class="setting-line"><span>${SCRIPT_DEFS[id].label}</span>
            ${choiceRow('data-ki', [['draw','Drawing'],['select','Multiple choice']], s.kanaInputMode[id], `data-ki-script="${id}"`)}
          </div>`).join('')}
      </div>
      <div class="field setting-line">
        <label>Theme</label>
        ${choiceRow('data-th', [['dark','Dark'],['light','Light']], s.theme==='light'?'light':'dark')}
      </div>
      <div class="field">${screens.mascotSettingHtml()}</div>
      ${deferredInstallPrompt ? `
      <div class="field">
        <button class="start-btn" id="installBtn" style="max-width:260px;">Install app</button>
      </div>` : ''}

      <h3 class="settings-section">Progress</h3>
      <div class="field">
        <div class="io-row">
          <button class="primary" id="exportBtn">Export</button>
          <button id="importBtn">Import</button>
          <button id="resetBtn">Reset progress</button>
        </div>
        ${backup ? `<div class="io-row"><button id="backupBtn">Restore backup</button></div>
          <p class="help">${new Date(backup.time).toLocaleString()} · ${Number(backup.data.totals?.reviews)||0} reviews</p>` : ''}
        <p class="help" id="ioMsg"></p>
      </div>

      <details class="settings-group advanced" id="advancedGroup" ${advancedOpen?'open':''}>
        <summary>${screens.deskIcon('lock')} Advanced ${screens.deskIcon('down')}</summary>
        <div class="field">
          <label>Card direction</label>
          ${choiceRow('data-v', [['both',ADV_LABELS.directionMode.both],['recognition',ADV_LABELS.directionMode.recognition],['production',ADV_LABELS.directionMode.production]], s.directionMode)}
          ${defaultNote(s.directionMode !== d.directionMode, ADV_LABELS.directionMode[d.directionMode], 'data-reset-key="directionMode"')}
        </div>
        <div class="field">
          <label>Multiple choice</label>
          ${choiceRow('data-gs', [['unlocked',ADV_LABELS.gridScope.unlocked],['all',ADV_LABELS.gridScope.all]], s.gridScope==='all'?'all':'unlocked')}
          ${defaultNote(s.gridScope !== d.gridScope, ADV_LABELS.gridScope[d.gridScope], 'data-reset-key="gridScope"')}
        </div>
        ${ENABLED_SCRIPTS.map(advancedScriptHtml).join('')}
        <div class="field adv-actions">
          <button class="muted-btn" id="resetOverridesBtn">Reset rows</button>
          <button class="muted-btn" id="restoreDefaultsBtn">Restore defaults</button>
        </div>
      </details>
    `);

    function wireUnlockList(scriptId){
      const def = SCRIPT_DEFS[scriptId];
      const unlocked = unlockedRowIndexes(scriptId);
      const activeRows = def.rows.filter(isRowEnabled);
      const el = document.getElementById('unlockRow-' + scriptId);
      activeRows.forEach(row=>{
        const isUnlocked = unlocked.has(row.id);
        const btn = document.createElement('button');
        const label = rowNamed(row) ? row.label : row.items.map(i=>i[0]).join('');
        btn.setAttribute('aria-pressed', String(isUnlocked));
        btn.innerHTML = `<span class="${rowNamed(row) ? '' : 'jp'}">${label}</span>${screens.deskIcon(isUnlocked ? 'check' : 'lock')}`;
        btn.onclick = ()=>{
          const mode = isUnlocked ? 'lock' : naturallyUnlockedRowIds(scriptId).has(row.id) ? null : 'unlock';
          progress.setRowOverride(scriptId, row.id, mode);
          renderSettings();
        };
        el.appendChild(btn);
      });
    }
    ENABLED_SCRIPTS.forEach(wireUnlockList);

    document.getElementById('advancedGroup').addEventListener('toggle', e=>{ advancedOpen = e.target.open; });

    /* Two-tap confirm for anything that wipes several settings at once. */
    function confirmTap(btn, idleLabel, action){
      let pending = null;
      btn.onclick = ()=>{
        if(!pending){
          btn.textContent = 'Tap again';
          pending = setTimeout(()=>{ pending = null; btn.textContent = idleLabel; }, 4000);
          return;
        }
        clearTimeout(pending);
        pending = null;
        action();
      };
    }
    confirmTap(document.getElementById('resetOverridesBtn'), 'Reset rows', ()=>{
      state.rowOverrides = { hiragana:{}, katakana:{}, kanji:{} };
      saveSettings();
    });
    confirmTap(document.getElementById('restoreDefaultsBtn'), 'Restore defaults', ()=>{
      s.directionMode = d.directionMode;
      s.gridScope = d.gridScope;
      s.pace = Object.assign({}, d.pace);
      s.reviewCap = Object.assign({}, d.reviewCap);
      state.rowOverrides = { hiragana:{}, katakana:{}, kanji:{} };
      saveSettings();
    });

    document.querySelectorAll('[data-reset-key]').forEach(b=> b.onclick = ()=>{
      s[b.dataset.resetKey] = d[b.dataset.resetKey];
      saveSettings();
    });
    document.querySelectorAll('[data-reset-num]').forEach(b=> b.onclick = ()=>{
      s[b.dataset.resetNum][b.dataset.script] = d[b.dataset.resetNum][b.dataset.script];
      saveSettings();
    });
    document.querySelectorAll('[data-reset-rows]').forEach(b=> b.onclick = ()=>{
      state.rowOverrides[b.dataset.resetRows] = {};
      saveSettings();
    });

    /* Clamp to the input's own min/max and write the saved value back into
       the box. Re-render so the Default / Reset note appears or goes. */
    document.querySelectorAll('[data-pace]').forEach(b=> b.onclick = ()=>{ s.pace[b.dataset.paceScript] = b.dataset.pace; saveSettings(); });
    document.querySelectorAll('.script-setting[data-field="reviewCap"]').forEach(inp=>{
      inp.onchange = ()=>{
        const min = Number(inp.min), max = Number(inp.max);
        const n = parseInt(inp.value, 10);
        const val = Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : min;
        s[inp.dataset.field][inp.dataset.script] = val;
        saveSettings();
      };
    });
    document.querySelectorAll('[data-v]').forEach(b=> b.onclick = ()=>{
      if(s.directionMode !== b.dataset.v){
        s.directionMode = b.dataset.v;
        state.recent = {hiragana:[],katakana:[],kanji:[]};
        saveSettings();
      }
    });
    document.querySelectorAll('[data-ki]').forEach(b=> b.onclick = ()=>{ s.kanaInputMode[b.dataset.kiScript] = b.dataset.ki; saveSettings(); });
    document.querySelectorAll('[data-gs]').forEach(b=> b.onclick = ()=>{ s.gridScope = b.dataset.gs; saveSettings(); });
    document.querySelectorAll('[data-th]').forEach(b=> b.onclick = ()=>{ s.theme = b.dataset.th; applyTheme(); saveSettings(); });
    screens.wireMascotSetting(renderSettings);
    const installBtn = document.getElementById('installBtn');
    if(installBtn) installBtn.onclick = async ()=>{
      if(!deferredInstallPrompt) return;
      deferredInstallPrompt.prompt();
      await deferredInstallPrompt.userChoice;
      deferredInstallPrompt = null;
      renderSettings();
    };

    document.getElementById('exportBtn').onclick = exportProgress;
    document.getElementById('importBtn').onclick = ()=> document.getElementById('importFile').click();

    if(backup) confirmTap(document.getElementById('backupBtn'), 'Restore backup', ()=>{
      replaceProgress(migrateState(backup.data));
    });
    confirmTap(document.getElementById('resetBtn'), 'Reset progress', ()=>replaceProgress(freshState()));
  }

  function replaceProgress(next){
    ensureStickerState(false, next);
    if(!progress.replaceSavedState(next)) return false;
    study.clearSession();
    applyTheme();
    renderSettings();
    return true;
  }

  document.getElementById('importFile').addEventListener('change', e=>{
    const file = e.target.files[0];
    if(!file) return;
    const reader = new FileReader();
    reader.onload = ()=>{
      const msg = document.getElementById('ioMsg');
      try{
        const parsed = JSON.parse(reader.result);
        if(parsed && parsed.cards && parsed.settings){
          /* Importing replaces everything, so ask first instead of
             overwriting the current progress the moment a file is picked. */
          if(!msg) return;
          const reviews = Number(parsed.totals?.reviews) || 0;
          msg.innerHTML = `Replace ${state.totals.reviews} reviews with ${reviews}?
            <span class="io-row" style="margin-top:8px;">
              <button class="primary" id="confirmImportBtn" type="button">Replace</button>
              <button id="cancelImportBtn" type="button">Cancel</button>
            </span>`;
          document.getElementById('cancelImportBtn').onclick = ()=>{ msg.textContent = ''; };
          document.getElementById('confirmImportBtn').onclick = ()=>{
            delete parsed.pendingSession;
            if(!replaceProgress(migrateState(parsed))) return;
            const m = document.getElementById('ioMsg');
            if(m) m.textContent = 'Progress imported.';
          };
        } else if(msg){
          msg.textContent = 'Invalid Kana Trainer progress file.';
        }
      }catch(err){
        if(msg) msg.textContent = 'Unable to read file: ' + err.message;
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  });

  /* ============================= INIT ============================= */
  let deferredInstallPrompt = null;
  ensureStickerState(false);   // grants the Kana-chan set before anything else is earned (No. 1–7 on a new save)
  applyTheme();
  history.replaceState({ kt:'base' }, '');
  // Restore the exact saved queue after reload. A fresh launch offers Resume on Home.
  (function restoreRoute(){
    let r = null;
    try { r = sessionStorage.getItem('kanaTrainerRoute'); } catch(e){}
    setRoute('home');
    if(['stats','reference','settings','stickers','progress'].includes(r)){ setRoute(r); return; }
    if(r === 'study') resumeSession();
  })();

  if('virtualKeyboard' in navigator){
    try{ navigator.virtualKeyboard.overlaysContent = false; }catch(err){}
  }

  if('serviceWorker' in navigator && location.protocol !== 'file:'){
    window.addEventListener('load', ()=>{
      navigator.serviceWorker.register('service-worker.js').then(reg=>{
        /* Browsers only check for a changed service-worker.js on their own
           roughly once every 24 hours — bumping the CACHE_NAME does nothing
           until an actual check happens. Force one every time the app opens
           or comes back to the foreground, rather than waiting on that. */
        // A cached session can run without the network. Retry on reconnect.
        const checkForUpdate = ()=>reg.update().catch(()=>{});
        checkForUpdate();
        window.addEventListener('online', checkForUpdate);
        document.addEventListener('visibilitychange', ()=>{
          if(document.visibilityState === 'visible') checkForUpdate();
        });
      }).catch(()=>{});
    });

    /* skipWaiting()/clients.claim() in the service worker let a new version
       take over network requests, but the JS already running in an open tab
       stays on the OLD code until an actual reload happens. Reload once,
       automatically, the moment a new service worker takes control, so
       updates apply themselves instead of silently waiting for the next
       manual close-and-reopen. */
    /* Only reload when an existing worker is being REPLACED. On the very
       first visit clients.claim() also fires controllerchange, which made
       the page reload itself once for no reason. */
    const hadController = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', ()=>{
      if(!hadController) return;
      /* Never reload in the middle of a study session — that threw away the
         session in progress. Flag it instead; applyPendingUpdate() reloads
         as soon as the person is on any non-study screen. */
      screens.notifyUpdate();
    });
  }


  window.addEventListener('beforeinstallprompt', (e)=>{
    e.preventDefault();
    deferredInstallPrompt = e;
    if(screens.route === 'settings') renderSettings();
  });

  return Object.freeze({
    progress, study, screens, renderSettings, replaceProgress
  });
}

createKanaTrainer();
