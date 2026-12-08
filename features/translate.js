// Flow-Pass — translate Persian prompt text with review before applying it.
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
    if (state !== "available") FlowPass.toast("در حال دریافت بستهٔ ترجمهٔ محلی…", 8000);
    translator = await Translator.create(OPTIONS);
    return translator;
  }

  async function viaGoogle(text) {
    const res = await chrome.runtime.sendMessage({ type: "flowpass-translate", text });
    if (res?.code === "firefox-data-consent-required") {
      throw new Error("برای ترجمهٔ آنلاین در Firefox، popup افزونه را باز کن و اجازهٔ ارسال متن را فعال کن.");
    }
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
    FlowPass.openPopover(anchor, (el) => {
      el.append(
        FlowPass.h("div.flowpass-pop-title", { text: "پیش‌نمایش ترجمه" }),
        FlowPass.h("p.flowpass-muted", {
          text: provider + "؛ نتیجه را بررسی یا ویرایش کن، بعد «اعمال ترجمه» را بزن.",
        })
      );

      const outputs = [];
      runs.forEach((run, index) => {
        const item = FlowPass.h("div.flowpass-translation-item");
        item.append(
          FlowPass.h("div.flowpass-translation-source", { text: run.original.trim() }),
          FlowPass.h("label.flowpass-translation-label", { text: "ترجمهٔ انگلیسی" })
        );
        const field = FlowPass.h("textarea.flowpass-input.flowpass-textarea.flowpass-translation-output", {
          rows: 3,
          dir: "auto",
          spellcheck: true,
        });
        field.value = translations[index];
        outputs.push(field);
        item.append(field);
        el.append(item);
      });

      const actions = FlowPass.h("div.flowpass-row");
      const apply = FlowPass.h("button.flowpass-btn", {
        type: "button",
        text: "اعمال ترجمه",
        onclick: () => {
          if (!stillCurrent(ed, snapshot)) {
            FlowPass.closePopover();
            return FlowPass.toast("پرامپت تغییر کرده؛ دوباره ترجمه بگیر.");
          }
          let count = 0;
          for (let i = runs.length - 1; i >= 0; i--) {
            if (replaceRun(ed, runs[i].original, outputs[i].value)) count++;
          }
          FlowPass.closePopover();
          FlowPass.toast(count === runs.length ? "ترجمه اعمال شد. با Ctrl+Z برمی‌گردد." : "بخشی از ترجمه اعمال شد؛ متن پرامپت تغییر کرده بود.");
        },
      });
      const cancel = FlowPass.h("button.flowpass-btn.flowpass-btn-secondary", {
        type: "button",
        text: "انصراف",
        onclick: () => FlowPass.closePopover(),
      });
      actions.append(apply, cancel);
      el.append(actions);
    });
  }

  function showGoogleConsent(anchor, ed, snapshot, runs, localError = "") {
    FlowPass.openPopover(anchor, (el) => {
      el.append(
        FlowPass.h("div.flowpass-pop-title", { text: "اجازهٔ ترجمه با Google" }),
        FlowPass.h("p.flowpass-muted", {
          text: "مترجم محلی فارسی در دسترس نیست. فقط بخش‌های فارسی پرامپت برای ترجمه به Google Translate فرستاده می‌شوند؛ تا وقتی دکمهٔ ارسال را نزنی، چیزی فرستاده نمی‌شود.",
        })
      );
      if (localError) {
        el.append(FlowPass.h("p.flowpass-muted", { text: "ترجمهٔ محلی در دسترس نبود: " + localError }));
      }

      const consent = FlowPass.h("input", { type: "checkbox", id: "flowpass-google-consent" });
      const label = FlowPass.h("label.flowpass-consent", {
        htmlFor: "flowpass-google-consent",
        text: "اجازه می‌دهم متن فارسی برای ترجمه به Google ارسال شود.",
      });
      label.prepend(consent);
      el.append(label);

      const actions = FlowPass.h("div.flowpass-row");
      const send = FlowPass.h("button.flowpass-btn", {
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
            FlowPass.closePopover();
            showPreview(anchor, ed, snapshot, runs, translations, "Google Translate");
          } catch (err) {
            FlowPass.toast(err.message || "ترجمه انجام نشد.", 5000);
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
      const cancel = FlowPass.h("button.flowpass-btn.flowpass-btn-secondary", {
        type: "button",
        text: "انصراف",
        onclick: () => FlowPass.closePopover(),
      });
      actions.append(send, cancel);
      el.append(actions);
    });
  }

  async function translatePrompt(anchor) {
    if (busy) return;
    const ed = FlowPass.editor();
    if (!ed) return FlowPass.toast("باکس پرامپت پیدا نشد.");
    const runs = persianRuns(ed);
    if (!runs.length) return FlowPass.toast("متن فارسی‌ای در پرامپت نیست.");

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
      FlowPass.toast(err.message || "ترجمه انجام نشد.", 5000);
    } finally {
      busy = false;
    }
  }

  FlowPass.define("translate", {
    start() {
      FlowPass.toolbar.add({
        id: "translate",
        order: 40,
        icon: FlowPass.icons.translate,
        title: "پیش‌نمایش ترجمهٔ فارسی به انگلیسی",
        onClick: translatePrompt,
      });
    },
    stop() {
      FlowPass.toolbar.remove("translate");
    },
  });
})();
