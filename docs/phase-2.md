# فاز ۲: راه‌اندازی دیتابیس (PostgreSQL + Prisma)

## چه چیزی ساختیم؟
- یک PostgreSQL با Docker Compose (فعلاً فقط دیتابیس؛ خود برنامه در فاز ۸ اضافه می‌شود)
- Prisma 7: اسکیما، اولین migration، و کلاینت تایپ‌شده
- `PrismaService` و `PrismaModule` تا بقیهٔ برنامه بتواند با دیتابیس کار کند
- بررسی متغیرهای محیطی هنگام شروع برنامه
- endpoint سلامت حالا وضعیت دیتابیس را هم نشان می‌دهد

## مفاهیم اصلی
- **ORM و Prisma**: به‌جای نوشتن SQL خام، با کد TypeScript تایپ‌شده کوئری می‌زنیم
  (`prisma.note.findMany(...)`). اگر اسم فیلدی را اشتباه بنویسی، TypeScript همان لحظه خطا می‌دهد.
- **Schema** (`prisma/schema.prisma`): تنها منبع حقیقت دربارهٔ جدول‌ها.
- **Migration**: هر تغییر در اسکیما به یک فایل SQL نسخه‌دار در `prisma/migrations/` تبدیل می‌شود.
  این فایل‌ها وارد git می‌شوند تا دیتابیس همهٔ اعضای تیم و سرور production یکسان باشد.
- **Prisma Client**: کدی که Prisma از روی اسکیما تولید می‌کند (`src/generated/prisma`).
  تولیدی است، پس وارد git نمی‌شود و با `npm install` (اسکریپت `postinstall`) یا `npm run prisma:generate` ساخته می‌شود.
- **Driver adapter**: در Prisma 7 اتصال به دیتابیس از طریق یک adapter است؛ برای PostgreSQL
  از `@prisma/adapter-pg` استفاده می‌کنیم که روی درایور `pg` کار می‌کند.

## رابطهٔ User و Note
- **یک به چند (One-to-Many)**: هر کاربر چند یادداشت دارد، هر یادداشت دقیقاً مال یک کاربر است.
- ستون `notes.userId` یک **کلید خارجی (Foreign Key)** به `users.id` است. یعنی دیتابیس اجازه
  نمی‌دهد یادداشتی با `userId` ناموجود ساخته شود.
- `onDelete: Cascade`: اگر کاربری حذف شود، همهٔ یادداشت‌هایش هم خودکار حذف می‌شوند.
- `email` با `@unique` یک ایندکس یکتا دارد؛ ثبت ایمیل تکراری در خود دیتابیس رد می‌شود (خطای `P2002`).

## چرا این ایندکس‌ها؟
تقریباً همهٔ کوئری‌ها «یادداشت‌های همین کاربر» را می‌خواهند، پس ایندکس‌ها با `userId` شروع می‌شوند:
- `(userId, createdAt)` برای لیست صفحه‌بندی‌شده و مرتب بر اساس تاریخ
- `(userId, category)` برای فیلتر دسته‌بندی
- `(userId, isPinned)` برای فیلتر سنجاق‌شده‌ها

## چرا UUID برای id؟
id قابل حدس نیست (برخلاف 1، 2، 3) و در فاز‌های بعد با `ParseUUIDPipe` می‌توانیم id نامعتبر را
با خطای 400 رد کنیم.

## فایل‌ها و مسئولیت‌شان
| فایل | مسئولیت |
| --- | --- |
| `docker-compose.yml` | اجرای PostgreSQL 16 با volume دائمی و healthcheck |
| `prisma/schema.prisma` | مدل‌های `User` و `Note`، رابطه، ایندکس‌ها |
| `prisma/migrations/…_init/migration.sql` | SQL ساخت جدول‌ها (تولیدشده توسط Prisma) |
| `prisma.config.ts` | تنظیمات Prisma CLI (مسیر اسکیما، migrationها، `DATABASE_URL`) |
| `src/prisma/prisma.service.ts` | کلاینت Prisma به‌عنوان یک سرویس Nest؛ اتصال هنگام شروع، قطع هنگام خاموشی |
| `src/prisma/prisma.module.ts` | ماژول `@Global` تا همه‌جا قابل تزریق باشد |
| `src/config/env.validation.ts` | اگر `DATABASE_URL` نباشد یا `PORT` نامعتبر باشد، برنامه با پیام واضح بالا نمی‌آید |
| `test/database.e2e-spec.ts` | تست روی دیتابیس واقعی: پیش‌فرض‌ها، ایمیل یکتا، cascade، کلید خارجی |

## نکته‌های مهم کد
- `PrismaService extends PrismaClient`: پس سرویس‌های دیگر مستقیم `this.prisma.user...` صدا می‌زنند.
- `config.getOrThrow('DATABASE_URL')`: اگر مقدار نباشد همان اول خطا می‌دهد، نه وسط یک درخواست.
- اسکریپت‌های تست با `node --experimental-vm-modules` اجرا می‌شوند، چون Prisma 7 داخل خودش
  `import()` پویا دارد و Jest بدون این فلگ آن را اجرا نمی‌کند. هشدار «ExperimentalWarning» عادی است.
- `moduleNameMapper` در تنظیمات Jest پسوند `.js` را از importهای کلاینت تولیدی حذف می‌کند.

## اسکریپت‌های جدید
| دستور | کار |
| --- | --- |
| `npm run prisma:migrate -- --name <نام>` | ساخت و اعمال migration جدید (محیط توسعه) |
| `npm run prisma:deploy` | اعمال migrationهای موجود (production / Docker) |
| `npm run prisma:generate` | تولید دوبارهٔ Prisma Client |
| `npm run prisma:studio` | رابط گرافیکی برای دیدن داده‌ها |

## چطور خودت بررسی کنی
```bash
npm install                  # Prisma Client هم خودکار ساخته می‌شود
cp .env.example .env         # و POSTGRES_PASSWORD و DATABASE_URL را هماهنگ کن
docker compose up -d         # بالا آوردن PostgreSQL
npm run prisma:deploy        # ساخت جدول‌ها از روی migration
npm test && npm run test:e2e
npm run start:dev
curl http://localhost:3000/api/v1/health   # => {"status":"ok","database":"up",...}
npm run prisma:studio        # جدول‌های users و notes را ببین
```
اگر `.env` از فاز ۱ داری، خط‌های PostgreSQL و `DATABASE_URL` را از `.env.example` به آن اضافه کن.
