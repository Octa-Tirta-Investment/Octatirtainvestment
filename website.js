// Keep the original static pages usable when the CMS endpoint is unavailable.
(async function () {
  if (location.protocol === "file:") return;
  // Semua isi website datang dari CMS Octa Tirta (Laravel). Perubahan di panel
  // admin CMS langsung tampil di halaman ini setelah dimuat ulang.
  const apiOrigin = [
    "octatirtainvestment.com",
    "www.octatirtainvestment.com",
    "127.0.0.1",
    "localhost",
  ].includes(location.hostname)
    ? "https://octa-cms-production-fe2ac0ac.up.railway.app"
    : "";
  const $ = (s, el = document) => el.querySelector(s),
    many = (s, el = document) => [...el.querySelectorAll(s)];
  const routes = {
    home: "",
    about: "tentang-kami",
    management: "manajemen",
    experts: "tim-ahli",
    services: "layanan",
    portfolio: "portofolio",
    blog: "blog",
    contact: "hubungi-kami",
  };
  const aliases = {
    "index.html": "home",
    "tentang.html": "about",
    "manajemen.html": "management",
    "tim_ahli.html": "experts",
    "layanan.html": "services",
    "portofolio.html": "portfolio",
    "blog.html": "blog",
    "hubungi.html": "contact",
  };
  const staticPages = {
    home: "/",
    about: "/tentang.html",
    management: "/Manajemen.html",
    experts: "/tim_ahli.html",
    services: "/layanan.html",
    portfolio: "/portofolio.html",
    blog: "/blog.html",
    contact: "/hubungi.html",
    custom: "/blog.html",
  };
  const query = new URLSearchParams(location.search);
  const parts = location.pathname.split("/").filter(Boolean);
  const en = parts[0] === "en";
  if (en) parts.shift();
  const [route = "", pathSlug] = parts;
  const slug = apiOrigin
    ? query.get("halaman") || query.get("slug") || undefined
    : pathSlug;
  const key =
    query.has("halaman") && apiOrigin
      ? "custom"
      : aliases[route.toLowerCase()] ||
        Object.keys(routes).find((k) => routes[k] === route) ||
        "custom";
  const lang =
    query.get("lang") ||
    (en ? "en" : localStorage.getItem("lang") === "en" ? "en" : "id");
  function staticUrl(pageKey, params = {}, language = lang) {
    const search = new URLSearchParams(params);
    if (language === "en") search.set("lang", "en");
    return staticPages[pageKey] + (search.size ? "?" + search : "");
  }
  const e = (s) =>
    String(s ?? "").replace(
      /[&<>"']/g,
      (c) =>
        ({
          "&": "&amp;",
          "<": "&lt;",
          ">": "&gt;",
          '"': "&quot;",
          "'": "&#39;",
        })[c],
    );
  const url = (v) => {
    try {
      const u = new URL(v || "#", location.origin);
      return ["https:", "http:", "mailto:", "tel:"].includes(u.protocol)
        ? u.href
        : "#";
    } catch {
      return "#";
    }
  };
  const media = (s) =>
    s
      ? apiOrigin +
        "/uploads/" +
        String(s).split("/").map(encodeURIComponent).join("/")
      : "";
  const image = (src, alt = "") =>
    src ? `<img loading="lazy" src="${e(media(src))}" alt="${e(alt)}">` : "";
  const plain = (n, v) => {
    if (n) n.textContent = v ?? "";
  };
  const set = (tag, val) =>
    many('[data-lang="' + tag + '"]').forEach((n) => plain(n, val));
  const body = (v) =>
    (Array.isArray(v) ? v : [v])
      .map((p) => (p ? `<p>${e(p)}</p>` : ""))
      .join("");
  async function read(table) {
    const data = [];
    for (let page = 1; ; page++) {
      const endpoint = `${apiOrigin}/api/public/${table}?lang=${lang}&limit=100&page=${page}`;
      let response = await fetch(endpoint);
      for (const delay of [700, 1500]) {
        if (response.status !== 503) break;
        await response.body?.cancel();
        await new Promise((resolve) => setTimeout(resolve, delay));
        response = await fetch(endpoint);
      }
      if (!response.ok) throw Error(table);
      const items = (await response.json()).data;
      data.push(...items);
      if (items.length < 100) return data;
    }
  }
  const names = [
    "settings",
    "pages",
    "page_sections",
    "menu_items",
    "services",
    ...({
      home: ["partners", "certificates", "people", "person_placements"],
      management: ["people", "person_placements"],
      experts: ["people", "person_placements"],
      blog: ["posts"],
      portfolio: ["portfolios", "portfolio_images"],
    }[key] || []),
  ];
  const db = {};
  for (let i = 0; i < names.length; i += 2)
    await Promise.all(
      names.slice(i, i + 2).map(async (n) => {
        db[n] = await read(n);
      }),
    );
  const s = Object.fromEntries(db.settings.map((r) => [r.key, r.value]));
  const page = db.pages.find((p) =>
    key === "custom" ? p.slug === slug : p.key === key,
  );
  const sections = db.page_sections.filter((x) => x.page_id === page?.id);
  const area = many("body > section");
  const section = (type) => sections.find((x) => x.type === type);
  document.documentElement.lang = lang;
  document.documentElement.dataset.cms = "ready";
  document.title =
    page?.meta_title ||
    [page?.title, s.company_name].filter(Boolean).join(" • ");
  if (s.favicon_path && $("link[rel=icon]"))
    $("link[rel=icon]").href = media(s.favicon_path);
  for (const [k, v] of Object.entries({
    "nav-company": s.company_name,
    "nav-tagline": s.header_tagline,
    "footer-desc": s.footer_tagline,
    "footer-address": s.address,
    "footer-contact": s.teks_footer_kontak,
    "footer-links": s.teks_footer_tautan_cepat,
    "footer-services": s.teks_footer_layanan,
  }))
    if (v) set(k, v);
  many("header img,footer img").forEach((img) => {
    if (s.logo_path) img.src = media(s.logo_path);
  });
  const audio = $("#bg-music");
  if (audio) {
    if (!s.audio_enabled || !s.audio_path) {
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
    } else if (!audio.src.endsWith(media(s.audio_path)))
      audio.src = media(s.audio_path);
  }
  plain($("footer > div:last-child"), s.copyright_text);
  // Media sosial di footer (Pengaturan > Umum & Kontak). Tampil kalau URL diisi.
  const sosmed = [
    [
      "instagram_url",
      "Instagram",
      '<path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.849-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.849.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zM12 0C8.741 0 8.333.014 7.053.072 2.695.272.273 2.69.073 7.052.014 8.333 0 8.741 0 12c0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98C8.333 23.986 8.741 24 12 24c3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98C15.668.014 15.259 0 12 0zm0 5.838a6.162 6.162 0 100 12.324 6.162 6.162 0 000-12.324zM12 16a4 4 0 110-8 4 4 0 010 8zm6.406-11.845a1.44 1.44 0 100 2.881 1.44 1.44 0 000-2.881z"/>',
    ],
    [
      "facebook_url",
      "Facebook",
      '<path d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"/>',
    ],
    [
      "linkedin_url",
      "LinkedIn",
      '<path d="M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z"/>',
    ],
    [
      "youtube_url",
      "YouTube",
      '<path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z"/>',
    ],
  ]
    .map(([key, label, icon]) => ({
      label,
      icon,
      href: String(s[key] ?? "").trim() ? url(s[key]) : "",
    }))
    .filter((item) => item.href && item.href !== "#");
  const brandText = $("footer p[data-lang='footer-desc']");
  if (brandText && sosmed.length && !$("#footer-sosmed")) {
    const row = document.createElement("div");
    row.id = "footer-sosmed";
    row.className = "flex flex-wrap items-center gap-2 mt-4";
    row.setAttribute("aria-label", "Media sosial");
    row.innerHTML = sosmed
      .map(
        (item) =>
          `<a href="${e(item.href)}" target="_blank" rel="noopener noreferrer" class="flex items-center justify-center w-9 h-9 rounded-full border border-white/25 text-white/80 hover:text-white hover:bg-white/10 transition-colors" title="${e(item.label)}" aria-label="${e(item.label)}"><svg class="w-4 h-4" fill="currentColor" viewBox="0 0 24 24" aria-hidden="true">${item.icon}</svg></a>`,
      )
      .join("");
    brandText.insertAdjacentElement("afterend", row);
  }
  const wa = "https://wa.me/" + String(s.whatsapp_number).replace(/\D/g, "");
  for (const a of many('footer a[href*="wa.me"]')) {
    a.href = wa;
    plain(a, (s.teks_umum_telp || "Tel") + " " + s.phone_display);
  }
  for (const a of many(
    'footer a[href*="mail.google"],footer a[href^="mailto:"]',
  )) {
    a.href = "mailto:" + s.email;
    plain(a, s.email);
  }
  const menuUrl = (m) => {
    const p = db.pages.find((x) => x.id === m.page_id);
    if (p && apiOrigin) {
      return Object.hasOwn(staticPages, p.key) && p.key !== "custom"
        ? staticUrl(p.key)
        : staticUrl("custom", { halaman: p.slug });
    }
    return p
      ? "/" + (routes[p.key] ?? "halaman/" + encodeURIComponent(p.slug))
      : url(m.url);
  };
  const menuLink = (m, cls) =>
    `<a href="${e(menuUrl(m))}" class="${cls}${m.page_id === page?.id ? " active" : ""}">${e(m.label)}</a>`;
  const header = db.menu_items.filter((m) => m.location === "header");
  if (key === "home") {
    const navigation = {
      home: "nav-home",
      about: "nav-about",
      management: "nav-mana",
      experts: "nav-team",
      portfolio: "nav-porto",
      services: "nav-service",
      blog: "nav-blog",
      contact: "nav-contact",
    };
    for (const item of db.menu_items) {
      const pageKey = db.pages.find((p) => p.id === item.page_id)?.key;
      if (!Object.hasOwn(navigation, pageKey)) continue;
      for (const anchor of many(
        item.location + ' a[data-lang="' + navigation[pageKey] + '"]',
      )) {
        const textNode = [...anchor.childNodes].find(
          (node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim(),
        );
        if (textNode) textNode.textContent = " " + item.label;
        if (anchor.getAttribute("href") !== "#portofolio")
          anchor.href = menuUrl(item);
      }
    }
  }
  // Ikon menu HP disalin dari HTML halaman supaya bentuknya sama seperti beranda.
  const navIcons = {
    home: '<path d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6"/>',
    about:
      '<path d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>',
    management:
      '<path d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z"/>',
    portfolio:
      '<path d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"/>',
    services:
      '<path d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z"/><path d="M15 12a3 3 0 11-6 0 3 3 0 016 0z"/>',
    blog: '<path d="M19 20H5a2 2 0 01-2-2V6a2 2 0 012-2h10a2 2 0 012 2v1m2 13a2 2 0 01-2-2V7m2 13a2 2 0 002-2V9a2 2 0 00-2-2h-2m-4-3H9M7 16h6M7 8h6v4H7V8z"/>',
    contact:
      '<path d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/>',
  };
  const menuKey = (m) => db.pages.find((p) => p.id === m.page_id)?.key;
  const navIcon = (m, cadangan) =>
    `<svg class="w-5 h-5 mr-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">${navIcons[menuKey(m)] || navIcons[cadangan] || navIcons.about}</svg>`;
  const chevron =
    '<svg class="w-3 h-3 transition-transform group-hover:rotate-180" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/></svg>';
  const sumChevron =
    '<svg class="h-4 w-4 transition-transform" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/></svg>';
  for (const mobile of key === "home" ? [] : [false, true]) {
    const toggle = $(mobile ? "#lang-id-btn-m" : "#lang-id-btn")?.parentElement;
    const nav = toggle?.closest("nav");
    if (!nav) continue;
    const content = header
      .filter((m) => !m.parent_id)
      .map((m) => {
        const children = header.filter((x) => x.parent_id === m.id);
        const active =
          m.page_id === page?.id ||
          children.some((x) => x.page_id === page?.id);
        const mobileLink = (item) =>
          `<a href="${e(menuUrl(item))}" class="mobile-nav-link${item.page_id === page?.id ? " active" : ""}">${navIcon(item)}${e(item.label)}</a>`;
        if (!children.length)
          return mobile ? mobileLink(m) : menuLink(m, "nav-link px-3");
        if (mobile)
          return `<details><summary class="mobile-nav-link${active ? " active" : ""} w-full justify-between"><span class="flex items-center">${navIcon(m, menuKey(children[0]))}<span>${e(m.label)}</span></span>${sumChevron}</summary>${children
            .map((x) => menuLink(x, "mobile-sub-link block"))
            .join("")}</details>`;
        return `<div class="group relative px-3"><button class="nav-link${active ? " active" : ""} flex items-center gap-1">${e(m.label)}${chevron}</button><div class="nav-dropdown absolute top-full left-0 w-48 mt-2 py-2">${children
          .map((x) => menuLink(x, "block px-4 py-2 text-sm"))
          .join("")}</div></div>`;
      })
      .join("");
    nav.innerHTML = content;
    nav.append(toggle);
  }
  for (const button of many("header .lang-btn")) {
    const language = button.id.includes("-en-") ? "en" : "id";
    button.classList.toggle("active", language === lang);
    button.onclick = () => {
      localStorage.setItem("lang", language);
      if (apiOrigin) {
        const params = slug
          ? key === "custom"
            ? { halaman: slug }
            : { slug }
          : {};
        location.href = staticUrl(key, params, language);
        return;
      }
      location.href =
        (language === "en" ? "/en" : "") +
        "/" +
        parts.join("/") +
        location.search;
    };
  }
  const lists = many("footer ul");
  if (lists[0] && key !== "home")
    lists[0].innerHTML = db.menu_items
      .filter((m) => m.location === "footer")
      .map((m) => "<li>" + menuLink(m, "footer-link inline-block") + "</li>")
      .join("");
  if (lists[1] && key !== "home")
    lists[1].innerHTML = db.services
      .filter((r) => r.show_in_footer)
      .map((r) => `<li>${e(r.title)}</li>`)
      .join("");
  function unavailable() {
    area.forEach((n) => n.remove());
    $("footer").insertAdjacentHTML(
      "beforebegin",
      `<section class="cms-copy">${e(s.teks_galat_404_judul || "404")}</section>`,
    );
  }
  if (!page) return unavailable();
  function repeat(selector, items, update) {
    const templates = many(selector);
    if (!templates.length) return;
    const parent = templates[0].parentElement;
    parent.replaceChildren(
      ...items.map((item, i) => {
        const card = templates[i % templates.length].cloneNode(true);
        card.classList.add("animated");
        update(card, item, i);
        return card;
      }),
    );
  }
  function team(group) {
    return db.person_placements
      .filter((x) => x.group === group)
      .map((x) => ({ ...db.people.find((p) => p.id === x.person_id), ...x }));
  }
  function fillPhoto(card, r) {
    const img = $("img", card);
    img.alt = r.name;
    img.src = media(r.photo_override_path || r.photo_path);
    img.style.objectPosition = r.photo_position === "top" ? "top" : "center";
  }
  function block(r) {
    return `<section class="cms-copy"><h3>${e(r.heading)}</h3>${image(r.media_path || r.media)}${body(r.body)}
 ${r.items ? "<ul>" + r.items.map((x) => "<li>" + e(x) + "</li>").join("") + "</ul>" : ""}${body(r.note)}
 ${r.groups ? `<div class="cms-table"><table><tr>${[r.aspect_label, ...r.columns].map((x) => "<th>" + e(x) + "</th>").join("")}</tr>${r.groups.map((g) => `<tr><th colspan="10">${e(g.heading || g.title)}</th></tr>${g.rows.map((row) => "<tr>" + [row.label, ...row.values].map((v) => "<td>" + e(v) + "</td>").join("") + "</tr>").join("")}`).join("")}</table></div>` : ""}</section>`;
  }
  if (key === "home") {
    const hero = section("hero"),
      intro = section("rich_text"),
      cert = section("certified_people"),
      partners = section("partners");
    [hero, intro, cert, partners].forEach((r, i) => {
      area[i].hidden = !r;
    });
    if (hero) {
      set("hero-subtitle", hero.eyebrow);
      set("hero-title", hero.heading);
      set("hero-desc", hero.body);
      many("#beranda a").forEach((button, i) => {
        const item = hero.data?.buttons?.[i];
        if (!item) return;
        button.textContent = item.label;
        button.href = url(item.url);
      });
      many(".hero-slide").forEach((slide, i) => {
        const item = hero.data?.slides?.[i];
        if (!item?.media) return;
        const video = $("video", slide);
        if (item.type === "video" && video) {
          const sourceElement = $("source", video);
          if (sourceElement) sourceElement.src = media(item.media);
          else video.src = media(item.media);
          video.load();
        } else if (item.type !== "video" && !video) {
          slide.style.backgroundImage = 'url("' + media(item.media) + '")';
        }
      });
    }
    if (intro) {
      set("porto-label", intro.eyebrow);
      set("porto-title", intro.heading);
      const paragraphs = Array.isArray(intro.body) ? intro.body : [intro.body];
      paragraphs.forEach((text, i) => {
        const field = "porto-p" + (i + 1);
        if ($('[data-lang="' + field + '"]')) set(field, text);
        else {
          const paragraph = document.createElement("p");
          paragraph.textContent = text;
          $('[data-lang="porto-p1"]').parentElement.append(paragraph);
        }
      });
      many('[data-lang^="porto-p"]').forEach((p, i) => {
        p.hidden = i >= paragraphs.length;
      });
    }
    if (partners) {
      set("mitra-title", partners.heading);
      set("mitra-label", partners.eyebrow);
      set("mitra-desc", partners.body);
      const container = $(".mitra-container");
      const templates = many(".mitra-item", container);
      // Templat polos (tanpa teks keterangan); keterangan diisi dari data CMS.
      const template = templates.find((card) => !$("span", card)) || templates[0];
      const cards = db.partners.map((partner) => {
        const card = template.cloneNode(true);
        const logo = $("img", card);
        logo.src = media(partner.logo_path);
        logo.alt = partner.name;
        if (partner.website_url) {
          const anchor = document.createElement("a");
          anchor.href = url(partner.website_url);
          logo.replaceWith(anchor);
          anchor.append(logo);
        }
        const caption = String(partner.caption ?? "").trim();
        if (caption) {
          const label = document.createElement("span");
          label.className =
            "ml-2 text-[10px] leading-[1.35] text-gray-700";
          label.innerHTML = e(caption).replace(/\r?\n/g, "<br>");
          (card.querySelector("a") || logo).insertAdjacentElement(
            "afterend",
            label,
          );
        }
        if (typeof observer !== "undefined") observer.observe(card);
        else card.classList.add("animated");
        return card;
      });
      container.replaceChildren(...cards);
    }
    if (cert) {
      set("cert-title", cert.heading);
      set("cert-label", cert.eyebrow);
      const cards = many(".card-premium");
      const grid = cards[0]?.parentElement;
      const orangTpl = cards.find((c) => !$(".card-img-double", c));
      const sertifTpl = cards.find((c) => $(".card-img-double", c));
      if (grid && orangTpl && sertifTpl) {
        const siap = (card) => {
          card.hidden = false;
          if (typeof observer !== "undefined") observer.observe(card);
          else card.classList.add("animated");
          return card;
        };
        // Kartu orang bersertifikat (dari Manajemen/Tim Ahli/Bersertifikat).
        const kartuOrang = team("certified").map((person) => {
          const card = orangTpl.cloneNode(true);
          fillPhoto(card, person);
          plain($("h4", card), person.name);
          plain($("p", card), person.position_title?.toUpperCase());
          card.removeAttribute("onclick");
          card.onclick = () => openModal($("img", card).src, null);
          return siap(card);
        });
        // Pilihan tampilan di admin (blok "Orang bersertifikat & sertifikat"):
        // "gabung" = 2 sertifikat sekategori per kartu (seperti semula), "satu" = 1 kartu 1 sertifikat.
        const gabung = (cert.data?.cert_layout || "gabung") !== "satu";
        const bundel = [];
        if (gabung) {
          const kelompok = [];
          for (const item of db.certificates) {
            const kunci = String(item.category || "");
            let grup = kelompok.find((k) => k.kunci === kunci);
            if (!grup) kelompok.push((grup = { kunci, items: [] }));
            grup.items.push(item);
          }
          for (const grup of kelompok)
            for (let i = 0; i < grup.items.length; i += 2)
              bundel.push(grup.items.slice(i, i + 2));
        } else {
          for (const item of db.certificates) bundel.push([item]);
        }
        const kartuSertifikat = bundel.map((items) => {
          const card = sertifTpl.cloneNode(true);
          const kotak = $(".card-img-double", card);
          const contoh = many("img", kotak)[0];
          const foto = items.map((item) => {
            const img = contoh.cloneNode(true);
            img.src = media(item.image_path);
            img.alt = item.title || item.category || "Sertifikat";
            img.hidden = false;
            return img;
          });
          kotak.replaceChildren(...foto);
          plain($("h4", card), items[0].title || "SERTIFIKAT");
          plain($("p", card), (items[0].category || "").toUpperCase());
          card.removeAttribute("onclick");
          card.onclick = () =>
            openModal(foto[0].src, foto[1] ? foto[1].src : null);
          return siap(card);
        });
        grid.replaceChildren(...kartuOrang, ...kartuSertifikat);
      }
    }
  } else {
    const first = sections[0];
    if (!first && key !== "custom") {
      area.forEach((n) => (n.hidden = true));
      return;
    }
    plain($("h1", area[0]), first?.heading || page.title);
    plain($("p", area[0]), first?.eyebrow || first?.body);
    if (key === "services") {
      repeat(".service-card", db.services, (card, r) => {
        plain($("h3", card), r.title);
        plain($("p", card), r.summary);
        card.insertAdjacentHTML(
          "beforeend",
          image(r.image_path, r.title) +
            body(r.body) +
            (Array.isArray(r.features) ? body(r.features) : ""),
        );
      });
    } else if (key === "management" || key === "experts") {
      repeat(
        ".team-card",
        team(key === "management" ? "management" : "expert"),
        (card, r) => {
          fillPhoto(card, r);
          plain($("h3", card), r.name);
          const [first, ...rest] = (r.position_title || "").split(", ");
          plain($("p", card), first);
          plain(
            $("span", card),
            key === "management" ? rest.join(", ") : r.education,
          );
          if (!$("span", card)?.textContent) $("span", card)?.remove();
          if (r.bio) card.insertAdjacentHTML("beforeend", body(r.bio));
        },
      );
    } else if (key === "about") {
      set("about-desc", [first.body].flat().join(" "));
      repeat(".content-card", sections.slice(1), (card, r) => {
        plain($("h3", card), r.heading);
        plain($("p", card), [r.body].flat().join(" "));
        if (r.media_path)
          card.insertAdjacentHTML("beforeend", image(r.media_path));
      });
    } else if (key === "contact") {
      repeat(".contact-card", first.data?.cards || [], (card, r) => {
        card.href = url(
          { whatsapp: wa, email: "mailto:" + s.email, youtube: s.youtube_url }[
            r.icon
          ] || r.url,
        );
        plain($("h3", card), r.title);
        plain(
          $("p", card),
          r.icon === "email"
            ? s.email
            : r.icon === "whatsapp"
              ? s.phone_display
              : r.text,
        );
        plain($("span", card), r.button);
      });
      // Peta lokasi (Pengaturan > Umum & Kontak > Google Maps).
      const embed = String(s.maps_embed_url || "");
      const petaEmbed =
        s.maps_enabled && embed.startsWith("https://www.google.com/maps/embed")
          ? embed
          : "";
      const petaLink =
        s.maps_enabled && String(s.maps_url ?? "").trim() ? url(s.maps_url) : "#";
      const wadahPeta = $(".contact-card")?.closest("section");
      if (wadahPeta && (petaEmbed || petaLink !== "#")) {
        wadahPeta.insertAdjacentHTML(
          "afterend",
          `<section class="max-w-5xl mx-auto px-6" style="padding-bottom: 4rem">
            <div class="contact-map-card">
              ${petaEmbed ? `<div class="contact-map-frame"><iframe src="${e(petaEmbed)}" title="${lang === "en" ? "Location Map" : "Peta Lokasi"}" loading="lazy" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe></div>` : ""}
              <div class="contact-map-footer">
                <div>
                  <h3 class="font-bold text-[var(--forest)] text-lg">${lang === "en" ? "Our Location" : "Lokasi Kami"}</h3>
                  ${s.address ? `<p class="text-gray-600 text-sm mt-1">${e(s.address)}</p>` : ""}
                </div>
                ${petaLink !== "#" ? `<a href="${e(petaLink)}" target="_blank" rel="noopener noreferrer" class="contact-map-button"><svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17.657 16.657L13.414 20.9a1.998 1.998 0 01-2.827 0l-4.244-4.243a8 8 0 1111.314 0z"/><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 11a3 3 0 11-6 0 3 3 0 016 0z"/></svg><span>${lang === "en" ? "Open Location in Google Maps" : "Buka Lokasi di Google Maps"}</span></a>` : ""}
              </div>
            </div>
          </section>`,
        );
      }
    } else if (key === "blog") {
      const posts = db.posts.filter((r) => !slug || r.slug === slug);
      if (slug && !posts.length) return unavailable();
      area[1].innerHTML =
        posts
          .map(
            (r) =>
              `<article class="blog-card cms-copy">${image(r.cover_path, r.title)}<h2><a href="${e(apiOrigin ? staticUrl("blog", { slug: r.slug }) : "/blog/" + encodeURIComponent(r.slug))}">${e(r.title)}</a></h2>${body(r.excerpt)}<div>${r.content}</div></article>`,
          )
          .join("") || e(s.teks_blog_kosong_judul);
      const founders = section("founder_cards")?.data?.items || [];
      area[2].innerHTML = slug
        ? ""
        : founders
            .map(
              (f) =>
                `<article class="founder-card cms-copy">${image(f.media, f.name)}<h3>${e(f.name)}</h3>${body(f.position)}${body(f.paragraphs)}</article>`,
            )
            .join("");
    } else if (key === "portfolio") {
      const projects = db.portfolios.filter((r) => !slug || r.slug === slug);
      if (slug && !projects.length) return unavailable();
      area[1].innerHTML =
        projects
          .map(
            (r) =>
              `<article class="porto-card cms-copy">${image(r.cover_path, r.title)}<small>${e(r.category)}</small><h2>${e(r.title)}</h2>${body(r.summary)}${(r.blocks || []).map(block).join("")}${db.portfolio_images
                .filter((x) => x.portfolio_id === r.id)
                .map((x) => image(x.image_path, x.caption))
                .join("")}</article>`,
          )
          .join("") || e(s.teks_portofolio_kosong);
    } else if (key === "custom") {
      plain($("h1", area[0]), page.title);
      area[1].innerHTML = sections.map(block).join("");
      area[2].remove();
    }
  }
})().catch((error) => console.warn("CMS tidak tersedia", error.message));
