/** Money is stored as integer kobo everywhere on the server. */
export const toKobo = (naira: number) => Math.round(naira * 100);

export const formatNaira = (kobo: number) =>
  `₦${(kobo / 100).toLocaleString("en-NG", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
