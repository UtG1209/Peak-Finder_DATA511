export const usd = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`

/** Nights are whole numbers. */
export const fmtNightsNum = (n: number) => String(n)
/** "1 night", "3 nights". */
export const fmtNights = (n: number) => `${fmtNightsNum(n)} ${n === 1 ? 'night' : 'nights'}`
