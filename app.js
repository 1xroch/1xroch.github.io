"use strict";

const one = (selector, root = document) => root.querySelector(selector);
const all = (selector, root = document) => [...root.querySelectorAll(selector)];
const toggleGroup = (buttons, chosen) =>
  buttons.forEach((button) => {
    button.setAttribute("aria-pressed", button === chosen);
  });

const themeButton = one("#theme-toggle");
function updateTheme() {
  one('meta[name="theme-color"]').content = getComputedStyle(document.documentElement)
    .getPropertyValue("--bg")
    .trim();
  const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
  themeButton.title = `Switch to ${next} mode`;
  themeButton.setAttribute("aria-label", themeButton.title);
}
themeButton.addEventListener("click", () => {
  const root = document.documentElement;
  root.dataset.theme = root.dataset.theme === "dark" ? "light" : "dark";
  updateTheme();
  try {
    localStorage.setItem("rochdev-theme", root.dataset.theme);
  } catch {}
});
updateTheme();

const menu = one(".hamburger");
const nav = one("#navigation");
const discord = one(".discord-button");
const servers = one("#servers");
function expand(button, open) {
  button.setAttribute("aria-expanded", open);
  if (button === menu) nav.classList.toggle("open", open);
  else servers.hidden = !open;
}
for (const button of [menu, discord]) {
  button.addEventListener("click", () => {
    expand(button === menu ? discord : menu, false);
    expand(button, button.getAttribute("aria-expanded") !== "true");
    if (button === menu && nav.classList.contains("open")) one("a", nav).focus();
  });
}
document.addEventListener("keydown", (event) => {
  if (event.key !== "Escape") return;
  for (const button of [menu, discord]) {
    if (button.getAttribute("aria-expanded") === "true") {
      expand(button, false);
      button.focus();
    }
  }
});
document.addEventListener("click", (event) => {
  if (!menu.contains(event.target)) expand(menu, false);
  if (!discord.contains(event.target)) expand(discord, false);
});
document.addEventListener("focusin", (event) => {
  if (!event.target.closest(".dropdown")) expand(discord, false);
  if (!nav.contains(event.target) && !menu.contains(event.target)) expand(menu, false);
});

function initHome() {
  const navLinks = all("a", nav);
  const sections = navLinks.map((a) => one(a.hash));
  const markSection = () => {
    const top = one(".topbar").offsetHeight + 60;
    let current = sections.findLastIndex((section) => section.getBoundingClientRect().top <= top);
    if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 2) {
      // On a tall screen the last two section links can share the same scroll position.
      const videos = sections.findIndex((section) => section.id === "youtube");
      current =
        location.hash === "#youtube" &&
        sections[videos].getBoundingClientRect().top >= one(".topbar").offsetHeight - 1
          ? videos
          : sections.length - 1;
    }
    navLinks.forEach((link, index) => {
      if (index === current) link.setAttribute("aria-current", "location");
      else link.removeAttribute("aria-current");
    });
  };
  window.addEventListener("scroll", markSection, { passive: true });
  window.addEventListener("resize", markSection);
  window.addEventListener("hashchange", markSection);
  markSection();

  const slides = all(".slide");
  const dots = all("[data-slide]");
  let active = 0;
  function showSlide(index) {
    active = (index + slides.length) % slides.length;
    slides.forEach((slide, i) => {
      slide.hidden = i !== active;
    });
    toggleGroup(dots, dots[active]);
  }
  dots.forEach((button, i) => button.addEventListener("click", () => showSlide(i)));
  all("[data-step]").forEach((button) =>
    button.addEventListener("click", () => {
      showSlide(active + Number(button.dataset.step));
    }),
  );
  const hero = one(".hero");
  let startPoint;
  hero.addEventListener(
    "touchstart",
    (e) => {
      startPoint = e.touches[0];
    },
    { passive: true },
  );
  hero.addEventListener(
    "touchend",
    (e) => {
      if (!startPoint) return;
      const dx = startPoint.clientX - e.changedTouches[0].clientX;
      const dy = startPoint.clientY - e.changedTouches[0].clientY;
      if (Math.abs(dx) > 50 && Math.abs(dx) > 2 * Math.abs(dy)) showSlide(active + Math.sign(dx));
      startPoint = null;
    },
    { passive: true },
  );

  const filters = all("[data-filter]");
  for (const option of filters) {
    option.addEventListener("click", () => {
      toggleGroup(filters, option);
      all("[data-category]").forEach((card) => {
        card.hidden = Boolean(option.dataset.filter && option.dataset.filter !== card.dataset.category);
      });
    });
  }

  // Hash links also work when shared or opened without a web server.
  const panels = all("dialog[data-id]");
  function openLinkedPanel() {
    for (const panel of panels) {
      if (location.hash === "#" + panel.dataset.id) {
        if (!panel.open) {
          panel.showModal();
          panel.scrollTop = 0;
        }
      } else if (panel.open) panel.close();
    }
  }
  panels.forEach((panel) => {
    const editions = all("[data-edition]", panel);
    editions.forEach((button, i) =>
      button.addEventListener("click", () => {
        toggleGroup(editions, button);
        all(".edition", panel).forEach((content, j) => {
          content.hidden = i !== j;
        });
      }),
    );
    panel.addEventListener("close", () => {
      if (location.hash !== "#" + panel.dataset.id) return;
      if (history.state?.openedFromPage) history.back();
      else history.replaceState(null, "", location.href.split("#")[0]);
    });
  });
  all('a[href^="#roch-"]').forEach((link) =>
    link.addEventListener("click", (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      event.preventDefault();
      history.pushState({ openedFromPage: true }, "", link.hash);
      openLinkedPanel();
    }),
  );
  window.addEventListener("hashchange", openLinkedPanel);
  openLinkedPanel();
}

function initLibrary() {
  const list = one(".video-grid");
  const videos = all(".video", list);
  const filters = all("[data-channel-filter]");
  const search = one("#search");
  const order = one("#order");
  const more = one("#more");
  let channel = "";
  const pageSize = 12;
  let limit = pageSize;
  function render(append = false) {
    if (!append) limit = pageSize;
    const query = search.value.trim().toLowerCase();
    const matches = videos.filter(
      ({ dataset }) =>
        (!channel || channel === dataset.channel) && dataset.title.toLowerCase().includes(query),
    );
    if (order.value === "popular") matches.sort((a, b) => b.dataset.views - a.dataset.views);
    if (order.value === "title") matches.sort((a, b) => a.dataset.title.localeCompare(b.dataset.title));
    list.replaceChildren(...matches.slice(0, limit));
    one("#results").textContent = matches.length
      ? "Showing " +
        list.childElementCount +
        " of " +
        matches.length +
        (matches.length === 1 ? " video" : " videos")
      : "No matching videos. Try another title or channel.";
    more.hidden = matches.length <= limit;
    if (append) matches[limit - pageSize]?.focus();
  }
  filters.forEach((button) =>
    button.addEventListener("click", () => {
      toggleGroup(filters, button);
      channel = button.dataset.channelFilter;
      render();
    }),
  );
  search.addEventListener("input", () => render());
  order.addEventListener("change", () => render());
  more.addEventListener("click", () => {
    limit += pageSize;
    render(true);
  });
  render();
}

const player = one("#player");
const frame = one("#frame");
document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-video]");
  if (!button) return;
  const id = encodeURIComponent(button.dataset.video);
  const title = button.dataset.title;
  const url = "https://www.youtube.com/watch?v=" + id;
  // A file URL cannot provide the HTTP referrer YouTube requires for embeds.
  if (location.protocol === "file:") {
    window.open(url, "_blank", "noopener,noreferrer");
    return;
  }
  one("#video-name").textContent = title;
  one("#watch-on-youtube").href = url;
  const iframe = document.createElement("iframe");
  iframe.src = "https://www.youtube-nocookie.com/embed/" + id + "?autoplay=1&rel=0";
  iframe.title = title;
  iframe.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
  iframe.referrerPolicy = "strict-origin-when-cross-origin";
  frame.replaceChildren(iframe);
  player.showModal();
});
player.addEventListener("close", () => frame.replaceChildren());
all("dialog").forEach((dialog) => {
  one("[data-close]", dialog).addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (event) => {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (
      event.clientX < rect.left ||
      event.clientX > rect.right ||
      event.clientY < rect.top ||
      event.clientY > rect.bottom
    )
      dialog.close();
  });
});
if (one(".hero")) initHome();
else initLibrary();
