# فاز ۳: احراز هویت (Authentication)

## چه چیزی ساختیم؟
- `POST /api/v1/auth/register`: ثبت‌نام، هش کردن رمز با bcrypt، برگرداندن توکن
- `POST /api/v1/auth/login`: ورود و گرفتن توکن JWT
- `GET /api/v1/auth/me`: اطلاعات کاربر صاحب توکن (محافظت‌شده)
- `POST /api/v1/auth/logout`: خروج (محافظت‌شده؛ توضیح پایین را ببین)
- `JwtAuthGuard` و دکوریتور `@CurrentUser()` برای مسیرهای محافظت‌شده
- `ValidationPipe` سراسری با `whitelist`، `forbidNonWhitelisted` و `transform`
  (طبق مشخصات مال فاز ۶ بود، ولی بدون آن اعتبارسنجی ایمیل و رمز در ثبت‌نام کار نمی‌کرد؛
  پس همین حالا اضافه شد. فاز ۶ مدیریت خطا و Swagger را کامل می‌کند.)

## مفاهیم اصلی
- **هش رمز (bcrypt)**: هش یک‌طرفه است؛ از هش نمی‌شود رمز را برگرداند. هنگام ورود، رمز
  واردشده را با هش مقایسه می‌کنیم (`bcrypt.compare`). bcrypt عمداً کند است (`salt rounds = 10`)
  تا حدس زدن رمز با زور (brute force) گران شود، و برای هر رمز یک salt تصادفی می‌سازد.
- **JWT**: یک رشتهٔ امضاشده با سه بخش `header.payload.signature`. داخل payload فقط `sub`
  (شناسهٔ کاربر) و `email` است. سرور با `JWT_SECRET` امضا را بررسی می‌کند؛ اگر کسی payload را
  تغییر دهد امضا نامعتبر می‌شود. payload رمزنگاری **نشده**، پس هرگز چیز محرمانه داخلش نگذار.
- **Passport و Strategy**: Passport کتابخانهٔ احراز هویت است؛ `JwtStrategy` به آن می‌گوید
  توکن را از هدر `Authorization: Bearer <token>` بخوان، امضا و تاریخ انقضا را چک کن، و نتیجهٔ
  `validate()` را در `request.user` بگذار.
- **Guard**: قبل از اجرای controller تصمیم می‌گیرد درخواست اجازه دارد یا نه. `JwtAuthGuard`
  بدون توکن معتبر خطای 401 می‌دهد.
- **DTO**: کلاسی که شکل ورودی را تعریف می‌کند. دکوریتورهای class-validator قوانین را می‌گویند
  (`@IsEmail`، `@MinLength(8)`) و `ValidationPipe` قبل از رسیدن به controller اجرا‌یشان می‌کند.

## دربارهٔ logout
JWT «بی‌حالت» (stateless) است: سرور هیچ session‌ای نگه نمی‌دارد که پاکش کند. پس logout یعنی
کلاینت توکن را دور بیندازد. خود توکن تا زمان انقضا (`JWT_EXPIRES_IN`، پیش‌فرض ۱ ساعت) معتبر
می‌ماند. باطل کردن واقعی توکن نیاز به blacklist یا refresh token دارد که طبق مشخصات در این نسخه نیست.

## تصمیم‌های امنیتی
- رمز خام هیچ‌جا ذخیره نمی‌شود؛ فقط هش.
- هش رمز هرگز در پاسخ API نمی‌آید: `UsersService` با `select` ستون `password` را کنار می‌گذارد
  و فقط `findByEmailWithPassword` (برای چک کردن رمز) آن را برمی‌گرداند.
- ایمیل قبل از ذخیره `trim` و کوچک می‌شود، پس `Ali@Example.com` و `ali@example.com` یکی‌اند.
- ایمیل تکراری → 409. حتی اگر دو درخواست هم‌زمان برسند، ایندکس یکتای دیتابیس (`P2002`) جلویش را می‌گیرد.
- برای «ایمیل ناموجود» و «رمز اشتباه» یک پیام یکسان (`Invalid email or password`) و زمان پاسخ
  تقریباً یکسان (مقایسه با یک هش ساختگی) برمی‌گردد تا نشود فهمید چه ایمیل‌هایی ثبت شده‌اند.
- `JWT_SECRET` باید حداقل ۳۲ کاراکتر باشد، وگرنه برنامه بالا نمی‌آید.
- حداکثر طول رمز ۷۲ است، چون bcrypt فقط ۷۲ بایت اول را استفاده می‌کند.

## فایل‌ها و مسئولیت‌شان
| فایل | مسئولیت |
| --- | --- |
| `src/app.setup.ts` | پیشوند `/api/v1` و `ValidationPipe`؛ مشترک بین `main.ts` و تست‌ها |
| `src/users/users.service.ts` | کار با جدول users؛ نوع `PublicUser` (کاربر بدون رمز) |
| `src/users/users.module.ts` | ماژول کاربران؛ `UsersService` را export می‌کند |
| `src/auth/auth.module.ts` | تنظیم `JwtModule` از روی `.env`، ثبت controller، service و strategy |
| `src/auth/auth.controller.ts` | چهار endpoint؛ فقط HTTP، بدون منطق |
| `src/auth/auth.service.ts` | منطق اصلی: هش، بررسی رمز، ساخت توکن |
| `src/auth/auth.types.ts` | نوع‌های `JwtPayload`، `AuthenticatedUser`، `AuthResponse` |
| `src/auth/dto/register.dto.ts`، `login.dto.ts` | قوانین اعتبارسنجی ورودی |
| `src/auth/strategies/jwt.strategy.ts` | بررسی توکن و ساخت `request.user` |
| `src/auth/guards/jwt-auth.guard.ts` | محافظت از مسیرها |
| `src/common/decorators/current-user.decorator.ts` | `@CurrentUser()` برای گرفتن کاربر جاری |
| `src/config/env.validation.ts` | حالا `JWT_SECRET` و `JWT_EXPIRES_IN` را هم چک می‌کند |
| `src/auth/auth.service.spec.ts` | تست واحد AuthService با fake (بدون دیتابیس) |
| `test/auth.e2e-spec.ts` | تست HTTP کامل روی دیتابیس واقعی |

## نکته‌های مهم کد
- `import type { AuthenticatedUser }` در controller: وقتی یک interface در پارامتر یک متد
  دکوریت‌شده می‌آید، TypeScript (با `isolatedModules`) می‌خواهد با `import type` وارد شود،
  چون interface در زمان اجرا وجود ندارد.
- `const { password: _password, ...publicUser } = user;` فیلد رمز را جدا می‌کند و بقیه را
  نگه می‌دارد. `_` اول اسم یعنی «عمداً استفاده نشده» (قانون ESLint برایش تنظیم شد).
- `@HttpCode(200)` روی login: POST به‌طور پیش‌فرض 201 برمی‌گرداند، ولی login چیزی نمی‌سازد.

## چطور خودت بررسی کنی
اول این دو خط را به `.env` اضافه کن (مقدار secret را خودت بساز):
```bash
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
# JWT_SECRET=<خروجی دستور بالا>
# JWT_EXPIRES_IN=3600
```
بعد:
```bash
npm test && npm run test:e2e
npm run start:dev

# ثبت‌نام
curl -X POST http://localhost:3000/api/v1/auth/register \
  -H 'Content-Type: application/json' \
  -d '{"email":"ali@example.com","password":"password123"}'

# ورود (accessToken را از پاسخ کپی کن)
curl -X POST http://localhost:3000/api/v1/auth/login \
  -H 'Content-Type: application/json' \
  -d '{"email":"ali@example.com","password":"password123"}'

# کاربر جاری
curl http://localhost:3000/api/v1/auth/me -H 'Authorization: Bearer <TOKEN>'

# بدون توکن → 401
curl -i http://localhost:3000/api/v1/auth/me

# ورودی نامعتبر و فیلد اضافه → 400 با لیست خطاها
curl -X POST http://localhost:3000/api/v1/auth/register \
  -H 'Content-Type: application/json' -d '{"email":"x","password":"1","role":"admin"}'
```
با `npm run prisma:studio` می‌توانی ببینی ستون password فقط هش است.
