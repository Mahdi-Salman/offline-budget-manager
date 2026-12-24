import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import type { ReactNode } from "react";
import { DEFAULT_CATEGORIES } from "./categories";
import { BUILTIN_BANKS } from "./sms-parser";
import type { AppData, BankTemplate, Category, Settings, Transaction } from "./types";

const STORAGE_KEY = "kharj-app-data-v1";
const CURRENT_VERSION = 2;

export function newId() {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

export const DEFAULT_MIN_AMOUNT_RIAL = 100_000; // ۱۰,۰۰۰ تومان

function createInitialData(): AppData {
  return {
    version: CURRENT_VERSION,
    banks: BUILTIN_BANKS.map((b) => ({ ...b, id: newId(), createdAt: Date.now() })),
    categories: DEFAULT_CATEGORIES.map((c) => ({ ...c, id: newId() })),
    transactions: [],
    settings: { displayUnit: "IRT", onboarded: false, minAmountRial: DEFAULT_MIN_AMOUNT_RIAL },
  };
}

function migrateData(parsed: AppData): AppData {
  const banks = Array.isArray(parsed.banks)
    ? parsed.banks.map((b) => {
        if (b.pattern) return b;
        const builtin = BUILTIN_BANKS.find(
          (x) => x.sender.toLowerCase() === (b.sender ?? "").toLowerCase(),
        );
        return builtin ? { ...b, pattern: builtin.pattern } : b;
      })
    : BUILTIN_BANKS.map((b) => ({ ...b, id: newId(), createdAt: Date.now() }));

  return {
    version: CURRENT_VERSION,
    banks,
    categories: Array.isArray(parsed.categories)
      ? parsed.categories
      : DEFAULT_CATEGORIES.map((c) => ({ ...c, id: newId() })),
    transactions: Array.isArray(parsed.transactions) ? parsed.transactions : [],
    settings: {
      displayUnit: parsed.settings?.displayUnit === "IRR" ? "IRR" : "IRT",
      onboarded: Boolean(parsed.settings?.onboarded),
      lastSmsSyncAt: parsed.settings?.lastSmsSyncAt,
      minAmountRial:
        typeof parsed.settings?.minAmountRial === "number"
          ? parsed.settings.minAmountRial
          : DEFAULT_MIN_AMOUNT_RIAL,
    },
  };
}

interface StoreValue {
  data: AppData;
  ready: boolean;
  addTransaction: (tx: Omit<Transaction, "id" | "createdAt">) => Transaction;
  addTransactionsBatch: (txs: Omit<Transaction, "id" | "createdAt">[]) => Transaction[];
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
  const dataRef = useRef(data);
  dataRef.current = data;

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as AppData;
        if (parsed && Array.isArray(parsed.transactions)) {
          setData(migrateData(parsed));
        }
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
    const next = { ...dataRef.current, transactions: [full, ...dataRef.current.transactions] };
    dataRef.current = next;
    setData((d) => {
      if (full.smsHash && d.transactions.some((t) => t.smsHash === full.smsHash)) return d;
      return { ...d, transactions: [full, ...d.transactions] };
    });
    return full;
  }, []);

  const addTransactionsBatch = useCallback((txs: Omit<Transaction, "id" | "createdAt">[]) => {
    if (txs.length === 0) return [];
    const now = Date.now();
    const existingHashes = new Set(
      dataRef.current.transactions.map((t) => t.smsHash).filter((h): h is string => Boolean(h)),
    );

    const uniqueNew: Transaction[] = [];
    for (let idx = 0; idx < txs.length; idx += 1) {
      const tx = txs[idx]!;
      if (tx.smsHash) {
        if (existingHashes.has(tx.smsHash)) continue;
        existingHashes.add(tx.smsHash);
      }
      uniqueNew.push({ ...tx, id: newId(), createdAt: now + idx });
    }

    if (uniqueNew.length === 0) return [];

    dataRef.current = {
      ...dataRef.current,
      transactions: [...uniqueNew, ...dataRef.current.transactions],
    };

    setData((d) => {
      const hashes = new Set(d.transactions.map((t) => t.smsHash).filter(Boolean));
      const toInsert = uniqueNew.filter((t) => {
        if (!t.smsHash) return true;
        if (hashes.has(t.smsHash)) return false;
        hashes.add(t.smsHash);
        return true;
      });
      if (toInsert.length === 0) return d;
      return { ...d, transactions: [...toInsert, ...d.transactions] };
    });
    return uniqueNew;
  }, []);

  const hasSms = useCallback((hash: string) => {
    return dataRef.current.transactions.some((t) => t.smsHash === hash);
  }, []);

  const value = useMemo<StoreValue>(
    () => ({
      data,
      ready,
      addTransaction,
      addTransactionsBatch,
      updateTransaction: (id, patch) =>
        setData((d) => ({
          ...d,
          transactions: d.transactions.map((t) => (t.id === id ? { ...t, ...patch } : t)),
        })),
      deleteTransaction: (id) =>
        setData((d) => ({ ...d, transactions: d.transactions.filter((t) => t.id !== id) })),
      hasSms,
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
      replaceAll: (next) => setData(migrateData(next)),
      resetAll: () => setData(createInitialData()),
    }),
    [data, ready, addTransaction, addTransactionsBatch, hasSms],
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
