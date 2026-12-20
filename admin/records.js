const parentQuery = () => (parent ? "?parent=" + parent : "");
const extra = () =>
  mod === "bagian" ? "halaman" : mod === "galeri" ? "portofolio" : "";
const locked = () => ["settings", "activity_logs"].includes(table);
const crumb = () =>
  link(
    extra() ? extra() + "/" + parent + "/edit" : "",
    icon("chevron-left") + (extra() ? modules[extra()][0] : "Dasbor"),
    "crumb",
  );
function removeRecord(id, restore = false) {
  const dialog = $("#confirm");
  const perform = async () => {
    try {
      await api(
        `admin/${table}/${id}${restore ? "/restore" : ""}`,
        restore ? "POST" : "DELETE",
      );
      go("/admin/" + mod + parentQuery(), true);
      toast(restore ? "Data dipulihkan" : "Data dipindahkan ke Sampah");
    } catch (e) {
      toast(e.message);
    }
  };
  if (restore) return perform();
  dialog.returnValue = "cancel";
  dialog.onclose = () => {
    if (dialog.returnValue === "yes") perform();
  };
  dialog.showModal();
}
function state(r) {
  if (r.status)
    return r.status === "draft"
      ? "Draf"
      : r.published_at > wib()
        ? "Terjadwal"
        : "Terbit";
  if ("is_visible" in r) return r.is_visible ? "Tampil" : "Tersembunyi";
  if ("is_published" in r) return r.is_published ? "Terbit" : "Draf";
  if ("is_active" in r) return r.is_active ? "Aktif" : "Nonaktif";
  return "";
}
async function list(root, query) {
  const [heading, t, , fields, singular, group] = modules[mod];
  const log = t === "activity_logs";
  const filter =
    (trash ? "&trash=1" : "") +
    (group ? "&group=" + group : "") +
    (parent && extra()
      ? "&" + (mod === "bagian" ? "page_id" : "portfolio_id") + "=" + parent
      : "");
  let rows = await all(t, filter);
  if (!root.isConnected) return;
  if (mod === "pengaturan-umum") rows = rows.filter((r) => r.group !== "teks");
  if (t === "person_placements" || t === "certificates")
    people = Object.fromEntries((await all("people")).map((r) => [r.id, r]));
  if (!root.isConnected) return;
  const suffix = parentQuery();
  const states = [...new Set(rows.map(state).filter(Boolean))];
  const name = (r) =>
    t === "person_placements"
      ? people[r.person_id]?.name || "Orang #" + r.person_id
      : log
        ? r.subject_type.split("\\").pop() + " #" + r.subject_id
        : title(r);
  const detail = (r) =>
    log
      ? ({
          created: "Ditambahkan",
          updated: "Diubah",
          deleted: "Dihapus",
          restored: "Dipulihkan",
        }[r.action] || r.action) +
        " · Pengguna #" +
        (r.user_id || "—")
      : t === "settings"
        ? text(r.value)
        : t === "person_placements"
          ? text(r.position_title)
          : t === "users"
            ? choices.role[r.role]
            : r.website_url ||
              r.slug ||
              r.type ||
              r.location ||
              text(r.category) ||
              text(r.caption) ||
              text(r.education) ||
              "—";
  root.innerHTML = `${crumb()}<header class="top row between"><h1>${heading}${trash ? " · Sampah" : ""}</h1>${log || trash ? "" : link(mod + "/create" + suffix, icon("plus") + (mod === "artikel" ? "Tulis artikel" : "Tambah " + singular), "btn primary")}</header>
 <section class="box"><div class="toolbar row"><input type="search" id="filter" placeholder="Cari" aria-label="Cari data">${states.length ? `<select style="width:auto;margin:0" aria-label="Filter status" id="status"><option value="">Semua status</option>${states.map((s) => `<option ${query.get("status") === "draft" && s === "Draf" ? "selected" : ""}>${s}</option>`).join("")}</select>` : ""}${locked() ? "" : link(mod + suffix + (trash ? "" : (suffix ? "&" : "?") + "trash=1"), icon(trash ? "list" : "trash-2") + (trash ? "Semua data" : "Sampah"), "btn")}</div>
 <div class="scroll"><table><thead><tr><th>${log ? "Data" : t === "settings" ? "Kunci" : t === "partners" ? "Nama mitra" : "Nama / Judul"}</th><th>${log ? "Aktivitas" : t === "settings" ? "Nilai" : t === "partners" ? "URL website" : "Keterangan"}</th>${states.length ? "<th>Status</th>" : ""}<th>${fields.includes("sort_order") ? "Urutan" : "Waktu"}</th><th></th></tr></thead><tbody></tbody></table></div><div class="pager row between"></div></section>`;
  let page = 0;
  function show() {
    const q = $("#filter").value.toLowerCase(),
      status = $("#status")?.value;
    const filtered = rows.filter(
      (r) =>
        (!status || state(r) === status) &&
        [name(r), detail(r), r.email, r.slug, r.group]
          .join(" ")
          .toLowerCase()
          .includes(q),
    );
    const count = filtered.length;
    $("tbody", root).innerHTML =
      filtered
        .slice(page * 10, page * 10 + 10)
        .map((r) => {
          const img =
            r.logo_path ||
            r.photo_path ||
            r.cover_path ||
            r.image_path ||
            r.photo_override_path ||
            (t === "person_placements" && people[r.person_id]?.photo_path);
          const status = state(r),
            path = mod + "/" + r.id + "/edit" + suffix;
          return `<tr><td>${img ? `<img src="${esc(media(img))}" alt="">` : ""}${esc(name(r) || "#" + r.id)}</td><td>${esc(String(detail(r)).slice(0, 100))}</td>${states.length ? `<td><span class="badge ${["Aktif", "Terbit", "Tampil"].includes(status) ? "" : "off"}">${status}</span></td>` : ""}<td>${esc(r.sort_order ?? r.updated_at ?? r.created_at)}</td><td>${trash ? `<button data-restore="${r.id}">${icon("rotate-ccw")}Pulihkan</button>` : link(path, icon(log ? "eye" : "pencil") + (log ? "Lihat" : "Ubah"))}</td></tr>`;
        })
        .join("") ||
      '<tr><td colspan="5" class="loading">Tidak ada data</td></tr>';
    $(".pager", root).innerHTML =
      `<span>${count ? page * 10 + 1 : 0}–${Math.min(count, page * 10 + 10)} dari ${count} data</span><div class="row"><button id="prev" ${page ? "" : "disabled"}>Sebelumnya</button><button id="next" ${(page + 1) * 10 >= count ? "disabled" : ""}>Berikutnya</button></div>`;
    $("#prev").onclick = () => {
      page--;
      show();
    };
    $("#next").onclick = () => {
      page++;
      show();
    };
    for (const btn of root.querySelectorAll("[data-restore]"))
      btn.onclick = () => removeRecord(btn.dataset.restore, true);
  }
  $("#filter").oninput = () => {
    page = 0;
    show();
  };
  if ($("#status"))
    $("#status").onchange = () => {
      page = 0;
      show();
    };
  show();
}
const slugify = (v) =>
  v
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
async function edit(root) {
  const [heading, t, , fields, singular, group] = modules[mod];
  const profile = mod === "profile",
    create = action === "create",
    id = Number(action);
  const item = profile
    ? user
    : create
      ? {}
      : (await api("admin/" + t + "/" + id)).data;
  if (!root.isConnected) return;
  const back = profile ? "" : mod + parentQuery();
  const top = `${link(back, icon("chevron-left") + (profile ? "Dasbor" : heading), "crumb")}<header class="top row between"><h1>${profile ? "Profil saya" : mod === "log" ? "Detail aktivitas" : (create ? "Tambah " : "Ubah ") + singular}</h1><div class="row">${!create && ["pages", "portfolios"].includes(t) ? link((t === "pages" ? "bagian" : "galeri") + "?parent=" + id, icon("list") + (t === "pages" ? "Bagian halaman" : "Galeri proyek"), "btn") : ""}${!create && !locked() && !profile ? `<button class="danger" id="remove">${icon("trash-2")}Hapus</button>` : ""}</div></header>`;
  if (mod === "log") {
    root.innerHTML =
      top +
      `<div class="fields box"><h2>${esc(item.subject_type)} #${item.subject_id}</h2><pre class="wide">${esc(JSON.stringify(item, null, 2))}</pre></div>`;
    return;
  }
  const keys = fields.split(" "),
    options = { ...choices };
  if (t === "portfolios") delete options.location;
  if (t === "page_sections")
    options.type = Object.fromEntries(
      [...new Set([...sections, item.type].filter(Boolean))].map((v) => [
        v,
        v.replaceAll("_", " "),
      ]),
    );
  for (const k of keys.filter((k) => relations[k])) {
    const data = await all(relations[k]);
    options[k] = Object.fromEntries(
      data
        .filter((r) => k !== "parent_id" || r.id !== id)
        .map((r) => [r.id, title(r)]),
    );
  }
  if (!root.isConnected) return;
  const parsers = {};
  function field(k) {
    const value =
      item[k] ??
      (parent && ((k === "page_id" && mod === "bagian") || k === "portfolio_id")
        ? parent
        : undefined);
    const req = profile
      ? ["name", "email", "current"].includes(k)
      : required[t].split(" ").includes(k) && (k !== "password" || create);
    const label =
      (mod === "mitra" && k === "name"
        ? "Nama mitra"
        : mod === "mitra" && k === "is_visible"
          ? "Tampil di Beranda"
          : k === "password" && !create
            ? "Kata sandi baru (opsional)"
            : labels[k]) + (req ? " *" : "");
    const mandatory = req ? "required" : "";
    const val = () => $("#f-" + k, root).value;
    parsers[k] = () =>
      val() === "" ? null : numbers.includes(k) ? Number(val()) : val();
    if (flags.includes(k) || (k === "value" && typeof value === "boolean")) {
      parsers[k] = () => $("#f-" + k, root).checked;
      return `<label class="check"><input id="f-${k}" type="checkbox" ${(value ?? !["is_featured", "show_in_footer"].includes(k)) ? "checked" : ""}>${label}</label>`;
    }
    if (options[k])
      return `<label>${label}<select id="f-${k}" ${mandatory}>${relations[k] ? '<option value="">Pilih…</option>' : ""}${Object.entries(
        options[k],
      )
        .map(
          ([v, l]) =>
            `<option value="${esc(v)}" ${String(value) === v ? "selected" : ""}>${esc(l)}</option>`,
        )
        .join("")}</select></label>`;
    if (k.endsWith("_path") || (k === "value" && item.key?.endsWith("_path"))) {
      return `<div class="wide upload"><label>${label}<input type="file" data-upload="${k}" accept="image/jpeg,image/png,image/webp,video/mp4,audio/mpeg,audio/mp4"></label><img alt="" ${value && !/mp4|mp3|mpeg|m4a$/i.test(value) ? 'src="' + esc(media(value)) + '"' : "hidden"}><small>JPG, PNG, WebP hingga 50 MB · MP4 hingga 20 MB · MP3/M4A hingga 10 MB</small><input id="f-${k}" aria-label="Lokasi berkas" placeholder="Pilih berkas di atas" value="${esc(value)}" ${mandatory}></div>`;
    }
    if (k === "body" && Array.isArray(value)) {
      parsers[k] = () => {
        const id = val().split(/\n\s*\n/),
          en = $("#en-body", root).value.split(/\n\s*\n/);
        if (en.length > id.length)
          throw Error("Sesuaikan jumlah paragraf Indonesia dan Inggris.");
        return id.map((p, i) => ({ id: p, en: en[i] || "" }));
      };
      return ["id", "en"]
        .map(
          (lang) =>
            '<label class="wide">Isi (' +
            (lang === "id" ? "Indonesia" : "Inggris") +
            ')<small>Pisahkan paragraf dengan baris kosong.</small><textarea rows="9" id="' +
            (lang === "id" ? "f" : "en") +
            '-body">' +
            esc(value.map((p) => p[lang] || "").join("\n\n")) +
            "</textarea></label>",
        )
        .join("");
    }
    if (
      bilingual.includes(k) ||
      (k === "name" && t === "categories") ||
      (k === "category" && t === "portfolios") ||
      (k === "value" && value && typeof value === "object" && "id" in value)
    ) {
      const long = [
        "body",
        "content",
        "bio",
        "summary",
        "excerpt",
        "meta_description",
      ].includes(k);
      parsers[k] = () => {
        const id = $("#f-" + k, root).value,
          en = $("#en-" + k, root).value;
        return id || en ? { id, en } : null;
      };
      return ["id", "en"]
        .map((lang) => {
          const v = esc(
            value?.[lang] ??
              (typeof value === "string" && lang === "id" ? value : ""),
          );
          const attr = `id="${lang === "id" ? "f" : "en"}-${k}" ${lang === "id" ? mandatory : ""}`;
          return `<label class="${long ? "wide" : ""}">${lang === "id" ? label : labels[k]} (${lang === "id" ? "Indonesia" : "Inggris"})${long ? `<textarea rows="${["content", "body"].includes(k) ? 9 : 3}" ${attr}>${v}</textarea>` : `<input ${attr} value="${v}">`}</label>`;
        })
        .join("");
    }
    if (
      ["data", "blocks", "features"].includes(k) ||
      (k === "value" && typeof value === "object")
    ) {
      parsers[k] = () => {
        try {
          return val().trim() ? JSON.parse(val()) : null;
        } catch {
          throw Error(labels[k] + " harus berupa JSON yang valid.");
        }
      };
      return `<label class="wide">${label} (JSON)<textarea spellcheck="false" rows="10" id="f-${k}">${esc(value == null ? "" : JSON.stringify(value, null, 2))}</textarea></label>`;
    }
    const type = numbers.includes(k)
      ? "number"
      : k === "password" || k === "current"
        ? "password"
        : k === "email"
          ? "email"
          : k === "published_at"
            ? "datetime-local"
            : "text";
    if (k === "published_at")
      parsers[k] = () =>
        val() ? val().slice(0, 16) + ":" + (val().slice(17, 19) || "00") : null;
    return `<label>${label}<input id="f-${k}" type="${type}" ${mandatory} value="${esc(k === "published_at" ? value?.replace(" ", "T") : value)}" ${k === "name" && mod === "mitra" ? 'placeholder="Contoh: Kementerian ESDM"' : ""} ${k === "password" ? 'minlength="10" autocomplete="new-password"' : ""} ${k === "level" ? 'min="1" max="5" placeholder="1"' : ""} ${k === "published_at" ? 'step="1"' : ""}>${k === "password" ? "<small>Minimal 10 karakter</small>" : ""}</label>`;
  }
  root.innerHTML =
    top +
    `<form id="record"><section class="box fields"><h2>${profile ? heading : "Informasi " + singular}</h2>${keys.map(field).join("")}</section><div class="actions row"><button type="submit" class="primary">Simpan</button>${link(back, "Batal", "btn")}<p role="alert" class="error"></p></div></form>`;
  const form = $("#record"),
    submit = $("[type=submit]", form),
    error = $(".error", form);
  if (mod === "artikel")
    for (const key of ["f-content", "en-content"])
      richEditor($("#" + key, form));
  for (const k of ["data", "blocks", "features"])
    if (item[k] && typeof item[k] === "object")
      structuredEditor($("#f-" + k, form), item[k]);
  if ($("#remove")) $("#remove").onclick = () => removeRecord(id);
  if (create && $("#f-slug")) {
    const slug = $("#f-slug"),
      input = $("#f-title") || $("#f-name");
    let manual = false;
    slug.oninput = () => (manual = true);
    input.oninput = () => {
      if (!manual) slug.value = slugify(input.value);
    };
  }
  let uploading = 0;
  for (const pick of form.querySelectorAll("[data-upload]"))
    pick.onchange = async () => {
      if (!pick.files.length) return;
      const data = new FormData();
      data.append("file", pick.files[0]);
      uploading++;
      submit.disabled = true;
      const wrap = pick.closest(".upload"),
        hint = $("small", wrap);
      hint.textContent = "Mengunggah…";
      try {
        const { path } = await api("admin/uploads", "POST", data);
        $("#f-" + pick.dataset.upload, form).value = path;
        const preview = $("img", wrap);
        preview.hidden = !pick.files[0].type.startsWith("image/");
        if (!preview.hidden) preview.src = media(path);
        hint.textContent = "Berkas diunggah. Klik Simpan untuk menerapkan.";
      } catch (e) {
        hint.textContent = e.message;
        pick.value = "";
      } finally {
        submit.disabled = --uploading > 0;
      }
    };
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (uploading) return;
    submit.disabled = true;
    error.textContent = "";
    try {
      const data = {};
      for (const [k, parse] of Object.entries(parsers)) {
        const v = parse();
        if (k === "content" && !v?.id?.trim())
          throw Error("Isi tulisan Indonesia wajib diisi.");
        if (v === null && ["password", "sort_order", "level"].includes(k))
          continue;
        if (
          !create &&
          !profile &&
          k !== "password" &&
          JSON.stringify(v) === JSON.stringify(item[k] ?? null)
        )
          continue;
        data[k] = v;
      }
      if (group && create) data.group = group;
      if (Object.keys(data).length)
        await api(
          profile ? "auth/me" : "admin/" + t + (create ? "" : "/" + id),
          create ? "POST" : "PATCH",
          data,
        );
      toast("Perubahan disimpan");
      go("/admin" + (back ? "/" + back : ""));
    } catch (e) {
      error.textContent = e.message;
    } finally {
      submit.disabled = false;
    }
  };
}
render();
