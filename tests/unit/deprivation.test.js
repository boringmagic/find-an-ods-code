import { test, describe } from 'node:test'
import assert from 'node:assert/strict'
import {
  IMD_LSOA_COUNT,
  imdDecileFromRank,
  selectedImdDeciles,
  nextPageAfterImdDeciles,
  filterPracticesByImdDeciles,
  describeImdDeciles
} from '../../app/lib/deprivation.js'

describe('working out the IMD decile from the IMD rank', () => {
  test('IMD 2025 ranks the 33,755 LSOAs in England', () => {
    assert.equal(IMD_LSOA_COUNT, 33755)
  })

  test('rank 1 is the most deprived, in decile 1, and the last rank is in decile 10', () => {
    assert.equal(imdDecileFromRank(1, 'E01000001'), 1)
    assert.equal(imdDecileFromRank(33755, 'E01000001'), 10)
  })

  test('each decile is a tenth of the ranks', () => {
    assert.equal(imdDecileFromRank(3375, 'E01000001'), 1)
    assert.equal(imdDecileFromRank(3376, 'E01000001'), 2)
    assert.equal(imdDecileFromRank(16877, 'E01000001'), 5)
    assert.equal(imdDecileFromRank(16878, 'E01000001'), 6)
  })

  test('ranks for LSOAs outside England, or missing or impossible ranks, give no decile', () => {
    // Welsh postcodes in the NSPL have a rank from the Welsh index, which is not comparable
    assert.equal(imdDecileFromRank(100, 'W01000001'), null)
    assert.equal(imdDecileFromRank(null, 'E01000001'), null)
    assert.equal(imdDecileFromRank(0, 'E01000001'), null)
    assert.equal(imdDecileFromRank(33756, 'E01000001'), null)
    assert.equal(imdDecileFromRank(Number.NaN, 'E01000001'), null)
  })
})

describe('the IMD deciles people chose', () => {
  test('1 ticked decile comes as text and several as a list, and both become numbers', () => {
    assert.deepEqual(selectedImdDeciles({ imdDeciles: '4' }), [4])
    assert.deepEqual(selectedImdDeciles({ imdDeciles: ['2', '3'] }), [2, 3])
  })

  test('deciles are put in order and repeats are removed', () => {
    assert.deepEqual(selectedImdDeciles({ imdDeciles: ['7', '2', '7'] }), [2, 7])
  })

  test('no answer, the kit\'s "_unchecked" marker, or anything that is not 1 to 10 means no decile', () => {
    assert.deepEqual(selectedImdDeciles({}), [])
    assert.deepEqual(selectedImdDeciles({ imdDeciles: '_unchecked' }), [])
    assert.deepEqual(selectedImdDeciles({ imdDeciles: ['0', '11', '2.5', 'nonsense', '3'] }), [3])
  })
})

describe('where people go after choosing IMD deciles', () => {
  test('people who chose a decile go to the results', () => {
    assert.equal(nextPageAfterImdDeciles({ imdDeciles: ['2'] }), '/gp-surgeries-by-deprivation')
  })

  test('people who did not choose a decile go back to the question', () => {
    assert.equal(nextPageAfterImdDeciles({}), '/deprivation')
  })
})

describe('finding surgeries in the IMD deciles people chose', () => {
  const practices = [
    { odsCode: 'A1', imdDecile: 1 },
    { odsCode: 'A2', imdDecile: 2 },
    { odsCode: 'A3', imdDecile: 7 },
    { odsCode: 'A4', imdDecile: 8 },
    { odsCode: 'A5', imdDecile: null }
  ]

  test('deciles 2 to 7 return only surgeries in those deciles', () => {
    const found = filterPracticesByImdDeciles(practices, [2, 3, 4, 5, 6, 7])
    assert.deepEqual(found.map(p => p.odsCode), ['A2', 'A3'])
  })

  test('surgeries with no decile are never returned', () => {
    assert.deepEqual(filterPracticesByImdDeciles(practices, [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]).length, 4)
  })
})

describe('naming the IMD deciles people chose', () => {
  test('1 decile', () => {
    assert.equal(describeImdDeciles([4]), 'IMD decile 4')
  })

  test('deciles next to each other are shown as a range', () => {
    assert.equal(describeImdDeciles([2, 3, 4, 5, 6, 7]), 'IMD deciles 2 to 7')
  })

  test('2 deciles next to each other, and ones that are not, are joined with "and"', () => {
    assert.equal(describeImdDeciles([1, 2]), 'IMD deciles 1 and 2')
    assert.equal(describeImdDeciles([1, 3]), 'IMD deciles 1 and 3')
  })

  test('a mix of ranges and single deciles', () => {
    assert.equal(describeImdDeciles([1, 2, 3, 5, 8, 9, 10]), 'IMD deciles 1 to 3, 5 and 8 to 10')
  })
})
