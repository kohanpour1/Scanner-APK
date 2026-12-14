# سهمیه آرد — دانلود نسخه ۲.۰.۰

این مخزن فقط برای دانلود است. کد برنامه و کلید امضا اینجا نیستند.

## نصب گوشی

https://github.com/kohanpour1/Scanner-APK/releases/download/v2.0.0/Sahmieh-Ard-2.0.0-bazaar.apk

- بسته: `ir.keyhansaze.scanner`
- نسخه: 2.0.0 (versionCode 3)
- امضا: کلید اختصاصی کافه‌بازار، نه کلید دیباگ (v1 + v2 + v3)
- گواهی: CN=Sahmieh Ard
- SHA1: `D8:98:5F:BF:CF:88:28:6C:9D:9B:AB:CB:40:30:99:A3:41:10:2C:09`
- SHA256 گواهی: `C4:FC:B1:D3:30:A7:9E:28:40:B8:43:B1:09:EF:1E:61:91:93:5D:8A:F9:8F:83:5B:9B:53:08:30:57:D3:2B:88`
- sha256 فایل: `f358b7072605e81614c963c8901451f480090f0ca70be36916a06e1d69d46a1e`

نسخه قبلی ۱.۱.۰ همچنان روی تگ v1.1.0 است.

ورود آزمایشی: `admin` / `admin` ، `factory` / `factory` ، `buyer` / `buyer`.
بعد از بارگذاری فایل سهمیه، برای هر خریدار یک کاربر بسازید و به کد خریدار وصل کنید.

## سرور ویندوز

https://github.com/kohanpour1/Scanner-APK/releases/download/v2.0.0/Sahmieh-Ard-Server.exe

فایل را اجرا کنید. کنار خودش `sync-data.json` ساخته می‌شود و آدرس شبکه را چاپ می‌کند.
در فایروال ویندوز پورت ۸۰۸۰ را باز کنید.
رمز اختیاری: `Sahmieh-Ard-Server.exe -token یک-رمز-طولانی`

sha256 فایل: `ecf401ea0eefa44b4a49f234abbd46c39e65c3d78caa146033534b5130463149`

## سرور لینوکس / VPS

فایل `server/sync-server.mjs` همین مخزن:

```bash
node server/sync-server.mjs
```

روی اینترنت:

```bash
SYNC_TOKEN=یک-رمز-طولانی node server/sync-server.mjs
```

در هر گوشی دکمه هاست را بزنید، آدرس مثل `http://192.168.1.20:8080` و در صورت نیاز رمز سرور را بگذارید، بعد همگام.

صفحه `http://IP:8080/` تعداد خریدار، ردیف سهمیه و اسکن را نشان می‌دهد.
