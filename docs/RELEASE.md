# Як опублікувати poDorozi в App Store

Покроково, від нуля. Те, що можете зробити лише ви (оплата, паролі, підтвердження особи), позначено 👤.

Орієнтовні витрати на старт: Apple Developer $99 на рік. Supabase і збірки Expo на старті безкоштовні. SMS для входу за номером платні (Twilio, близько $0,2 за SMS в Україну), тому на старті можна запуститися з Apple і поштою.

---

## 1. Apple Developer 👤

1. На https://developer.apple.com/programs/enroll/ увійдіть своїм Apple ID і оформіть програму як **Individual** (фізособа). ФОП не потрібен.
2. Оплатіть $99. Підтвердження зазвичай займає від кількох годин до двох діб.
3. Після підтвердження відкрийте https://appstoreconnect.apple.com і прийміть угоди в розділі **Business** (там же заповнюються банківські й податкові дані, якщо колись будуть платні функції).

## 2. Supabase (сервер)

1. Зареєструйтеся на https://supabase.com, створіть проєкт **podorozi**, регіон **Central EU (Frankfurt)**. Пароль бази збережіть у менеджері паролів 👤.
2. На Mac встановіть інструменти:
   ```bash
   brew install supabase/tap/supabase
   ```
3. У папці проєкту:
   ```bash
   supabase login
   supabase link --project-ref ВАШ_REF        # REF видно в адресі проєкту
   supabase db push                          # створює таблиці, правила й функції
   psql "$(supabase status --output env | grep DB_URL)" -f supabase/seed.sql
   ```
   Або простіше: відкрийте в панелі **SQL Editor**, вставте вміст `supabase/migrations/20261205000000_init.sql`, натисніть Run, потім так само `supabase/seed.sql`.
4. **Database → Extensions**: переконайтеся, що увімкнено `pg_net` (для push-сповіщень).
5. Серверні функції:
   ```bash
   supabase functions deploy delete-account
   supabase functions deploy air-alert --no-verify-jwt
   ```
6. Тривога: отримайте безкоштовний токен на https://devs.alerts.in.ua і додайте:
   ```bash
   supabase secrets set ALERTS_IN_UA_TOKEN=ваш_токен
   ```
   Без токена все працює, просто банер тривоги не показується.
7. **Authentication → Providers**:
   - **Email**: увімкнено, «Confirm email» вимкнено.
   - **Apple**: увімкнути, у **Client IDs** вписати `com.katerynalenska.podorozi` (bundle id застосунку). Для входу в нативному застосунку більше нічого не треба.
   - **Phone** (за бажанням): потрібен Twilio. Якщо не вмикаєте, у `.env.local` поставте `EXPO_PUBLIC_PHONE_AUTH=off`.
8. **Authentication → Email Templates → Magic Link**: замініть текст, щоб у листі був код:
   ```html
   <h2>Код для входу в poDorozi</h2>
   <p>Ваш код: <strong>{{ .Token }}</strong></p>
   <p>Якщо ви не входили, просто проігноруйте цей лист.</p>
   ```
9. **Authentication → URL Configuration**: Site URL `podorozi://`.
10. **Project Settings → API**: скопіюйте **Project URL** і **anon public** ключ у `.env.local` (див. `.env.example`).
11. Щоденне прибирання старих чатів: **Database → Cron** (pg_cron) → новий запуск щодня о 04:00 з SQL `select public.purge_old_chats();`.

На безкоштовному тарифі Supabase призупиняє проєкт після тижня без запитів. Коли з'являться користувачі, варто перейти на Pro ($25 на місяць).

## 3. Сторінки правил і конфіденційності

App Store вимагає посилання на політику конфіденційності. Вона вже лежить у `docs/`.

1. Після пушу на GitHub: репозиторій → **Settings → Pages** → Source: **Deploy from a branch**, гілка `main`, папка `/docs` → Save.
2. За хвилину сторінки будуть тут:
   - https://katerynalenskauiux-ai.github.io/podorozi/privacy.html
   - https://katerynalenskauiux-ai.github.io/podorozi/terms.html
   - https://katerynalenskauiux-ai.github.io/podorozi/ (підтримка)

Сторінки Pages публічні навіть для приватного репозиторію лише на платному плані GitHub. Якщо репозиторій приватний і план безкоштовний, зробіть його публічним (секретів у коді немає: ключ anon публічний за задумом Supabase).

## 4. Перша збірка

```bash
npm install
npx expo install --check          # вирівнює версії під SDK 58
npm install -g eas-cli
eas login                          # 👤 акаунт expo.dev (безкоштовний)
eas init                           # прив'язує проєкт, впише EAS_PROJECT_ID
```

Змінні для збірки (ті самі, що в `.env.local`):
```bash
eas env:create --environment production --name EXPO_PUBLIC_SUPABASE_URL --value https://....supabase.co --visibility plaintext
eas env:create --environment production --name EXPO_PUBLIC_SUPABASE_ANON_KEY --value ... --visibility plaintext
eas env:create --environment production --name EXPO_PUBLIC_PHONE_AUTH --value off --visibility plaintext
```

Збірка для App Store:
```bash
npm run build:ios
```
EAS попросить увійти в Apple ID 👤 і сам створить сертифікати й профілі. Збірка в хмарі займає 15–30 хвилин.

Перевірити на своєму iPhone до релізу: `eas build --profile development --platform ios`, потім відкрити посилання з телефона.

## 5. App Store Connect

1. **Apps → +** → New App: платформа iOS, назва **poDorozi: спільне таксі**, мова Ukrainian, Bundle ID `com.katerynalenska.podorozi`, SKU `podorozi`.
2. Відправити збірку: `npm run submit:ios`. За 10–20 хвилин вона з'явиться в TestFlight.
3. **TestFlight**: додайте себе й 3–5 знайомих як тестувальників, пройдіть поїздку вдвох (створити, приєднатися, чат, таксі, завершити).
4. Заповніть картку застосунку текстами з [APP_STORE.md](APP_STORE.md): опис, ключові слова, скріншоти (6,9″ iPhone, 3–10 штук), посилання на конфіденційність і підтримку.
5. **App Privacy**: відповіді є в APP_STORE.md.
6. **Age Rating**: відповідайте чесно, буде 18+ через чат між незнайомцями (так і в наших правилах).
7. **App Review Information**: нотатки для перевірки є в APP_STORE.md.
8. **Add for Review → Submit**. Перевірка зазвичай 1–3 дні.

## 6. Після релізу

- Скарги приходять у таблицю `reports` (Supabase → Table Editor). Apple вимагає реагувати на скарги протягом доби: блокуйте порушників (видалити користувача в **Authentication → Users**).
- Тариф для орієнтовної ціни змінюється без релізу: таблиця `app_config`.
- Нові точки збору: додайте рядок у `pickup_points`.
- Оновлення застосунку: підніміть `version` в `app.config.ts`, `npm run build:ios`, `npm run submit:ios`.
