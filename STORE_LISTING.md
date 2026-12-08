# Store listing and project description

## GitHub repository description

Cross-browser companion for Google Flow: organize prompts, review translations, and use focused in-page tools.

Suggested topics: `google-flow`, `browser-extension`, `chrome-extension`, `microsoft-edge`, `firefox-addon`, `safari-extension`, `prompt-library`.

## Store title

Flow-Pass

## Short description — English

A cross-browser Google Flow companion for prompt templates, library management, translation previews, and in-page tools.

## Short description — فارسی

افزونهٔ Google Flow برای ساخت قالب پرامپت، مدیریت کتابخانه، پیش‌نمایش ترجمه و ابزارهای داخل صفحه.

## Full description — English

Flow-Pass adds a practical prompt toolkit to Google Flow. Save and organize prompts in a personal library, search by title or content, add folders and tags, mark favorites, and insert a prompt into Flow when you need it. Create reusable templates with `{{subject}}`-style variables, fill them in, and review the result before insertion. Export a JSON backup or restore one by merging or replacing the current library.

Review translation previews before applying them. Flow-Pass prefers on-device translation where available. If it is unavailable, the selected Persian text is sent to Google Translate only after you confirm the request. Firefox also asks for its optional website-content permission.

The in-page toolbar includes Persian right-to-left prompt support, a negative-prompt helper, reference-image tools, generation notifications, and optional automatic retries. Tools can be switched on or off from the extension popup.

Flow-Pass does not change your IP address and cannot guarantee access to Google Flow. Google account, regional availability, and service restrictions remain controlled by Google.

## Full description — فارسی

Flow-Pass ابزارهای تکمیلی را به Google Flow اضافه می‌کند. پرامپت‌ها را در کتابخانهٔ شخصی ذخیره، جست‌وجو و دسته‌بندی کنید؛ برایشان پوشه و برچسب بگذارید، موارد دلخواه را علامت بزنید و هنگام نیاز به Flow بفرستید. قالب‌هایی با متغیرهایی مثل `{{subject}}` بسازید، مقدارها را وارد کنید و پیش‌نمایش نهایی را قبل از درج ببینید. از کتابخانه خروجی JSON بگیرید یا نسخهٔ پشتیبان را با ادغام یا جایگزینی بازیابی کنید.

پیش از اعمال ترجمه، متن و نتیجه را بازبینی کنید. Flow-Pass در صورت امکان از ترجمهٔ محلی استفاده می‌کند. اگر این قابلیت در دسترس نباشد، متن فارسی انتخاب‌شده فقط پس از تأیید شما به Google Translate فرستاده می‌شود. Firefox برای این کار اجازهٔ اختیاری محتوای وب را هم درخواست می‌کند.

نوار ابزار صفحه شامل راست‌چین‌کردن پرامپت فارسی، ابزار پرامپت منفی، مدیریت تصویر مرجع، اعلان پایان ساخت و تلاش دوبارهٔ اختیاری است. می‌توانید هر ابزار را از پنجرهٔ افزونه روشن یا خاموش کنید.

Flow-Pass آدرس IP را تغییر نمی‌دهد و دسترسی به Google Flow را تضمین نمی‌کند. محدودیت‌های منطقه‌ای و شرایط حساب و سرویس را Google تعیین می‌کند.

## Privacy disclosure

- Prompt library and extension settings are stored locally by the browser.
- No account, advertising, or analytics service is included.
- Only the text selected for online translation is sent to Google Translate, after an explicit user action and consent.
- The extension checks the public Flow-Pass manifest on GitHub for updates in Chrome and Edge builds; this request does not include prompt text.
- Firefox declares optional `websiteContent` permission for online translation consent.

## Permission explanations

| Permission | Purpose |
| --- | --- |
| `scripting` | Register or remove the Flow helper and interact with the current Flow page. |
| `storage` | Keep local settings and the prompt library in the browser. |
| `notifications` | Show generation-completion notifications when enabled. |
| `flow.google.com` | Add the extension tools to Google Flow. |
| `translate.googleapis.com` | Translate selected text after the user requests online translation. |
| `raw.githubusercontent.com` | Read the public Flow-Pass version manifest for the update indicator in Chrome and Edge. |
