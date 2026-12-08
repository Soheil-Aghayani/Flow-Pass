# Flow-Pass

**همراهِ Google Flow برای مدیریت پرامپت‌ها و ابزارهای کاربردی داخل صفحه**

فارسی | [English](#english)

Flow-Pass یک افزونهٔ چندمرورگری برای Google Flow است. پرامپت‌ها را در کتابخانهٔ محلی ذخیره و مرتب کنید، پیش از ترجمه متن را بازبینی کنید و ابزارهای تکمیلی را از نوار Flow در دسترس داشته باشید.

## دریافت نسخهٔ 1.10.0

[Chrome](releases/v1.10.0/Flow-Pass-Chrome-v1.10.0.zip) · [Edge](releases/v1.10.0/Flow-Pass-Edge-v1.10.0.zip) · [Firefox](releases/v1.10.0/Flow-Pass-Firefox-v1.10.0.zip) · [بستهٔ آماده‌سازی Safari](releases/v1.10.0/Flow-Pass-Safari-Packager-v1.10.0.zip)

[یادداشت‌های انتشار](releases/v1.10.0/RELEASE_NOTES.md) · [SHA-256](releases/v1.10.0/SHA256SUMS.txt)

## امکانات

- ذخیره، جست‌وجو، پوشه‌بندی، برچسب‌گذاری و علاقه‌مندکردن پرامپت‌ها
- ساخت قالب پرامپت با متغیرهایی مثل `{{subject}}`؛ مقداردهی و پیش‌نمایش هم‌زمان پیش از فرستادن به Flow
- خروجی و بازیابی JSON با حالت ادغام یا جایگزینی؛ فایل‌های پشتیبان نسخه‌های قبلی هم قابل واردکردن‌اند
- پیش‌نمایش ترجمهٔ فارسی به انگلیسی؛ در صورت نیاز، متن فقط پس از تأیید کاربر به Google Translate فرستاده می‌شود
- ابزارهای راست‌چین، پرامپت منفی، مدیریت و پیش‌نمایش تصویر مرجع، اعلان پایان ساخت و تلاش دوبارهٔ اختیاری
- روشن و خاموش‌کردن ابزارها از پنجرهٔ افزونه

## مرورگرهای پشتیبانی‌شده

- **Chrome و مرورگرهای مبتنی بر Chromium:** از بستهٔ Chrome استفاده کنید. Edge بستهٔ جداگانه دارد تا شناسهٔ نصب‌های قبلی Edge حفظ شود. Brave، Opera و Vivaldi باید اجازهٔ بارگذاری افزونهٔ محلی را بدهند.
- **Firefox دسکتاپ:** نسخهٔ 140 یا جدیدتر. **Firefox اندروید:** نسخهٔ 142 یا جدیدتر.
- **Safari:** نسخهٔ 17 یا جدیدتر. فایل Safari یک بستهٔ منبع برای ابزار Apple است و مستقیماً در Safari نصب نمی‌شود؛ برای توزیع عادی باید اپلیکیشن میزبان Safari ساخته و امضا شود.

## نصب محلی

بستهٔ مرورگر را از حالت فشرده خارج کنید و راهنمای `README.md` همان بسته را دنبال کنید. برای نصب عادی و به‌روزرسانی خودکار، افزونه باید در فروشگاه مربوط به هر مرورگر منتشر و تأیید شود. پیوندهای فروشگاهی هنوز در این نسخه ثبت نشده‌اند.

## حریم خصوصی

کتابخانهٔ پرامپت و تنظیمات در فضای ذخیره‌سازی افزونه و روی همان مرورگر می‌ماند. ترجمهٔ محلی در اولویت است؛ اگر در دسترس نباشد، متن انتخاب‌شده فقط پس از تأیید داخل افزونه به Google Translate ارسال می‌شود. در Firefox، اجازهٔ اختیاری محتوای وب نیز لازم است. افزونه حساب کاربری یا ابزار تحلیل‌گر ندارد.

افزونه IP را تغییر نمی‌دهد و دسترسی منطقه‌ای را تضمین نمی‌کند. محدودیت‌های Google Flow و شرایط استفادهٔ Google همچنان برقرارند.

## ساخت بسته‌ها از سورس

در Windows PowerShell، از پوشهٔ اصلی مخزن اجرا کنید:

```powershell
.\build.ps1 -Browser All
```

برای ساخت یک هدف مشخص، مثلاً `-Browser Firefox` را به‌کار ببرید. خروجی نسخه‌بندی‌شده، یادداشت انتشار و checksumها در `releases/v<version>/` ساخته می‌شوند. نسخه از `manifest.json` خوانده می‌شود.

## English

Flow-Pass is a cross-browser companion for Google Flow. It keeps a local prompt library, provides translation previews, and adds focused tools to the Flow page.

### Features

- Save, search, folder, tag, favorite, edit, and reuse prompts.
- Build reusable prompt templates with `{{subject}}` placeholders, fill values, and review the rendered preview before inserting it.
- Export and restore JSON backups with merge or replace; older backup files remain importable.
- Review Persian-to-English translations before applying them. Text is sent to Google Translate only after explicit consent when local translation is unavailable.
- Use RTL prompt support, negative prompts, reference-image helpers, completion notifications, and optional retries.

### Browser packages

Packages are provided for Chrome, Edge, Firefox, and Apple's Safari Web Extension Packager. Firefox desktop 140+ and Android 142+ are supported. Safari's ZIP is source for Apple's packager, not a directly installable extension; the resulting containing app must be built and signed for normal distribution. See the package README for installation details.

Store listings have not been submitted. Prompt data stays in browser storage; only text explicitly sent for online translation is shared with Google Translate. The extension does not change your IP address or guarantee access to Google Flow.
