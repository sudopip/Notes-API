# فاز ۱: راه‌اندازی پروژه

## چه چیزی ساختیم؟
یک پروژهٔ NestJS خالی ولی مرتب، با TypeScript در حالت strict، ESLint و Prettier،
Jest برای تست، مدیریت متغیرهای محیطی، پیشوند سراسری `/api/v1` و یک endpoint ساده
برای سلامت سرور: `GET /api/v1/health`.

## چرا NestJS 11 و نه 12؟
نسخهٔ ۱۲ فقط ESM است و پیش‌فرضش Vitest است، در حالی که مشخصات پروژه Jest می‌خواهد.
نسخهٔ ۱۱ پایدار است، با Jest و CommonJS بدون دردسر کار می‌کند و تقریباً همهٔ آموزش‌ها
و مستندات بر اساس آن هستند؛ برای یادگیری انتخاب امن‌تری است.

## مفاهیم اصلی (خیلی خلاصه)
- **Module**: یک «جعبه» که بخش‌های مرتبط (controller، service) را کنار هم نگه می‌دارد.
  `AppModule` ریشهٔ برنامه است و بقیهٔ ماژول‌ها (auth، notes، ...) در آن import می‌شوند.
- **Controller**: درخواست HTTP را می‌گیرد و پاسخ را برمی‌گرداند. منطق کسب‌وکار اینجا نیست.
- **Service (Provider)**: منطق اصلی و کار با دیتابیس اینجا است. Nest آن را با
  Dependency Injection به controller تزریق می‌کند.
- **Global prefix**: همهٔ مسیرها با `/api/v1` شروع می‌شوند تا بعداً بتوانیم v2 بسازیم.
- **ConfigModule**: فایل `.env` را می‌خواند. با `isGlobal: true` لازم نیست در هر ماژول
  دوباره import شود.

## فایل‌ها و مسئولیت‌شان
| فایل | مسئولیت |
| --- | --- |
| `src/main.ts` | نقطهٔ شروع: ساخت app، تنظیم پیشوند `/api/v1`، خواندن `PORT` و listen |
| `src/app.module.ts` | ماژول ریشه؛ فعلاً فقط `ConfigModule` و controller سلامت |
| `src/app.controller.ts` | endpoint `GET /api/v1/health` |
| `src/app.controller.spec.ts` | تست واحد controller |
| `test/app.e2e-spec.ts` | تست E2E: درخواست واقعی HTTP به برنامه |
| `test/jest-e2e.json` | تنظیمات Jest برای تست‌های E2E |
| `tsconfig.json` | تنظیمات TypeScript (`strict: true`) |
| `tsconfig.build.json` | تنظیمات build (فایل‌های تست را کنار می‌گذارد) |
| `eslint.config.mjs` | قوانین lint؛ `any` و Promise رهاشده خطا حساب می‌شوند |
| `.prettierrc` | قالب‌بندی کد |
| `nest-cli.json` | تنظیمات Nest CLI |
| `.env.example` | نمونهٔ متغیرهای محیطی (بدون راز) |
| `.gitignore` | `node_modules`، `dist` و `.env` وارد git نمی‌شوند |

پوشه‌های `auth/`، `users/`، `notes/`، `prisma/` و `common/` ساخته شده‌اند (با `.gitkeep`)
و در فازهای بعدی پر می‌شوند.

## پکیج‌های نصب‌شده
- اصلی: `@nestjs/common`، `@nestjs/core`، `@nestjs/platform-express`
- پیکربندی: `@nestjs/config`
- برای فازهای بعد (از الان نصب شدند): `@nestjs/jwt`، `@nestjs/passport`، `passport`،
  `passport-jwt`، `bcrypt`، `class-validator`، `class-transformer`، `@nestjs/swagger`
- Prisma در فاز ۲ نصب می‌شود.

## نکته‌های مهم کد
- در `main.ts` از `void bootstrap()` استفاده شده تا ESLint بداند Promise عمداً منتظر
  نمانده (قانون `no-floating-promises`).
- تست E2E همان `setGlobalPrefix` را صدا می‌زند تا آدرس‌ها مثل برنامهٔ واقعی باشند.

## چطور خودت بررسی کنی
```bash
npm install
npm run lint
npm run build
npm test
npm run test:e2e
npm run start:dev
curl http://localhost:3000/api/v1/health   # => {"status":"ok","timestamp":"..."}
curl -i http://localhost:3000/health        # => 404 (بدون پیشوند)
```
