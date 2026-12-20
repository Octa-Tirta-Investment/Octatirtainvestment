function richEditor(input) {
  const shell = document.createElement("div");
  shell.className = "editarea";
  const panel = document.createElement("div");
  panel.className = "row";
  const editor = document.createElement("div");
  editor.contentEditable = "true";
  editor.setAttribute("role", "textbox");
  editor.setAttribute(
    "aria-label",
    input.id === "f-content" ? "Isi tulisan Indonesia" : "Isi tulisan Inggris",
  );
  const clean = (html) =>
    DOMPurify.sanitize(html, {
      ALLOWED_TAGS: [
        "p",
        "b",
        "strong",
        "i",
        "em",
        "u",
        "h2",
        "h3",
        "ul",
        "ol",
        "li",
        "a",
        "br",
        "blockquote",
        "div",
        "table",
        "tr",
        "td",
        "th",
        "tbody",
        "thead",
        "hr",
        "s",
        "sub",
        "sup",
      ],
      ALLOWED_ATTR: ["href", "title"],
    });
  editor.innerHTML = clean(input.value);
  const required = input.required;
  input.required = false;
  input.hidden = true;
  const sync = () => {
    input.value = editor.innerText.trim() ? clean(editor.innerHTML) : "";
    input.dispatchEvent(new Event("input"));
  };
  editor.oninput = sync;
  editor.onpaste = (e) => {
    e.preventDefault();
    document.execCommand(
      "insertText",
      false,
      e.clipboardData.getData("text/plain"),
    );
  };
  editor.ondrop = (e) => e.preventDefault();
  for (const [cmd, name] of [
    ["bold", "Tebal"],
    ["italic", "Miring"],
    ["insertUnorderedList", "Daftar"],
    ["formatBlock", "Subjudul"],
    ["createLink", "Tautan"],
    ["source", "HTML"],
  ]) {
    const button = document.createElement("button");
    button.type = "button";
    button.textContent = name;
    button.onmousedown = (e) => e.preventDefault();
    button.onclick = (e) => {
      e.preventDefault();
      if (cmd === "source") {
        if (input.hidden) {
          input.hidden = false;
          editor.hidden = true;
          input.focus();
        } else {
          editor.innerHTML = clean(input.value);
          editor.hidden = false;
          input.hidden = true;
          editor.focus();
        }
        return;
      }
      if (editor.hidden) return;
      editor.focus();
      const v =
        cmd === "createLink"
          ? prompt("URL tautan", "https://")
          : cmd === "formatBlock"
            ? "h2"
            : null;
      if (cmd === "createLink" && !/^https?:\/\//i.test(v || "")) return;
      document.execCommand(cmd, false, v);
      sync();
    };
    panel.append(button);
  }
  input.before(shell);
  shell.append(panel, editor, input);
  if (required) input.dataset.mandatory = "true";
}
function structuredEditor(input, original) {
  const group = document.createElement("div");
  group.className = "nested";
  const toggle = document.createElement("button");
  toggle.textContent = "Edit JSON";
  toggle.type = "button";
  input.before(group, toggle);
  input.hidden = true;
  let data = structuredClone(original);
  const names = {
    id: "Indonesia",
    en: "Inggris",
    heading: "Judul",
    type: "Jenis",
    text: "Teks",
    slides: "Slide",
    buttons: "Tombol",
    button: "Tombol",
    media: "Berkas",
    label: "Label",
    items: "Daftar",
    body: "Isi",
    note: "Catatan",
    title: "Judul",
    style: "Gaya",
    icon: "Ikon",
    url: "URL",
    name: "Nama",
    position: "Jabatan",
    paragraphs: "Paragraf",
    groups: "Kelompok",
    rows: "Baris",
    columns: "Kolom",
    values: "Nilai",
    aspect_label: "Aspek",
  };
  const sync = () => (input.value = JSON.stringify(data, null, 2));
  function build(obj, container) {
    for (const [k, v] of Object.entries(obj)) {
      const key = names[k] || (/^\d+$/.test(k) ? "Item " + (Number(k) + 1) : k);
      if (v && typeof v === "object") {
        const details = document.createElement("details"),
          summary = document.createElement("summary");
        summary.textContent = key + (v.type ? " · " + v.type : "");
        details.append(summary);
        container.append(details);
        build(v, details);
      } else {
        const label = document.createElement("label");
        const el = document.createElement(
          String(v).length > 80 ? "textarea" : "input",
        );
        el.value = v ?? "";
        el.oninput = () => {
          obj[k] = el.value;
          sync();
        };
        label.append(key, el);
        container.append(label);
        if (k === "media") {
          const upload = document.createElement("input");
          upload.type = "file";
          upload.accept = "image/png,image/jpeg,image/webp,video/mp4";
          upload.onchange = async () => {
            if (!upload.files.length) return;
            const body = new FormData();
            body.append("file", upload.files[0]);
            const submit = input.form.querySelector("[type=submit]");
            submit.disabled = true;
            try {
              el.value = (await api("admin/uploads", "POST", body)).path;
              el.oninput();
              toast("Berkas diunggah");
            } catch (e) {
              toast(e.message);
            } finally {
              submit.disabled = false;
            }
          };
          label.append(upload);
        }
      }
    }
  }
  build(data, group);
  toggle.onclick = (e) => {
    e.preventDefault();
    if (!input.hidden) {
      try {
        data = JSON.parse(input.value);
        group.replaceChildren();
        build(data, group);
      } catch {
        return toast("Periksa format JSON");
      }
    }
    group.hidden = !group.hidden;
    input.hidden = !group.hidden;
    toggle.textContent = group.hidden ? "Kembali ke formulir" : "Edit JSON";
  };
}
