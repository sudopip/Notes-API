# فاز ۵: جستجو، فیلتر و صفحه‌بندی

## چه چیزی ساختیم؟
- `GET /api/v1/notes` حالا این پارامترهای اختیاری را می‌پذیرد:

| پارامتر | معنی | مثال |
| --- | --- | --- |
| `category` | فقط این دسته (تطابق دقیق) | `?category=work` |
| `isPinned` | فقط سنجاق‌شده‌ها یا فقط سنجاق‌نشده‌ها | `?isPinned=true` |
| `search` | جستجو در عنوان یا متن، بدون حساسیت به حروف بزرگ و کوچک | `?search=meeting` |
| `page` | شمارهٔ صفحه، از ۱ (پیش‌فرض ۱) | `?page=2` |
| `limit` | تعداد در هر صفحه، ۱ تا ۱۰۰ (پیش‌فرض ۱۰) | `?limit=20` |

- `GET /api/v1/notes/search?q=keyword`: همان جستجو با کلیدواژهٔ الزامی `q`، که با همهٔ
  فیلترهای بالا هم ترکیب می‌شود (مثلاً `?q=meeting&category=work&page=2`).

**شکل پاسخ عوض شد.** لیست دیگر یک آرایهٔ ساده نیست:
```json
{
  "data": [ { "id": "...", "title": "...", "...": "..." } ],
  "meta": { "total": 23, "page": 3, "limit": 5, "totalPages": 5 }
}
```

## مفاهیم اصلی
- **صفحه‌بندی offset**: صفحهٔ `page` با اندازهٔ `limit` یعنی `skip = (page - 1) × limit`
  ردیف را رد کن و `limit` ردیف بردار (در SQL همان `OFFSET` و `LIMIT`).
- **`total` و `totalPages`**: کلاینت با این‌ها می‌فهمد چند صفحه هست و دکمهٔ «بعدی» را کی نشان دهد.
  کوئری لیست و کوئری شمارش در یک `$transaction` اجرا می‌شوند تا هر دو یک لحظه را نشان دهند.
- **ترتیب پایدار**: مرتب‌سازی بر اساس سنجاق، بعد تاریخ ساخت، و در آخر `id`. بدون معیار آخر،
  دو یادداشت با زمان یکسان ممکن بود بین صفحه‌ها جابه‌جا شوند یا تکرار شوند.
- **تبدیل query string**: هر چیزی در URL متن است (`"2"`، `"true"`). `@Type(() => Number)`
  متن را عدد می‌کند. برای boolean تبدیل دستی نوشتیم، چون در جاوااسکریپت `Boolean("false")`
  برابر `true` است؛ پس فقط دقیقاً `"true"` و `"false"` پذیرفته می‌شوند و بقیه 400 می‌گیرند.
- **جستجوی بدون حساسیت به حروف**: `contains` با `mode: 'insensitive'` در PostgreSQL به
  `ILIKE '%...%'` تبدیل می‌شود، روی `title` یا (`OR`) `content`.

## مالکیت همچنان حفظ است
`where` همیشه با `{ userId }` شروع می‌شود و فیلترها فقط **به آن اضافه** می‌شوند. پس جستجو هم
فقط در یادداشت‌های خودت انجام می‌شود (تست e2e این را چک می‌کند).

## چرا `?search=` و `/search?q=` هر دو؟
مشخصات هر دو را خواسته بود. هر دو از یک متد در service (`findAll`) استفاده می‌کنند؛ endpoint
جستجو فقط `q` را به `search` تبدیل می‌کند. پس منطق تکراری نداریم.

## فایل‌ها و مسئولیت‌شان
| فایل | مسئولیت |
| --- | --- |
| `src/notes/dto/list-notes-query.dto.ts` | قوانین و تبدیل پارامترهای لیست |
| `src/notes/dto/search-notes-query.dto.ts` | همان، به‌علاوهٔ `q` الزامی |
| `src/common/types/paginated.ts` | نوع پاسخ صفحه‌بندی‌شده `{ data, meta }` |
| `src/notes/notes.service.ts` | ساخت `where`، صفحه‌بندی، شمارش |
| `src/notes/notes.controller.ts` | `@Query()` روی لیست و endpoint جدید `search` |

## نکته‌های مهم کد
- `@Get('search')` **قبل از** `@Get(':id')` آمده. Nest مسیرها را به ترتیب تعریف بررسی می‌کند؛
  اگر برعکس بود، `search` به‌عنوان `:id` گرفته می‌شد و `ParseUUIDPipe` خطای 400 می‌داد.
- مقدار پیش‌فرض در خود کلاس DTO (`page: number = 1`) است. چون `transform: true` فعال است،
  `ValidationPipe` یک نمونهٔ واقعی از کلاس می‌سازد و پیش‌فرض‌ها اعمال می‌شوند.
- پارامتر ناشناخته (مثل `?sort=title`) به‌خاطر `forbidNonWhitelisted` خطای 400 می‌گیرد.
- ایندکس‌های `(userId, category)` و `(userId, isPinned)` از فاز ۲ به همین فیلترها کمک می‌کنند.
  جستجوی `ILIKE '%...%'` از ایندکس معمولی استفاده نمی‌کند؛ برای این پروژه کافی است، و اگر
  روزی داده خیلی زیاد شد، ایندکس `pg_trgm` یا full-text search راه‌حل بعدی است.

## چطور خودت بررسی کنی
```bash
npm test && npm run test:e2e
npm run start:dev
```
با یک توکن و چند یادداشت:
```bash
T=<TOKEN>
API=http://localhost:3000/api/v1/notes
curl "$API?limit=2&page=1" -H "Authorization: Bearer $T"
curl "$API?category=work" -H "Authorization: Bearer $T"
curl "$API?isPinned=true" -H "Authorization: Bearer $T"
curl "$API?search=meeting" -H "Authorization: Bearer $T"
curl "$API/search?q=meeting&category=work" -H "Authorization: Bearer $T"
curl -i "$API?limit=500" -H "Authorization: Bearer $T"        # 400
curl -i "$API/search" -H "Authorization: Bearer $T"           # 400 (q لازم است)
```
