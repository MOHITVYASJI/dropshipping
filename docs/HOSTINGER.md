# Bazzimar ko Hostinger par deploy karna

Plan: Unlimited (3 GB RAM, 2 CPU), server location **Singapore** (database bhi Singapore me hai).
Database Neon par aur photos Neon storage me hi rahenge. Hostinger par sirf app chalega.
Render tab tak band mat karo jab tak naya domain poori tarah check na ho jaye.

## 1. Web app banao
hPanel → Websites → Add website → Web app → GitHub se `MOHITVYASJI/dropshipping`, branch `main`.

| Setting | Value |
|---|---|
| Framework | Next.js |
| Node version | 22.x |
| Package manager | npm |
| Build command | `npm run build` |
| Output directory | `.next` |
| Entry file | khali |

Build "TurbopackInternalError" se fail ho to build command `npm run build:webpack` kar do.

## 2. Environment variables
Values Render dashboard → shopeeasy-sg → Environment se copy karke sirf hPanel me daalo. Kisi chat ya GitHub me mat daalna.

Zaroori (Render wali hi value):
`DATABASE_URL`, `SESSION_SECRET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_BUCKET_NAME`, `S3_ENDPOINT`, `S3_REGION`,
`NEXT_PUBLIC_DEFAULT_REGION`, `HIDE_OPENFRONT_BRANDING`, `INTERNAL_GRAPHQL_TIMEOUT_MS`, `AUTOMATION_KEY`, `SUPPLIER_PUSH_KEY`

Naye (apne domain ke saath):
- `NEXT_PUBLIC_SITE_URL=https://bazzimar.com`
- `APP_URL=https://bazzimar.com`
- `SMTP_STORE_LINK=https://bazzimar.com`

**Mat daalo:** `COPY_FROM_DATABASE_URL`, `NODE_VERSION`.

Jab keys mil jayein: `CASHFREE_APP_ID`, `CASHFREE_SECRET_KEY`, `CASHFREE_ENV=production`, `GOOGLE_CLIENT_ID`,
`GOOGLE_CLIENT_SECRET`, `FAST2SMS_API_KEY`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM`,
`TELEGRAM_BOT_TOKEN`, `TELEGRAM_CHAT_ID`, `META_PIXEL_ID`.

`NEXT_PUBLIC_...` value badalne ke baad dobara **Redeploy** karna padta hai.

## 3. Domain
- Domain ko is web app se jodo aur SSL (https) on hone do.
- Google Cloud → OAuth redirect URI: `https://bazzimar.com/api/auth/google`
- Cashfree → webhook: `https://bazzimar.com/api/payment-webhooks/pp_cashfree_bazzimar`, aur domain whitelist karo.

## 4. Live hone ke baad check (ads se pehle)
1. Runtime log me `[warm-up] api 200` dikhe. Na dikhe to server `PORT` nahi de raha: automation aur abandoned-cart email nahi chalenge.
   Tab cron-job.org se har 5 minute `https://bazzimar.com/api/automations/tick?key=<AUTOMATION_KEY>` chalao.
2. Home, ek category, ek product, search kholo (phone aur laptop).
3. Ek asli COD order karo, dashboard me dikhe, phir cancel karo.
4. Online payment chalu ho to ₹1-10 ka asli order aur refund.
5. Dashboard se ek photo upload karo.
6. `https://bazzimar.com/sitemap.xml` me apna domain dikhe, phir Google Search Console me submit karo.

## Database migration
Naya migration aaye to Hostinger use apne aap nahi chalata. Deploy se pehle `npm run migrate` chalana hoga
(Render par start command ye khud karta hai). Abhi database up to date hai.

## Android app
`android/` wala app `https://bazzimar.com/` kholta hai. Domain live hone ke baad hi naya APK share karo.

## Wapas jaana ho
hPanel → Deployments → Roll back. Domain ka issue ho to Render wali site purane URL par chalti rahegi.
