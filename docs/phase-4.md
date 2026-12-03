# فاز ۴: CRUD یادداشت‌ها

## چه چیزی ساختیم؟
همهٔ مسیرها به توکن نیاز دارند:

| متد و مسیر | کار | کد موفق |
| --- | --- | --- |
| `POST /api/v1/notes` | ساخت یادداشت | 201 |
| `GET /api/v1/notes` | لیست یادداشت‌های خودم (سنجاق‌شده‌ها اول، بعد جدیدترین) | 200 |
| `GET /api/v1/notes/:id` | یک یادداشت | 200 |
| `PATCH /api/v1/notes/:id` | تغییر فقط فیلدهای ارسال‌شده | 200 |
| `DELETE /api/v1/notes/:id` | حذف | 204 |

جستجو، فیلتر و صفحه‌بندی در فاز ۵ اضافه می‌شوند.

## مفاهیم اصلی
- **CRUD**: Create، Read، Update، Delete؛ چهار عمل پایه روی یک منبع.
- **PATCH در برابر PUT**: PUT یعنی «کل منبع را جایگزین کن»؛ PATCH یعنی «فقط این فیلدها را عوض کن».
  ما PATCH داریم، پس `{"isPinned": true}` به‌تنهایی کافی است.
- **`PartialType`**: از `CreateNoteDto` یک DTO می‌سازد که همهٔ فیلدهایش اختیاری‌اند ولی همان
  قوانین اعتبارسنجی را دارند. تکرار کد نداریم.
- **Pipe**: قبل از controller ورودی را تبدیل یا بررسی می‌کند. `ParseUUIDPipe` اگر `:id` یک UUID
  معتبر نباشد خطای 400 می‌دهد (درخواست حتی به دیتابیس نمی‌رسد).

## قانون مالکیت (مهم‌ترین بخش این فاز)
مالکیت در **service** اجرا می‌شود، نه فقط در controller:
- `userId` همیشه از توکن می‌آید، هیچ‌وقت از body. اگر کسی `userId` در body بفرستد، چون در DTO
  نیست، `forbidNonWhitelisted` درخواست را با 400 رد می‌کند.
- همهٔ کوئری‌ها `userId` را در `where` دارند:
  - خواندن: `findFirst({ where: { id, userId } })`
  - تغییر: `update({ where: { id, userId } })`
  - حذف: `delete({ where: { id, userId } })`
- پس حتی اگر روزی کسی controller جدیدی بنویسد و چک را فراموش کند، service اجازه نمی‌دهد.
- **چرا 404 و نه 403؟** اگر برای یادداشت دیگران 403 بدهیم، مهاجم می‌فهمد آن id وجود دارد.
  با 404 یادداشتِ «مال دیگری» و «ناموجود» از بیرون یکسان‌اند.
- چک و تغییر در **یک کوئری** انجام می‌شود (نه «اول بخوان، بعد تغییر بده»)، پس بین چک و تغییر
  فاصله‌ای نیست که مشکل هم‌زمانی بسازد. اگر ردیفی پیدا نشود Prisma خطای `P2025` می‌دهد که
  به 404 تبدیلش می‌کنیم.

## قوانین اعتبارسنجی
- `title`: الزامی، حداکثر ۲۰۰ کاراکتر، فاصله‌های اول و آخر حذف می‌شوند (پس `"   "` رد می‌شود)
- `content`: الزامی، حداکثر ۲۰٬۰۰۰ کاراکتر
- `category`: اختیاری، حداکثر ۵۰ کاراکتر؛ در PATCH با `null` پاک می‌شود
- `isPinned`: اختیاری، باید boolean واقعی JSON باشد (`true`، نه `"true"`)

## فایل‌ها و مسئولیت‌شان
| فایل | مسئولیت |
| --- | --- |
| `src/notes/notes.module.ts` | ماژول یادداشت‌ها |
| `src/notes/notes.controller.ts` | پنج endpoint؛ guard روی کل کلاس |
| `src/notes/notes.service.ts` | منطق و کوئری‌ها، با قانون مالکیت |
| `src/notes/dto/create-note.dto.ts` | قوانین ورودی ساخت |
| `src/notes/dto/update-note.dto.ts` | همان قوانین، همه اختیاری |
| `src/common/transformers/trim.transformer.ts` | حذف فاصله‌های اول و آخر رشته‌ها |
| `src/notes/notes.service.spec.ts` | تست واحد: هر کوئری به `userId` محدود است |
| `test/notes.e2e-spec.ts` | تست HTTP با دو کاربر (alice و bob) |

## نکته‌های مهم کد
- `@UseGuards(JwtAuthGuard)` بالای کلاس یعنی همهٔ متدها محافظت‌شده‌اند.
- `@HttpCode(HttpStatus.NO_CONTENT)` روی delete: پاسخ 204 بدنه ندارد.
- `import type { Note }` در controller: نوع خروجی متدهای دکوریت‌شده (همان دلیل فاز ۳).
- `mapNotFound` فقط خطای `P2025` را به 404 تبدیل می‌کند؛ بقیهٔ خطاها (مثلاً قطع دیتابیس)
  دست‌نخورده بالا می‌روند و 500 می‌شوند.

## چطور خودت بررسی کنی
```bash
npm test && npm run test:e2e
npm run start:dev
```
یک توکن بگیر (`login` در فاز ۳) و:
```bash
T=<TOKEN>
API=http://localhost:3000/api/v1/notes

# ساخت
curl -X POST $API -H "Authorization: Bearer $T" -H 'Content-Type: application/json' \
  -d '{"title":"Shopping","content":"Milk","category":"home"}'

# لیست
curl $API -H "Authorization: Bearer $T"

# تغییر (id را از پاسخ ساخت بردار)
curl -X PATCH $API/<ID> -H "Authorization: Bearer $T" -H 'Content-Type: application/json' \
  -d '{"isPinned":true}'

# حذف → 204
curl -i -X DELETE $API/<ID> -H "Authorization: Bearer $T"

# id نامعتبر → 400
curl -i $API/abc -H "Authorization: Bearer $T"
```
برای امتحان مالکیت: با یک ایمیل دیگر ثبت‌نام کن و با توکن دوم یادداشت کاربر اول را بخواه؛ باید 404 بگیری.
