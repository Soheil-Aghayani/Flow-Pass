import { FLOW_URL } from "../shared.js";

const $ = (id) => document.getElementById(id);
const state = { prompts: [], targetTabs: [], editingId: null };
const promptDialog = $("prompt-dialog");
const importDialog = $("import-dialog");
const promptForm = $("prompt-form");
const BACKUP_FORMAT = "flow-pass-prompt-library";
const LEGACY_BACKUP_FORMAT = "artech-flow-prompt-library";
const BACKUP_VERSION = 1;
const MAX_IMPORT_BYTES = 5 * 1024 * 1024;
const MAX_LIBRARY_BYTES = 4 * 1024 * 1024;
const MAX_PROMPTS = 5000;
const MAX_TEMPLATE_VARIABLES = 20;
const TEMPLATE_VARIABLE_PATTERN = /\{\{\s*([\p{L}\p{N}_-][\p{L}\p{N}_ -]{0,39})\s*\}\}/gu;
let statusTimer = 0;
let pendingImport = null;

function showStatus(message, tone = "ok") {
  const el = $("status");
  el.textContent = message;
  el.dataset.tone = tone;
  el.classList.add("is-visible");
  clearTimeout(statusTimer);
  statusTimer = setTimeout(() => el.classList.remove("is-visible"), 2600);
}

function makeId() {
  return self.crypto?.randomUUID?.() || ("prompt-" + Date.now() + "-" + Math.random().toString(36).slice(2));
}

function getTemplateVariables(text) {
  const variables = new Map();
  for (const match of text.matchAll(new RegExp(TEMPLATE_VARIABLE_PATTERN))) {
    const label = match[1].trim();
    const key = label.toLocaleLowerCase();
    if (!variables.has(key)) variables.set(key, label);
  }
  return [...variables].map(([key, label]) => ({ key, label }));
}

function applyTemplate(text, values) {
  return text.replace(new RegExp(TEMPLATE_VARIABLE_PATTERN), (token, rawLabel) => {
    const key = rawLabel.trim().toLocaleLowerCase();
    if (!values.has(key)) return token;
    const value = values.get(key);
    return value.trim() ? value : "⟦" + rawLabel.trim() + "⟧";
  });
}

function updateTemplateHint() {
  const variables = getTemplateVariables($("prompt-text").value);
  const hint = $("template-hint");
  hint.dataset.tone = variables.length > MAX_TEMPLATE_VARIABLES ? "error" : "";
  hint.textContent = variables.length > MAX_TEMPLATE_VARIABLES
    ? "قالب حداکثر می‌تواند " + MAX_TEMPLATE_VARIABLES.toLocaleString("fa-IR") + " متغیر یکتا داشته باشد."
    : variables.length
      ? variables.length.toLocaleString("fa-IR") + " متغیر پیدا شد؛ هنگام افزودن مقدارشان را وارد می‌کنی."
      : "برای ساخت قالب، متغیرهایی مثل {{subject}} را در متن بگذار.";
  return variables;
}

function normalizePrompt(raw) {
  if (!raw || typeof raw.text !== "string" || !raw.text.trim()) return null;
  return {
    id: String(raw.id || makeId()),
    title: String(raw.title || "بدون نام").slice(0, 100),
    folder: String(raw.folder || "").trim().slice(0, 60),
    tags: Array.isArray(raw.tags) ? raw.tags.map(String).map((tag) => tag.trim()).filter(Boolean).slice(0, 20) : [],
    text: raw.text.slice(0, 20000),
    favorite: Boolean(raw.favorite),
    createdAt: Number(raw.createdAt) || Date.now(),
    updatedAt: Number(raw.updatedAt) || Date.now(),
  };
}

async function loadPrompts() {
  const { promptLibrary = [] } = await chrome.storage.local.get("promptLibrary");
  state.prompts = Array.isArray(promptLibrary) ? promptLibrary.map(normalizePrompt).filter(Boolean) : [];
}

async function savePrompts() {
  await chrome.storage.local.set({ promptLibrary: state.prompts });
}

function exportBackup() {
  const backup = {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    exportedAt: new Date().toISOString(),
    prompts: state.prompts,
  };
  const blob = new Blob([JSON.stringify(backup, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "flow-pass-prompts-" + new Date().toISOString().slice(0, 10) + ".json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showStatus(state.prompts.length.toLocaleString("fa-IR") + " پرامپت خروجی گرفته شد.");
}

function decodeBackup(data) {
  if (
    !data ||
    ![BACKUP_FORMAT, LEGACY_BACKUP_FORMAT].includes(data.format) ||
    data.version !== BACKUP_VERSION ||
    !Array.isArray(data.prompts)
  ) {
    throw new Error("ساختار یا نسخهٔ فایل پشتیبان معتبر نیست.");
  }
  if (data.prompts.length > MAX_PROMPTS) throw new Error("تعداد پرامپت‌های فایل بیش از حد مجاز است.");

  const unique = new Map();
  let ignored = 0;
  for (const raw of data.prompts) {
    const prompt = normalizePrompt(raw);
    if (!prompt) {
      ignored++;
      continue;
    }
    if (unique.has(prompt.id)) ignored++;
    unique.set(prompt.id, prompt);
  }
  return { prompts: [...unique.values()], ignored };
}

async function chooseBackupFile(event) {
  const file = event.target.files?.[0];
  event.target.value = "";
  if (!file) return;
  try {
    if (file.size > MAX_IMPORT_BYTES) throw new Error("حجم فایل پشتیبان بیش از حد مجاز است.");
    const data = JSON.parse(await file.text());
    const decoded = decodeBackup(data);
    pendingImport = decoded.prompts;
    const ignored = decoded.ignored
      ? " " + decoded.ignored.toLocaleString("fa-IR") + " مورد نامعتبر یا تکراری نادیده گرفته می‌شود."
      : "";
    $("import-description").textContent =
      "فایل «" + file.name + "» شامل " + decoded.prompts.length.toLocaleString("fa-IR") + " پرامپت است." + ignored;
    importDialog.showModal();
  } catch (err) {
    pendingImport = null;
    showStatus(err.message || "فایل پشتیبان خوانده نشد.", "error");
  }
}

async function applyImport(mode) {
  if (!pendingImport) return;
  if (mode === "replace" && !confirm("کل کتابخانهٔ فعلی با فایل پشتیبان جایگزین شود؟")) return;

  const next = mode === "replace"
    ? [...pendingImport]
    : [...new Map([...state.prompts, ...pendingImport].map((prompt) => [prompt.id, prompt])).values()];
  if (next.length > MAX_PROMPTS) return showStatus("تعداد پرامپت‌ها بیش از حد مجاز می‌شود.", "error");
  if (new Blob([JSON.stringify(next)]).size > MAX_LIBRARY_BYTES) {
    return showStatus("حجم کتابخانهٔ واردشده برای ذخیره در مرورگر بیش از حد مجاز است.", "error");
  }

  const previous = state.prompts;
  state.prompts = next;
  try {
    await savePrompts();
    pendingImport = null;
    importDialog.close();
    render();
    showStatus(mode === "replace" ? "کتابخانه جایگزین شد." : "پرامپت‌ها با کتابخانه ادغام شدند.");
  } catch (err) {
    state.prompts = previous;
    render();
    showStatus("ذخیرهٔ فایل پشتیبان انجام نشد: " + err.message, "error");
  }
}

function updateFolderChoices() {
  const filter = $("folder-filter");
  const selected = filter.value;
  const folders = [...new Set(state.prompts.map((prompt) => prompt.folder).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, "fa"));
  filter.replaceChildren(new Option("همهٔ پوشه‌ها", ""));
  folders.forEach((folder) => filter.add(new Option(folder, folder)));
  if (folders.includes(selected)) filter.value = selected;

  const datalist = $("folder-options");
  datalist.replaceChildren(...folders.map((folder) => new Option(folder, folder)));
}

function button(label, className, handler, title = "") {
  const el = document.createElement("button");
  el.type = "button";
  el.className = "button " + className;
  el.textContent = label;
  if (title) el.title = title;
  el.addEventListener("click", handler);
  return el;
}

function render() {
  updateFolderChoices();
  const query = $("search").value.trim().toLocaleLowerCase();
  const folder = $("folder-filter").value;
  const favoritesOnly = $("favorites-only").checked;
  const visible = state.prompts
    .filter((prompt) => !folder || prompt.folder === folder)
    .filter((prompt) => !favoritesOnly || prompt.favorite)
    .filter((prompt) => {
      if (!query) return true;
      const content = [prompt.title, prompt.folder, prompt.text, ...prompt.tags].join(" ").toLocaleLowerCase();
      return content.includes(query);
    })
    .sort((a, b) => Number(b.favorite) - Number(a.favorite) || b.updatedAt - a.updatedAt);

  $("result-count").textContent = visible.length.toLocaleString("fa-IR") + " پرامپت";
  $("empty-state").hidden = visible.length > 0;
  $("prompt-list").replaceChildren(...visible.map(renderCard));
}

function renderCard(prompt) {
  const card = document.createElement("article");
  card.className = "prompt-card";

  const head = document.createElement("div");
  head.className = "card-head";
  const title = document.createElement("h2");
  title.className = "card-title";
  title.textContent = prompt.title;
  const favorite = button(prompt.favorite ? "★" : "☆", "star-button", async () => {
    prompt.favorite = !prompt.favorite;
    prompt.updatedAt = Date.now();
    try {
      await savePrompts();
      render();
    } catch (err) {
      showStatus("ذخیره نشد: " + err.message, "error");
    }
  }, prompt.favorite ? "حذف از علاقه‌مندی‌ها" : "افزودن به علاقه‌مندی‌ها");
  favorite.setAttribute("aria-pressed", String(prompt.favorite));
  head.append(title, favorite);
  card.append(head);

  const meta = document.createElement("div");
  meta.className = "card-meta";
  if (prompt.folder) {
    const folder = document.createElement("span");
    folder.className = "folder-badge";
    folder.textContent = prompt.folder;
    meta.append(folder);
  }
  prompt.tags.forEach((tag) => {
    const chip = document.createElement("span");
    chip.className = "tag";
    chip.textContent = tag;
    meta.append(chip);
  });
  const variableCount = getTemplateVariables(prompt.text).length;
  if (variableCount) {
    const badge = document.createElement("span");
    badge.className = "template-badge";
    badge.textContent = variableCount.toLocaleString("fa-IR") + " متغیر";
    meta.append(badge);
  }
  card.append(meta);

  const preview = document.createElement("div");
  preview.className = "prompt-preview";
  preview.dir = "auto";
  preview.textContent = prompt.text;
  card.append(preview);

  const actions = document.createElement("div");
  actions.className = "card-actions";
  actions.append(
    button("افزودن", "button-primary", () => insertPrompt(prompt, "append")),
    button("جایگزین", "button-quiet", () => insertPrompt(prompt, "replace")),
    button("ویرایش", "button-quiet", () => openEditor(prompt)),
    button("حذف", "button-danger", () => deletePrompt(prompt))
  );
  card.append(actions);
  return card;
}

async function refreshTargetTabs() {
  const select = $("target-tab");
  const preferred = Number(new URLSearchParams(location.search).get("tabId"));
  const old = Number(select.value);
  const tabs = await chrome.tabs.query({ url: [FLOW_URL + "*"] });
  state.targetTabs = tabs.filter((tab) => Number.isInteger(tab.id));
  select.replaceChildren();

  if (!state.targetTabs.length) {
    select.add(new Option("تب Flow باز نیست", ""));
    select.disabled = true;
    $("target-hint").textContent = "اول Google Flow را در یک تب باز کن.";
    return;
  }

  select.disabled = false;
  state.targetTabs.forEach((tab) => {
    let path = "";
    try { path = new URL(tab.url).pathname; } catch {}
    select.add(new Option((tab.title || "Google Flow") + (path && path !== "/" ? " · " + path : ""), String(tab.id)));
  });
  const chosen = state.targetTabs.find((tab) => tab.id === preferred) ||
    state.targetTabs.find((tab) => tab.id === old) ||
    state.targetTabs.find((tab) => tab.active) ||
    state.targetTabs[0];
  select.value = String(chosen.id);
  $("target-hint").textContent = "متن انتخابی فقط به تب مقصد وارد می‌شود.";
}

function openEditor(prompt = null) {
  state.editingId = prompt?.id || null;
  $("dialog-title").textContent = prompt ? "ویرایش پرامپت" : "پرامپت جدید";
  $("prompt-title").value = prompt?.title || "";
  $("prompt-folder").value = prompt?.folder || "";
  $("prompt-tags").value = prompt?.tags?.join("، ") || "";
  $("prompt-text").value = prompt?.text || "";
  updateTemplateHint();
  updateFolderChoices();
  promptDialog.showModal();
  $("prompt-title").focus();
}

function insertTemplateVariable() {
  const textarea = $("prompt-text");
  const focused = document.activeElement === textarea;
  const start = focused ? textarea.selectionStart : textarea.value.length;
  const end = focused ? textarea.selectionEnd : start;
  textarea.setRangeText("{{subject}}", start, end, "end");
  updateTemplateHint();
  textarea.focus();
}

async function deletePrompt(prompt) {
  if (!confirm("پرامپت «" + prompt.title + "» حذف شود؟")) return;
  const previous = state.prompts;
  state.prompts = state.prompts.filter((item) => item.id !== prompt.id);
  try {
    await savePrompts();
    render();
    showStatus("پرامپت حذف شد.");
  } catch (err) {
    state.prompts = previous;
    showStatus("حذف انجام نشد: " + err.message, "error");
  }
}

function fillTemplate(prompt) {
  const variables = getTemplateVariables(prompt.text);
  if (!variables.length) return Promise.resolve(prompt.text);
  if (variables.length > MAX_TEMPLATE_VARIABLES) {
    showStatus("این قالب بیش از حد متغیر دارد؛ سقف " + MAX_TEMPLATE_VARIABLES.toLocaleString("fa-IR") + " متغیر است.", "error");
    return Promise.resolve(null);
  }

  const dialog = $("template-dialog");
  const form = $("template-form");
  const fields = $("template-fields");
  const preview = $("template-preview");
  const inputs = new Map();
  const updatePreview = () => {
    const values = new Map([...inputs].map(([key, input]) => [key, input.value]));
    preview.textContent = applyTemplate(prompt.text, values);
  };

  fields.replaceChildren(...variables.map((variable, index) => {
    const label = document.createElement("label");
    const caption = document.createElement("span");
    const input = document.createElement("input");
    input.id = "template-value-" + index;
    input.type = "text";
    input.autocomplete = "off";
    input.maxLength = 4000;
    input.required = true;
    input.placeholder = "مقدار «" + variable.label + "» را بنویس";
    label.htmlFor = input.id;
    caption.textContent = variable.label;
    label.append(caption, input);
    inputs.set(variable.key, input);
    input.addEventListener("input", () => {
      input.setCustomValidity(input.value.trim() ? "" : "این متغیر را کامل کن.");
      updatePreview();
    });
    return label;
  }));
  $("template-description").textContent =
    "برای «" + prompt.title + "» مقدار هر متغیر را وارد کن؛ پیش‌نمایش پایین هم‌زمان به‌روز می‌شود.";
  updatePreview();

  return new Promise((resolve) => {
    let settled = false;
    const finish = (value) => {
      if (settled) return;
      settled = true;
      form.removeEventListener("submit", onSubmit);
      dialog.removeEventListener("cancel", onCancel);
      dialog.removeEventListener("close", onClose);
      if (dialog.open) dialog.close();
      resolve(value);
    };
    const onSubmit = (event) => {
      event.preventDefault();
      for (const input of inputs.values()) {
        input.setCustomValidity(input.value.trim() ? "" : "این متغیر را کامل کن.");
      }
      if (!form.reportValidity()) return;
      const values = new Map([...inputs].map(([key, input]) => [key, input.value]));
      finish(applyTemplate(prompt.text, values));
    };
    const onCancel = (event) => {
      event.preventDefault();
      finish(null);
    };
    const onClose = () => finish(null);

    form.addEventListener("submit", onSubmit);
    dialog.addEventListener("cancel", onCancel);
    dialog.addEventListener("close", onClose);
    dialog.showModal();
    inputs.values().next().value?.focus();
  });
}

async function insertPrompt(prompt, mode) {
  const tabId = Number($("target-tab").value);
  if (!tabId) return showStatus("اول یک تب Google Flow باز کن.", "error");
  const text = await fillTemplate(prompt);
  if (text == null) return;
  if (mode === "replace" && !confirm("متن فعلی پرامپت با «" + prompt.title + "» جایگزین شود؟")) return;
  try {
    const result = await chrome.tabs.sendMessage(tabId, {
      type: "flowpass-insert-prompt",
      mode,
      text,
    });
    if (!result?.ok) throw new Error("باکس پرامپت در Flow پیدا نشد.");
    showStatus(mode === "replace" ? "پرامپت در Flow جایگزین شد." : "پرامپت به Flow اضافه شد.");
  } catch {
    showStatus("اتصال به Flow برقرار نشد؛ تب Flow را رفرش کن و دوباره امتحان کن.", "error");
  }
}

$("new-prompt").addEventListener("click", () => openEditor());
$("refresh-tabs").addEventListener("click", () => refreshTargetTabs().catch(() => showStatus("فهرست تب‌ها بارگذاری نشد.", "error")));
$("export-prompts").addEventListener("click", exportBackup);
$("import-prompts").addEventListener("click", () => $("import-file").click());
$("import-file").addEventListener("change", chooseBackupFile);
$("import-close").addEventListener("click", () => {
  pendingImport = null;
  importDialog.close();
});
$("import-cancel").addEventListener("click", () => {
  pendingImport = null;
  importDialog.close();
});
$("import-merge").addEventListener("click", () => applyImport("merge"));
$("import-replace").addEventListener("click", () => applyImport("replace"));
$("import-dialog").addEventListener("cancel", () => { pendingImport = null; });
$("search").addEventListener("input", render);
$("folder-filter").addEventListener("change", render);
$("favorites-only").addEventListener("change", render);
$("dialog-close").addEventListener("click", () => promptDialog.close());
$("dialog-cancel").addEventListener("click", () => promptDialog.close());
$("prompt-text").addEventListener("input", updateTemplateHint);
$("insert-template-variable").addEventListener("click", insertTemplateVariable);
$("template-cancel").addEventListener("click", () => $("template-dialog").close());

promptForm.addEventListener("submit", async (event) => {
  event.preventDefault();
  const title = $("prompt-title").value.trim();
  const text = $("prompt-text").value.trim();
  if (!title || !text) return;
  if (getTemplateVariables(text).length > MAX_TEMPLATE_VARIABLES) {
    updateTemplateHint();
    return;
  }
  const now = Date.now();
  const tags = $("prompt-tags").value.split(/[,،]/).map((tag) => tag.trim()).filter(Boolean);
  const existing = state.prompts.find((prompt) => prompt.id === state.editingId);
  const prompt = {
    id: existing?.id || makeId(),
    title,
    folder: $("prompt-folder").value.trim(),
    tags: [...new Set(tags)].slice(0, 20),
    text,
    favorite: existing?.favorite || false,
    createdAt: existing?.createdAt || now,
    updatedAt: now,
  };
  if (existing) state.prompts = state.prompts.map((item) => item.id === existing.id ? prompt : item);
  else state.prompts.unshift(prompt);
  try {
    await savePrompts();
    promptDialog.close();
    render();
    showStatus(existing ? "پرامپت ویرایش شد." : "پرامپت ذخیره شد.");
  } catch (err) {
    showStatus("ذخیره نشد: " + err.message, "error");
  }
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.promptLibrary) {
    state.prompts = Array.isArray(changes.promptLibrary.newValue)
      ? changes.promptLibrary.newValue.map(normalizePrompt).filter(Boolean)
      : [];
    render();
  }
});

Promise.all([loadPrompts(), refreshTargetTabs().catch(() => {
  $("target-hint").textContent = "فهرست تب‌های Flow بارگذاری نشد؛ می‌توانی بعداً تازه‌سازی کنی.";
})])
  .then(() => {
    $("export-prompts").disabled = false;
    $("import-prompts").disabled = false;
    render();
  })
  .catch((err) => showStatus("کتابخانه بارگذاری نشد: " + err.message, "error"));
