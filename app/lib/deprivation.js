// IMD (Index of Multiple Deprivation) deciles, from the English Indices of Deprivation 2025.
//
// The IMD ranks every 2021 LSOA (lower layer super output area) in England from
// 1 (most deprived) to 33,755 (least deprived). Deciles split the ranks into 10 equal
// groups: decile 1 is the most deprived 10% of LSOAs and decile 10 the least deprived.
//
// The NSPL gives each postcode its LSOA and that LSOA's IMD rank. We use the rank of the
// LSOA the GP surgery's postcode is in. This is about where the surgery is, not about
// the people registered with it.

export const IMD_LSOA_COUNT = 33755
const ENGLISH_LSOA = /^E01\d{6}$/

// Welsh postcodes in the NSPL have a rank from the Welsh index instead, so only
// English LSOAs get a decile
export function imdDecileFromRank (rank, lsoaCode) {
  if (!ENGLISH_LSOA.test(lsoaCode ?? '')) return null
  if (!Number.isInteger(rank) || rank < 1 || rank > IMD_LSOA_COUNT) return null
  return Math.ceil((rank * 10) / IMD_LSOA_COUNT)
}

export const IMD_DECILES = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]

// The kit gives 1 ticked checkbox as text and several as a list
export function selectedImdDeciles (data) {
  const answer = data.imdDeciles
  const values = Array.isArray(answer) ? answer : [answer]
  const deciles = values
    .filter(value => typeof value === 'string' && /^\d+$/.test(value))
    .map(Number)
    .filter(decile => IMD_DECILES.includes(decile))
  return [...new Set(deciles)].sort((a, b) => a - b)
}

export function nextPageAfterImdDeciles (data) {
  return selectedImdDeciles(data).length ? '/gp-surgeries-by-deprivation' : '/deprivation'
}

export function filterPracticesByImdDeciles (practices, deciles) {
  const wanted = new Set(deciles)
  return practices.filter(practice => wanted.has(practice.imdDecile))
}

// [1, 2, 3, 5, 8, 9, 10] becomes "IMD deciles 1 to 3, 5 and 8 to 10"
export function describeImdDeciles (deciles) {
  if (deciles.length === 1) return `IMD decile ${deciles[0]}`

  const runs = []
  for (const decile of deciles) {
    const run = runs.at(-1)
    if (run && decile === run.to + 1) run.to = decile
    else runs.push({ from: decile, to: decile })
  }
  // 2 deciles next to each other read better as "1 and 2" than "1 to 2"
  const parts = runs.flatMap(({ from, to }) => {
    if (from === to) return [String(from)]
    if (to === from + 1) return [String(from), String(to)]
    return [`${from} to ${to}`]
  })
  const joined = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts.at(-1)}` : parts[0]
  return `IMD deciles ${joined}`
}
