/**
 * 徳島めしクエスト - 設定＆店舗データ
 *
 * 【Googleスプレッドシート連携のやり方】
 * SETUP_GAS.md の手順で発行した Google Apps Script のウェブアプリURLを
 * 下の API_URL に貼り付けるだけで、
 * ・店主さんからの自動登録申請（審査待ちとしてシートへ保存）
 * ・シートで「公開OK」にチェックを入れたお店の自動表示
 * が有効になります！
 */

window.TOKUSHIMA_CONFIG = {
  // ★ フォーム送信先（FormSubmit.co：Google Apps Script不要で申請メールが届く）
  // 初回の有効化メールに記載されるランダム英数字URLへ差し替えるとメールアドレスも非公開にできます
  FORM_ENDPOINT: "https://formsubmit.co/ajax/awai.web.tokushima@gmail.com",

  // ★ もし将来 Google Apps Script へ切り替える場合用の予備欄（通常は空でOK）
  API_URL: "",

  // ★ 制作元・SNSリンク（URLが入っているものだけフッターに表示されます）
  LINKS: {
    portfolio: "https://karisyacho.github.io/",
    instagram: "https://www.instagram.com/shacho_kari/",
    x: "",
    tiktok: ""
  }
};

window.TOKUSHIMA_STORES = {
  // ★ 手動で載せたい実在店舗がある場合はここにも足せます（いまは 0軒 スタート！）
  REAL_STORES: [],

  // ★ 動画撮影・動作見本用の「架空のお店」データ（画面上部の「見本データ: ON」時のみ表示）
  // ※実在しない動作見本です。土地の背景をもとにした架空の設定にしています。
  DEMO_STORES: [
    {
      id: "demo-1",
      name: "新町川 喫茶 紺屋（架空）",
      area: "tokushima_city",
      areaLabel: "徳島市・新町川ぞい",
      budget: "low",
      budgetLabel: "〜1,000円",
      types: ["quiet", "sweet"],
      reason: "川面の光が入るカウンター6席の喫茶店。深煎り珈琲と硬めプリンで、誰にも邪魔されず自分の時間を過ごせます。",
      tags: ["カウンター中心", "ひとり歓迎", "硬めプリン"],
      isDemo: true
    },
    {
      id: "demo-2",
      name: "佐古 大衆食堂 満腹亭（架空）",
      area: "tokushima_city",
      areaLabel: "徳島市・佐古",
      budget: "low",
      budgetLabel: "〜1,000円",
      types: ["hearty"],
      reason: "山盛りの阿波尾鶏チキン南蛮定食が看板。腹ペコで飛び込んでも、食べ終わるころにはHP全回復します。",
      tags: ["ボリューム満点", "ごはんおかわり", "定食"],
      isDemo: true
    },
    {
      id: "demo-3",
      name: "富田町 深夜の豚骨 眉山軒（架空）",
      area: "tokushima_city",
      areaLabel: "徳島市・富田町",
      budget: "low",
      budgetLabel: "〜1,000円",
      types: ["noodle", "hearty"],
      reason: "甘辛バラ肉と生卵が絡む濃厚スープ。夜ふと麺が恋しくなったとき、湯気ごと胃袋をつかむ一杯です。",
      tags: ["夜23時まで", "濃厚スープ", "カウンターあり"],
      isDemo: true
    },
    {
      id: "demo-4",
      name: "撫養の路地 スパイス食堂 潮風（架空）",
      area: "north",
      areaLabel: "鳴門・撫養",
      budget: "mid",
      budgetLabel: "1,000〜2,000円",
      types: ["craft", "quiet"],
      reason: "鳴門わかめとすだちを隠し味にした日替わりスパイスカレー。扉を開けた人だけが出会える隠れ家です。",
      tags: ["路地裏", "店主こだわり", "日替わり"],
      isDemo: true
    },
    {
      id: "demo-5",
      name: "両国橋 炭火酒場 あわ踊り屋（架空）",
      area: "tokushima_city",
      areaLabel: "徳島市・両国橋",
      budget: "high",
      budgetLabel: "2,000円〜",
      types: ["lively", "hearty"],
      reason: "炭火の香りと笑い声が絶えない大衆酒場。鳴門金時の天ぷらや焼き鳥を囲めば、初対面でもすぐ仲良くなれます。",
      tags: ["グループ歓迎", "炭火焼き", "地元食材"],
      isDemo: true
    },
    {
      id: "demo-6",
      name: "小松島 港の甘味処 かもめ舎（架空）",
      area: "south",
      areaLabel: "小松島・港まわり",
      budget: "low",
      budgetLabel: "〜1,000円",
      types: ["sweet", "quiet"],
      reason: "すだちクリームソーダと焼きたてどら焼きが名物。海を眺めながらぼーっとする午後にぴったりです。",
      tags: ["クリームソーダ", "テイクアウト可", "海が見える"],
      isDemo: true
    },
    {
      id: "demo-7",
      name: "美馬うだつの町 そば処 藍庵（架空）",
      area: "west",
      areaLabel: "美馬・脇町",
      budget: "mid",
      budgetLabel: "1,000〜2,000円",
      types: ["noodle", "craft"],
      reason: "古い町家の奥で打つ香り高い手打ちそば。静かな中庭を見ながらすする一杯は、旅の記憶に残ります。",
      tags: ["古民家", "手打ちそば", "静か"],
      isDemo: true
    },
    {
      id: "demo-8",
      name: "阿南 炉端と地魚 橘丸（架空）",
      area: "south",
      areaLabel: "阿南・橘",
      budget: "high",
      budgetLabel: "2,000円〜",
      types: ["lively", "craft"],
      reason: "その日あがった地魚を目の前の炉端で豪快に焼いてくれる一軒。仲間とごほうび飯を食べたい夜に。",
      tags: ["地魚", "ごほうび飯", "にぎやか"],
      isDemo: true
    }
  ]
};
