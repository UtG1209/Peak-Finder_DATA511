export const usd = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`

/** Nights come in halves: 1.5 -> "1½". */
export const fmtNightsNum = (n: number) => (Number.isInteger(n) ? String(n) : `${Math.floor(n) || ''}½`)
/** "1 night", "1½ nights", "3 nights". */
export const fmtNights = (n: number) => `${fmtNightsNum(n)} ${n === 1 ? 'night' : 'nights'}`
