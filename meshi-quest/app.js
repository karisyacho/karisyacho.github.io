/* 徳島めしクエスト 2 ｜ 非公開の動作見本 */
(()=>{
"use strict";
  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function sanitizeUrl(raw) {
    const trimmed = String(raw ?? "").trim();
    if (!trimmed) return "";
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol === "https:" || parsed.protocol === "http:") {
        return parsed.href;
      }
      return "";
    } catch {
      return "";
    }
  }

  function normalizeInstagramUrl(raw) {
    const trimmed = String(raw ?? "").trim();
    if (!trimmed) return "";
    if (/^@[A-Za-z0-9._]{1,30}$/.test(trimmed)) {
      return `https://www.instagram.com/${trimmed.slice(1)}/`;
    }
    if (/^[A-Za-z0-9._]{1,30}$/.test(trimmed)) {
      return `https://www.instagram.com/${trimmed}/`;
    }
    return sanitizeUrl(trimmed);
  }

  /* --------------------------------------------------------------------------
     1. 8bit風 効果音エンジン（Web Audio API）
     -------------------------------------------------------------------------- */
  const Sound = (() => {
    let ctx = null;
    let enabled = true;

    function ensureContext() {
      if (!enabled) return null;
      if (!ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        ctx = new AudioCtx();
      }
      if (ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
      return ctx;
    }

    function playTone(freq, duration, type = "square", delay = 0, gainVal = 0.06) {
      const audio = ensureContext();
      if (!audio) return;
      const now = audio.currentTime + delay;
      const osc = audio.createOscillator();
      const gain = audio.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(gainVal, now);
      gain.gain.exponentialRampToValueAtTime(0.001, now + duration);
      osc.connect(gain);
      gain.connect(audio.destination);
      osc.start(now);
      osc.stop(now + duration);
    }

    return {
      isEnabled: () => enabled,
      toggle() {
        enabled = !enabled;
        if (enabled) this.select();
        return enabled;
      },
      start() {
        playTone(523.25, 0.08, "square", 0, 0.06);
        playTone(659.25, 0.08, "square", 0.08, 0.06);
        playTone(783.99, 0.14, "square", 0.16, 0.07);
      },
      select() {
        playTone(660, 0.055, "square", 0, 0.05);
        playTone(880, 0.07, "square", 0.05, 0.05);
      },
      back() {
        playTone(440, 0.06, "triangle", 0, 0.06);
        playTone(330, 0.08, "triangle", 0.05, 0.05);
      },
      fanfare() {
        playTone(523.25, 0.09, "square", 0, 0.06);
        playTone(659.25, 0.09, "square", 0.09, 0.06);
        playTone(783.99, 0.09, "square", 0.18, 0.06);
        playTone(1046.5, 0.28, "square", 0.27, 0.07);
      },
      blip() {
        playTone(720, 0.025, "square", 0, 0.02);
      }
    };
  })();

  /* --------------------------------------------------------------------------
     2. 自作ピクセルアート SVG（16x16 グリッド）
     -------------------------------------------------------------------------- */
  const PALETTE = {
    ".": null,
    "K": "#14223B",
    "W": "#FFFDF7",
    "C": "#F6E7C1",
    "G": "#5DA825",
    "L": "#8CD647",
    "O": "#DF5E1E",
    "R": "#D93B3B",
    "Y": "#E6AE24",
    "B": "#7B4B2A",
    "D": "#4A2C19",
    "S": "#5B8EC9",
    "P": "#F299A8"
  };

  const SPRITE_GRIDS = {
    hero: [
      "......KKKK......",
      ".....KGGGGK.....",
      "....KGLLGGGK....",
      "...KGLGGGGGGK...",
      "..KGGGGGGGGGGK..",
      "..KGGWKGGWKGGK..",
      "..KGGKKGGKKGGK..",
      "..KGGGGGGGGGGK..",
      "..KGGGGKKGGGGK..",
      "...KGGGGGGGGK...",
      "....KKKKKKKK....",
      "...KYYKKKKYYK...",
      "..KYYKOOOOOKYK..",
      "..KK.KOOOOOK.KK.",
      ".....KBBKBBK....",
      ".....KKK.KKK...."
    ],
    quiet: [
      "......KKKK......",
      ".....KWWWWK.....",
      "....KW....WK....",
      "....K..WW..K....",
      "..KKKKKKKKKKK...",
      "..KWWWWWWWWWK...",
      "..KWBBBBBBBWKK..",
      "..KWBBBBBBBWKWK.",
      "..KWBBBBBBBWKWK.",
      "..KWWWWWWWWWK.K.",
      "...KWWWWWWWKKK..",
      "....KWWWWWK.....",
      "..KKKKKKKKKKK...",
      "..KYYYYYYYYYK...",
      "...KKKKKKKKK....",
      "................"
    ],
    door: [
      "....KKKKKKKK....",
      "...KBBBBBBBBK...",
      "..KBBDDDDDDBBK..",
      "..KBDDDDDDDDBK..",
      "..KBDDWWWWDDKB..",
      "..KBDDWSSWDDKB..",
      "..KBDDWWWWDDKB..",
      "..KBDDDDDDDDBK..",
      "..KBDDDDDDYDBK..",
      "..KBDDDDDDYDBK..",
      "..KBDDDDDDDDBK..",
      "..KBDDDDDDDDBK..",
      "..KBDDDDDDDDBK..",
      "..KKKKKKKKKKKK..",
      ".KCCCCCCCCCCCCK.",
      "..KKKKKKKKKKKK.."
    ],
    hearty: [
      "......KKKK......",
      "....KKWWWWKK....",
      "...KWWWWWWWWK...",
      "..KWWOOOOOOWWK..",
      "..KWOYYYYYYOWK..",
      ".KOOORRRRRROOOK.",
      ".KOOOOOOOOOOOOK.",
      ".KKKKKKKKKKKKKK.",
      "..KRRRRRRRRRRK..",
      "..KRYYYYYYYYRK..",
      "...KRRRRRRRRK...",
      "....KRRRRRRK....",
      ".....KKKKKK.....",
      "....KYYYYYYK....",
      "....KKKKKKKK....",
      "................"
    ],
    noodle: [
      "....W...W...W...",
      "...W...W...W....",
      "....W...W...W...",
      "................",
      "..KKKKKKKKKKKK..",
      ".KYYYYYYYYYYYYK.",
      ".KYBBYYWWYYGGYK.",
      ".KYBBYYRRYGGGYK.",
      ".KKKKKKKKKKKKKK.",
      "..KRRRRRRRRRRK..",
      "..KRWWRWWWRWRK..",
      "...KRRRRRRRRK...",
      "....KRRRRRRK....",
      "....KKKKKKKK....",
      "...KRRRRRRRRK...",
      "...KKKKKKKKKK..."
    ],
    craft: [
      ".......KK.......",
      "......KSSK......",
      ".....KSSSSK.....",
      "....KSSYYSSK....",
      "...KSSSSSSSSK...",
      "..KKKKKKKKKKKK..",
      ".KYYYYYYYYYYYYK.",
      "..KKKKKKKKKKKK..",
      "...KCCCCCCCCK...",
      "...KCCKCCKCCK...",
      "...KCCCCCCCCK...",
      "....KBBBBBBK....",
      "...KSSKKKKSSK...",
      "...KSSKYYKSSK...",
      "....KKKKKKKK....",
      "................"
    ],
    sweet: [
      ".......KK.......",
      "......KRRK......",
      "......KRRK......",
      "....KKWWWWKK....",
      "...KWWWWWWWWK...",
      "...KWWPPPPWWK...",
      "...KKKKKKKKKK...",
      "...KWGGGGGGWK...",
      "...KWGLLGGGWK...",
      "...KWGGGGGGWK...",
      "...KWGGGLGGWK...",
      "....KWGGGGWK....",
      "....KKKKKKKK....",
      "......KWWK......",
      "....KKKKKKKK....",
      "................"
    ],
    lively: [
      "....KKKKKKKK....",
      "...KWWWWWWWWK...",
      "..KWWWWWWWWWWK..",
      "..KKKKKKKKKKKK..",
      "..KYYYYYYYYYYKK.",
      "..KYYWWYYYYYYKWK",
      "..KYYYYYYYYYYKWK",
      "..KYYWWYYYYYYKWK",
      "..KYYYYYYYYYYKWK",
      "..KYYYYYYYYYYKK.",
      "..KYYYYYYYYYYK..",
      "..KYYYYYYYYYYK..",
      "..KKKKKKKKKKKK..",
      "...KCCCCCCCCK...",
      "...KKKKKKKKKK...",
      "................"
    ],
    map: [
      "..KKKKKKKKKKKK..",
      ".KCCCCCCCCCCCCK.",
      ".KCGGGGCCCGGCCK.",
      ".KCGGGGGCCGGCCK.",
      ".KCCGGSSGGGGCCK.",
      ".KCCCSSSSGGCCCK.",
      ".KCCCCSSRRCCCCK.",
      ".KCCCCSSRRCCCCK.",
      ".KCCGGGGGGGCCCK.",
      ".KCGGGGGGGGGCCK.",
      ".KCCGGGGGCCCCCK.",
      ".KCCCCCCCCCCCCK.",
      "..KKKKKKKKKKKK..",
      "......KYYK......",
      ".....KYYYYK.....",
      "......KKKK......"
    ],
    coin: [
      ".....KKKKKK.....",
      "....KYYYYYYK....",
      ".....KRRRRK.....",
      "....KYYYYYYK....",
      "...KYYYYYYYYK...",
      "..KYYYYWWYYYYK..",
      "..KYYYWYYWYYYK..",
      "..KYYYYWWYYYYK..",
      "..KYYYYYYYYYYK..",
      "..KYYYYYYYYYYK..",
      "...KYYYYYYYYK...",
      "....KKKKKKKK....",
      "..KYYK....KYYK..",
      ".KYYYYK..KYYYYK.",
      "..KKKK....KKKK..",
      "................"
    ],
    chest: [
      "................",
      "...KKKKKKKKKK...",
      "..KBBBBBBBBBBK..",
      ".KBBYYYYYYYYBBK.",
      ".KBBBBBBBBBBBBK.",
      ".KKKKKYYYYKKKKK.",
      ".KBBBKYYYYKBBBK.",
      ".KBBBBKKKKBBBBK.",
      ".KBBBBBBBBBBBBK.",
      ".KBBDDDDDDDDBBK.",
      ".KBBDDDDDDDDBBK.",
      ".KBBBBBBBBBBBBK.",
      "..KKKKKKKKKKKK..",
      "................",
      "................",
      "................"
    ]
  };

  function renderPixelSvg(name) {
    const grid = SPRITE_GRIDS[name] || SPRITE_GRIDS.hero;
    let rects = "";
    for (let y = 0; y < grid.length; y++) {
      const row = grid[y];
      for (let x = 0; x < row.length; x++) {
        const color = PALETTE[row[x]];
        if (color) {
          rects += `<rect x="${x}" y="${y}" width="1" height="1" fill="${color}" />`;
        }
      }
    }
    return `<svg viewBox="0 0 16 16" xmlns="http://www.w3.org/2000/svg" role="img" aria-hidden="true">${rects}</svg>`;
  }

  /* --------------------------------------------------------------------------
     3. 診断タイプ定義（全6タイプ）
     -------------------------------------------------------------------------- */
  const ARCHETYPES = {
    quiet: {
      id: "quiet",
      name: "静寂のカウンター旅人",
      catch: "ひとり時間でHPが回復するマイペース派",
      desc: "にぎやかな場所より、自分の呼吸で過ごせるお店がしっくりくるあなた。カウンター席や落ち着いた照明の個人店で、ゆっくり味わう時間が一番のごほうびです。",
      sprite: "quiet",
      stats: [
        { label: "ひとり耐性", val: 95 },
        { label: "落ち着き度", val: 92 },
        { label: "冒険心", val: 68 }
      ]
    },
    hearty: {
      id: "hearty",
      name: "熱血ガッツリ戦士",
      catch: "うまい飯を腹いっぱい食べてこそ正義！",
      desc: "ちまちま食べるより、湯気の立つ定食や丼をドンと平らげたい気分。ボリューム満点の食堂や肉料理で、お腹も気持ちも一気に満たすのが今のあなたに合っています。",
      sprite: "hearty",
      stats: [
        { label: "満腹パワー", val: 98 },
        { label: "行動力", val: 88 },
        { label: "ひとり耐性", val: 76 }
      ]
    },
    craft: {
      id: "craft",
      name: "路地裏のこだわり賢者",
      catch: "知る人ぞ知る一軒に心おどる探求派",
      desc: "チェーン店より「店主のクセやこだわり」が見えるお店に惹かれるタイプ。少し入りにくい路地裏や、メニューを絞った専門店ほどテンションが上がります。",
      sprite: "craft",
      stats: [
        { label: "探求心", val: 96 },
        { label: "こだわり度", val: 94 },
        { label: "冒険心", val: 90 }
      ]
    },
    noodle: {
      id: "noodle",
      name: "湯気の麺ハンター",
      catch: "迷ったら最後、すする音に吸い寄せられる",
      desc: "ラーメン、うどん、そば……湯気と香りに弱い生粋の麺ラバー。サクッと入れて確実にうまい一杯に出会えた瞬間、今日という日が大勝利に変わります。",
      sprite: "noodle",
      stats: [
        { label: "麺への愛", val: 99 },
        { label: "決断の速さ", val: 89 },
        { label: "夜行性", val: 84 }
      ]
    },
    sweet: {
      id: "sweet",
      name: "気まぐれ甘味魔導士",
      catch: "甘い香りと居心地のよさで世界をととのえる",
      desc: "ガッツリ食事というより、今の気分をふわっと上げてくれるカフェや甘味が恋しいとき。プリンや珈琲、見た目が楽しいドリンクがあるお店と相性抜群です。",
      sprite: "sweet",
      stats: [
        { label: "癒やし欲", val: 95 },
        { label: "気まぐれ度", val: 87 },
        { label: "映え嗅覚", val: 90 }
      ]
    },
    lively: {
      id: "lively",
      name: "宴のにぎやか吟遊詩人",
      catch: "おいしい料理は、誰かと笑ってこそ倍うまい",
      desc: "活気のある店内や、みんなで取り分けられる料理が大好きなあなた。店主との距離が近い酒場や、会話がはずむにぎやかなお店でエネルギーが湧いてきます。",
      sprite: "lively",
      stats: [
        { label: "ワイワイ力", val: 97 },
        { label: "巻き込み力", val: 91 },
        { label: "ごほうび欲", val: 85 }
      ]
    }
  };

  /* --------------------------------------------------------------------------
     4. 質問データ（性格4問＋条件2問＝全6問）
     -------------------------------------------------------------------------- */
  const QUESTIONS = [
    {
      id: "q1",
      phase: "性格診断 1/4",
      speaker: "めし仙人",
      sprite: "quiet",
      text: "正直、ひとりで過ごす時間がけっこう好きだ。",
      choices: [
        { label: "はい", sub: "静かな空間で自分のペースがいい", scores: { quiet: 3, craft: 1 } },
        { label: "いいえ", sub: "誰かとワイワイ食べるのが好き", scores: { lively: 3, hearty: 1 } },
        { label: "その日による", sub: "気分の波で決めたい派", scores: { sweet: 3, noodle: 1 } }
      ]
    },
    {
      id: "q2",
      phase: "性格診断 2/4",
      speaker: "めし仙人",
      sprite: "door",
      text: "知らない路地裏で、中が見えない小さな店を見つけた。どうする？",
      choices: [
        { label: "ワクワクして扉を開ける", sub: "当たりを引いたときの快感が好き", scores: { craft: 3, noodle: 1 } },
        { label: "まずスマホで雰囲気を調べる", sub: "落ち着けそうなら入ってみたい", scores: { quiet: 2, sweet: 2 } },
        { label: "にぎやかな表通りの店へ行く", sub: "活気がある方が安心する", scores: { lively: 2, hearty: 2 } }
      ]
    },
    {
      id: "q3",
      phase: "性格診断 3/4",
      speaker: "めし仙人",
      sprite: "hearty",
      text: "いまのHP（おなか具合）は、どれに一番近い？",
      choices: [
        { label: "腹ペコ！とにかく満腹になりたい", sub: "がっつり食べてHPを全回復したい", scores: { hearty: 4, noodle: 2 } },
        { label: "ほっと一息つきたい気分", sub: "珈琲や甘いものでゆるめたい", scores: { sweet: 3, quiet: 2 } },
        { label: "うまい一皿をじっくり味わいたい", sub: "量より「おっ」と思う体験重視", scores: { craft: 3, lively: 1 } }
      ]
    },
    {
      id: "q4",
      phase: "性格診断 4/4",
      speaker: "めし仙人",
      sprite: "noodle",
      text: "夜21時すぎ。急に外へ出たくなったら、どこへ向かう？",
      choices: [
        { label: "湯気の立つ一杯をすすりに行く", sub: "夜の麺はなぜか背徳感があってうまい", scores: { noodle: 4, hearty: 1 } },
        { label: "静かな店でゆっくり考え事をする", sub: "一日の終わりに頭を整理したい", scores: { quiet: 3, sweet: 1 } },
        { label: "誰かを誘って軽く飲みに行く", sub: "しゃべって笑ってリセットしたい", scores: { lively: 3, craft: 1 } }
      ]
    },
    {
      id: "q5",
      phase: "旅の条件 1/2",
      speaker: "案内人",
      sprite: "map",
      text: "今日は徳島のどのあたりを冒険する？",
      isFilter: "area",
      choices: [
        { label: "徳島市・駅まわり", sub: "両国・新町・富田・佐古など", value: "tokushima_city" },
        { label: "北部（鳴門・北島・藍住）", sub: "海側やゆめタウン周辺も", value: "north" },
        { label: "南部（小松島・阿南）", sub: "港町から県南エリアまで", value: "south" },
        { label: "西部（吉野川・美馬・三好）", sub: "うだつの町並みや山あいの店", value: "west" },
        { label: "どこでも行ける！", sub: "うまい店なら県内どこへでも", value: "any" }
      ]
    },
    {
      id: "q6",
      phase: "旅の条件 2/2",
      speaker: "案内人",
      sprite: "coin",
      text: "今日の軍資金（ひとり予算）はどのくらい？",
      isFilter: "budget",
      choices: [
        { label: "〜1,000円", sub: "サクッと気軽に楽しみたい", value: "low" },
        { label: "1,000〜2,000円", sub: "ちょっと良いランチや夜ごはん", value: "mid" },
        { label: "2,000円〜", sub: "今日はしっかりごほうび飯！", value: "high" },
        { label: "気にしない！", sub: "ピンときたお店が一番", value: "any" }
      ]
    }
  ];

  const AREA_LABELS = {
    tokushima_city: "徳島市・駅まわり",
    north: "北部（鳴門・北島・藍住）",
    south: "南部（小松島・阿南）",
    west: "西部（吉野川・美馬・三好）",
    any: "徳島全域"
  };

  const BUDGET_LABELS = {
    low: "〜1,000円",
    mid: "1,000〜2,000円",
    high: "2,000円〜",
    any: "予算おまかせ"
  };

  function computeResult() {
    const scores = {
      quiet: 0,
      hearty: 0,
      craft: 0,
      noodle: 0,
      sweet: 0,
      lively: 0
    };
    let area = "any";
    let budget = "any";

    QUESTIONS.forEach((q, idx) => {
      const ans = state.answers[idx];
      if (!ans) return;
      if (q.isFilter === "area") {
        area = ans.value;
      } else if (q.isFilter === "budget") {
        budget = ans.value;
      } else if (ans.scores) {
        Object.entries(ans.scores).forEach(([k, v]) => {
          scores[k] = (scores[k] || 0) + v;
        });
      }
    });

    const topKey = Object.entries(scores).sort((a, b) => b[1] - a[1])[0][0];
    return {
      archetype: ARCHETYPES[topKey],
      area,
      budget,
      scores
    };
  }

// Awa skyline. Source-drawn pixel scenery: one grid, responsive landmarks.
const ink='#131f3b',cream='#fff4cf',gold='#ffc443';
const rnd=Math.round; const clamp=(v,l,h)=>Math.max(l,Math.min(v,h));
function art(canvas,W,H){
  canvas.width=W;canvas.height=H;
  let c=canvas.getContext('2d'); c.imageSmoothingEnabled=false;
  function r(x,y,w,h,color){c.fillStyle=color;c.fillRect(rnd(x),rnd(y),rnd(w),rnd(h))}
  function line(x,y,u,v,k,color){
    let n=Math.max(1,rnd(Math.max(Math.abs(u-x),Math.abs(v-y))));
    for(let i=0;i<=n;i++)r(x+(u-x)*i/n,y+(v-y)*i/n,k,k,color)
  }
  function oval(x,y,w,h,col){for(let j=-h;j<=h;j++){let d=rnd(w*Math.sqrt(1-j*j/(h*h)));r(x-d,y+j,d*2+1,1,col)}}
  function poly(pts,col){
    let ys=pts.map(t=>t[1]);
    for(let y=Math.min(...ys);y<Math.max(...ys);y++){
      let xx=[];for(let j=0;j<pts.length;j++){let [x1,y1]=pts[j],[x2,y2]=pts[(j+1)%pts.length];if(y1>y!==y2>y)xx.push(x1+(x2-x1)*(y-y1)/(y2-y1))}
      xx.sort((a,b)=>a-b); for(let k=0;k+1<xx.length;k+=2)r(Math.ceil(xx[k]),y,Math.ceil(xx[k+1])-Math.ceil(xx[k]),1,col)
    }
  }
  function word(x,y,s,size,col,align='center'){c.textAlign=align;c.textBaseline='middle';c.font='900 '+size+'px Zen, sans-serif';c.fillStyle=col;c.fillText(s,x,y)}
  return {c,r,line,poly,oval,word}
}
function drawTown(canvas,W,H){
 const {c,r,line,poly,oval,word}=art(canvas,W,H);
 let seed=12345;
 const random=()=>((seed=(1664525*seed+1013904223)>>>0)/4294967296);
 const range=(a,b)=>Math.floor(random()*(b-a+1))+a;
 const choose=arr=>arr[range(0,arr.length-1)];
 const mid=rnd(W/2), water=rnd(H*.643), road=rnd(H*.845), narrow=W/H<1;
 const sky=c.createLinearGradient(0,0,0,water);
 ['#3b5eaa','#7786d6','#d598c5','#fd9b89','#ffc375','#ffe39a'].forEach((col,i)=>sky.addColorStop(i/5,col));r(0,0,W,H,sky);
 // illuminated high clouds
 function cloud(x,y,w,big){
  const t=big?2:1;let shades= y<H*.22?['#8587d1','#c29ad7','#fad2c6']:['#e387a3','#ffaa92','#ffe3ac'];
  let j=0;while(j<w){let size=range(3,8)*t;oval(x+j,y,size,Math.min(range(2,6)*t,Math.ceil(j/3)+1),shades[1]);j+=size}
  r(x-3,y,w+6,4,shades[0]);r(x-8,y+3,w+14,1,shades[2]);r(x-1,y+5,w*.4,1,shades[2]);r(x+w*.68,y-3,w*.2,1,shades[2])
 }
 for(let k=0;k<W/10;k++)r(range(0,W),range(0,water),range(4,34),1,'#ffeeb832');
 for(let i=0;i<W/28;i++)cloud(range(-25,W),range(13,rnd(water*.76)),range(12,42),false);
 cloud(-2,rnd(H*.22),rnd(W*.19),true); cloud(W*.82,rnd(H*.16),rnd(W*.25),true);
 let sun=rnd(mid-(narrow?.31:.20)*W);oval(sun,water-45,20,20,'#fff7bb');oval(sun,water-45,17,17,'#fff9d8');
 r(sun-31,water-38,48,2,'#ffd98f');r(sun+11,water-43,17,1,'#ffd98f');
 // Bizan range and distant city
 for(let x=0;x<W;x++){
   let a=x/W, ridge=water-rnd(32+14*Math.cos(a*8+2)+7*Math.sin(a*18+2)+2*Math.cos(x/3)+random()*2);
   r(x,ridge,1,water-ridge,'#af7295');r(x,ridge,1,2,'#cf8091');
   let y=water-rnd(24+6*Math.sin(a*17)+6*Math.cos(a*13)+random()*3);
   r(x,y,1,water-y,'#765991')
 }
 const tower=rnd(W*.4),ty=water-48;
 for(let j=-1;j<=1;j++){line(tower+j*4,ty+15,tower,ty-9,1,'#7a5584');r(tower-2,ty-5,5,1,'#7a5584')}r(tower,ty-10,1,2,cream);
 for(let i=-5;i<W;){
   let w=range(5,16),h=range(7,19), v=water-h-1, shade=choose(['#514878','#45517d','#4e5185','#73648d']);
   r(i,v,w,h+2,shade);r(i+w-2,v,2,h,'#3a426e');r(i,v,w,1,'#d98991');if(random()>.4)r(i+1,v-2,4,2,shade);
   for(let y=v+3;y<water-2;y+=4)for(let j=i+1;j<i+w-2;j+=3)r(j,y,2,2,choose(['#e8887e','#ffc978','#3c4871','#30385e']));
   i+=w-1
 }
 r(0,water,W,H-water,'#324571');r(0,water+2,W,2,'#d28591');r(0,water+5,W,road-water-5,'#626499');
 for(let i=0;i<W*2;i++){let x=range(0,W),y=range(water+4,road); r(x,y,range(1,9),1,Math.abs(x-sun)<range(6,23)?choose(['#ffaf70','#fff19a','#ef8178']):choose(['#797eb3','#c17592','#434b81','#ffc681','#677ab2']))}
 // Red bridge, stone piers
 let by=water+5;
 for(let x=0;x<W;x+=35){r(x,by+3,5,8,'#323455');r(x-1,by+3,7,2,'#282e55')}
 r(0,by,W,5,'#713553');r(0,by,W,2,'#cf513e');r(0,by-4,W,1,'#c74238');r(0,by-2,W,1,'#c74238');
 for(let i=0;i<W;i+=5)r(i,by-4,1,5,'#ae3934');
 for(let i=mid%35;i<W;i+=35){r(i-1,by-7,2,7,'#472e50');r(i-2,by-8,4,2,'#472e50');r(i-1,by-8,2,2,'#ffde7e')}
 // Cobbles, water wall
 r(0,road-7,W,7,'#222d50');r(0,road-7,W,2,'#9a7d92');r(0,road,W,H-road,'#263255');
 for(let y=road;y<H;y+=6)for(let x=-(y%2?7:2);x<W;){let w=range(6,16);r(x,y+1,w-1,4,choose(['#343d65','#3d466e','#40426b','#4a4770']));r(x+1,y+1,w-4,1,'#555777');x+=w}
 function lantern(x,y,sz,col='#f45d35'){
   let w=sz,h=rnd(sz*1.5);r(x-1,y-10,2,10,ink);oval(x,y+h,w+1,h+1,ink);oval(x,y+h,w,h,col);oval(x-1,y+h,w-2,h-1,'#ff9a42');
   for(let i=y+2;i<y+h*2-1;i+=3)r(x-w+1,i,w*2-1,1,col);r(x-w+2,y+3,1,h,'#ffde81');r(x-w+2,y-1,w*2-3,2,ink);r(x-w+2,y+h*2-1,w*2-3,2,ink)
 }
 function shrub(x,y,size){
   for(let i=0;i<size;i++){
     const u=x+range(-size,size),v=y+range(-size,3),d=range(3,6);
     oval(u,v,d,d,'#143449');oval(u-1,v-2,d-1,d-2,choose(['#195453','#21605c','#2e7970']));r(u-2,v-5,3,1,'#64a25e')
   }
 }
 function shop(right){
   c.save();if(right){c.translate(W,0);c.scale(-1,1)}
   const sw=clamp(rnd((W-120)*.28),19,132), x=sw-92, top=road-(narrow?107:128),e=top+37, hue=right?'#b53630':'#267276';
   // facade
   r(x,top-14,89,road-top+25,ink);r(x,top-11,86,road-top+17,'#51354b');
   for(let u=0;u<85;u+=5)r(x+u,top-1,1,44,'#83504f');
   r(x-3,top-18,89,7,ink);r(x-6,top-17,94,2,'#cf7f68');r(x+2,top-10,78,1,'#935051');
   for(let u=x+2;u<x+80;u+=14){r(u,top,13,25,ink);r(u+1,top+2,11,21,'#ec8851');r(u+1,top+3,10,16,'#ffc66b');r(u+2,top+3,9,9,'#ffe3a1');r(u+6,top,1,24,'#58344a');r(u,top+13,12,1,'#57364b')}
   r(x-1,top+16,86,2,'#2a273e');r(x-1,top+24,86,3,'#2a273e');for(let u=x;u<x+85;u+=5)r(u,top+17,1,9,'#2a273e');
   r(x-3,e-7,92,12,ink);for(let u=x-2;u<x+89;u+=5){r(u,e-7,4,4,'#475078');r(u,e-7,3,1,'#9d7491')}
   r(x+2,e+7,77,road-e-7,'#2c2237');
   for(let u=x+5;u<x+74;u+=15){
    r(u,e+14,13,road-e-19,'#f38337');r(u+1,e+13,11,road-e-32,'#ffd369');r(u+1,e+17,11,10,'#ffe6a2');
    r(u+6,e+14,1,road-e-20,'#753540');r(u,e+30,13,1,'#5a2f3a');r(u,e+45,13,2,'#5a2f3a');
   }
   r(x+3,road-14,73,17,'#361f34');for(let u=x+4;u<x+76;u+=4)r(u,road-13,2,14,'#683749');
   // awning and noren
   const accent=right?'#f4633e':'#559c9d';
   for(let i=0;i<8;i++){
     const u=x+i*11;const main=(!right&&i%2)?'#ffe5b3':hue;
     r(u,e,11,10,main);r(u,e+1,11,3,main===hue?accent:'#fff9cf');r(u,e+9,10,4,main);
   }
   r(x+3,e+13,77,2,ink);
   if(right){for(let i=0;i<4;i++){const u=x+2+i*19;r(u,e+15,18,17,'#c43831');r(u+1,e+15,2,17,'#ef6142');r(u,e+30,18,2,'#932b34'); c.save();c.translate(u+9,e+23);c.scale(-1,1);word(0,0,'ばそ華中'[i],11,cream);c.restore()}}
   else {r(x+8,e+19,47,12,'#16465b');word(x+32,e+25,'COFFEE',9,cream)}
   r(x+77,e+13,4,road-e-6,ink);r(x+78,e+14,1,road-e-8,'#c86f49');
   // lit blade sign
   const a=x+79;r(a-3,top-7,21,36,ink);r(a-1,top-5,17,32,right?'#e55631':'#ffe0a5');r(a,top-4,15,30,right?'#ff7235':'#ffefc0');
   c.save();c.translate(a+8,top+3);if(right)c.scale(-1,1);const chars=right?'中華':'喫茶';word(0,0,chars[0],12,right?cream:'#613247');word(0,14,chars[1],12,right?cream:'#613247');c.restore();
   if(right){lantern(x+88,e+18,7);lantern(x+17,e+17,5);r(x+82,road-17,17,21,ink);r(x+84,road-15,13,16,'#fcbb65');for(let j=0;j<4;j++)r(x+86,road-12+j*3,range(6,9),1,'#8f4041');}
   else{r(x+59,road-24,20,28,ink);r(x+61,road-22,16,22,'#926245');r(x+62,road-21,14,19,'#1b444f');word(x+69,road-17,'MENU',4,cream);for(let i=0;i<4;i++)r(x+64,road-13+i*3,range(6,10),1,cream);shrub(x+87,road-7,8);r(x+82,road-2,10,8,'#a24932');r(x+81,road-2,12,2,'#f88154')}
   for(let j=0;j<19;j++)r(range(x+4,x+88),range(road+8,road+17),range(1,6),1,choose(['#a35e5e','#fe9d68','#744969']));
   c.restore()
 }
 // Power lines
 function poles(right){
   c.save();if(right){c.translate(W,0);c.scale(-1,1)}
   let x=clamp(rnd((W-125)*.28),20,130)+9,y=rnd(H*(right?.21:.15));
   if(narrow)x-=9;
   r(x-2,y,4,road-y,'#263258');r(x-2,y,1,road-y,'#ae6683');
   for(let j=0;j<2;j++){
    let yy=y+4+j*10;r(x-10,yy,20,2,'#273254');for(let a=-8;a<=8;a+=8)r(x+a,yy-3,2,3,'#222e4f');
    for(let i=0;i<x;i++)r(i,yy-rnd((x-i)*.38)+rnd(Math.sin(i/x*Math.PI)*7),1,1,'#2b3553');
    const span=clamp(rnd(W*.14),20,85);for(let i=0;i<span;i++){let t=i/span;line(x+i,yy+rnd((water-yy-19)*t*(1.41-.41*t)),x+i+1,yy+rnd((water-yy-19)*(t+1/span)*(1.41-.41*(t+1/span))),1,'#32365b')}
    r(x+span,water-27,1,27,'#32365b');r(x+span-3,water-23,7,1,'#32365b')
   }
   r(x-5,y+19,6,11,'#222b4d');r(x-4,y+20,3,7,'#63516e');
   c.restore()
 }
 poles(false);poles(true);shop(false);shop(true);
 // Foreground sugi & roof silhouettes
 if(!narrow){shrub(6,road+6,21);shrub(W-6,road+7,19)}
 for(let i=0;i<7;i++){const x=range(rnd(W*.13),rnd(W*.88)),y=range(8,rnd(H*.29));if(Math.abs(x-mid)<W*.15)continue;r(x,y,1,1,cream);if(i%2===0){r(x-1,y,3,1,cream);r(x,y-1,1,3,cream)}}
 for(let i=0;i<4;i++){let x=sun-8+i*6,y=water-67+i%3*3;line(x,y,x+2,y+1,1,'#5a4270');line(x+2,y+1,x+4,y-1,1,'#5a4270')}
}



// The original sudachi knight, on a red noodle boat.
function hero(canvas){
 const {c,r,line,oval,poly}=art(canvas,100,86);
 const k=ink, g='#77c12c',b='#3b8831',d='#216136',y='#ffe14a',o='#df5423',w='#fff7ce';
 // chopsticks
 for(let j=0;j<2;j++){let x=86+j*9;line(x,13+j*5,66,60,4,k);line(x+1,14+j*5,67,60,2,'#fcab50');line(x+1,14+j*5,x-1,19+j*5,2,'#f05634')}
 // scarf tails
 poly([[32,40],[25,39],[17,34],[6,32],[2,34],[9,39],[4,45],[15,44],[25,49],[36,49]],k);
 poly([[31,42],[23,42],[15,36],[8,35],[12,39],[9,42],[17,41],[27,47],[31,46]],'#e43538');r(12,37,5,2,'#ff8041');r(19,41,4,1,'#ff8041');
 // shoulders
 oval(49,51,19,14,k);oval(49,51,16,12,'#395585');r(43,48,10,9,'#6688bd');
 oval(35,49,10,8,k);oval(35,49,8,6,'#e78227');oval(33,47,6,4,y);r(29,47,3,2,w);
 oval(61,49,10,8,k);oval(61,49,8,6,'#dc7925');oval(62,47,6,4,y);
 // face
 oval(48,28,22,19,k);oval(48,28,20,17,d);oval(46,26,18,16,g);oval(46,27,17,14,'#99d638');
 oval(46,29,15,13,'#b8e348');oval(37,17,3,2,'#e3f27c');r(33,20,3,2,'#e3f27c');
 // stem & leaf
 poly([[47,14],[37,10],[34,2],[44,3],[48,6],[54,2],[69,1],[65,9],[59,13],[52,14],[49,17]],k);
 poly([[48,12],[40,8],[38,5],[43,5],[48,9],[54,5],[65,4],[62,8],[57,11],[51,11],[49,14]],'#4ca738');
 line(49,12,58,6,1,'#18533c');line(54,5,63,4,1,'#b2e457');
 // face, cuffs
 for(const x of [38,54]){r(x+1,23,4,9,k);r(x,25,6,5,k);r(x+2,24,2,2,'#fffbd4');r(x-3,32,6,2,'#f79556')}
 r(46,32,2,2,k);r(51,32,2,2,k);r(47,34,5,1,k);r(48,35,3,1,k);
 poly([[29,37],[41,41],[56,41],[68,37],[68,45],[53,51],[42,50],[30,45]],k);
 poly([[31,40],[42,43],[56,43],[65,40],[65,44],[51,48],[43,47],[32,44]],'#e23534');
 r(37,43,9,2,'#ff783c');r(48,44,7,1,'#ff8352');
 // bowl, foot and broth
 r(35,76,31,9,k);r(38,77,25,5,'#fff1c9');r(39,81,23,1,'#c96048');
 for(let i=0;i<21;i++){const t=rnd(36-i*i*.047);r(50-t,58+i,t*2+1,1,k);if(i<19)r(53-t,58+i,t*2-5,1,i<8?'#af2831':'#e83e2f')}
 oval(50,57,38,10,k);oval(50,57,35,8,w);oval(50,58,32,6,'#be5823');oval(49,58,30,4,'#f79436');
 for(let j=0;j<5;j++){let x=27+j*8;r(x,56+j%2,9,1,y);r(x+2,59,6,1,'#ffe78c');r(x+1,57,2,2,'#ffe78c')}
 // chashu & egg
 oval(64,54,10,6,'#6e303b');oval(64,54,8,5,'#f79c69');oval(64,54,6,3,'#bd5947');oval(64,54,4,2,'#fbb074');r(62,53,4,2,'#a34635');
 oval(31,54,8,6,'#7f4137');oval(31,54,7,5,w);oval(31,54,4,3,'#f59322');r(29,52,3,1,y);
 for(const p of [[42,54],[45,58],[52,53],[47,52],[40,57]]){r(p[0],p[1],4,2,'#2e7c3d');r(p[0]+1,p[1],2,1,'#94d841')}
 for(let i=0;i<6;i++){r(19+i*10,65+(i===0||i===5?-1:2),6,2,w);r(19+i*10,66+(i===0||i===5?-1:2),2,3,w)}
 r(30,73,19,1,'#ff8053');r(26,71,8,1,'#ff8053');
 // hands
 for(let x of [19,80]){oval(x,55,6,6,k);oval(x,55,4,4,'#e5b773');oval(x-1,54,3,3,w);r(x,55,1,4,'#b27b46')}
}
function titleArt(canvas){
 const {c,r}=art(canvas,258,130);
 c.textBaseline='middle';c.textAlign='center';c.lineJoin='round';
 function glyph(x,y,size,s,angle,i){
   c.save();c.translate(x,y);c.rotate(angle);c.font='900 '+size+'px Zen, sans-serif';
   for(let [dy,width,col] of [[4,13,ink],[4,10,'#fff6d5'],[3,8,ink],[0,7,ink],[3,2,'#b33529'],[1,1,'#ef7d25']]){
     c.lineWidth=width;c.strokeStyle=col;c.strokeText(s,0,dy);c.fillStyle=col;c.fillText(s,0,dy)
   }
   const grad=c.createLinearGradient(0,-18,0,19);grad.addColorStop(0,'#fffbc4');grad.addColorStop(.45,i?'#ffde48':'#ffe764');grad.addColorStop(.46,'#ffcb3d');grad.addColorStop(1,'#ffa02b');
   c.fillStyle=grad;c.fillText(s,0,-1);c.restore();
 }
 const chars=[['徳',45,34,58,-.10],['島',102,29,57,-.04],['め',161,31,56,.065],['し',217,35,56,.115],['ク',48,84,60,-.105],['エ',105,80,58,-.035],['ス',161,82,58,.055],['ト',217,85,58,.115]];
 chars.forEach(([s,x,y,size,a],i)=>glyph(x,y,size,s,a,i>3));
 // Snap type to the same grid as the landscape.
 const m=c.getImageData(0,0,258,130);
 for(let i=3;i<m.data.length;i+=4)m.data[i]=m.data[i]>126?255:0;
 c.putImageData(m,0,0);
}
function newCanvas(fn){const a=document.createElement('canvas');fn(a);return a}
function drawGround(){
 const town=$('#town');let w=town.clientWidth,h=town.clientHeight;
 if(!w||!h)return;
 const scale=clamp(h/266,2.2,4.8);drawTown(town,rnd(w/scale),rnd(h/scale));
}
function redraw(){drawGround();if($('#logo'))titleArt($('#logo'));if($('#player'))hero($('#player'))}



const $=sel=>document.querySelector(sel), $$=sel=>Array.from(document.querySelectorAll(sel)), h=escapeHtml;
const state={answers:[],step:0,mode:'title',demoMode:false,lastResult:null,remoteStores:[],fetchState:'ready',loadedAt:0,muted:false};
const data=window.TOKUSHIMA_STORES,config=window.TOKUSHIMA_CONFIG;
const STYLES={
 quiet:['静寂の','カウンター旅人','「何名様ですか」への返事が、指一本で済む。','深煎り珈琲を片手に、窓ぎわでひと息。','今日は、並んで黙って食べよ。','ひとり時間','カウンター'],
 hearty:['熱血','ガッツリ戦士','「ご飯の量は？」の「ご」で大盛りを頼む。','阿波尾鶏の定食で、空っぽのHPを満タンに。','お腹すかせて来てな。','大盛り愛','ごはんおかわり'],
 craft:['路地裏の','こだわり賢者','地図を見てたはずが、仕込みの話を聞いてる。','路地をひとつ曲がって、手書きの献立を探そう。','気になってたあの店、入ってみん？','路地裏勘','店主の一品'],
 noodle:['湯気の','麺ハンター','「ご飯どうする？」に、麺で答えがち。','甘辛い肉ののった徳島ラーメンに、白ごはん。','麺だけのつもりやけど、ごはんもいる？','麺への愛','夜の麺'],
 sweet:['気まぐれ','甘味魔導士','お腹いっぱいの直後に、プリンの硬さを聞く。','鳴門金時のおやつに、ちょっと苦い珈琲を。','半分こする？　両方頼も。','別腹の力','おやつの時間'],
 lively:['宴のにぎやか','吟遊詩人','「ひとくちちょうだい」で、全員の皿が回りだす。','すだちを搾って、揚げたてのフィッシュカツを囲もう。','一品ずつ選んで、みんなで分けよ。','乾杯の声','取り分け']
};
const scripts=[
 ['待ち合わせより早く徳島駅に着いた。ひとりの時間、どうする？',['駅前で、ひとり珈琲','みんなに「もう着いたで」','今日の気分に任せる']],
 ['新町の路地に、小さなのれん。中は見えない。どうする？',['とりあえず、くぐってみる','スマホで中の様子を下見','にぎやかな表通りへ戻る']],
 ['眉山から下りてきた。おなかのHPは？',['残り1。大盛りで全回復','おやつでひと休みしたい','量より、忘れられない一皿']],
 ['夜9時。「もう一軒だけ」と言うなら？',['湯気の向こうに麺が見える','静かな席で、ひと息つく','友だちを呼んで、もう少し']],
 ['さて、今日は徳島のどこまで行く？',['徳島市','北部　鳴門・北島・藍住など','南部　小松島・阿南など','西部　吉野川・美馬・三好など','徳島全域、どこでも']],
 ['ひとり分の食事予算は？',['〜1,000円','1,000〜2,000円','2,000円〜','予算はおまかせ']]
];
AREA_LABELS.tokushima_city='徳島市';
QUESTIONS.forEach((q,i)=>{q.text=scripts[i][0];q.choices.forEach((s,j)=>s.label=scripts[i][1][j])});
const glyph=(n,cls='')=>'<span aria-hidden="true" class="pixel '+cls+'">'+renderPixelSvg(n)+'</span>';
const btn=(cmd,txt,cls='')=>'<button type="button" class="'+cls+'" data-go="'+cmd+'">'+txt+'</button>';
const svg=(d,size=20)=>'<svg width="'+size+'" height="'+size+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+d+'"/></svg>';
const downloadIcon=()=>svg('M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5');
function toast(s){let n=$('#notice');n.textContent=s;n.hidden=false; clearTimeout(toast.t);toast.t=setTimeout(()=>n.hidden=true,2600)}
function realPool(){return state.remoteStores.filter(s=>!s.isDemo&&!String(s.id).startsWith('demo-')&&!/（架空）/.test(s.name))}
function candidates(result,pool=state.demoMode?data.DEMO_STORES:realPool()){
 return pool.filter(s=>(result.area==='any'||s.area===result.area)&&(result.budget==='any'||s.budget===result.budget)).map(s=>({s,match:s.types.includes(result.archetype.id)})).sort((a,b)=>Number(b.match)-Number(a.match))
}
function sync(){
 const cnt=realPool().length;
 $('#count').innerHTML=state.fetchState==='busy'?'登録店 確認中':state.fetchState==='error'?'登録店 取得不可':'登録店 <b>'+cnt+'</b> 軒';
 $('#demo').textContent='見本 '+(state.demoMode?'ON':'OFF'); $('#demo').setAttribute('aria-pressed',state.demoMode);
 $('#demoLabel').hidden=!state.demoMode;
 $('#audio').innerHTML=svg('M3 9h4l5-4v14l-5-4H3z'+(Sound.isEnabled()?' M16 8q4 4 0 8 M19 5q7 7 0 14':' M16 9l6 6m0-6-6 6'),21)+'<span>音 '+(Sound.isEnabled()?'ON':'OFF')+'</span>';
 $('#audio').setAttribute('aria-pressed',Sound.isEnabled());$('#audio').setAttribute('aria-label',Sound.isEnabled()?'効果音を切る':'効果音を入れる');
 if($('#titleCount'))$('#titleCount').textContent=state.demoMode?'見本は架空の8軒。登録数には入りません。':state.fetchState==='error'?'店舗情報を読み込めません。診断は遊べます。':state.fetchState==='busy'?'登録店を確認中。診断はすぐに遊べます。':cnt?'登録店から、条件に合うお店も探せます。':'最初の一軒を募集中。診断だけでも遊べます。';
 if($('#matches'))renderMatches()
}
function swap(mode,markup,focus=true){
 state.mode=mode;document.body.dataset.scene=mode;
 let stage=$('#game');stage.innerHTML=markup;
 if(focus){window.scrollTo(0,0);const el=stage.querySelector('h1,h2')||stage;el.tabIndex=-1;el.focus({preventScroll:true})}
 sync();if(mode==='title')redraw();
}
function title(focus=true){
 clearTimeout(state.wait);state.answers=[];state.step=0;state.lastResult=null;
 swap('title',`<div class="splash">
 <h1 aria-label="徳島めしクエスト"><canvas id="logo" aria-hidden="true"></canvas></h1>
 <div class="mascot"><canvas id="player" aria-label="ラーメンのどんぶりに乗ったすだち騎士"></canvas><i></i><i></i></div>
 <div class="commands"><p class="headline">お腹がすくと、何者になる？</p>
 ${btn('start','<span>冒険をはじめる</span><small>全6問</small>','start gold')}
 <div class="sub">${btn('fan',glyph('map')+'推し店を教える')}${btn('owner',glyph('door')+'お店を無料登録')}</div>
 <p id="titleCount"></p></div></div>`,focus)
}
function question(){
 let n=state.step,q=QUESTIONS[n];
 swap('quiz',`<div class="frame quiz">
 <div class="status"><span>${q.isFilter?'旅の条件':'めし診断'}</span><strong>${n+1} / 6</strong></div>
 <div class="steps" aria-hidden="true">${QUESTIONS.map((_,i)=>'<i class="'+(i<=n?'lit':'')+'"></i>').join('')}</div>
 <div class="sprite">${glyph(q.sprite)}</div>
 <h2>${h(q.text)}</h2>
 <div class="choices">${q.choices.map((s,j)=>btn('pick:'+j,'<span>'+String.fromCharCode(65+j)+'</span>'+h(s.label),state.answers[n]===s?'selected':'')).join('')}</div>
 <button class="back" data-go="back">${n?'ひとつ戻る':'タイトルに戻る'}</button></div>`)
}
function choose(j){
 if(state.mode!=='quiz')return;
 let n=state.step,ans=QUESTIONS[n].choices[j]; if(!ans)return;
 state.answers[n]=ans;state.step++;Sound.select();
 if(state.step<6){question();return}
 state.lastResult=computeResult();
 if(!matchMedia('(prefers-reduced-motion: reduce)').matches){swap('rolling','<div class="frame rolling">'+glyph('chest')+'<h2>めしの職業、決定中…</h2></div>');state.wait=setTimeout(()=>{Sound.fanfare();showResult()},700)}else showResult();
}
function showResult(){
 const res=state.lastResult,{archetype:a}=res,t=STYLES[a.id];
 swap('result',`<div class="results">
 <section class="frame result">
 <p class="mini">きょうの あなたは</p>
 <div class="badgeIcon">${glyph(a.sprite)}</div>
 <h2><span>${t[0]}</span>${t[1]}</h2>
 <p class="quip">${t[2]}</p>
 <div class="stats" aria-label="冒険者のゲームステータス">${a.stats.map(k=>'<div class="stat"><span>'+h(k.label)+'</span><i aria-hidden="true"><b style="width:'+k.val+'%"></b></i><span>'+k.val+'</span></div>').join('')}</div><p class="hint">次のごはんのヒント</p><p class="mission">${t[3]}</p>
 ${btn('card',downloadIcon()+'冒険者カードを作る','gold')}
 ${btn('copy','友だちを誘う文をコピー','text')}
 </section>
 <section class="frame tavern"><h2>今日の一軒を探す</h2><div class="filters">
 <label>エリア<select id="area">${opts(AREA_LABELS,res.area)}</select></label>
 <label>ひとり予算<select id="budget">${opts(BUDGET_LABELS,res.budget)}</select></label>
 </div>
 <div id="matches" aria-live="polite"></div>
 <div class="sub">${btn('fan','推し店を教える')}${btn('owner','お店を無料登録')}</div>
 </section>
 ${btn('start','もう一度 診断する','retry')}${btn('home','タイトルに戻る','retry')}
 </div>`);
 for(const key of ['area','budget'])$('#'+key).onchange=e=>{res[key]=e.target.value;renderMatches()}
}
function opts(obj,v,any=true){return Object.entries(obj).filter(([k])=>any||k!=='any').map(([k,s])=>'<option value="'+k+'" '+(k===v?'selected':'')+'>'+h(s)+'</option>').join('')}
function tile(s,match,kind=''){
 const external=(label,url)=>!s.isDemo&&sanitizeUrl(url)?'<a target="_blank" rel="noopener noreferrer" href="'+h(sanitizeUrl(url))+'">'+h(label)+'</a>':'';
 return `<article class="shop"><div class="kind">${s.isDemo?'架空の見本　':''}${kind||(match?'タイプも一致':'エリア・予算のみ一致')}</div><h3>${h(s.name)}</h3><p class="meta">${h(s.areaLabel)}　${h(s.budgetLabel||BUDGET_LABELS[s.budget])}</p><p>${h(s.reason)}</p><div class="tags">${s.tags.map(s=>'<span>'+h(s)+'</span>').join('')}</div><div class="shopLinks">${external('Instagram',s.instagramUrl)}${external('地図を見る',s.mapUrl)}</div></article>`
}
function renderMatches(){
 const root=$('#matches'),res=state.lastResult;let list=candidates(res);
 let pre=state.demoMode?'<p class="fake">ここからは架空の見本です</p>':'';
 if(!state.demoMode&&state.fetchState!=='ready'){root.innerHTML=state.fetchState==='busy'?'登録店を確認中…':'店舗情報を取得できませんでした。'+btn('reload','再読み込み','text');return}
 if(list.length){root.innerHTML=pre+list.map(({s,match})=>tile(s,match)).join('');return}
 root.innerHTML=pre+(state.demoMode||realPool().length?`<div class="empty">${glyph('map')}<h3>この条件では、まだ0軒。</h3><p>予算やエリアを変えて探せます。</p>${btn('broaden','条件を両方はずす','slim')}</div>`:`<div class="empty">${glyph('map')}<h3>徳島の地図は、まだ白紙。</h3><p>${STYLES[res.archetype.id][6]}といえば、どこのお店？<br>推しの一軒を教えてください。</p>${btn('demo','架空の8軒で試す','slim')}</div>`)
}
function invitation(){const a=state.lastResult.archetype,t=STYLES[a.id];return '今日は「'+a.name+'」やった。'+t[4]+'\nそっちは何タイプ？\n徳島めしクエスト\nhttps://karisyacho.github.io/meshi-quest/'}
async function copy(){
 const s=invitation();try{await navigator.clipboard.writeText(s);toast('お誘い文をコピーしました')}
 catch{pop('お誘い文をコピー','<p>長押し、または選択してコピーしてください。</p><textarea id="fallback" rows="6" readonly>'+h(s)+'</textarea>');$('#fallback').select()}
}



function pop(title,html){
 const modal=$('#modal');$('#modalTitle').textContent=title;$('#sheet').innerHTML=html;
 if(!modal.open){modal.showModal();document.body.classList.add('hasModal')}
 $('#sheet').scrollTop=0;$('#modalTitle').tabIndex=-1;$('#modalTitle').focus({preventScroll:true});
}
function ownerInput(label,name,max,extra='',type='text',placeholder=''){
 return '<label>'+label+'<input type="'+type+'" name="'+name+'" maxlength="'+max+'" placeholder="'+h(placeholder)+'" '+extra+'></label>'
}
function modalForm(owner){
 const warning=config.PREVIEW?'<p class="warning">試作版です。送信・登録はされません。実際の連絡先は入れずにお試しください。</p>':'';
 const form=owner?`
 <p>紹介文を入れると、お店の紹介カードが作れます。掲載は無料。お店の方が申請し、運営が確認・承認した後に表示します。</p>
 ${config.PREVIEW?btn('sample','架空の喫茶店で入力を試す','slim sample'):''}
 ${ownerInput('店名（必須）','name',40,'required','text','例：喫茶 紺屋')}
 <div class="filters"><label>エリア（必須）<select name="area">${opts(AREA_LABELS,'tokushima_city',false)}</select></label><label>ひとり予算（必須）<select name="budget">${opts(BUDGET_LABELS,'mid',false)}</select></label></div>
 ${ownerInput('町名・目印','areaLabel',24,'','text','例：徳島市・新町川ぞい')}
 <fieldset><legend>お店の雰囲気（1〜2つ）</legend><div class="check">${['静か・ひとり歓迎','がっつり・満腹','路地裏・こだわり','麺が自慢','珈琲・甘いもの','にぎやか・お酒'].map((s,i)=>'<label><input type="checkbox" name="types" value="'+Object.keys(ARCHETYPES)[i]+'">'+s+'</label>').join('')}</div></fieldset>
 <label>ひとこと紹介（必須・8〜140字）<textarea name="reason" rows="3" required maxlength="140" minlength="8" placeholder="例：窓際のカウンターで、硬めのプリンと深煎り珈琲をどうぞ。"></textarea></label>
 <details><summary>任意項目を追加（SNS・地図など）</summary>
 ${ownerInput('特徴（空白で区切って3つまで）','tags',45)}
 ${ownerInput('Instagram（@ID またはURL）','instagramUrl',160)}
 ${ownerInput('地図URL','mapUrl',260,'','url')}
 ${ownerInput('運営からの確認用連絡先（非公開）','contact',80)}
 </details>`:`
 <p>その店のどんなところが、誰に合いそうですか？ 推薦だけでお店が掲載されることはありません。</p>
 ${ownerInput('推し店の名前（必須）','storeName',40,'required')}
 ${ownerInput('だいたいの場所','area',30,'','text','例：徳島駅前')}
 <label>推しポイント（必須）<textarea name="note" required rows="3" maxlength="140" placeholder="例：カウンターで気兼ねなく、ひとりごはんができる。"></textarea></label>`;
 pop(owner?'お店のギルド登録書':'推し店を教える',warning+`<form id="apply" autocomplete="off"><div class="trap" aria-hidden="true"><label>空欄のままにしてください<input name="website_hp" tabindex="-1" autocomplete="off"></label></div>${form}
 <p class="err" role="alert"></p><button class="gold" type="submit">${owner?'紹介カードと掲載内容を確認':'リクエスト内容を確認'}</button></form>
 <div id="review" hidden></div>`+(owner?'<div class="service"><strong>お店専用の1ページも作れます。</strong><p>季節のメニューや予約方法を、SNSで案内できる1枚に。無料掲載とは別の有料制作です。</p><a href="https://karisyacho.github.io/" target="_blank" rel="noopener noreferrer">あわいの制作例を見る</a></div>':''));
 let f=$('#apply'),opened=Date.now();state.formMode=owner?'owner':'fan';
 f.addEventListener('submit',e=>{e.preventDefault();if(f.hidden)return;reviewForm(f,owner,opened)});
 if(owner)f.onchange=e=>{if(e.target.name==='types'&&f.querySelectorAll('[name="types"]:checked').length>2){e.target.checked=false;f.querySelector('.err').textContent='雰囲気は2つまで選べます。'}else f.querySelector('.err').textContent=''}
}
function fillDemo(){
 let s=data.DEMO_STORES[0],f=$('#apply');f.reset();for(const k of ['name','area','budget','areaLabel','reason'])f.elements[k].value=s[k];
 f.elements.tags.value=s.tags.join(' ');for(const ch of f.querySelectorAll('[name="types"]'))ch.checked=s.types.includes(ch.value);
 f.querySelector('.err').textContent='';f.querySelector('[type="submit"]').scrollIntoView({block:'center'})
}
function reviewForm(form,owner,since){
 let vals=new FormData(form),get=k=>String(vals.get(k)||'').trim();
 let base={kind:owner?'store_apply':'fan_request',website_hp:get('website_hp'),elapsedMs:Date.now()-since};
 function error(s){let t=form.querySelector('.err');t.textContent=s;t.scrollIntoView({block:'center'})}
 if(base.website_hp)return error('入力を確認してください。');
 let p;
 if(owner){
  let types=vals.getAll('types');if(!get('name')||get('reason').length<8||types.length<1||types.length>2)return error('店名・お店の雰囲気1〜2つ・8文字以上の紹介を入力してください。');
  let instagramUrl=normalizeInstagramUrl(get('instagramUrl')),mapUrl=sanitizeUrl(get('mapUrl'));
  if((get('instagramUrl')&&!instagramUrl)||(get('mapUrl')&&!mapUrl))return error('InstagramのIDかURL、または地図のURLを確認してください。');
  p={...base,name:get('name'),area:get('area'),areaLabel:get('areaLabel')||AREA_LABELS[get('area')],budget:get('budget'),types,reason:get('reason'),tags:get('tags').split(/[\s,、#＃]+/).filter(Boolean).slice(0,3).map(s=>Array.from(s).slice(0,14).join('')),instagramUrl,mapUrl,contact:get('contact')};
 }else{
  if(!get('storeName')||!get('note'))return error('店名と推しポイントを入力してください。');
  p={...base,storeName:get('storeName'),area:get('area')||'未記入',note:get('note'),diagnosedType:state.lastResult?.archetype.name||'未診断'}
 }
 form.hidden=true;let t=$('#review');t.hidden=false;
 t.innerHTML=(owner?`<h3>掲載イメージ</h3>${tile(p,false,'申請前の見本')}<p>合いそうなタイプ：${p.types.map(k=>h(ARCHETYPES[k].name)).join('、')}</p><p class="meta">非公開の連絡先は掲載欄にも画像にも入りません。</p><div class="cardArea"></div>`:`<h3>${h(p.storeName)}</h3><p>${h(p.area)}／${h(p.diagnosedType)}</p><p>${h(p.note)}</p>`)+
 '<p class="err" role="alert"></p><button type="button" id="submitApply" class="gold">'+(config.PREVIEW?'確認を終える（送信なし）':(owner?'掲載を申請する':'推し店を推薦する'))+'</button>'+btn('edit','入力に戻る','text');
 if(owner)cardPane(t.querySelector('.cardArea'),p);
 $('#sheet').scrollTop=0;
 $('#submitApply').onclick=async e=>{
   const b=e.currentTarget;b.disabled=true;p.elapsedMs=Date.now()-since;
   try{
     let simulated=config.PREVIEW;
     if(!simulated){if(p.elapsedMs<(owner?2000:1500))throw Error('入力内容をもう一度ご確認ください。');if(owner&&(p.name.includes('（架空）')||p.reason===data.DEMO_STORES[0].reason))throw Error('見本のままでは申請できません。');await postApplication(p)}
     t.innerHTML='<p class="done">'+(simulated?'確認はここまで。試作版のため、送信も登録もされていません。':(owner?'申請を受け付けました。確認・承認後に掲載します。':'推薦を受け付けました。自動掲載はされません。'))+'</p>'+btn('close','閉じる','gold');
     $('#sheet').scrollTop=0;Sound.fanfare();
   }catch(ex){b.disabled=false;t.querySelector('.err').textContent=ex.message}
 }
}
async function postApplication(p){
 if(config.PREVIEW||!sanitizeUrl(config.API_URL))throw Error('申請先が未設定です。');
 let r;try{r=await fetch(config.API_URL,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(p)});if(r.ok&&(await r.json()).ok===true)return}catch{}
 throw Error('送信を確認できません。接続を確かめてください。')
}
async function loadStores(){
 if(config.PREVIEW){state.remoteStores=[];state.fetchState='ready';sync();return}
 try{
  state.fetchState='busy';sync();let url=sanitizeUrl(config.API_URL);if(!url)throw Error();
  let resp=await fetch(url+'?action=stores',{headers:{Accept:'application/json'}});if(!resp.ok)throw Error();let obj=await resp.json();
  if(!obj.ok||!Array.isArray(obj.stores))throw Error();
  state.remoteStores=obj.stores.filter(s=>s&&typeof s.name==='string'&&s.name.trim()&&!s.isDemo&&Object.hasOwn(AREA_LABELS,s.area)&&s.area!=='any'&&Object.hasOwn(BUDGET_LABELS,s.budget)&&s.budget!=='any').map(s=>({
   id:String(s.id||''),name:s.name.slice(0,40),area:s.area,areaLabel:String(s.areaLabel||AREA_LABELS[s.area]).slice(0,24),budget:s.budget,budgetLabel:BUDGET_LABELS[s.budget],
   types:Array.isArray(s.types)?s.types.filter(k=>Object.hasOwn(ARCHETYPES,k)).slice(0,2):[],reason:String(s.reason||'').slice(0,140),tags:Array.isArray(s.tags)?s.tags.slice(0,3).map(x=>String(x).slice(0,14)):[],mapUrl:sanitizeUrl(s.mapUrl),instagramUrl:normalizeInstagramUrl(s.instagramUrl)
  }));state.fetchState='ready'
 }catch{state.fetchState='error';state.remoteStores=[]}
 sync()
}



// Vertical cards are made locally. Only public text is drawn. Never include contact or share a preview URL.
function story(shop){
 const out=document.createElement('canvas');out.width=1080;out.height=1920;
 const c=out.getContext('2d');c.imageSmoothingEnabled=false;
 const a=shop?ARCHETYPES[shop.types[0]]:state.lastResult.archetype,t=STYLES[a.id],demo=shop&&(config.PREVIEW||shop.name.includes('（架空）'));
 const box=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(x,y,w,h)};
 function tx(s,y,size,color=cream,weight=900){c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';c.font=weight+' '+size+'px Zen,sans-serif';c.fillText(s,540,y,874)}
 function lines(s,y,sz,width,leading,n,col=ink){
   c.font='700 '+sz+'px Zen,sans-serif';s=s.replace(/\s+/g,' ');let arr=[''],total=c.measureText(s).width,cap=Math.ceil(total/width);if(cap>1&&cap<=n)width=Math.min(width,Math.ceil(total/cap)+sz*.54);
   for(let ch of Array.from(s)){let k=arr.length-1;if(c.measureText(arr[k]+ch).width>width&&!/[。、！？」「…）]/.test(ch))arr.push(ch);else arr[k]+=ch}
   if(arr.length>n){arr=arr.slice(0,n);arr[n-1]=Array.from(arr[n-1]).slice(0,-1).join('')+'…'}
   arr.forEach((str,i)=>tx(str,y+(i-(arr.length-1)/2)*leading,sz,col,700))
 }
 let bg=newCanvas(cv=>drawTown(cv,216,279));c.drawImage(bg,0,0,1080,1395);box(0,1320,1080,600,ink);
 box(0,0,1080,180,ink);tx('徳島めしクエスト',110,53);let p=newCanvas(hero);c.drawImage(p,320,302,440,379);
 box(118,197,844,78,ink);tx(shop?(demo?'見本 ｜ 未掲載のお店カード':'お店の紹介カード'):'今日のめし冒険者',232,43,gold);
 box(60,695,960,918,ink);box(72,707,936,894,gold);box(80,715,920,878,ink);box(93,728,894,852,cream);
 const g=SPRITE_GRIDS[a.sprite];g.forEach((row,j)=>Array.from(row).forEach((k,i)=>{if(PALETTE[k])box(460+10*i,781+10*j,10,10,PALETTE[k])}));
 if(shop){
   lines(shop.name,1059,56,799,64,3);tx(BUDGET_LABELS[shop.budget],1200,40,'#ab3919');
   lines(shop.areaLabel,1272,36,800,48,2);lines(shop.reason,1425,42,791,54,4);
   tx('「'+a.name+'」におすすめ',1690,49,gold);tx(demo?'見本・未掲載 ｜ 送信なし':'今日のごはん、どうする？',1777,39)
 }else{
   tx(t[0],1023,56,ink);tx(t[1],1126,92,ink);box(215,1211,650,5,'#d79e5a');lines(t[2],1328,50,776,66,3);
   tx(t[4],1490,42,'#973715');tx('そっちは、何タイプ？',1690,62,gold);tx('#徳島めしクエスト',1788,45)
 }
 return out
}
let blobAddress;
function releaseCard(){if(blobAddress){URL.revokeObjectURL(blobAddress);blobAddress=null}}
function cardPane(node,shop=null){
 releaseCard();
 const art=story(shop),link=art.toDataURL('image/png');
 node.innerHTML='<img class="story" alt="'+(shop?'お店の紹介カード':'診断結果カード')+'"><a class="gold download" download="'+(shop?'meshi-shop':'meshi-'+state.lastResult.archetype.id)+'.png">'+downloadIcon()+'画像を保存</a><p class="meta">1080 × 1920 px。保存できない時は画像を長押ししてください。</p>';
 node.querySelector('img').src=link;let anchor=node.querySelector('a');anchor.href=link;
 art.toBlob(b=>{if(b&&anchor.isConnected){releaseCard();blobAddress=URL.createObjectURL(b);anchor.href=blobAddress}},'image/png')
}
function handle(cmd){
 let [op,arg]=cmd.split(':');
 switch(op){
 case 'home':title();break;
 case 'start':Sound.start();state.answers=[];state.lastResult=null;state.step=0;question();break;
 case 'pick':choose(+arg);break;
 case 'back':Sound.back();if(!state.step)title();else{state.step--;question()}break;
 case 'broaden':for(let k of ['area','budget']){state.lastResult[k]='any';$('#'+k).value='any'}renderMatches();break;
 case 'demo':state.demoMode=!state.demoMode;sync();Sound.select();break;
 case 'owner':case 'fan':modalForm(op==='owner');break;
 case 'sample':fillDemo();break;
 case 'edit':releaseCard();$('#review').hidden=true;$('#review').innerHTML='';$('#apply').hidden=false;$('#sheet').scrollTop=0;break;
 case 'close':$('#modal').close();break;
 case 'copy':copy();break;
 case 'card':pop('冒険者カード','<div class="cardArea"></div>');cardPane($('.cardArea'));break;
 case 'reload':loadStores();break;
 }
}
function init(){
 $('#mark').innerHTML=renderPixelSvg('hero');$('#home').onclick=()=>handle('home');$('#demo').onclick=()=>handle('demo');
 $('#audio').onclick=()=>{Sound.toggle();sync()};
 $('#close').onclick=()=>$('#modal').close();
 $('#modal').addEventListener('close',()=>{releaseCard();document.body.classList.remove('hasModal');$('#sheet').innerHTML=''});
 document.addEventListener('click',e=>{const b=e.target.closest('[data-go]');if(b&&!b.disabled)handle(b.dataset.go)});
 if(!config.PREVIEW)$('#previewLabel').textContent='徳島の飲食店とつくる食の診断';
 title(false);loadStores();
 let t;window.addEventListener('resize',()=>{clearTimeout(t);t=setTimeout(drawGround,100)});
 document.fonts.load('900 42px Zen','徳島めしクエスト').then(redraw).catch(()=>{});
}
init();
})();

