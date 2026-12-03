# فاز ۶: اعتبارسنجی، مدیریت خطا و مستندات (Swagger)

## چه چیزی ساختیم؟
- **ValidationPipe سراسری**: در فاز ۳ با `whitelist`، `forbidNonWhitelisted` و `transform` اضافه شده بود.
- **فیلتر خطای سراسری** (`AllExceptionsFilter`): همهٔ خطاها یک شکل دارند.
- **Swagger** در `http://localhost:3000/api/docs` با دکمهٔ Authorize برای توکن JWT.
  نسخهٔ JSON خام (OpenAPI) هم در `/api/docs-json` است.

## شکل یکسان خطا
هر خطایی، از هر جای برنامه:
```json
{
  "statusCode": 400,
  "error": "Bad Request",
  "message": ["title must not be empty"],
  "path": "/api/v1/notes",
  "timestamp": "2026-12-03T08:00:00.000Z"
}
```
- `message` برای خطاهای اعتبارسنجی یک **لیست** است (همهٔ مشکلات با هم)، و در بقیهٔ موارد یک رشته.
- خطاهای پیش‌بینی‌نشده (مثلاً قطع دیتابیس) → 500 با پیام کلی `Internal server error`.
  جزئیات واقعی (SQL، stack trace) فقط در لاگ سرور نوشته می‌شود، نه در پاسخ؛ چون اطلاعات
  داخلی نباید به کاربر یا مهاجم برسد.
- اگر یک خطای Prisma در service مدیریت نشده باشد، فیلتر به‌عنوان تور ایمنی `P2002` را به 409
  و `P2025` را به 404 تبدیل می‌کند.

## کدهای وضعیت HTTP در این API
| کد | کی |
| --- | --- |
| 200 OK | خواندن، تغییر، login، logout |
| 201 Created | register، ساخت یادداشت |
| 204 No Content | حذف یادداشت |
| 400 Bad Request | ورودی نامعتبر، فیلد ناشناخته، id غیر UUID، query نامعتبر |
| 401 Unauthorized | توکن نیست، نامعتبر یا منقضی است؛ یا رمز اشتباه |
| 404 Not Found | یادداشت نیست یا مال کس دیگری است؛ مسیر ناموجود |
| 409 Conflict | ایمیل تکراری |
| 500 | خطای پیش‌بینی‌نشده |

## مفاهیم اصلی
- **Exception Filter**: آخرین ایستگاه یک درخواست وقتی خطا رخ می‌دهد. `@Catch()` بدون آرگومان
  یعنی «همهٔ خطاها را بگیر». ما در service خطاهای معنی‌دار پرتاب می‌کنیم (`NotFoundException`)
  و فیلتر فقط آن‌ها را به JSON یکدست تبدیل می‌کند.
- **OpenAPI و Swagger**: OpenAPI یک استاندارد برای توصیف API است؛ Swagger UI از روی آن یک صفحهٔ
  تعاملی می‌سازد. Nest توضیحات را از دکوریتورهای `@Api...` و از کلاس‌های DTO می‌خواند.
- **چرا کلاس‌های `*ResponseDto`؟** interfaceها و نوع‌های Prisma در زمان اجرا وجود ندارند، پس
  Swagger نمی‌تواند آن‌ها را ببیند. کلاس‌های پاسخ فقط برای مستندات‌اند و با `implements`
  تضمین می‌کنیم با نوع واقعی یکی بمانند (اگر فیلدی به مدل اضافه شود، TypeScript خطا می‌دهد).

## چطور در Swagger تست کنی
1. `npm run start:dev` و باز کردن `http://localhost:3000/api/docs`
2. `POST /auth/register` یا `/auth/login` → Try it out → Execute
3. مقدار `accessToken` را کپی کن
4. دکمهٔ **Authorize** بالای صفحه → توکن را بچسبان (بدون کلمهٔ Bearer) → Authorize
5. حالا endpointهای Notes را مستقیم امتحان کن. توکن با reload صفحه هم می‌ماند.

## فایل‌ها و مسئولیت‌شان
| فایل | مسئولیت |
| --- | --- |
| `src/common/filters/all-exceptions.filter.ts` | تبدیل هر خطا به شکل یکسان؛ لاگ خطاهای 500 |
| `src/common/dto/error-response.dto.ts` | توصیف شکل خطا برای Swagger |
| `src/swagger.ts` | تنظیم Swagger، عنوان، Bearer auth، مسیر `/api/docs` |
| `src/app.setup.ts` | حالا فیلتر خطا را هم ثبت می‌کند |
| `src/main.ts` | `setupSwagger(app)` و چاپ آدرس مستندات |
| `src/users/dto/user-response.dto.ts` | شکل کاربر در پاسخ‌ها |
| `src/auth/dto/auth-response.dto.ts` | شکل پاسخ register/login و logout |
| `src/notes/dto/note-response.dto.ts` | شکل یادداشت و لیست صفحه‌بندی‌شده |
| همهٔ DTOهای ورودی و controllerها | دکوریتورهای `@ApiProperty`، `@ApiOperation`، `@Api...Response` |
| `src/common/filters/all-exceptions.filter.spec.ts` | تست واحد فیلتر |
| `test/errors-and-docs.e2e-spec.ts` | تست شکل خطاها و وجود همهٔ endpointها در Swagger |

## نکته‌های مهم کد
- دکوریتورهای `@Api...` رفتار برنامه را عوض نمی‌کنند؛ فقط توضیح‌اند.
- `@ApiBearerAuth()` روی کل `NotesController` و روی `me`/`logout` قفل کنار endpoint در Swagger می‌گذارد.
- `UpdateNoteDto` از `PartialType` پکیج `@nestjs/swagger` ساخته شده (فاز ۴)، برای همین در
  Swagger هم درست با فیلدهای اختیاری نشان داده می‌شود.
- Swagger عمداً در `configureApp` نیست تا تست‌های دیگر لازم نباشد مستندات را بسازند؛ تست
  مخصوص Swagger خودش `setupSwagger` را صدا می‌زند.

## چطور خودت بررسی کنی
```bash
npm test && npm run test:e2e
npm run start:dev
# مرورگر: http://localhost:3000/api/docs
curl -s http://localhost:3000/api/v1/notes            # 401 با شکل یکسان خطا
curl -s http://localhost:3000/api/v1/nothing-here     # 404 با شکل یکسان خطا
```
