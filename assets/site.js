const mobileMenu = document.querySelector(".mobile-menu");
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && mobileMenu.open) {
    mobileMenu.open = false;
    mobileMenu.querySelector("summary").focus();
  }
});
document.addEventListener("click", (event) => {
  if (mobileMenu.open && !mobileMenu.contains(event.target)) mobileMenu.open = false;
});

const filters = document.querySelector(".filters");
if (filters) {
  const buttons = [...filters.querySelectorAll("button")];
  const cards = [...document.querySelectorAll(".work-tile")];
  const status = document.querySelector("[data-filter-status]");
  const dialog = document.querySelector("#project-dialog");
  const projectContent = dialog.querySelector("[data-project-content]");
  let opener;

  filters.hidden = false;
  function filterWorks(button) {
    const category = button.dataset.filter;
    for (const filter of buttons) filter.setAttribute("aria-pressed", String(filter === button));
    for (const card of cards) {
      card.hidden = category !== "all" && !card.dataset.category.split(" ").includes(category);
    }
    status.textContent = `${cards.filter((card) => !card.hidden).length}件の制作実績を表示しています。`;
  }
  for (const button of buttons) {
    button.addEventListener("click", () => {
      filterWorks(button);
      /* 絞り込んだ後も、残ったカードは同じ入場で上がってくる */
      window.__awaiReveal?.(cards.filter((card) => !card.hidden));
    });
  }

  function showProject(card) {
    if (!card) return;
    if (card.hidden) filterWorks(buttons[0]);
    opener = card.querySelector("[data-project-link]");
    projectContent.replaceChildren(card.querySelector("template").content.cloneNode(true));
    if (!dialog.open) dialog.showModal();
  }

  if (typeof dialog.showModal === "function") {
    for (const card of cards) {
      card.querySelector("[data-project-link]").addEventListener("click", (event) => {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        showProject(card);
      });
    }
    dialog.addEventListener("close", () => opener?.focus());
    dialog.addEventListener("click", (event) => {
      if (event.target !== dialog) return;
      const bounds = dialog.getBoundingClientRect();
      if (event.clientX < bounds.left || event.clientX > bounds.right ||
          event.clientY < bounds.top || event.clientY > bounds.bottom) dialog.close();
    });
    function openLinkedProject() {
      showProject(cards.find((card) => "#" + card.id === location.hash));
    }
    window.addEventListener("hashchange", openLinkedProject);
    openLinkedProject();
  }
}

const messageForm = document.querySelector("[data-message-form]");
if (messageForm) {
  const result = document.querySelector("[data-message-result]");
  const message = result.querySelector("[data-message-text]");
  const status = result.querySelector("[data-copy-status]");
  const nameField = messageForm.elements.namedItem("name");
  const messageField = messageForm.elements.namedItem("message");

  messageForm.hidden = false;
  for (const field of [nameField, messageField]) {
    field.addEventListener("input", () => field.setCustomValidity(""));
  }
  messageForm.addEventListener("submit", (event) => {
    event.preventDefault();
    for (const field of [nameField, messageField]) {
      if (!field.value.trim()) {
        field.setCustomValidity("空白以外の文字を入力してください。");
        field.reportValidity();
        return;
      }
    }
    const email = messageForm.elements.namedItem("email").value.trim();
    message.value = [
      "AWAI.への制作のご相談",
      "お名前・屋号　" + nameField.value.trim(),
      ...(email ? ["メール　" + email] : []),
      "",
      messageField.value.trim(),
    ].join("\n");
    result.hidden = false;
    status.textContent = "";
    message.focus();
  });

  result.querySelector("[data-copy-message]").addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(message.value);
      status.textContent = "相談文をコピーしました。DMに貼り付けてください。";
    } catch {
      message.focus();
      message.select();
      status.textContent = "相談文を選択しました。コピーしてDMに貼り付けてください。";
    }
  });
}

/* ===== サイト全体の演出（2026-11-29）=====
   約束：ページは一枚の面。引いている間は撓んで遅れ、手を止めると静かに収まる。絵は止まらない。
   入場の値は本人が選んだ案A（110px・1150ms・最後に力が抜ける・隣とは150msずれ）。
   手本は lusion.co/projects。CSSの値は assets/site.css の同名の節にある。 */
{
  const root = document.documentElement;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  window.__awaiEntry = true;

  /* 上がってくる塊。章の見出し、文章、パネル、カード。入れ子は外側だけを使う。 */
  const RISE = [
    ".hero-copy", ".hero-inner .round-cta",
    ".section-heading > *", ".work-card",
    ".support-grid > div > h2", ".support-intro", ".reason-grid > div", ".support-contact",
    ".flow-strip .container > *",
    ".editorial-heading > *", ".editorial-intro", ".filters",
    ".archive-note", ".invitation",
    ".bio-grid > *", ".principles > h2", ".principle-grid > *", ".service-row",
    ".steps > *", ".flow-photos > *", ".flow-sidebar > *", ".price-panel", ".flow-contact",
    ".contact-channels > *", ".checklist-heading", ".checklist-grid > *", ".message-section", ".faq > *",
  ].join(",");
  /* 写真のある面は撓む。カードは中の <a> が撓むので、外側では撓ませない。 */
  const BEND = ".bio-figure, .flow-photos > *";

  const blocks = [...document.querySelectorAll(RISE)].filter(
    (el) => !el.parentElement?.closest(RISE) && !el.closest(".project-dialog"),
  );
  for (const el of blocks) {
    el.dataset.rise = "";
    if (el.closest(".work-card")) continue;
    if (el.matches(BEND) || el.querySelector("img")) el.dataset.bend = "";
  }

  const STEP = 150;
  const MAX_STEP = 4;
  const DUR = 1150;
  const unseen = new Set(blocks);
  let seeing = null;

  /* 幕が上がるまで入場を待たせる。幕の裏で上がってしまっては見えない。 */
  let gateOpen = false;
  const held = [];

  function reveal(list) {
    if (!gateOpen) {
      for (const el of list) if (!held.includes(el)) held.push(el);
      return;
    }
    rise(list);
  }

  function rise(cards) {
    cards.forEach((card, i) => {
      unseen.delete(card);
      seeing?.unobserve(card);
      const delay = Math.min(i, MAX_STEP) * STEP;
      card.style.setProperty("--delay", delay + "ms");
      card.classList.add("seen");
      /* 上がりきってから、スクロールの引きずりを受け取る側に回す */
      clearTimeout(card.__settle);
      card.__settle = setTimeout(() => {
        card.classList.add("settled");
        card.style.removeProperty("--delay");
      }, delay + DUR + 40);
    });
  }
  window.__awaiReveal = (list) => {
    /* 遷移を一度切って下の位置へ戻す。切らずに外すと、戻る動きと上がる動きが打ち消し合って動かない */
    for (const el of list) {
      clearTimeout(el.__settle);
      el.style.transition = "none";
      el.classList.remove("seen", "settled");
      unseen.add(el);
    }
    void document.body.offsetHeight;
    for (const el of list) el.style.transition = "";
    requestAnimationFrame(() => reveal(list));
  };

  const byTop = (a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top;

  /* 見張りの取りこぼしを拾う。入場前の塊は110px下に置かれているので、
     overflow を切っている親（最初の画面など）の外へはみ出して交差が起きないことがある。 */
  function sweep() {
    if (!unseen.size) return;
    const limit = window.innerHeight * 0.88;
    const due = [...unseen].filter((el) => el.getBoundingClientRect().top < limit);
    if (due.length) reveal(due.sort(byTop));
  }

  if ("IntersectionObserver" in window && blocks.length) {
    const waiting = new Set();
    let pending = 0;
    seeing = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        seeing.unobserve(entry.target);
        waiting.add(entry.target);
      }
      if (!waiting.size || pending) return;
      pending = requestAnimationFrame(() => {
        pending = 0;
        const batch = [...waiting].sort(byTop);
        waiting.clear();
        reveal(batch);
      });
    }, { rootMargin: "0px 0px -12% 0px", threshold: 0.01 });
    for (const block of blocks) seeing.observe(block);
  } else {
    reveal(blocks);
  }

  /* 幅が狭いときに消える物（画面に場所を持たない物）は、待たずに出した扱いにする */
  for (const el of blocks) {
    if (!el.getClientRects().length) {
      unseen.delete(el);
      el.classList.add("seen", "settled");
    }
  }
  sweep();

  /* 幕を上げる。書体がそろうのを待つが、遅い回線で待ち続けないよう900msで打ち切る。
     <head> の1行が1.6秒後に必ず `lifted` を付けるので、ここが走らなくても幕は上がる。 */
  const fonts = document.fonts ? document.fonts.ready : Promise.resolve();
  Promise.race([fonts, new Promise((r) => setTimeout(r, 900))])
    .then(() => new Promise((r) => requestAnimationFrame(() => {
      root.classList.add("lifted");
      r();
    })))
    .then(() => new Promise((r) => setTimeout(r, 160)))
    .then(() => {
      gateOpen = true;
      if (held.length) rise(held.splice(0).sort(byTop));
      sweep();
    });

  /* キーボードで先の要素へ飛んだときは、待たずに出す */
  document.addEventListener("focusin", (event) => {
    const hidden = event.target.closest?.("[data-rise]:not(.seen)");
    if (hidden) reveal([hidden]);
  });

  /* スクロールしている間だけ撓み、手を止めると水平へ戻る。
     値はページに1組だけ書き、各要素はそれを継いで自分の効き方（--tk / --bk）で受ける。 */
  let lastY = window.pageYOffset;
  let lastT = Date.now();
  let frame = 0;
  let settle = 0;
  function pull(skew, trail) {
    root.style.setProperty("--sk", skew + "deg");
    root.style.setProperty("--trail", trail + "px");
  }
  addEventListener("scroll", () => {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      const now = Date.now();
      const y = window.pageYOffset;
      const speed = (y - lastY) / Math.max(16, now - lastT);
      lastY = y;
      lastT = now;
      sweep();
      /* 手本の実測に合わせた。lusion は幅634pxのカードで左右34px（約3度）傾き、最大13px遅れる */
      pull(
        Math.max(-3, Math.min(3, -speed * 1.1)).toFixed(2),
        Math.max(-16, Math.min(16, speed * 6)).toFixed(1),
      );
      clearTimeout(settle);
      settle = setTimeout(() => pull("0", "0"), 90);
    });
  }, { passive: true });
  addEventListener("resize", sweep, { passive: true });

  /* 写真の流れる速さと始まりを1枚ずつずらし、画面の中で拍がそろわないようにする */
  const photos = [...document.querySelectorAll(".work-media img, .bio-figure img, .flow-photos img")];
  photos.forEach((photo, i) => {
    photo.style.setProperty("--drift", 11 + ((i * 7) % 9) + "s");
    photo.style.setProperty("--drift-delay", -((i * 3.4) % 11).toFixed(1) + "s");
  });

  /* 作品の名前を一字ずつに分ける。読み上げには元の一続きの名前を渡す */
  for (const heading of document.querySelectorAll(".work-copy h3")) {
    const label = heading.textContent.replace(/\s+/g, " ").trim();
    let order = 0;
    (function split(parent) {
      for (const node of [...parent.childNodes]) {
        if (node.nodeType === Node.TEXT_NODE) {
          const pieces = document.createDocumentFragment();
          for (const letter of node.textContent) {
            const span = document.createElement("span");
            span.className = "ch";
            span.style.setProperty("--i", order++);
            span.textContent = letter;
            pieces.append(span);
          }
          parent.replaceChild(pieces, node);
        } else if (node.nodeType === Node.ELEMENT_NODE) {
          split(node);
        }
      }
    })(heading);
    heading.setAttribute("aria-label", label);
  }

  /* 幕。ページを移るときは下ろしてから次へ渡し、次のページで同じ幕が上がる。
     動きを減らす設定のときは何もしない（CSS側で幕そのものを出さない）。 */
  if (!still.matches) {
    let leaving = 0;
    addEventListener("click", (event) => {
      if (event.defaultPrevented || event.button !== 0) return;
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = event.target.closest?.("a[href]");
      if (!link || link.target === "_blank" || link.hasAttribute("download")) return;
      const next = new URL(link.href, location.href);
      if (next.origin !== location.origin) return;
      if (next.pathname === location.pathname && next.search === location.search) return;
      event.preventDefault();
      root.classList.add("leaving");
      clearTimeout(leaving);
      /* 次のページが来ないときに幕の下で止まらないよう、2.5秒で戻す */
      leaving = setTimeout(() => root.classList.remove("leaving"), 2500);
      setTimeout(() => { location.href = link.href; }, 240);
    });
    addEventListener("pageshow", (event) => {
      if (event.persisted) root.classList.remove("leaving");
    });
  }
}
