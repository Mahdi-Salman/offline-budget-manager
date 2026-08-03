// Jalali (Persian) <-> Gregorian conversion. Port of the jalaali-js core algorithm.

const breaks = [
  -61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192, 2262, 2324,
  2394, 2456, 3178,
];

function div(a: number, b: number) {
  return ~~(a / b);
}
function mod(a: number, b: number) {
  return a - ~~(a / b) * b;
}

function jalCal(jy: number) {
  const bl = breaks.length;
  const gy = jy + 621;
  let leapJ = -14;
  let jp = breaks[0]!;
  let jm = 0;
  let jump = 0;

  for (let i = 1; i < bl; i += 1) {
    jm = breaks[i]!;
    jump = jm - jp;
    if (jy < jm) break;
    leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
    jp = jm;
  }
  let n = jy - jp;

  leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
  if (mod(jump, 33) === 4 && jump - n === 4) leapJ += 1;

  const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
  const march = 20 + leapJ - leapG;

  if (jump - n < 6) n = n - jump + div(jump + 4, 33) * 33;
  let leap = mod(mod(n + 1, 33) - 1, 4);
  if (leap === -1) leap = 4;

  return { leap, gy, march };
}

function g2d(gy: number, gm: number, gd: number) {
  let d =
    div((gy + div(gm - 8, 6) + 100100) * 1461, 4) +
    div(153 * mod(gm + 9, 12) + 2, 5) +
    gd -
    34840408;
  d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
  return d;
}

function d2g(jdn: number) {
  let j = 4 * jdn + 139361631;
  j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
  const i = div(mod(j, 1461), 4) * 5 + 308;
  const gd = div(mod(i, 153), 5) + 1;
  const gm = mod(div(i, 153), 12) + 1;
  const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
  return { gy, gm, gd };
}

function j2d(jy: number, jm: number, jd: number) {
  const r = jalCal(jy);
  return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
}

function d2j(jdn: number) {
  const gy = d2g(jdn).gy;
  let jy = gy - 621;
  const r = jalCal(jy);
  const jdn1f = g2d(gy, 3, r.march);
  let k = jdn - jdn1f;
  if (k >= 0) {
    if (k <= 185) {
      return { jy, jm: 1 + div(k, 31), jd: mod(k, 31) + 1 };
    }
    k -= 186;
  } else {
    jy -= 1;
    k += 179;
    if (r.leap === 1) k += 1;
  }
  return { jy, jm: 7 + div(k, 30), jd: mod(k, 30) + 1 };
}

export function toJalaali(date: Date) {
  const { jy, jm, jd } = d2j(g2d(date.getFullYear(), date.getMonth() + 1, date.getDate()));
  return { jy, jm, jd };
}

export function jalaaliToDate(jy: number, jm: number, jd: number, hh = 0, mi = 0) {
  const g = d2g(j2d(jy, jm, jd));
  return new Date(g.gy, g.gm - 1, g.gd, hh, mi, 0, 0);
}

export const JALALI_MONTHS = [
  "فروردین",
  "اردیبهشت",
  "خرداد",
  "تیر",
  "مرداد",
  "شهریور",
  "مهر",
  "آبان",
  "آذر",
  "دی",
  "بهمن",
  "اسفند",
];

const p2 = (n: number) => String(n).padStart(2, "0");

/** 1405/05/02 */
export function formatJalali(ts: number) {
  const d = new Date(ts);
  const { jy, jm, jd } = toJalaali(d);
  return `${jy}/${p2(jm)}/${p2(jd)}`;
}

/** 1405/05/02 - 20:01 */
export function formatJalaliDateTime(ts: number) {
  const d = new Date(ts);
  return `${formatJalali(ts)} - ${p2(d.getHours())}:${p2(d.getMinutes())}`;
}

/** 2 مرداد 1405 */
export function formatJalaliLong(ts: number) {
  const { jy, jm, jd } = toJalaali(new Date(ts));
  return `${jd} ${JALALI_MONTHS[jm - 1]} ${jy}`;
}

/** مرداد 1405 */
export function jalaliMonthLabel(key: string) {
  const [y, m] = key.split("-").map(Number);
  return `${JALALI_MONTHS[(m ?? 1) - 1]} ${y}`;
}

/** "1405-05" — sortable month key */
export function jalaliMonthKey(ts: number) {
  const { jy, jm } = toJalaali(new Date(ts));
  return `${jy}-${p2(jm)}`;
}

export function jalaliMonthRange(key: string) {
  const [y, m] = key.split("-").map(Number);
  const jy = y ?? 1400;
  const jm = m ?? 1;
  const start = jalaaliToDate(jy, jm, 1).getTime();
  const nextY = jm === 12 ? jy + 1 : jy;
  const nextM = jm === 12 ? 1 : jm + 1;
  const end = jalaaliToDate(nextY, nextM, 1).getTime();
  return { start, end };
}

export function currentJalaliMonthKey() {
  return jalaliMonthKey(Date.now());
}

export function shiftMonthKey(key: string, delta: number) {
  const [y, m] = key.split("-").map(Number);
  let jy = y ?? 1400;
  let jm = (m ?? 1) + delta;
  while (jm > 12) {
    jm -= 12;
    jy += 1;
  }
  while (jm < 1) {
    jm += 12;
    jy -= 1;
  }
  return `${jy}-${p2(jm)}`;
}
