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
      const people = team("certified");
      let personIndex = 0;
      for (const card of many(".card-premium")) {
        const images = many("img", card);
        const title = $("h4", card);
        const subtitle = $("p", card);
        const category = subtitle.textContent.trim();
        if (!$(".card-img-double", card)) {
          const person = people[personIndex++];
          card.hidden = !person;
          if (!person) continue;
          fillPhoto(card, person);
          plain(title, person.name);
          plain(subtitle, person.position_title?.toUpperCase());
        } else {
          const certificates = db.certificates.filter(
            (item) => item.category === category,
          );
          card.hidden = !certificates.length;
          if (!certificates.length) continue;
          plain(title, certificates[0].title);
          images.forEach((image, index) => {
            image.hidden = !certificates[index];
            if (certificates[index])
              image.src = media(certificates[index].image_path);
          });
        }
        card.removeAttribute("onclick");
        card.onclick = () =>
          openModal(
            images[0].src,
            images[1] && !images[1].hidden ? images[1].src : null,
          );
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
