<div align="center">

# 💰 Kharjineh (خرجینه)

**Offline-first Android expense & budget manager powered by real-time bank SMS parsing.**

![Platform](https://img.shields.io/badge/Platform-Android%20%7C%20Web-121826?style=flat-square&logo=android&logoColor=34D399)
![React](https://img.shields.io/badge/React-19-121826?style=flat-square&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-5.8-121826?style=flat-square&logo=typescript&logoColor=3178C6)
![Capacitor](https://img.shields.io/badge/Capacitor-8-121826?style=flat-square&logo=capacitor&logoColor=119EFF)
![Privacy](https://img.shields.io/badge/Data-100%25%20On--Device-F5C542?style=flat-square)

[Features](#-features) · [How It Works](#-how-it-works) · [Architecture](#-architecture) · [Project Structure](#-project-structure) · [Build & Run](#-build--run) · [گزارش فارسی](./docs/REPORT.md)

</div>

---

## Overview

**Kharjineh** reads your incoming Iranian bank transaction SMS messages **entirely on your device**, skips OTP codes and micro-transactions, sends a real-time notification asking *"what was this for?"*, tracks balances per bank/card, and builds monthly spending analytics — with **no backend, no cloud, and no accounts**.

> Built with **React 19**, **TanStack Start / Router**, **Tailwind CSS v4**, **Recharts**, and **Capacitor 8** (custom native Java SMS plugin + static background `BroadcastReceiver`).

---

## ✨ Features

| Area | What It Does |
|---|---|
| **Real-time SMS Capture** | Static Android `BroadcastReceiver` listens even when the app is closed, reassembles multipart SMS, filters OTP/verification codes, and ignores SMS amounts under **10,000 Toman** (`100,000 Rial`) by default. |
| **Actionable Notifications** | Immediately sends a high-priority notification asking what the deposit or withdrawal was for. Tapping it opens the exact transaction directly inside the categorization prompt and persists the result reliably. |
| **Dynamic Bank Patterns** | Add **any** bank by pasting **1 or 2 sample SMS messages**. Automatically detects bank identity, currency (`IRR` / `IRT`), parsing mode (`keyword`, `signed +/-`, or `custom`), and regex rules for amount, balance, account, and channel — with live previews and a confidence score. |
| **Multi-Bank / Multi-Card Views** | Switch between **همه حساب‌ها** (combined) or any individual bank/card across **Home**, **Transactions**, and **Charts** using horizontal account tabs. |
| **Flexible Categorization** | Create and edit categories with **3 transaction types**: `برداشت` (expense), `واریز` (income), or `هر دو` (both — e.g. loans, debts, transfers). Includes colors, icons, optional monthly budgets, and smart suggestions based on past history. |
| **Interactive Categorize Queue** | Step through newly imported transactions one by one with a progress counter, raw SMS toggle, post-transaction balance, quick note chips, and `Enter`-to-save. |
| **Analytics & Budgets** | Monthly KPIs (expense, income, net), category donut chart, budget vs. actual progress bars with overspend alerts, 6-month income/expense bar chart, and per-account balance trend line chart. |
| **Offline & Portable** | 100% local persistence in `localStorage` (schema v2 with automatic migration) plus one-tap **JSON export / restore**. |

### Built-in Bank Templates
- **Tejarat Bank (`TejaratBank`)** — Keyword format (`IRR`)
- **Qarz-ol-Hasaneh Mehr Iran (`B.QMEHRIRAN`)** — Compact signed format (`IRR`)
- *Any other bank* — Configured dynamically from 1–2 sample SMS messages inside **Settings → بانک‌ها و الگوهای پیامک**.

---

## 🔄 How It Works

1. **Receive** — A bank SMS arrives on Android. `SmsBroadcastReceiver` wakes up in the background, merges multipart bodies, skips OTP messages, and checks that the amount is at least **10,000 Toman**.
2. **Notify** — The SMS is queued locally in `SharedPreferences` and a high-priority notification is posted asking you to explain the transaction.
3. **Open & Categorize** — Tapping the notification launches the app, waits until `localStorage` is hydrated, drains the pending queue atomically (with hash deduplication), and opens the categorization dialog for the real saved transaction.
4. **Analyze** — Balances, monthly totals, budget progress, and charts update immediately — both combined and per bank/card.

---

## 🏗 Architecture

```text
                       Incoming Bank SMS (foreground or background)
                                         │
                  ┌──────────────────────┴──────────────────────┐
                  ▼                                             ▼
    SmsBroadcastReceiver (static)                  SmsInboxPlugin (dynamic)
    • Runs when app is killed                      • Runs while app is open
    • Reassembles multipart SMS                    • Reads inbox (sinceTs/maxCount)
    • Skips OTP & < 10,000 Toman                   • Requests SMS & notification perms
    • Saves to SharedPreferences +                 • Emits live `smsReceived` events
      posts high-priority notification                          │
                  └──────────────────────┬──────────────────────┘
                                         ▼
                           src/lib/sms-bridge.ts (Capacitor)
                                         │
                                         ▼
                  src/lib/sms-parser.ts  +  src/lib/pattern-learner.ts
                  (per-bank dynamic pattern → generic keyword/signed fallback)
                                         │
                                         ▼
                  src/lib/import.ts  +  src/lib/store.tsx
                  (atomic batch dedup, sync ref guard, localStorage v2)
                                         │
                    ┌────────────────────┼────────────────────┐
                    ▼                    ▼                    ▼
              CategorizeDialog     src/lib/balances.ts     AccountTabs
              (wizard queue)       (per-card & total)    (Home / Tx / Charts)
```

---

## 📁 Project Structure

```text
offline-budget-manager/
├── android/app/src/main/java/com/mahdi/kharjineh/
│   ├── MainActivity.java           # Registers SmsInboxPlugin before super.onCreate
│   ├── SmsBroadcastReceiver.java   # Background SMS listener + real-time notification
│   └── SmsInboxPlugin.java         # Capacitor bridge (inbox query, permissions, pending queue)
├── docs/
│   └── REPORT.md                   # Full Persian technical report of upgrades & fixes
└── src/
    ├── components/
    │   ├── AccountTabs.tsx         # Per-bank / per-card horizontal switcher
    │   ├── BankSetupForm.tsx       # 1–2 SMS dynamic pattern builder with live preview
    │   ├── CategorizeDialog.tsx    # Single-item & multi-item categorization wizard
    │   ├── SmsSyncCard.tsx         # Native sync trigger, live listener & pending queue drainer
    │   └── TransactionRow.tsx      # RTL-safe transaction row with inline delete action
    ├── lib/
    │   ├── balances.ts             # Account balance, delta, total & trend calculations
    │   ├── import.ts               # Single & atomic batch SMS importer + category suggestion
    │   ├── jalali.ts               # Jalali ↔ Gregorian conversion & Persian date formatting
    │   ├── money.ts                # Digit normalization & IRR/IRT formatting
    │   ├── pattern-learner.ts      # Dynamic bank SMS pattern inference engine
    │   ├── sms-bridge.ts           # Capacitor plugin wrapper with safe web fallbacks
    │   ├── sms-parser.ts           # Pattern-aware parser, OTP filter & SMS hashing
    │   ├── store.tsx               # React context store, atomic dedup & schema v2 migration
    │   ├── types.ts                # Core TypeScript domain models
    │   └── __tests__/core.test.ts  # Node.js unit test suite
    └── routes/
        ├── index.tsx               # Dashboard (balances, KPIs, pending prompt, recent tx)
        ├── transactions.tsx        # Filterable transaction list per bank/card
        ├── charts.tsx              # Per-account analytics, budgets & balance trend
        ├── categories.tsx          # CRUD for expense / income / both categories
        └── settings.tsx            # Display unit, dynamic bank manager & JSON backup
```

---

## 🔒 Privacy & Permissions

**Zero network access is used by the app logic.** Financial data is stored exclusively on your device.

| Permission | Purpose |
|---|---|
| `READ_SMS` | Read existing bank transaction SMS when you manually sync the inbox. |
| `RECEIVE_SMS` | Detect incoming bank transaction SMS in real time. |
| `POST_NOTIFICATIONS` | Prompt you to categorize new transactions (Android 13+). |

| Platform | Status |
|---|---|
| **Android APK** | ✅ Full support (background SMS capture + notifications) |
| **Web** | ✅ Manual / paste SMS mode |
| **iOS** | ❌ Not supported |

---

## 💻 Build & Run

### Prerequisites
- **Node.js 22+** (required for built-in test runner with `--experimental-strip-types`)
- **Android Studio** or **Android SDK + JDK 21+** (required by Capacitor 8)

### 1. Install dependencies & run locally
```bash
git clone https://github.com/Mahdi-Salman/offline-budget-manager.git
cd offline-budget-manager
npm install
npm run dev
```

### 2. Type-check & run tests
```bash
npx tsc --noEmit
node --experimental-strip-types --test src/lib/__tests__/core.test.ts
```

### 3. Build the Android APK
```bash
npm run build
npx cap sync android
cd android && ./gradlew assembleDebug
```

> **Tip:** If your default system Java is older than 21, point `JAVA_HOME` to Android Studio's bundled JBR:
> ```bash
> JAVA_HOME=/snap/android-studio/current/jbr ./gradlew assembleDebug
> ```

Output APK:
```text
android/app/build/outputs/apk/debug/app-debug.apk
```

Alternatively, open the project in Android Studio with `npx cap open android` and run **Build → Build App Bundle(s) / APK(s) → Build APK(s)**.

---

## 📦 Download

Pre-built Android APKs are published on the [Releases](https://github.com/Mahdi-Salman/offline-budget-manager/releases/latest) page.

1. Enable **Install unknown apps** if prompted by Android.
2. Install the APK and open **Kharjineh**.
3. Grant **SMS** and **Notification** permissions when requested.
4. Optionally add your banks in **Settings** by pasting 1–2 sample SMS messages.
