// Money is whole cents. Floats never reach a comparison.

export const cents = (dollars: number) => Math.round(dollars * 100);

/** GST on an amount in cents, rounded half up to the cent. */
export const gstOn = (amount: number, ratePercent: number) => Math.floor((amount * ratePercent + 50) / 100);

export const money = (c: number) =>
  `${c < 0 ? "-" : ""}$${(Math.abs(c) / 100).toLocaleString("en-SG", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Per-piece prices can be fractions of a cent, so this keeps up to four decimals. */
export const finePrice = (c: number) => `$${(c / 100).toLocaleString("en-SG", { minimumFractionDigits: 2, maximumFractionDigits: 4 })}`;

export const count = (n: number) => n.toLocaleString("en-SG");
