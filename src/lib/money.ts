/** Australian menu prices include GST (10%), so GST = total / 11. */
export const money = (n: number) => `$${n.toFixed(2)}`;
export const round2 = (n: number) => Math.round(n * 100) / 100;
export const gstOf = (totalInclGst: number) => round2(totalInclGst / 11);
