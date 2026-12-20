const apiOrigin = [
  "octatirtainvestment.com",
  "www.octatirtainvestment.com",
].includes(location.hostname)
  ? "https://api.octatirtainvestment.com"
  : "";
const $ = (q, root = document) => root.querySelector(q);
const screenEl = $("#screen");
const esc = (s) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
const icon = (name) =>
  `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[name]}</svg>`;
const text = (v) => v?.id ?? v ?? "";
const title = (r) =>
  text(r?.title || r?.name || r?.label || r?.heading || r?.key || r?.type);
const media = (v) =>
  apiOrigin +
  "/uploads/" +
  String(v).split("/").map(encodeURIComponent).join("/");
const adminUrl = (path = "") =>
  apiOrigin
    ? "/admin/" + (path ? "#/" + path : "")
    : "/admin" + (path ? "/" + path : "");
const adminRoute = () =>
  apiOrigin
    ? new URL("/admin" + (location.hash.slice(1) || ""), location.origin)
    : location;
const link = (path, label, cls = "") =>
  `<a href="${esc(adminUrl(path))}" class="${cls}">${label}</a>`;
let token = sessionStorage.octa || localStorage.octa,
  user,
  mod,
  table,
  action,
  parent,
  trash,
  main,
  people = {},
  serial = 0,
  brandName = "PT. OCTA TIRTA INVESTMENT";
let notice;
function toast(message) {
  const n = $("#toast");
  n.textContent = message;
  n.hidden = false;
  clearTimeout(notice);
  notice = setTimeout(() => (n.hidden = true), 3500);
}
function logout() {
  delete sessionStorage.octa;
  delete localStorage.octa;
  token = null;
  user = null;
  history.replaceState(null, "", adminUrl("login"));
  login();
}
async function api(path, method = "GET", body) {
  const file = body instanceof FormData;
  if (file && path === "admin/uploads") {
    const original = body.get("file");
    if (original?.type?.match(/^image\/(jpeg|png|webp)$/)) {
      if (original.size > 50 * 1024 ** 2)
        throw Error("Ukuran gambar maksimal 50 MB");
      const image = await createImageBitmap(original);
      try {
        if (image.width > 1920) {
          const canvas = document.createElement("canvas");
          canvas.width = 1920;
          canvas.height = Math.max(
            1,
            Math.round((image.height * 1920) / image.width),
          );
          canvas
            .getContext("2d")
            .drawImage(image, 0, 0, canvas.width, canvas.height);
          const blob = await new Promise((resolve) =>
            canvas.toBlob(resolve, original.type, 0.9),
          );
          if (!blob) throw Error("Gagal memproses gambar");
          body.set("file", blob, original.name);
        }
      } finally {
        image.close();
      }
    }
  }
  const request = () =>
    fetch(apiOrigin + "/api/" + path, {
      method,
      headers: {
        ...(token ? { Authorization: "Bearer " + token } : {}),
        ...(!file && body ? { "Content-Type": "application/json" } : {}),
      },
      body: file ? body : JSON.stringify(body),
    });
  let res = await request();
  for (const delay of [700, 1500]) {
    if (method !== "GET" || res.status !== 503) break;
    await res.body?.cancel();
    await new Promise((resolve) => setTimeout(resolve, delay));
    res = await request();
  }
  if (res.status === 204) return;
  const result = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) logout();
    throw Error(
      res.status === 429
        ? "Terlalu banyak percobaan. Coba lagi nanti."
        : (result.message || "Permintaan gagal") +
            (result.fields?.length
              ? " — " + result.fields.map((k) => labels[k] || k).join(", ")
              : ""),
    );
  }
  return result;
}
async function all(t, q = "") {
  const rows = [];
  for (let p = 1; ; p++) {
    const { data } = await api(`admin/${t}?limit=100&page=${p}${q}`);
    rows.push(...data);
    if (data.length < 100) return rows;
  }
}
const brand = () =>
  `<div class="brand"><img src="logo-octa.png" alt=""><span>${esc(brandName)}</span></div>`;
function login() {
  document.title = "Masuk · Octa Tirta";
  screenEl.innerHTML = `<div class="login"><section class="box"><header>${brand()}<h1>Masuk</h1></header><form><label>Alamat email<input name="email" type="email" autocomplete="username" required autofocus></label><label>Kata sandi<div class="password"><input name="password" type="password" autocomplete="current-password" required><button type="button" class="plain" aria-label="Tampilkan kata sandi">${icon("eye")}</button></div></label><label class="check"><input type="checkbox" name="remember"> Ingat saya</label><p role="alert" class="error"></p><button class="primary" type="submit">Masuk</button></form></section></div>`;
  const form = $("form", screenEl);
  $(".password button").onclick = (e) => {
    const el = form.elements.password;
    el.type = el.type === "password" ? "text" : "password";
    e.currentTarget.innerHTML = icon(
      el.type === "password" ? "eye" : "eye-off",
    );
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const btn = $("[type=submit]", form);
    btn.disabled = true;
    try {
      const { email, password, remember } = form.elements;
      token = (
        await api("auth/login", "POST", {
          email: email.value,
          password: password.value,
        })
      ).token;
      (remember.checked ? localStorage : sessionStorage).octa = token;
      go(
        adminRoute().pathname === "/admin/login" ? "/admin" : location.href,
        true,
      );
    } catch (e) {
      $(".error", form).textContent = e.message;
    } finally {
      btn.disabled = false;
    }
  };
}
const superAdmin = () => user.role === "super_admin";
function shell() {
  const sidebar =
    link("", icon("house") + "Dasbor", "side-link " + (!mod ? "active" : "")) +
    groups
      .slice(0, superAdmin() ? 3 : 2)
      .map(
        ([name, ...items]) =>
          `<section><button class="group" aria-expanded="true">${name}${icon("chevron-up")}</button><div>${items.map((id) => link(id, icon(modules[id][2]) + modules[id][0], "side-link " + (id === mod ? "active" : ""))).join("")}</div></section>`,
      )
      .join("");
  screenEl.innerHTML = `<header class="mobile"><button class="plain" aria-label="Buka menu">${icon("menu")}</button>${brand()}</header><div class="veil"></div><aside class="side">${brand()}<div class="search">${icon("search")}<input placeholder="Cari" type="search" aria-label="Cari menu"></div><nav class="nav">${sidebar}</nav><footer><div hidden id="userMenu">${link("profile", icon("user-round") + "Profil saya", "side-link")}<button id="logout" class="plain side-link">${icon("log-out")}Keluar</button></div><button class="account"><span>${esc(user.name)}</span>${icon("chevron-up")}</button></footer></aside><main><p class="loading">Memuat…</p></main>`;
  main = $("main");
  $(".mobile button").onclick = () => screenEl.classList.add("opened");
  $(".veil").onclick = () => screenEl.classList.remove("opened");
  $(".account").onclick = () =>
    ($("#userMenu").hidden = !$("#userMenu").hidden);
  $("#logout").onclick = async () => {
    try {
      await api("auth/logout", "POST");
    } finally {
      logout();
    }
  };
  for (const button of document.querySelectorAll(".group"))
    button.onclick = () => {
      const content = button.nextElementSibling;
      content.hidden = !content.hidden;
      button.setAttribute("aria-expanded", String(!content.hidden));
    };
  $(".search input").oninput = (e) => {
    for (const a of document.querySelectorAll("nav a"))
      a.hidden = !a.textContent
        .toLowerCase()
        .includes(e.target.value.toLowerCase());
    for (const sec of document.querySelectorAll("nav section"))
      sec.hidden = !sec.querySelector("a:not([hidden])");
  };
}
const wib = () =>
  new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 19).replace("T", " ");
async function readSummary(names) {
  const data = [];
  for (const name of names) data.push(await all(name));
  return data;
}
async function dashboard(root) {
  const [partners, persons, posts, pages, services, portfolios, menu] =
    await readSummary([
      "partners",
      "people",
      "posts",
      "pages",
      "services",
      "portfolios",
      ...(superAdmin() ? ["menu_items"] : []),
    ]);
  const hour = Number(wib().slice(11, 13)),
    greet =
      hour < 11 ? "pagi" : hour < 15 ? "siang" : hour < 18 ? "sore" : "malam";
  const date = new Date().toLocaleDateString("id-ID", {
    dateStyle: "full",
    timeZone: "Asia/Jakarta",
  });
  const waiting = posts.filter(
    (r) =>
      r.status !== "published" || !r.published_at || r.published_at > wib(),
  );
  const pending = [
    ...waiting.map((r) => [
      "artikel",
      r,
      r.status === "draft" ? "Draf" : "Terjadwal",
    ]),
    ...pages.filter((r) => !r.is_published).map((r) => ["halaman", r, "Draf"]),
  ];
  const quick = [
    ["artikel/create", "Tulis artikel"],
    ["mitra/create", "Tambah mitra"],
    ["data-orang/create", "Tambah orang"],
    ...(superAdmin() ? [["pengaturan-umum", "Ubah kontak"]] : []),
  ];
  const stats = [
    ["mitra", partners.length, "Mitra"],
    ["data-orang", persons.length, "Data orang"],
    ["artikel", posts.length - waiting.length, "Tulisan terbit"],
    [
      "artikel?status=draft",
      posts.filter((p) => p.status === "draft").length,
      "Draf",
    ],
  ];
  const items = [
    ["artikel", posts.length + " tulisan"],
    ["halaman", "Beranda, Tentang Kami, dan halaman tambahan"],
    ["layanan", services.length + " layanan"],
    ["portofolio", portfolios.length + " proyek"],
    ...(menu
      ? [
          ["menu", menu.length + " item header & footer"],
          ["teks-website", "Label dan tombol"],
        ]
      : []),
  ];
  root.innerHTML = `<div class="octa-dash"><header class="octa-dash-head"><div><h1 class="octa-dash-title">Selamat ${greet}, ${esc(user.name)}</h1><p class="octa-dash-date">${date}</p></div><a href="/" class="octa-dash-btn octa-dash-btn-outline" target="_blank" rel="noopener">${icon("external-link")}Lihat website</a></header>
 <div class="octa-dash-quick">${quick.map(([path, label], i) => link(path, icon(i === 3 ? "settings" : "plus") + label, "octa-dash-btn octa-dash-btn-" + (i ? "outline" : "primary"))).join("")}</div>
 <section class="octa-dash-card octa-dash-strip">${stats.map(([path, n, label]) => link(path, `<strong>${n}</strong><span>${label}</span>`)).join("")}</section>
 <section class="octa-dash-card"><div class="octa-dash-card-head"><h2>Menunggu terbit</h2>${link("artikel", "Lihat artikel", "octa-dash-link")}</div>${pending.length ? `<ul class="octa-dash-feed">${pending.map(([path, r, status]) => `<li><i class="octa-dash-dot wait"></i><p>${modules[path][4]}: <b>${esc(title(r))}</b><small>${status} · ${esc(r.updated_at)}</small></p>${link(path + "/" + r.id + "/edit", "Ubah", "octa-dash-action")}</li>`).join("")}</ul>` : '<p class="octa-dash-empty">Tidak ada yang menunggu. Semua tulisan sudah terbit.</p>'}</section>
 <section class="octa-dash-card"><div class="octa-dash-card-head"><h2>Ubah isi website</h2></div><ul class="octa-dash-go octa-dash-go-grid">${items.map(([path, note]) => `<li>${link(path, icon(modules[path][2]) + `<p>${modules[path][0]}<small>${note}</small></p>` + icon("arrow-right"))}</li>`).join("")}</ul></section></div>`;
}
function go(url, replace = false) {
  const destination = new URL(url, location.origin);
  if (apiOrigin && !destination.hash) {
    url = adminUrl(
      destination.pathname.replace(/^\/admin\/?/, "") + destination.search,
    );
  }
  history[replace ? "replaceState" : "pushState"](null, "", url);
  render();
}
document.addEventListener("click", (e) => {
  const a = e.target.closest("a");
  if (
    a &&
    a.origin === location.origin &&
    a.pathname.startsWith("/admin") &&
    !a.target &&
    !e.ctrlKey &&
    !e.metaKey
  ) {
    e.preventDefault();
    go(a.href);
  }
});
window.onpopstate = () => render();
document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") screenEl.classList.remove("opened");
});
async function render() {
  const run = ++serial;
  screenEl.classList.remove("opened");
  if (!token) {
    if (["/admin", "/admin/"].includes(adminRoute().pathname))
      history.replaceState(null, "", adminUrl("login"));
    return login();
  }
  try {
    user = (await api("auth/me")).data;
    const settings = await api("public/settings?key=company_name");
    brandName = settings.data[0]?.value || brandName;
    if (run !== serial) return;
    const route = adminRoute();
    const parts = route.pathname.split("/").filter(Boolean);
    mod = parts[1] || "";
    if (
      !Object.hasOwn(modules, mod) ||
      (!superAdmin() && groups[2].includes(mod))
    ) {
      mod = "";
      if (parts[1]) history.replaceState(null, "", adminUrl());
    }
    action = parts[2] || "";
    table = modules[mod]?.[1];
    const q = new URLSearchParams(route.search);
    parent = Number(q.get("parent")) || 0;
    trash = q.get("trash") === "1";
    shell();
    window.scrollTo(0, 0);
    document.title = (modules[mod]?.[0] || "Dasbor") + " · " + brandName;
    if (!mod) return await dashboard(main);
    if (action || mod === "profile") return await edit(main);
    await list(main, q);
  } catch (e) {
    if (run === serial && token) {
      if (!main) main = screenEl;
      main.innerHTML = `<p class="error">${esc(e.message)}</p>${link("", "Kembali ke dasbor", "btn")}`;
    }
  }
}
