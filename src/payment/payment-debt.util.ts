type PaymentAmounts = {
  price: number;
  discount: number;
  discountSum: number;
};

/** Guruh narxidan chegirma va to'lovlar ayirilgandan keyin qolgan qarz. */
export function calcRemainingDebt(
  groupPrice: number | string,
  payments: PaymentAmounts[],
): number {
  const sum = (key: keyof PaymentAmounts) =>
    payments.reduce((total, p) => total + (Number(p[key]) || 0), 0);

  const afterPercent = Math.round(
    Number(groupPrice) * (1 - sum('discount') / 100),
  );

  return Math.max(afterPercent - sum('discountSum') - sum('price'), 0);
}

/** Server qaysi vaqt zonasida ishlashidan qat'i nazar Toshkent vaqti. */
export function tashkentNow(now = new Date()): { date: string; hour: number } {
  const local = new Date(
    now.getTime() + 5 * 60 * 60 * 1000, // UTC+5, yozgi vaqt yo'q
  ).toISOString();

  return { date: local.slice(0, 10), hour: Number(local.slice(11, 13)) };
}

/** YYYY-MM-DD formatidagi, kalendarda mavjud sana. */
export function isValidDateOnly(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return (
    !isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value
  );
}

const MONTHS = [
  'Yanvar',
  'Fevral',
  'Mart',
  'Aprel',
  'May',
  'Iyun',
  'Iyul',
  'Avgust',
  'Sentabr',
  'Oktabr',
  'Noyabr',
  'Dekabr',
];

export function formatMonth(month: string, year: string): string {
  return `${MONTHS[Number(month) - 1] || month} ${year}`;
}

export function formatSum(amount: number): string {
  return `${amount.toLocaleString('uz-UZ')} so'm`;
}
