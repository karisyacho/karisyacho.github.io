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
  for (const button of buttons) button.addEventListener("click", () => filterWorks(button));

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

/* 作品カードの動き（2026-11-29 本人が案Aを選択）
   入場・撓み・名前の送りの3つ。値は assets/site.css 側の変数で持っている。 */
const workCards = [...document.querySelectorAll(".work-card")];
if (workCards.length) {
  window.__awaiEntry = true;
  const STEP = 150;

  function reveal(cards) {
    cards.forEach((card, i) => {
      card.style.setProperty("--delay", i * STEP + "ms");
      card.classList.add("seen");
    });
  }

  if ("IntersectionObserver" in window) {
    const waiting = new Set();
    let pending = 0;
    const seeing = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        seeing.unobserve(entry.target);
        waiting.add(entry.target);
      }
      if (!waiting.size || pending) return;
      pending = requestAnimationFrame(() => {
        pending = 0;
        const batch = [...waiting].sort(
          (a, b) => a.getBoundingClientRect().top - b.getBoundingClientRect().top,
        );
        waiting.clear();
        reveal(batch);
      });
    }, { rootMargin: "0px 0px -12% 0px", threshold: 0.01 });
    for (const card of workCards) seeing.observe(card);
  } else {
    reveal(workCards);
  }

  /* スクロールしている間だけ撓み、手を止めると水平へ戻る */
  let lastY = window.pageYOffset;
  let lastT = Date.now();
  let frame = 0;
  let settle = 0;
  function bend(skew, trail) {
    for (const card of workCards) {
      card.style.setProperty("--sk", skew + "deg");
      card.style.setProperty("--trail", trail + "px");
    }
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
      bend(
        Math.max(-1.4, Math.min(1.4, -speed * 0.5)).toFixed(2),
        Math.max(-13, Math.min(13, speed * 5)).toFixed(1),
      );
      clearTimeout(settle);
      settle = setTimeout(() => bend("0", "0"), 90);
    });
  }, { passive: true });

  /* 写真の流れる速さと始まりを1枚ずつずらし、全部が同じ呼吸にならないようにする */
  workCards.forEach((card, i) => {
    const photo = card.querySelector(".work-media img");
    if (!photo) return;
    photo.style.setProperty("--drift", 19 + ((i * 7) % 9) + "s");
    photo.style.setProperty("--drift-delay", -((i * 3.4) % 11).toFixed(1) + "s");
  });

  /* 名前を一字ずつに分ける。読み上げには元の一続きの名前を渡す */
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
}
