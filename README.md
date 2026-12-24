# 📱 Offline budget manager

An Android-first expense management application that automatically reads bank transaction SMS messages, extracts transaction information, and helps users organize and analyze their spending.

Built with **React + TanStack Start + Tailwind CSS**, then packaged as a native Android application using **Capacitor**.

> 📄 **Latest Upgrade Report (Persian):** [docs/REPORT.md](./docs/REPORT.md)

---

## ✨ Features

### 📩 Automatic SMS Processing

- Read incoming bank transaction SMS messages
- Detect deposits and withdrawals
- Extract:
  - Amount
  - Balance
  - Date
  - Account Number
  - Transaction Type

---

### 🏦 Dynamic Bank Support

Unlike applications that hardcode supported banks, this project includes a dynamic pattern system.

Users can:

- Add unlimited banks
- Register SMS sender IDs
- Paste a sample SMS
- Automatically generate parsing rules
- Edit and save parsing patterns

If an SMS cannot be parsed, it is moved to an "Unknown Transactions" queue for manual correction.

---

### 🗂 Expense Categorization

Default categories include:

- Food
- Groceries
- Clothing
- Entertainment
- Football
- Gym
- Diet
- Bills
- Transportation
- Health
- Transfers
- Income
- Others

Users can:

- Create custom categories
- Change colors
- Select icons
- Create unlimited subcategories

---

### 🧠 Smart Suggestions

The application learns from previous transactions.

For repeated merchants or similar transactions it can suggest:

- Previous category
- Previous subcategory

Users can permanently lock automatic categorization rules.

---

### 📊 Dashboard

- Monthly expenses
- Monthly income
- Account balances
- Uncategorized transactions
- Quick categorization

---

### 📈 Analytics

- Expense Pie Chart
- Monthly Comparison
- Balance Trend
- Top Spending Categories

---

### 💾 Offline First

No backend.

No cloud.

Everything is stored locally using IndexedDB.

Features include:

- Backup to JSON
- Restore from JSON
- Complete offline functionality

---

## 🔒 Privacy

Your financial information never leaves your device.

The application:

- Does not use cloud storage
- Does not send data to any server
- Does not require user accounts
- Does not collect analytics

---

## 🛠 Tech Stack

- React
- TanStack Start
- Tailwind CSS
- Capacitor
- IndexedDB
- TypeScript
- Local Notifications

---

## 📱 Platform Support

| Platform | Status |
|----------|--------|
| Android APK | ✅ Supported |
| Web | ✅ Manual SMS mode |
| iOS | ❌ Not supported |

---

## Permissions

Android requires:

- READ_SMS
- RECEIVE_SMS

These permissions are only used for reading bank transaction messages locally.

---

## 📦 Download

Download the latest Android APK from the **Releases** page.

➡️ **[Download the latest APK](https://github.com/Mahdi-Salman/offline-budget-manager/releases/latest)**

After downloading:

1. Enable **Install unknown apps** if Android asks.
2. Install the APK.
3. Grant the required SMS permissions.
4. Start tracking your expenses.

---

## 👨‍💻 Build from Source

Clone the repository:

```bash
git clone https://github.com/<username>/<repository>.git
```

Install dependencies:

```bash
npm install
```

Run the development server:

```bash
npm run dev
```

Build the web application:

```bash
npm run build
```

Generate the Android project:

```bash
npx cap sync
```

Open Android Studio:

```bash
npx cap open android
```

Build the APK from Android Studio.
```

## Architecture

```
Bank SMS
      │
      ▼
SMS Parser
      │
      ▼
Transaction
      │
      ▼
Category Engine
      │
      ▼
IndexedDB
      │
      ▼
Dashboard & Charts
```

