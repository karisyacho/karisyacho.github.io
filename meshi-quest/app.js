/**
 * 徳島めしクエスト - メインゲームエンジン
 * - 6問の性格診断＋条件絞り込み
 * - 自作SVGピクセルアート（外部画像ゼロでくっきり表示）
 * - Web Audio API による8bit風ピコピコ効果音（ミュート切替つき）
 * - 0軒モード（本番）／見本データモード（動画撮影・デモ用）の1タップ切替
 * - Googleスプレッドシート（GAS）連携：セルフ登録申請＆1タップ承認反映
 * - セキュリティ対策：XSSエスケープ・URLスキーム検証・ハニーポット・最小入力時間チェック
 */

(() => {
  "use strict";

  /* --------------------------------------------------------------------------
     0. セキュリティ用サニタイズ関数
     -------------------------------------------------------------------------- */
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

  /* --------------------------------------------------------------------------
     5. 状態管理 & DOM参照
     -------------------------------------------------------------------------- */
  const state = {
    step: 0,
    answers: [],
    demoMode: false,
    lastResult: null,
    typingTimer: null,
    remoteStores: [],
    modalOpenedAt: 0
  };

  const el = {
    storeCountNum: document.getElementById("storeCountNum"),
    demoToggleBtn: document.getElementById("demoToggleBtn"),
    soundToggleBtn: document.getElementById("soundToggleBtn"),
    titleZeroNotice: document.getElementById("titleZeroNotice"),

    sceneTitle: document.getElementById("sceneTitle"),
    sceneQuestion: document.getElementById("sceneQuestion"),
    sceneLoading: document.getElementById("sceneLoading"),
    sceneResult: document.getElementById("sceneResult"),

    titleSprite: document.getElementById("titleSprite"),
    questionSprite: document.getElementById("questionSprite"),
    loadingSprite: document.getElementById("loadingSprite"),
    resultSprite: document.getElementById("resultSprite"),

    startBtn: document.getElementById("startBtn"),
    openJoinFromTitleBtn: document.getElementById("openJoinFromTitleBtn"),
    backBtn: document.getElementById("backBtn"),
    retryBtn: document.getElementById("retryBtn"),
    copyShareBtn: document.getElementById("copyShareBtn"),

    questionPhaseTag: document.getElementById("questionPhaseTag"),
    questionIndex: document.getElementById("questionIndex"),
    questionTotal: document.getElementById("questionTotal"),
    progressBarFill: document.getElementById("progressBarFill"),
    questionSpeaker: document.getElementById("questionSpeaker"),
    questionText: document.getElementById("questionText"),
    choicesList: document.getElementById("choicesList"),
    loadingText: document.getElementById("loadingText"),

    resultTypeName: document.getElementById("resultTypeName"),
    resultCatch: document.getElementById("resultCatch"),
    resultDesc: document.getElementById("resultDesc"),
    resultStats: document.getElementById("resultStats"),
    conditionChips: document.getElementById("conditionChips"),
    storesSectionTitle: document.getElementById("storesSectionTitle"),
    resultDemoFlag: document.getElementById("resultDemoFlag"),
    storesContainer: document.getElementById("storesContainer"),

    joinModal: document.getElementById("joinModal"),
    closeModalBtn: document.getElementById("closeModalBtn"),
    tabOwnerBtn: document.getElementById("tabOwnerBtn"),
    tabFanBtn: document.getElementById("tabFanBtn"),
    panelOwner: document.getElementById("panelOwner"),
    panelFan: document.getElementById("panelFan"),

    ownerForm: document.getElementById("ownerForm"),
    ownerTypeChecks: document.getElementById("ownerTypeChecks"),
    ownerReason: document.getElementById("ownerReason"),
    ownerReasonCount: document.getElementById("ownerReasonCount"),
    ownerFormError: document.getElementById("ownerFormError"),
    ownerSubmitBtn: document.getElementById("ownerSubmitBtn"),
    ownerSubmitDone: document.getElementById("ownerSubmitDone"),
    ownerDoneBody: document.getElementById("ownerDoneBody"),
    ownerSummaryPreview: document.getElementById("ownerSummaryPreview"),
    ownerMailLink: document.getElementById("ownerMailLink"),
    ownerLineLink: document.getElementById("ownerLineLink"),
    ownerIgLink: document.getElementById("ownerIgLink"),
    ownerRecopyBtn: document.getElementById("ownerRecopyBtn"),
    resetOwnerFormBtn: document.getElementById("resetOwnerFormBtn"),

    fanForm: document.getElementById("fanForm"),
    fanFormError: document.getElementById("fanFormError"),
    fanSubmitBtn: document.getElementById("fanSubmitBtn"),
    fanSubmitDone: document.getElementById("fanSubmitDone"),
    fanDoneBody: document.getElementById("fanDoneBody"),
    fanSummaryPreview: document.getElementById("fanSummaryPreview"),
    fanMailLink: document.getElementById("fanMailLink"),
    fanLineLink: document.getElementById("fanLineLink"),
    fanIgLink: document.getElementById("fanIgLink"),
    fanRecopyBtn: document.getElementById("fanRecopyBtn"),
    resetFanFormBtn: document.getElementById("resetFanFormBtn"),

    toast: document.getElementById("toast"),
    footerPortfolioLink: document.getElementById("footerPortfolioLink"),
    footerSnsLinks: document.getElementById("footerSnsLinks")
  };

  /* --------------------------------------------------------------------------
     6. スプレッドシート（GAS）から承認済み店舗を読み込み
     -------------------------------------------------------------------------- */
  function getRealStores() {
    const localReal = window.TOKUSHIMA_STORES?.REAL_STORES || [];
    return [...localReal, ...state.remoteStores];
  }

  async function loadApprovedStoresFromApi() {
    const apiUrl = sanitizeUrl(window.TOKUSHIMA_CONFIG?.API_URL);
    if (!apiUrl) return;

    try {
      const res = await fetch(`${apiUrl}?action=stores`, {
        method: "GET",
        headers: { Accept: "application/json" }
      });
      if (!res.ok) return;
      const json = await res.json();
      if (json && Array.isArray(json.stores)) {
        state.remoteStores = json.stores
          .filter((s) => s && typeof s.name === "string" && s.name.trim())
          .map((s) => ({
            id: String(s.id || ""),
            name: String(s.name).slice(0, 40),
            area: AREA_LABELS[s.area] ? s.area : "tokushima_city",
            areaLabel: String(s.areaLabel || AREA_LABELS[s.area] || "徳島県内").slice(0, 24),
            budget: BUDGET_LABELS[s.budget] ? s.budget : "mid",
            budgetLabel: BUDGET_LABELS[s.budget] || "1,000〜2,000円",
            types: Array.isArray(s.types) ? s.types.filter((t) => ARCHETYPES[t]) : [],
            reason: String(s.reason || "").slice(0, 140),
            tags: Array.isArray(s.tags) ? s.tags.slice(0, 3).map((t) => String(t).slice(0, 14)) : [],
            mapUrl: sanitizeUrl(s.mapUrl),
            instagramUrl: normalizeInstagramUrl(s.instagramUrl)
          }));
        syncHeaderStatus();
      }
    } catch {
      // ネットワーク一時エラー時は静かにフォールバック（0軒表示のまま壊れない）
    }
  }

  /* --------------------------------------------------------------------------
     7. 画面切り替え・演出ユーティリティ
     -------------------------------------------------------------------------- */
  function showScene(target) {
    [el.sceneTitle, el.sceneQuestion, el.sceneLoading, el.sceneResult].forEach((node) => {
      const active = node === target;
      node.hidden = !active;
      node.classList.toggle("is-active", active);
    });
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function showToast(msg) {
    el.toast.textContent = msg;
    el.toast.hidden = false;
    clearTimeout(showToast._timer);
    showToast._timer = setTimeout(() => {
      el.toast.hidden = true;
    }, 2600);
  }

  async function copyToClipboard(text, successMsg) {
    try {
      await navigator.clipboard.writeText(text);
      Sound.select();
      showToast(successMsg);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = text;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      Sound.select();
      showToast(successMsg);
    }
  }

  function typeText(node, fullText) {
    clearInterval(state.typingTimer);
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      node.textContent = fullText;
      return;
    }
    node.textContent = "";
    let idx = 0;
    state.typingTimer = setInterval(() => {
      idx += 1;
      node.textContent = fullText.slice(0, idx);
      if (idx % 3 === 0) Sound.blip();
      if (idx >= fullText.length) {
        clearInterval(state.typingTimer);
      }
    }, 24);
  }

  /* --------------------------------------------------------------------------
     8. 質問の描画＆進行
     -------------------------------------------------------------------------- */
  function renderQuestion() {
    const q = QUESTIONS[state.step];
    el.questionPhaseTag.textContent = q.phase;
    el.questionIndex.textContent = String(state.step + 1);
    el.questionTotal.textContent = String(QUESTIONS.length);
    el.progressBarFill.style.width = `${Math.round(((state.step + 1) / QUESTIONS.length) * 100)}%`;
    el.questionSpeaker.textContent = q.speaker;
    el.questionSprite.innerHTML = renderPixelSvg(q.sprite);
    typeText(el.questionText, q.text);

    el.choicesList.innerHTML = "";
    q.choices.forEach((choice) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "choice-btn";
      btn.innerHTML = `
        <span class="choice-arrow" aria-hidden="true">▶</span>
        <span class="choice-content">
          <span class="choice-label">${escapeHtml(choice.label)}</span>
          <span class="choice-sub">${escapeHtml(choice.sub)}</span>
        </span>
      `;
      btn.addEventListener("click", () => handleSelect(choice));
      el.choicesList.appendChild(btn);
    });

    el.backBtn.textContent = state.step === 0 ? "◀ タイトルへ戻る" : "◀ ひとつ戻る";
  }

  function handleSelect(choice) {
    Sound.select();
    state.answers[state.step] = choice;

    if (state.step < QUESTIONS.length - 1) {
      state.step += 1;
      renderQuestion();
    } else {
      runDiagnosis();
    }
  }

  function handleBack() {
    Sound.back();
    clearInterval(state.typingTimer);
    if (state.step === 0) {
      showScene(el.sceneTitle);
      return;
    }
    state.step -= 1;
    renderQuestion();
  }

  /* --------------------------------------------------------------------------
     9. 診断計算＆ローディング演出
     -------------------------------------------------------------------------- */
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

  function runDiagnosis() {
    clearInterval(state.typingTimer);
    el.loadingSprite.innerHTML = renderPixelSvg("map");
    el.loadingText.textContent = "徳島のマップを広げている……";
    showScene(el.sceneLoading);

    const messages = [
      "徳島のマップを広げている……",
      "あなたの性格から相性を鑑定中……"
    ];
    let stepMsg = 0;
    const msgTimer = setInterval(() => {
      stepMsg = (stepMsg + 1) % messages.length;
      el.loadingText.textContent = messages[stepMsg];
    }, 520);

    setTimeout(() => {
      clearInterval(msgTimer);
      state.lastResult = computeResult();
      renderResult();
      Sound.fanfare();
      showScene(el.sceneResult);
    }, 1050);
  }

  /* --------------------------------------------------------------------------
     10. 結果画面＆店舗マッチング描画（XSS完全エスケープ対応）
     -------------------------------------------------------------------------- */
  function getMatchingStores(result) {
    const demoPool = window.TOKUSHIMA_STORES?.DEMO_STORES || [];
    const pool = state.demoMode ? demoPool : getRealStores();
    if (!pool || pool.length === 0) return [];

    const scored = pool.map((store) => {
      let pts = 0;
      if (store.types.includes(result.archetype.id)) pts += 10;
      if (result.area === "any" || store.area === result.area) pts += 4;
      if (result.budget === "any" || store.budget === result.budget) pts += 2;
      return { store, pts };
    });

    scored.sort((a, b) => b.pts - a.pts);

    const filtered = scored.filter((item) => item.pts >= 6).slice(0, 2);
    return (filtered.length > 0 ? filtered : scored.slice(0, 2)).map((x) => x.store);
  }

  function renderResult() {
    const res = state.lastResult;
    if (!res) return;

    const { archetype, area, budget } = res;
    el.resultSprite.innerHTML = renderPixelSvg(archetype.sprite);
    el.resultTypeName.textContent = archetype.name;
    el.resultCatch.textContent = archetype.catch;
    el.resultDesc.textContent = archetype.desc;

    el.resultStats.innerHTML = archetype.stats
      .map(
        (s) => `
          <div class="stat-row">
            <span>${escapeHtml(s.label)}</span>
            <div class="stat-bar"><div class="stat-bar-inner" style="width:${Number(s.val)}%"></div></div>
            <span class="stat-val">${Number(s.val)}</span>
          </div>
        `
      )
      .join("");

    el.conditionChips.innerHTML = `
      <span class="chip">エリア：${escapeHtml(AREA_LABELS[area])}</span>
      <span class="chip">予算：${escapeHtml(BUDGET_LABELS[budget])}</span>
    `;

    renderStoresList(res);
  }

  function renderStoresList(res) {
    const stores = getMatchingStores(res);
    const realCount = getRealStores().length;

    el.resultDemoFlag.hidden = !state.demoMode;

    if (stores.length === 0) {
      el.storesSectionTitle.textContent = `未発見の酒場（登録 ${realCount}軒）`;
      el.storesContainer.innerHTML = `
        <div class="empty-quest-card">
          <div class="pixel-stage pixel-stage-md">${renderPixelSvg("chest")}</div>
          <p class="empty-title">この条件に合うお店、いま ${realCount}軒 です！</p>
          <p class="empty-body">
            これから徳島県内の飲食店さんと一緒にマップを埋めていきます。<br />
            「${escapeHtml(res.archetype.name)}」に合いそうな飲食店さん、下のフォームから無料で登録できます！
          </p>
          <div class="empty-actions">
            <button type="button" class="rpg-btn rpg-btn-primary" id="openOwnerFromEmptyBtn">
              <span class="cursor-tri" aria-hidden="true">▶</span>
              飲食店の方：無料で登録する
            </button>
            <button type="button" class="rpg-btn rpg-btn-sub" id="openFanFromEmptyBtn">
              推し店を社長(仮)に教える
            </button>
          </div>
        </div>
      `;

      document.getElementById("openOwnerFromEmptyBtn").addEventListener("click", () => openModal("owner"));
      document.getElementById("openFanFromEmptyBtn").addEventListener("click", () => openModal("fan"));
      return;
    }

    el.storesSectionTitle.textContent = state.demoMode
      ? "お店が入るとこう見えます"
      : `あなたに合う徳島のお店（登録 ${realCount}軒）`;

    el.storesContainer.innerHTML = stores
      .map((s) => {
        const tagsHtml = (s.tags || [])
          .map((t) => `<span class="store-tag">#${escapeHtml(t)}</span>`)
          .join("");
        const safeMap = sanitizeUrl(s.mapUrl);
        const safeIg = normalizeInstagramUrl(s.instagramUrl);

        const linksHtml = s.isDemo
          ? `<p class="store-note-demo">※これは動画・確認用の架空のお店です。実際のお店が増えるとここに地図とインスタボタンが入ります。</p>`
          : `
            <div class="store-links">
              ${safeMap ? `<a class="store-link-btn is-primary" href="${escapeHtml(safeMap)}" target="_blank" rel="noopener noreferrer">Googleマップ</a>` : ""}
              ${safeIg ? `<a class="store-link-btn" href="${escapeHtml(safeIg)}" target="_blank" rel="noopener noreferrer">Instagram</a>` : ""}
            </div>
          `;

        return `
          <article class="store-card">
            <div class="store-card-top">
              <h4 class="store-name">${escapeHtml(s.name)}</h4>
              <span class="store-area">${escapeHtml(s.areaLabel)}</span>
            </div>
            <p class="store-reason">${escapeHtml(s.reason)}</p>
            <div class="store-meta">
              <span class="store-tag">予算 ${escapeHtml(s.budgetLabel)}</span>
              ${tagsHtml}
            </div>
            ${linksHtml}
          </article>
        `;
      })
      .join("");
  }

  /* --------------------------------------------------------------------------
     11. ギルド登録フォーム（セルフ登録＆推し店リクエスト）
     -------------------------------------------------------------------------- */
  function showFormError(node, msg) {
    node.textContent = msg;
    node.hidden = false;
  }

  function clearFormError(node) {
    node.textContent = "";
    node.hidden = true;
  }

  function buildOwnerSummaryText(payload) {
    const typeNames = (payload.types || [])
      .map((t) => ARCHETYPES[t]?.name || t)
      .join(" / ");
    return [
      "【徳島めしクエスト｜お店登録申請】",
      `・店名：${payload.name}`,
      `・エリア：${AREA_LABELS[payload.area] || payload.area}（${payload.areaLabel}）`,
      `・予算：${BUDGET_LABELS[payload.budget] || payload.budget}`,
      `・雰囲気：${typeNames}`,
      `・ひとこと紹介：${payload.reason}`,
      `・特徴タグ：${(payload.tags || []).join(" / ") || "なし"}`,
      `・Instagram：${payload.instagramUrl || "未記入"}`,
      `・Googleマップ：${payload.mapUrl || "未記入"}`,
      `・連絡先（非公開）：${payload.contact || "未記入"}`
    ].join("\n");
  }

  function buildFanSummaryText(payload) {
    return [
      "【徳島めしクエスト｜推し店リクエスト】",
      `・おすすめのお店：${payload.storeName}`,
      `・だいたいの場所：${payload.area}`,
      `・推しポイント：${payload.note}`,
      `・診断タイプ：${payload.diagnosedType || "未診断"}`
    ].join("\n");
  }

  function buildMailtoHref(subject, body) {
    const email = String(window.TOKUSHIMA_CONFIG?.LINKS?.email || "awai.web.tokushima@gmail.com").trim();
    return `mailto:${encodeURIComponent(email)}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }

  async function postToGas(payload) {
    const apiUrl = sanitizeUrl(window.TOKUSHIMA_CONFIG?.API_URL);
    if (!apiUrl) {
      return { ok: true, channelMode: true };
    }

    const res = await fetch(apiUrl, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload)
    });

    if (!res.ok) {
      throw new Error("送信に失敗しました。時間をおいてもう一度お試しください。");
    }
    const json = await res.json();
    if (!json.ok) {
      throw new Error(json.error || "入力内容を確認してください。");
    }
    return json;
  }

  async function handleOwnerSubmit(e) {
    e.preventDefault();
    clearFormError(el.ownerFormError);

    // ボット対策1：ハニーポット
    const hp = el.ownerForm.elements.website_hp.value.trim();
    if (hp) {
      el.ownerForm.hidden = true;
      el.ownerSubmitDone.hidden = false;
      return;
    }

    // ボット対策2：フォーム表示から2秒未満の機械送信をブロック
    if (Date.now() - state.modalOpenedAt < 2000) {
      showFormError(el.ownerFormError, "入力が少し速すぎました。内容を確認してもう一度押してください。");
      return;
    }

    const name = el.ownerForm.elements.name.value.trim();
    const area = el.ownerForm.elements.area.value;
    const budget = el.ownerForm.elements.budget.value;
    const areaDetail = el.ownerForm.elements.areaLabel.value.trim();
    const reason = el.ownerForm.elements.reason.value.trim();
    const tagsRaw = el.ownerForm.elements.tags.value.trim();
    const instagramRaw = el.ownerForm.elements.instagramUrl.value.trim();
    const mapRaw = el.ownerForm.elements.mapUrl.value.trim();
    const contact = el.ownerForm.elements.contact.value.trim();

    const checkedTypes = Array.from(
      el.ownerTypeChecks.querySelectorAll('input[type="checkbox"]:checked')
    ).map((input) => input.value);

    if (!name) {
      showFormError(el.ownerFormError, "お店の名前を入力してください。");
      return;
    }
    if (checkedTypes.length === 0) {
      showFormError(el.ownerFormError, "お店の雰囲気を1つ以上えらんでください（最大2つ）。");
      return;
    }
    if (!reason || reason.length < 8) {
      showFormError(el.ownerFormError, "ひとこと紹介を8文字以上で入力してください。");
      return;
    }

    const instagramUrl = normalizeInstagramUrl(instagramRaw);
    if (instagramRaw && !instagramUrl) {
      showFormError(el.ownerFormError, "Instagramは「@アカウント名」または https:// から始まるURLで入力してください。");
      return;
    }

    const mapUrl = sanitizeUrl(mapRaw);
    if (mapRaw && !mapUrl) {
      showFormError(el.ownerFormError, "Googleマップは https:// から始まるURLで入力してください。");
      return;
    }

    const tags = tagsRaw
      ? tagsRaw.split(/[\s,、#＃]+/).filter(Boolean).slice(0, 3).map((t) => t.slice(0, 14))
      : [];

    const payload = {
      kind: "store_apply",
      website_hp: "",
      elapsedMs: Date.now() - state.modalOpenedAt,
      name,
      area,
      areaLabel: areaDetail || AREA_LABELS[area],
      budget,
      types: checkedTypes.slice(0, 2),
      reason,
      tags,
      instagramUrl,
      mapUrl,
      contact
    };

    el.ownerSubmitBtn.disabled = true;
    el.ownerSubmitBtn.textContent = "ギルドへ送信中……";

    try {
      const result = await postToGas(payload);
      const summary = buildOwnerSummaryText(payload);
      state.lastOwnerSummary = summary;
      el.ownerSummaryPreview.textContent = summary;
      el.ownerMailLink.href = buildMailtoHref(`【徳島めしクエスト】お店登録申請：${name}`, summary);

      Sound.fanfare();
      el.ownerForm.hidden = true;
      el.ownerSubmitDone.hidden = false;

      if (result.channelMode) {
        copyToClipboard(summary, "申請内容をコピーしました！下のボタンから送れます");
        el.ownerDoneBody.textContent =
          "申請内容をコピー済みです！メール（本文入力済み）・公式LINE・Instagramのどれかからそのまま送ってください。確認後にマップへ反映します。";
      } else {
        el.ownerDoneBody.textContent =
          `「${name}」の登録申請を受け付けました！内容を確認しだいマップへ反映されます。ありがとうございます！`;
      }
    } catch (err) {
      showFormError(el.ownerFormError, err.message || "送信に失敗しました。");
    } finally {
      el.ownerSubmitBtn.disabled = false;
      el.ownerSubmitBtn.innerHTML = '<span class="cursor-tri" aria-hidden="true">▶</span>登録申請データをつくる';
    }
  }

  async function handleFanSubmit(e) {
    e.preventDefault();
    clearFormError(el.fanFormError);

    const hp = el.fanForm.elements.website_hp.value.trim();
    if (hp) {
      el.fanForm.hidden = true;
      el.fanSubmitDone.hidden = false;
      return;
    }
    if (Date.now() - state.modalOpenedAt < 1500) {
      showFormError(el.fanFormError, "内容を確認して、もう一度送信ボタンを押してください。");
      return;
    }

    const storeName = el.fanForm.elements.storeName.value.trim();
    const area = el.fanForm.elements.area.value.trim();
    const note = el.fanForm.elements.note.value.trim();

    if (!storeName) {
      showFormError(el.fanFormError, "おすすめのお店名を入力してください。");
      return;
    }
    if (!note) {
      showFormError(el.fanFormError, "推しポイントをひとこと入力してください。");
      return;
    }

    const payload = {
      kind: "fan_request",
      website_hp: "",
      elapsedMs: Date.now() - state.modalOpenedAt,
      storeName,
      area: area || "未記入",
      note,
      diagnosedType: state.lastResult ? state.lastResult.archetype.name : "未診断"
    };

    el.fanSubmitBtn.disabled = true;
    el.fanSubmitBtn.textContent = "送信中……";

    try {
      const result = await postToGas(payload);
      const summary = buildFanSummaryText(payload);
      state.lastFanSummary = summary;
      el.fanSummaryPreview.textContent = summary;
      el.fanMailLink.href = buildMailtoHref(`【徳島めしクエスト】推し店リクエスト：${storeName}`, summary);

      Sound.fanfare();
      el.fanForm.hidden = true;
      el.fanSubmitDone.hidden = false;

      if (result.channelMode) {
        copyToClipboard(summary, "リクエスト内容をコピーしました！");
        el.fanDoneBody.textContent =
          "リクエスト内容をコピー済みです！メール・公式LINE・Instagramのどれかからそのまま送ってください。お声がけ候補に入れます！";
      } else {
        el.fanDoneBody.textContent =
          `「${storeName}」を教えてくれてありがとうございます！社長(仮)のお声がけリストに入れました。`;
      }
    } catch (err) {
      showFormError(el.fanFormError, err.message || "送信に失敗しました。");
    } finally {
      el.fanSubmitBtn.disabled = false;
      el.fanSubmitBtn.innerHTML = '<span class="cursor-tri" aria-hidden="true">▶</span>リクエスト文をつくる';
    }
  }

  function switchModalTab(mode) {
    const isOwner = mode === "owner";
    el.tabOwnerBtn.classList.toggle("is-active", isOwner);
    el.tabOwnerBtn.setAttribute("aria-selected", String(isOwner));
    el.tabFanBtn.classList.toggle("is-active", !isOwner);
    el.tabFanBtn.setAttribute("aria-selected", String(!isOwner));
    el.panelOwner.hidden = !isOwner;
    el.panelFan.hidden = isOwner;
  }

  function openModal(mode = "owner") {
    Sound.select();
    state.modalOpenedAt = Date.now();
    clearFormError(el.ownerFormError);
    clearFormError(el.fanFormError);

    // 直前の診断結果があればエリア・雰囲気を自動で初期選択しておく（入力の手間をさらに減らす）
    if (state.lastResult) {
      if (state.lastResult.area !== "any") {
        el.ownerForm.elements.area.value = state.lastResult.area;
      }
      if (state.lastResult.budget !== "any") {
        el.ownerForm.elements.budget.value = state.lastResult.budget;
      }
      const boxes = el.ownerTypeChecks.querySelectorAll('input[type="checkbox"]');
      const hasAnyChecked = Array.from(boxes).some((b) => b.checked);
      if (!hasAnyChecked) {
        boxes.forEach((b) => {
          b.checked = b.value === state.lastResult.archetype.id;
        });
      }
    }

    switchModalTab(mode);
    el.joinModal.hidden = false;
  }

  function closeModal() {
    Sound.back();
    el.joinModal.hidden = true;
  }

  /* --------------------------------------------------------------------------
     12. ステータス・デモモード切替・初期化
     -------------------------------------------------------------------------- */
  function syncHeaderStatus() {
    const realCount = getRealStores().length;
    el.storeCountNum.textContent = String(realCount);

    el.demoToggleBtn.setAttribute("aria-pressed", String(state.demoMode));
    el.demoToggleBtn.textContent = state.demoMode ? "見本データ: ON" : "見本データ: OFF";

    if (state.demoMode) {
      el.titleZeroNotice.innerHTML =
        "※いま <strong>動作見本モード（架空の店）</strong> がONです。本番は0軒からスタートします！";
    } else if (realCount === 0) {
      el.titleZeroNotice.innerHTML =
        "※いま登録店舗は <strong>0軒</strong> からスタート中！協力してくれる徳島の飲食店さんを探しています。";
    } else {
      el.titleZeroNotice.innerHTML =
        `※現在、徳島のお店 <strong>${realCount}軒</strong> が登録されています！`;
    }

    if (!el.sceneResult.hidden && state.lastResult) {
      renderStoresList(state.lastResult);
    }
  }

  function syncFooterLinks() {
    const links = window.TOKUSHIMA_CONFIG?.LINKS || {};
    const portfolioUrl = sanitizeUrl(links.portfolio);
    if (portfolioUrl && el.footerPortfolioLink) {
      el.footerPortfolioLink.href = portfolioUrl;
    }

    const snsItems = [
      { label: "LINE", url: sanitizeUrl(links.line) },
      { label: "Instagram", url: normalizeInstagramUrl(links.instagram) },
      { label: "X", url: sanitizeUrl(links.x) },
      { label: "TikTok", url: sanitizeUrl(links.tiktok) }
    ].filter((item) => item.url);

    const lineUrl = sanitizeUrl(links.line);
    const igUrl = normalizeInstagramUrl(links.instagram);
    if (lineUrl) {
      if (el.ownerLineLink) el.ownerLineLink.href = lineUrl;
      if (el.fanLineLink) el.fanLineLink.href = lineUrl;
    }
    if (igUrl) {
      if (el.ownerIgLink) el.ownerIgLink.href = igUrl;
      if (el.fanIgLink) el.fanIgLink.href = igUrl;
    }

    if (snsItems.length > 0 && el.footerSnsLinks) {
      el.footerSnsLinks.innerHTML = snsItems
        .map(
          (item) =>
            `<a href="${escapeHtml(item.url)}" target="_blank" rel="noopener noreferrer">${escapeHtml(item.label)}</a>`
        )
        .join("");
      el.footerSnsLinks.hidden = false;
    }
  }

  function init() {
    el.titleSprite.innerHTML = renderPixelSvg("hero");
    syncHeaderStatus();
    syncFooterLinks();
    loadApprovedStoresFromApi();

    el.startBtn.addEventListener("click", () => {
      Sound.start();
      state.step = 0;
      state.answers = [];
      renderQuestion();
      showScene(el.sceneQuestion);
    });

    el.openJoinFromTitleBtn.addEventListener("click", () => openModal("owner"));
    el.backBtn.addEventListener("click", handleBack);

    el.retryBtn.addEventListener("click", () => {
      Sound.start();
      state.step = 0;
      state.answers = [];
      renderQuestion();
      showScene(el.sceneQuestion);
    });

    el.copyShareBtn.addEventListener("click", () => {
      if (!state.lastResult) return;
      const t = state.lastResult.archetype;
      const count = getRealStores().length;
      const shareText = `【徳島めしクエスト】性格診断の結果、私は「${t.name}」でした！（${t.catch}）\nいま登録店${count}軒から徳島の飲食店を集めてるらしい！ #徳島めしクエスト`;
      copyToClipboard(shareText, "診断結果をコピーしました！");
    });

    el.demoToggleBtn.addEventListener("click", () => {
      state.demoMode = !state.demoMode;
      Sound.select();
      syncHeaderStatus();
      showToast(state.demoMode ? "見本データ（架空店）をONにしました" : "本番モードに戻しました");
    });

    el.soundToggleBtn.addEventListener("click", () => {
      const on = Sound.toggle();
      el.soundToggleBtn.setAttribute("aria-pressed", String(on));
      el.soundToggleBtn.textContent = on ? "音: ON" : "音: OFF";
    });

    el.closeModalBtn.addEventListener("click", closeModal);
    el.joinModal.addEventListener("click", (e) => {
      if (e.target === el.joinModal) closeModal();
    });
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && !el.joinModal.hidden) closeModal();
    });

    el.tabOwnerBtn.addEventListener("click", () => {
      Sound.select();
      switchModalTab("owner");
    });
    el.tabFanBtn.addEventListener("click", () => {
      Sound.select();
      switchModalTab("fan");
    });

    // 雰囲気チェックは最大2つまで
    el.ownerTypeChecks.addEventListener("change", (e) => {
      const checked = el.ownerTypeChecks.querySelectorAll('input[type="checkbox"]:checked');
      if (checked.length > 2) {
        e.target.checked = false;
        showToast("お店の雰囲気は2つまで選べます");
      }
    });

    el.ownerReason.addEventListener("input", () => {
      el.ownerReasonCount.textContent = String(el.ownerReason.value.length);
    });

    el.ownerForm.addEventListener("submit", handleOwnerSubmit);
    el.fanForm.addEventListener("submit", handleFanSubmit);

    el.ownerRecopyBtn.addEventListener("click", () => {
      if (state.lastOwnerSummary) {
        copyToClipboard(state.lastOwnerSummary, "申請文をコピーしました！");
      }
    });

    el.fanRecopyBtn.addEventListener("click", () => {
      if (state.lastFanSummary) {
        copyToClipboard(state.lastFanSummary, "リクエスト文をコピーしました！");
      }
    });

    el.resetOwnerFormBtn.addEventListener("click", () => {
      el.ownerForm.hidden = false;
      el.ownerSubmitDone.hidden = true;
      state.modalOpenedAt = Date.now();
    });

    el.resetFanFormBtn.addEventListener("click", () => {
      el.fanForm.hidden = false;
      el.fanSubmitDone.hidden = true;
      state.modalOpenedAt = Date.now();
    });
  }

  init();
})();
