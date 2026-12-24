import test from "node:test";
import assert from "node:assert/strict";
import { BUILTIN_BANKS, detectBank, parseSms, smsHash } from "../sms-parser.ts";
import { learnBankPattern } from "../pattern-learner.ts";
import { computeAccountBalances, computeBalanceTrend, computeTotalBalance } from "../balances.ts";
import type { BankTemplate, Transaction } from "../types.ts";

test("parses Tejarat keyword SMS (expense with balance, account, channel, date)", () => {
  const sms = `*بانک تجارت*
حساب: 1234567890
برداشت: 10,009,000 ریال
مانده: 45,000,000 ریال
از طریق: کارت خوان
1405/05/02  20:01`;

  const bank = BUILTIN_BANKS[0]!;
  const res = parseSms(sms, bank);
  assert.equal(res.kind, "expense");
  assert.equal(res.amount, 10_009_000);
  assert.equal(res.balance, 45_000_000);
  assert.equal(res.account, "1234567890");
  assert.equal(res.channel, "کارت خوان");
  assert.ok(res.ts !== null);
});

test("parses Mehr Iran compact signed SMS", () => {
  const sms = `0177019256340  6,000,450- 1405/5/11-21:40 مانده:1,574,725,305`;
  const bank = BUILTIN_BANKS[1]!;
  const res = parseSms(sms, bank);
  assert.equal(res.kind, "expense");
  assert.equal(res.amount, 6_000_450);
  assert.equal(res.balance, 1_574_725_305);
  assert.equal(res.account, "0177019256340");
  assert.ok(res.ts !== null);
});

test("ignores OTP / dynamic password SMS", () => {
  const otp = `رمز دوم پویا: 123456
مبلغ: 500,000 ریال
این کد محرمانه است.`;
  const res = parseSms(otp, "IRR");
  assert.equal(res.amount, null);
  assert.equal(res.kind, null);
});

test("learns dynamic pattern from 2 sample SMS messages (Mellat-style in Toman)", () => {
  const sample1 = `بانک ملت
واریز به حساب 1234567890
واریز: 500,000 تومان
مانده حساب: 2,400,000 تومان
1405/05/10 14:30`;

  const sample2 = `بانک ملت
برداشت از حساب 1234567890
خرید: 120,000 تومان
مانده حساب: 2,280,000 تومان
1405/05/11 09:15`;

  const learned = learnBankPattern([sample1, sample2]);
  assert.equal(learned.suggestedName, "بانک ملت");
  assert.equal(learned.unit, "IRT");
  assert.equal(learned.previews.length, 2);
  assert.equal(learned.previews[0]!.ok, true);
  assert.equal(learned.previews[0]!.parsed.kind, "income");
  assert.equal(learned.previews[0]!.parsed.amount, 5_000_000); // 500,000 تومان -> 5,000,000 ریال
  assert.equal(learned.previews[0]!.parsed.balance, 24_000_000);
  assert.equal(learned.previews[1]!.ok, true);
  assert.equal(learned.previews[1]!.parsed.kind, "expense");
  assert.equal(learned.previews[1]!.parsed.amount, 1_200_000);
  assert.ok(learned.confidence >= 0.8);
});

test("detectBank matches sender, alias, partial sender, and bank name", () => {
  const banks: BankTemplate[] = [
    {
      id: "b1",
      name: "بانک سامان",
      sender: "SamanBank",
      aliases: ["9820001234"],
      unit: "IRR",
      createdAt: 1,
    },
  ];
  assert.equal(detectBank("سلام", banks, "9820001234")?.id, "b1");
  assert.equal(detectBank("تراکنش بانک سامان", banks)?.id, "b1");
  assert.equal(detectBank("متن", banks, "SAMANBANK")?.id, "b1");
});

test("smsHash normalizes Persian/Arabic digits and whitespace", () => {
  assert.equal(smsHash("برداشت: ۵۰۰,۰۰۰   ریال"), smsHash("برداشت: 500,000 ریال"));
});

test("computes latest balances per account, total balance, and trend", () => {
  const txs: Transaction[] = [
    {
      id: "1",
      ts: 1000,
      amount: 500_000,
      kind: "income",
      bankName: "تجارت",
      account: "111",
      balance: 2_000_000,
      createdAt: 1,
    },
    {
      id: "2",
      ts: 2000,
      amount: 300_000,
      kind: "expense",
      bankName: "تجارت",
      account: "111",
      balance: 1_700_000,
      createdAt: 2,
    },
    {
      id: "3",
      ts: 1500,
      amount: 1_000_000,
      kind: "income",
      bankName: "مهر",
      account: "222",
      balance: 5_000_000,
      createdAt: 3,
    },
  ];

  const accounts = computeAccountBalances(txs);
  assert.equal(accounts.length, 2);
  assert.equal(accounts[0]!.bankName, "تجارت");
  assert.equal(accounts[0]!.balance, 1_700_000);
  assert.equal(accounts[0]!.delta, -300_000);
  assert.equal(computeTotalBalance(accounts), 6_700_000);
  assert.equal(computeBalanceTrend(txs).length, 3);
  assert.equal(computeBalanceTrend(txs, "تجارت::111").length, 2);
});
