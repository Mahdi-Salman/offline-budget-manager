# 📱 Kharjineh — Offline Budget Manager

An Android-first Persian expense & budget management application that automatically reads bank transaction SMS messages, notifies you in real time to ask what each transaction was for, tracks account balances across multiple banks/cards, and visualizes your spending — **100% offline**.

Built with **React 19 + TanStack Start + Tailwind CSS v4 + Recharts**, packaged as a native Android APK with **Capacitor 8**.

> 📄 **Detailed Upgrade Report (Persian):** [docs/REPORT.md](./docs/REPORT.md)

---

## ✨ Features

### 📩 Automatic Background SMS Processing & Notifications
- **Static Android `BroadcastReceiver`** (`SmsBroadcastReceiver`) detects bank transaction SMS even when the app is closed.
- Sends a **real high-priority notification** asking *"این ۵۰۰,۰۰۰ تومنی که اومد حسابت برای چی بود؟"* / *"این ۱۰۰,۰۰۰ تومنی که خرج کردی برای چی بود؟"*.
- Tapping the notification opens the app directly into the interactive categorization prompt and saves the category reliably.
- Properly reassembles **multipart SMS** messages per sender.
- Automatically **ignores OTP / dynamic password** messages (`رمز پویا`, `کد تایید`, `محرمانه`, etc.).
- Filters out SMS transactions **below 10,000 Toman (100,000 Rial)** by default (`minAmountRial` setting).
- Atomic batch deduplication prevents duplicate entries during inbox sync.

### 🏦 Dynamic Bank Pattern Learner
Unlike apps that hardcode supported banks, Kharjineh learns parsing rules from **1 or 2 sample SMS messages**:
- Paste 1 or 2 sample SMS messages from any bank in **Settings**.
- Automatically detects:
  - Bank name & sender hint
  - Currency unit (`IRR` / `IRT`)
  - Parsing mode (`keyword`, `signed +/-`, or `custom` label)
  - Regex rules for **amount**, **balance**, **account/card number**, and **channel**
- Shows a **live preview** for every sample SMS, a **confidence score (0–100%)**, and helpful warnings.
- Supports optional custom expense/income keywords and multiple sender aliases.
- Includes built-in patterns for **Tejarat Bank** and **Qarz-ol-Hasaneh Mehr Iran**.

### 🗂 Flexible Expense & Income Categorization
- Supports **3 category types**:
  - **برداشت** (`expense`) — with optional monthly budget limit
  - **واریز** (`income`)
  - **هر دو** (`both`) — ideal for loans (`وام`), debts (`قرض`), or transfers (`انتقال`)
- Interactive **categorization queue (wizard)** with progress counter, raw SMS preview, post-transaction balance, and smart category/note suggestions.
- Filter categories by `همه` / `برداشت` / `واریز` / `هر دو` with accurate monthly totals for each type.

### 💳 Multi-Bank / Multi-Card Views
- Horizontal **account/card tabs** (`AccountTabs`) across **Home**, **Transactions**, and **Charts**.
- Tap any bank/card to view **its own balance, monthly income/expense, net cashflow, transactions, and analytics** — or select **همه حساب‌ها** for the combined view.
- Clean RTL mobile layout with zero horizontal overflow (`overflow-x: clip`, proper flex shrinking).

### 📊 Analytics & Charts
- Monthly KPI cards: **Expense**, **Income**, and **Net Balance**
- **Expense by Category** donut chart with percentages
- **Budget vs Actual** progress bars (highlights overspending in red)
- **6-Month Comparison** bar chart (expense vs income) with legend and unit-aware tooltips
- **Balance Trend** line chart scoped to all accounts or any selected bank/card

### 💾 Offline First & Privacy
- No backend, no cloud, no accounts, no analytics.
- All data stays locally on your device in **`localStorage`** (`kharj-app-data-v1`, schema v2 with automatic migration).
- Export and restore full **JSON backups** from Settings.

---

## 🛠 Tech Stack

- **Frontend:** React 19, TypeScript, Vite 8, TanStack Router / Start, Tailwind CSS v4, shadcn/ui (Radix), Recharts
- **Android Native:** Capacitor 8, custom `SmsInboxPlugin` & `SmsBroadcastReceiver` (Java)
- **Storage:** Local-only (`localStorage` + JSON backup/restore)
- **Tests:** Node.js built-in test runner (`node --experimental-strip-types --test`)

---

## 📱 Platform Support

| Platform | Status |
|---|---|
| Android APK | ✅ Supported (auto SMS + notifications) |
| Web | ✅ Supported (manual / paste SMS mode) |
| iOS | ❌ Not supported |

### Android Permissions
- `READ_SMS` — Scan existing bank transaction SMS messages
- `RECEIVE_SMS` — Detect incoming bank transaction SMS in real time
- `POST_NOTIFICATIONS` — Ask you to categorize new transactions (Android 13+)

All permissions are processed strictly **on-device**.

---

## 🧪 Testing & Verification

```bash
# Type check
npx tsc --noEmit

# Unit tests (SMS parser, dynamic pattern learner, balances)
node --experimental-strip-types --test src/lib/__tests__/core.test.ts
```

---

## 👨‍💻 Build from Source

```bash
git clone https://github.com/Mahdi-Salman/offline-budget-manager.git
cd offline-budget-manager
npm install
```

### Web Development
```bash
npm run dev
```

### Build Android APK
Capacitor 8 requires **JDK 21+** (Android Studio's bundled JBR works out of the box):

```bash
npm run build
npx cap sync android
cd android && JAVA_HOME=/snap/android-studio/current/jbr ./gradlew assembleDebug
```

The generated APK will be at:
```
android/app/build/outputs/apk/debug/app-debug.apk
```

Or open the `android/` folder in Android Studio (`npx cap open android`) and use **Build → Build App Bundle(s) / APK(s) → Build APK(s)**.

---

## 🏗 Architecture

```text
Incoming Bank SMS (even when app is closed)
      │
      ▼
SmsBroadcastReceiver (Android)
  • Reassembles multipart SMS
  • Skips OTP & amounts < 10,000 Toman
  • Queues SMS + posts high-priority notification
      │
      ▼
SmsInboxPlugin ◄──► SmsSyncCard (Web / Capacitor bridge)
      │
      ▼
Dynamic SMS Parser + Pattern Learner (per-bank rules)
      │
      ▼
Atomic Store (localStorage v2, batch deduplication)
      │
      ▼
Categorize Queue ("برای چی بود؟") + Balance Engine
      │
      ▼
Home / Transactions / Charts (per-bank/card tabs)
```
