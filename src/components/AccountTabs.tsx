import { CreditCard, Layers } from "lucide-react";
import type { AccountBalance } from "@/lib/balances";
import { toPersianDigits } from "@/lib/money";

export interface AccountOption {
  key: string;
  label: string;
  sublabel?: string | undefined;
}

export function buildAccountOptions(accounts: AccountBalance[]): AccountOption[] {
  return accounts.map((a) => ({
    key: a.key,
    label: a.bankName,
    sublabel: a.account ? toPersianDigits(a.account.slice(-4)) : undefined,
  }));
}

export function AccountTabs({
  accounts,
  selected,
  onSelect,
  className = "px-4",
}: {
  accounts: AccountBalance[];
  selected: string;
  onSelect: (key: string) => void;
  className?: string;
}) {
  if (accounts.length === 0) return null;

  return (
    <div className={`w-full overflow-x-auto no-scrollbar ${className}`}>
      <div className="flex w-max gap-2 pb-1">
        <button
          type="button"
          onClick={() => onSelect("all")}
          className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
            selected === "all"
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-card text-muted-foreground"
          }`}
        >
          <Layers className="size-3.5" />
          همه حساب‌ها
        </button>

        {accounts.map((a) => {
          const active = selected === a.key;
          return (
            <button
              key={a.key}
              type="button"
              onClick={() => onSelect(a.key)}
              className={`flex shrink-0 items-center gap-1.5 rounded-full border px-3.5 py-1.5 text-xs font-medium transition ${
                active
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-foreground"
              }`}
            >
              <CreditCard className="size-3.5" />
              <span>{a.bankName}</span>
              {a.account ? (
                <span dir="ltr" className="num opacity-75">
                  ••••{toPersianDigits(a.account.slice(-4))}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
