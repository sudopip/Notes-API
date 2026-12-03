# فاز ۸: Docker و نهایی‌سازی

## چه چیزی ساختیم؟
- `Dockerfile` چندمرحله‌ای (multi-stage)
- `.dockerignore`
- `docker-compose.yml` کامل: PostgreSQL، یک job برای migration، و خود API
- `.env.example` کامل‌شده (`API_PORT` و توضیح بیشتر)
- `README.md` کامل و حرفه‌ای (انگلیسی)

## مفاهیم اصلی
- **Image و Container**: image یک «قالب» فقط‌خواندنی است (کد + Node + وابستگی‌ها)؛ container
  یک نمونهٔ در حال اجرای آن است.
- **Multi-stage build**: چند `FROM` در یک Dockerfile. مرحلهٔ اول همه‌چیز (TypeScript، Nest CLI)
  را دارد تا کد را build کند؛ مرحلهٔ آخر فقط خروجی `dist/` و وابستگی‌های production را برمی‌دارد.
  نتیجه: image نهایی کوچک‌تر و امن‌تر (ابزارهای توسعه داخلش نیستند).
- **Layer cache**: Docker هر دستور را یک لایه ذخیره می‌کند. اول فقط `package*.json` را کپی
  می‌کنیم و `npm ci` می‌زنیم، بعد کد را. پس با تغییر کد، نصب وابستگی‌ها تکرار نمی‌شود.
- **Service name به‌عنوان host**: در شبکهٔ Compose، containerها همدیگر را با اسم سرویس پیدا
  می‌کنند. برای همین داخل Docker آدرس دیتابیس `postgres:5432` است، نه `localhost`.
- **healthcheck و depends_on**: `api` فقط وقتی بالا می‌آید که دیتابیس سالم باشد و migration
  با موفقیت تمام شده باشد (`service_completed_successfully`).

## مراحل Dockerfile
| مرحله | کار |
| --- | --- |
| `build` | `npm ci` (که Prisma Client را هم می‌سازد) و `npm run build` |
| `prod-deps` | `npm prune --omit=dev`: حذف وابستگی‌های توسعه |
| `runtime` | فقط `dist/` و `node_modules` production؛ اجرا با کاربر غیر root (`node`)؛ HEALTHCHECK روی `/api/v1/health` |

## چرا یک سرویس جدا برای migration؟
`prisma migrate deploy` به Prisma CLI نیاز دارد که وابستگی توسعه است و در image نهایی نیست.
سرویس `migrate` از مرحلهٔ `build` استفاده می‌کند، migrationها را اعمال می‌کند و خارج می‌شود.
این‌طوری image اصلی کوچک می‌ماند و migration دقیقاً یک بار، قبل از API، اجرا می‌شود.

## امنیت
- `.env` نه وارد git می‌شود (`.gitignore`) نه وارد image (`.dockerignore`).
- رازها (`JWT_SECRET`، `POSTGRES_PASSWORD`) فقط از محیط خوانده می‌شوند. اگر نباشند،
  `docker compose` با پیام واضح متوقف می‌شود (`${JWT_SECRET:?...}`).
- container با کاربر `node` اجرا می‌شود، نه root.

## بررسی‌هایی که انجام شد
- ساخت هر دو image (`build` و `runtime`)، اجرای کامل Compose: migration اعمال شد، API و
  PostgreSQL هر دو `healthy` شدند، ثبت‌نام، ساخت یادداشت، جستجو و `/api/docs` از داخل Docker
  کار کردند، و container با کاربر `node` اجرا شد.
- بدون `JWT_SECRET`، Compose با پیام «Set JWT_SECRET in .env» متوقف می‌شود.
- **نصب از صفر**: یک کپی تمیز از پروژه (بدون `node_modules`، `dist`، `.env`) گرفته شد و
  `npm ci`، lint، build، migration، ۴۳ تست unit و ۴۰ تست e2e همه پاس شدند.

(نکته: در محیط من Docker برای دسترسی به اینترنت به تنظیمات proxy نیاز داشت، پس برای build
یک کپی موقت از Dockerfile با تنظیمات proxy استفاده کردم. Dockerfile پروژهٔ تو دست‌نخورده و
بدون این تنظیمات است و روی سیستم عادی مستقیم کار می‌کند.)

## چطور خودت بررسی کنی
```bash
cp .env.example .env       # POSTGRES_PASSWORD و JWT_SECRET را عوض کن، DATABASE_URL را هماهنگ کن
docker compose up -d --build
docker compose ps          # api و postgres باید healthy باشند
# مرورگر: http://localhost:3000/api/docs
docker compose logs -f api
docker compose down
```
اگر قبلاً فقط دیتابیس را با `docker compose up -d` از فاز ۲ بالا آورده بودی، همان container
و volume دوباره استفاده می‌شوند. اگر پورت 3000 یا 5432 روی سیستمت اشغال است، `API_PORT` یا
`POSTGRES_PORT` را در `.env` عوض کن.

برای توسعه بدون Docker برای API:
```bash
docker compose up -d postgres
npm install
npm run prisma:deploy
npm run start:dev
npm run test:all
```
