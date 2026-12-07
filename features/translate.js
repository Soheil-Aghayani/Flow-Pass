// Artech Flow — translate Persian prompt text with review before applying it.
// Local on-device translation is preferred. Google Translate is used only
// after the user checks the consent box and presses the explicit send button.
(() => {
  "use strict";

  const PERSIAN = /[؀-ۿ]/;
  const OPTIONS = { sourceLanguage: "fa", targetLanguage: "en" };
  let translator = null;
  let busy = false;

  async function onDevice() {
    if (translator) return translator;
    if (!("Translator" in self)) return null;
    const state = await Translator.availability(OPTIONS).catch(() => "unavailable");
    if (state === "unavailable") return null;
    if (state !== "available") ArtechFlow.toast("در حال دریافت بستهٔ ترجمهٔ محلی…", 8000);
    translator = await Translator.create(OPTIONS);
    return translator;
  }

  async function viaGoogle(text) {
    const res = await chrome.runtime.sendMessage({ type: "artech-translate", text });
    if (!res?.ok) throw new Error("ترجمه انجام نشد: " + (res?.error || "پاسخی نیامد"));
    return res.text;
  }

  function persianRuns(ed) {
    const walker = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT, {
      acceptNode: (node) =>
        !node.parentElement.closest("[contenteditable='false']") && PERSIAN.test(node.data)
          ? NodeFilter.FILTER_ACCEPT
          : NodeFilter.FILTER_REJECT,
    });
    const runs = [];
    while (walker.nextNode()) runs.push({ node: walker.currentNode, original: walker.currentNode.data });
    return runs;
  }

  function stillCurrent(ed, snapshot) {
    return ed.isConnected && ed.textContent === snapshot;
  }

  async function translateRuns(runs, service) {
    const results = [];
    for (const run of runs) {
      const lead = run.original.match(/^\s*/)[0];
      const tail = run.original.match(/\s*$/)[0];
      const core = run.original.slice(lead.length, run.original.length - tail.length);
      const english = (await service.translate(core)).trim();
      results.push(lead + english + tail);
    }
    return results;
  }

  function replaceRun(ed, original, replacement) {
    const walker = document.createTreeWalker(ed, NodeFilter.SHOW_TEXT);
    while (walker.nextNode()) {
      const node = walker.currentNode;
      if (node.data !== original || node.parentElement.closest("[contenteditable='false']")) continue;
      const range = document.createRange();
      range.selectNodeContents(node);
      ed.focus();
      const sel = getSelection();
      sel.removeAllRanges();
      sel.addRange(range);
      document.execCommand("insertText", false, replacement);
      return true;
    }
    return false;
  }

  function showPreview(anchor, ed, snapshot, runs, translations, provider) {
    ArtechFlow.openPopover(anchor, (el) => {
      el.append(
        ArtechFlow.h("div.artech-pop-title", { text: "پیش‌نمایش ترجمه" }),
        ArtechFlow.h("p.artech-muted", {
          text: provider + "؛ نتیجه را بررسی یا ویرایش کن، بعد «اعمال ترجمه» را بزن.",
        })
      );

      const outputs = [];
      runs.forEach((run, index) => {
        const item = ArtechFlow.h("div.artech-translation-item");
        item.append(
          ArtechFlow.h("div.artech-translation-source", { text: run.original.trim() }),
          ArtechFlow.h("label.artech-translation-label", { text: "ترجمهٔ انگلیسی" })
        );
        const field = ArtechFlow.h("textarea.artech-input.artech-textarea.artech-translation-output", {
          rows: 3,
          dir: "auto",
          spellcheck: true,
        });
        field.value = translations[index];
        outputs.push(field);
        item.append(field);
        el.append(item);
      });

      const actions = ArtechFlow.h("div.artech-row");
      const apply = ArtechFlow.h("button.artech-btn", {
        type: "button",
        text: "اعمال ترجمه",
        onclick: () => {
          if (!stillCurrent(ed, snapshot)) {
            ArtechFlow.closePopover();
            return ArtechFlow.toast("پرامپت تغییر کرده؛ دوباره ترجمه بگیر.");
          }
          let count = 0;
          for (let i = runs.length - 1; i >= 0; i--) {
            if (replaceRun(ed, runs[i].original, outputs[i].value)) count++;
          }
          ArtechFlow.closePopover();
          ArtechFlow.toast(count === runs.length ? "ترجمه اعمال شد. با Ctrl+Z برمی‌گردد." : "بخشی از ترجمه اعمال شد؛ متن پرامپت تغییر کرده بود.");
        },
      });
      const cancel = ArtechFlow.h("button.artech-btn.artech-btn-secondary", {
        type: "button",
        text: "انصراف",
        onclick: () => ArtechFlow.closePopover(),
      });
      actions.append(apply, cancel);
      el.append(actions);
    });
  }

  function showGoogleConsent(anchor, ed, snapshot, runs, localError = "") {
    ArtechFlow.openPopover(anchor, (el) => {
      el.append(
        ArtechFlow.h("div.artech-pop-title", { text: "اجازهٔ ترجمه با Google" }),
        ArtechFlow.h("p.artech-muted", {
          text: "مترجم محلی فارسی در دسترس نیست. فقط بخش‌های فارسی پرامپت برای ترجمه به Google Translate فرستاده می‌شوند؛ تا وقتی دکمهٔ ارسال را نزنی، چیزی فرستاده نمی‌شود.",
        })
      );
      if (localError) {
        el.append(ArtechFlow.h("p.artech-muted", { text: "ترجمهٔ محلی در دسترس نبود: " + localError }));
      }

      const consent = ArtechFlow.h("input", { type: "checkbox", id: "artech-google-consent" });
      const label = ArtechFlow.h("label.artech-consent", {
        htmlFor: "artech-google-consent",
        text: "اجازه می‌دهم متن فارسی برای ترجمه به Google ارسال شود.",
      });
      label.prepend(consent);
      el.append(label);

      const actions = ArtechFlow.h("div.artech-row");
      const send = ArtechFlow.h("button.artech-btn", {
        type: "button",
        text: "ارسال و پیش‌نمایش",
        onclick: async () => {
          if (!consent.checked || busy) return;
          busy = true;
          send.disabled = true;
          cancel.disabled = true;
          send.textContent = "در حال ترجمه…";
          try {
            const translations = await translateRuns(runs, { translate: viaGoogle });
            if (!stillCurrent(ed, snapshot)) throw new Error("پرامپت هنگام ترجمه تغییر کرد؛ دوباره امتحان کن.");
            ArtechFlow.closePopover();
            showPreview(anchor, ed, snapshot, runs, translations, "Google Translate");
          } catch (err) {
            ArtechFlow.toast(err.message || "ترجمه انجام نشد.", 5000);
          } finally {
            busy = false;
            send.disabled = !consent.checked;
            cancel.disabled = false;
            send.textContent = "ارسال و پیش‌نمایش";
          }
        },
      });
      send.disabled = true;
      consent.addEventListener("change", () => { send.disabled = !consent.checked || busy; });
      const cancel = ArtechFlow.h("button.artech-btn.artech-btn-secondary", {
        type: "button",
        text: "انصراف",
        onclick: () => ArtechFlow.closePopover(),
      });
      actions.append(send, cancel);
      el.append(actions);
    });
  }

  async function translatePrompt(anchor) {
    if (busy) return;
    const ed = ArtechFlow.editor();
    if (!ed) return ArtechFlow.toast("باکس پرامپت پیدا نشد.");
    const runs = persianRuns(ed);
    if (!runs.length) return ArtechFlow.toast("متن فارسی‌ای در پرامپت نیست.");

    const snapshot = ed.textContent;
    busy = true;
    try {
      let local = null;
      let localError = "";
      try {
        local = await onDevice();
      } catch (err) {
        localError = err?.message || "";
      }

      if (!local) {
        showGoogleConsent(anchor, ed, snapshot, runs, localError);
        return;
      }

      const translations = await translateRuns(runs, local);
      if (!stillCurrent(ed, snapshot)) throw new Error("پرامپت هنگام ترجمه تغییر کرد؛ دوباره امتحان کن.");
      showPreview(anchor, ed, snapshot, runs, translations, "مترجم محلی مرورگر");
    } catch (err) {
      ArtechFlow.toast(err.message || "ترجمه انجام نشد.", 5000);
    } finally {
      busy = false;
    }
  }

  ArtechFlow.define("translate", {
    start() {
      ArtechFlow.toolbar.add({
        id: "translate",
        order: 40,
        icon: ArtechFlow.icons.translate,
        title: "پیش‌نمایش ترجمهٔ فارسی به انگلیسی",
        onClick: translatePrompt,
      });
    },
    stop() {
      ArtechFlow.toolbar.remove("translate");
    },
  });
})();
