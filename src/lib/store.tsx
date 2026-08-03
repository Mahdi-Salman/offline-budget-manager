import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import type { ReactNode } from "react";
import { DEFAULT_CATEGORIES } from "./categories";
import { BUILTIN_BANKS } from "./sms-parser";
import type { AppData, BankTemplate, Category, Settings, Transaction } from "./types";

const STORAGE_KEY = "kharj-app-data-v1";

export function newId() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

function createInitialData(): AppData {
  return {
    version: 1,
    banks: BUILTIN_BANKS.map((b) => ({ ...b, id: newId(), createdAt: Date.now() })),
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c, id: newId() })),
    transactions: [],
    settings: { displayUnit: "IRT", onboarded: false },
  };
}

interface StoreValue {
  data: AppData;
  ready: boolean;
  addTransaction: (tx: Omit<Transaction, "id" | "createdAt">) => Transaction;
  updateTransaction: (id: string, patch: Partial<Transaction>) => void;
  deleteTransaction: (id: string) => void;
  hasSms: (hash: string) => boolean;
  addBank: (bank: Omit<BankTemplate, "id" | "createdAt">) => BankTemplate;
  updateBank: (id: string, patch: Partial<BankTemplate>) => void;
  deleteBank: (id: string) => void;
  addCategory: (cat: Omit<Category, "id">) => Category;
  updateCategory: (id: string, patch: Partial<Category>) => void;
  deleteCategory: (id: string) => void;
  updateSettings: (patch: Partial<Settings>) => void;
  replaceAll: (data: AppData) => void;
  resetAll: () => void;
}

const StoreContext = createContext<StoreValue | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [data, setData] = useState<AppData>(() => createInitialData());
  const [ready, setReady] = useState(false);

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as AppData;
        if (parsed && Array.isArray(parsed.transactions)) setData(parsed);
      }
    } catch {
      /* داده خراب: از حالت اولیه شروع می‌کنیم */
    }
    setReady(true);
  }, []);

  useEffect(() => {
    if (!ready) return;
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    } catch {
      /* فضای ذخیره‌سازی پر است */
    }
  }, [data, ready]);

  const addTransaction = useCallback((tx: Omit<Transaction, "id" | "createdAt">) => {
    const full: Transaction = { ...tx, id: newId(), createdAt: Date.now() };
    setData((d) => ({ ...d, transactions: [full, ...d.transactions] }));
    return full;
  }, []);

  const value = useMemo<StoreValue>(
    () => ({
      data,
      ready,
      addTransaction,
      updateTransaction: (id, patch) =>
        setData((d) => ({
          ...d,
          transactions: d.transactions.map((t) => (t.id === id ? { ...t, ...patch } : t)),
        })),
      deleteTransaction: (id) =>
        setData((d) => ({ ...d, transactions: d.transactions.filter((t) => t.id !== id) })),
      hasSms: (hash) => data.transactions.some((t) => t.smsHash === hash),
      addBank: (bank) => {
        const full: BankTemplate = { ...bank, id: newId(), createdAt: Date.now() };
        setData((d) => ({ ...d, banks: [...d.banks, full] }));
        return full;
      },
      updateBank: (id, patch) =>
        setData((d) => ({
          ...d,
          banks: d.banks.map((b) => (b.id === id ? { ...b, ...patch } : b)),
        })),
      deleteBank: (id) => setData((d) => ({ ...d, banks: d.banks.filter((b) => b.id !== id) })),
      addCategory: (cat) => {
        const full: Category = { ...cat, id: newId() };
        setData((d) => ({ ...d, categories: [...d.categories, full] }));
        return full;
      },
      updateCategory: (id, patch) =>
        setData((d) => ({
          ...d,
          categories: d.categories.map((c) => (c.id === id ? { ...c, ...patch } : c)),
        })),
      deleteCategory: (id) =>
        setData((d) => ({
          ...d,
          categories: d.categories.filter((c) => c.id !== id),
          transactions: d.transactions.map((t) =>
            t.categoryId === id ? { ...t, categoryId: undefined } : t,
          ),
        })),
      updateSettings: (patch) =>
        setData((d) => ({ ...d, settings: { ...d.settings, ...patch } })),
      replaceAll: (next) => setData(next),
      resetAll: () => setData(createInitialData()),
    }),
    [data, ready, addTransaction],
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}

export function useCategoryMap() {
  const { data } = useStore();
  return useMemo(() => new Map(data.categories.map((c) => [c.id, c])), [data.categories]);
}
