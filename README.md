# Baharan Language Academy

وب‌سایت و سامانهٔ آموزشی آکادمی زبان بهاران.

- وب‌سایت: https://baharanlanguageacademy.github.io/
- مخزن: https://github.com/baharanlanguageacademy/baharanlanguageacademy.github.io
- انتشار صفحات عمومی: GitHub Pages با هر Push به شاخهٔ main
- Backend: Cloudflare Worker
- Database: Cloudflare D1
- AI: Cloudflare Workers AI binding

## امکانات فعلی کد
- وب‌سایت فارسی و انگلیسی با طراحی واکنش‌گرا و لوگوی رسمی
- کاتالوگ دوره‌ها؛ نمایش دوره‌های منتشرشده از API
- ورود امن با PBKDF2 و نشست امضاشده
- نقش‌های owner، admin، developer و student
- ساخت و ویرایش و بایگانی دوره‌ها
- ثبت جلسات و لینک ویدیوی آپارات
- ثبت‌نام عمومی زبان‌آموز با انتخاب زبان هدف (انگلیسی، فرانسوی یا اسپانیایی) و هدف یادگیری؛ زبان انتخابی فقط برای مشاهده مدیر اصلی است و در عملکرد سایت دخالت ندارد
- پنل زبان‌آموز برای پروفایل، دوره‌های ثبت‌نام‌شده، لینک کلاس آنلاین و ویدیوهای آپارات
- نمایش اعضا، زبان انتخابی، آخرین ورود و فعالیت‌ها برای مدیر و برنامه‌نویس
- ساخت حساب کاربران و مدیران و فعال/غیرفعال‌سازی حساب
- تنظیمات آکادمی و تغییر رمز
- پنل مجزای برنامه‌نویس با پایش سلامت، فهرست کاربران، فعالیت اعضا و گزارش رخدادها (نسخه فعلی پایه است و توسعه تکمیلی در برنامه قرار دارد)
- کتابخانه کارت‌محور با عنوان، نویسنده، تصویر جلد از طریق لینک HTTPS و توضیحات؛ بدون بارگذاری فایل و بدون نیاز به R2
- دستیار هوشمند با Workers AI و ثبت تاریخچهٔ درخواست‌ها
- پوستهٔ روشن و تیره با رنگ صورتی هماهنگ با برند

## راه‌اندازی خودکار Backend
Workflow فایل `.github/workflows/deploy-worker.yml` با تغییرات پوشهٔ `worker`، ابتدا Migrationهای D1 و سپس Worker را منتشر می‌کند.

برای فعال شدن این Workflow، در GitHub > Settings > Secrets and variables > Actions دو Secret لازم است:
- `CLOUDFLARE_API_TOKEN`: توکن API با دسترسی ویرایش Workers و D1 در حساب مربوط
- `CLOUDFLARE_ACCOUNT_ID`: شناسه حساب Cloudflare

Worker همچنین به دو Secret امن در تنظیمات خودش نیاز دارد:
- `JWT_SECRET`
- `BOOTSTRAP_SECRET`

اگر این دو Secret از قبل روی Worker تنظیم شده باشند، Deploy آن‌ها را حفظ می‌کند. در غیر این صورت، باید یک‌بار در تنظیمات Worker ساخته شوند. پس از Deploy، وضعیت `authConfigured` در `/api/health` باید true باشد.

## راه‌اندازی پایگاه داده
Migrationها در `worker/migrations/` نگهداری می‌شوند:
- `0001_initial.sql`
- `0002_academy_operations.sql`

Workflow آن‌ها را با Wrangler روی D1 از راه دور اجرا می‌کند. اجرای موفق مرحلهٔ `Apply D1 migrations` نشانهٔ آماده شدن ساختار پایگاه داده است.

## ورود اولیه و امنیت
- حساب owner از فرم راه‌اندازی اولیه در `login.html` ساخته می‌شود.
- رمز اولیه باید حداقل ۱۲ کاراکتر باشد.
- owner از داخل پنل برای مدیر، برنامه‌نویس و زبان‌آموز حساب می‌سازد.
- رمزهای پیش‌فرض و مشترک در کد قرار داده نشده‌اند.
- پس از ساخت owner، کلید راه‌اندازی اولیه را از Worker حذف کنید.

## آدرس‌ها
- ورود: https://baharanlanguageacademy.github.io/login.html
- پنل مدیریت: https://baharanlanguageacademy.github.io/dashboard.html
- پنل برنامه‌نویس: https://baharanlanguageacademy.github.io/developer.html
- سلامت Backend: https://baharan-academy-api.baharanlanguageacademy.workers.dev/api/health

## محدودیت‌های تحویل
در این نسخه کلاس زنده از طریق لینک سرویس بیرونی (مانند Google Meet یا Zoom) ارائه می‌شود؛ سامانه میزبان تماس تصویری نیست. درگاه پرداخت و پیامک/ایمیل تراکنشی تا زمان اتصال سرویس‌دهنده و آزمون نهایی فعال محسوب نمی‌شوند. ویدیوهای ضبط‌شده از طریق لینک آپارات نمایش داده می‌شوند. ثبت‌نام خودکار فقط برای دوره‌های رایگان یا بدون شهریه انجام می‌شود؛ دوره‌های دارای مبلغ مشخص پس از هماهنگی با آکادمی توسط مدیر فعال می‌شوند.
