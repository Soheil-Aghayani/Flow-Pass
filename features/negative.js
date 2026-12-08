// Flow-Pass — negative prompt.
// Flow has no "avoid" field, so the saved list is written into the prompt as
// its own last line, "Avoid: …", when the user clicks the button — never twice.
(() => {
  "use strict";

  const { h } = FlowPass;
  let text = "";

  async function load() {
    const { negative } = await chrome.storage.local.get("negative");
    text = negative?.text || "";
  }

  const line = () => "Avoid: " + text.trim().replace(/[.\s]+$/, "") + ".";

  function build(el) {
    const input = h("textarea.flowpass-input.flowpass-textarea", {
      placeholder: "blurry, text, watermark, extra fingers",
      dir: "ltr",
      value: text,
    });
    const save = async () => {
      text = input.value;
      await chrome.storage.local.set({ negative: { text } });
    };
    input.addEventListener("change", save);

    el.append(
      h("div.flowpass-pop-title", { text: "پرامپت منفی" }),
      h("p.flowpass-muted", { text: "چیزهایی که نمی‌خواهید در خروجی باشد (به انگلیسی، با کاما جدا کنید). در خط جداگانه‌ای به انتهای پرامپت اضافه می‌شود." }),
      input,
      h("div.flowpass-row", {}, [
        h("button.flowpass-btn", {
          type: "button",
          text: "افزودن به پرامپت",
          onclick: async () => {
            await save();
            if (!text.trim()) return FlowPass.toast("اول متن را بنویسید.");
            if (FlowPass.promptText().includes(line())) return FlowPass.toast("قبلاً در پرامپت هست.");
            if (FlowPass.appendLine(line())) {
              FlowPass.closePopover();
              FlowPass.toast("پرامپت منفی اضافه شد.", 1600);
            }
          },
        }),
      ])
    );
  }

  FlowPass.define("negative", {
    start() {
      FlowPass.toolbar.add({
        id: "negative",
        order: 50,
        icon: FlowPass.icons.negative,
        title: "پرامپت منفی",
        onClick: (btn) => FlowPass.openPopover(btn, async (el) => {
          await load();
          build(el);
        }),
      });
    },
    stop() {
      FlowPass.toolbar.remove("negative");
    },
  });
})();
