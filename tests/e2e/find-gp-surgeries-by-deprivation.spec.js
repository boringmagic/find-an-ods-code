import { readFileSync } from 'node:fs'
import { test, expect } from '@playwright/test'
import { expectAccessible, expectGoodStructure, useFakeAreaData } from './helpers.js'

// Expected results come from the generated data, so the tests stay right when the data is rebuilt
const practices = JSON.parse(readFileSync(new URL('../../app/data/gp-practices.json', import.meta.url), 'utf8'))
const practicesIn = (...deciles) => practices.filter(practice => deciles.includes(practice.imdDecile))

const QUESTION = 'Which IMD deciles do you want to see GP surgeries in?'
const surgeries = page => page.locator('[data-test="surgery"]')
const decileBox = (page, decile) => page.getByRole('checkbox', { name: new RegExp(`^Decile ${decile}\\b`) })

async function chooseDeciles (page, ...deciles) {
  await page.goto('/deprivation')
  for (const decile of deciles) {
    await decileBox(page, decile).check()
  }
  await page.getByRole('button', { name: 'Continue' }).click()
}

test.describe('Finding GP surgeries by IMD decile', () => {
  test.beforeEach(async ({ page }) => {
    await useFakeAreaData(page) // no map tiles
  })

  test('people can get to the IMD decile question from the home page', async ({ page }) => {
    await page.goto('/')
    await page.getByRole('link', { name: 'Find GP surgeries by IMD decile instead' }).click()
    await expect(page).toHaveURL('/deprivation')
  })

  test('people are asked which IMD deciles to show GP surgeries in', async ({ page }) => {
    await page.goto('/deprivation')

    const question = page.getByRole('group', { name: QUESTION })
    await expect(question).toBeVisible()
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(QUESTION)
    await expect(question.getByRole('checkbox')).toHaveCount(10)
    await expect(question.getByRole('checkbox').first()).toHaveAccessibleName('Decile 1 (most deprived)')
    await expect(question.getByRole('checkbox').last()).toHaveAccessibleName('Decile 10 (least deprived)')

    await expectAccessible(page)
    await expectGoodStructure(page)
  })

  test('people who choose deciles 2 to 7 see every surgery in those deciles, and no others', async ({ page }) => {
    const expected = practicesIn(2, 3, 4, 5, 6, 7)
    await chooseDeciles(page, 2, 3, 4, 5, 6, 7)

    await expect(page).toHaveURL('/gp-surgeries-by-deprivation')
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('GP surgeries in IMD deciles 2 to 7')
    await expect(page.getByText(`We found ${expected.length} GP surgeries.`)).toBeVisible()

    const codes = page.getByRole('textbox', { name: `ODS codes for these ${expected.length} GP surgeries` })
    expect((await codes.inputValue()).split('\n').sort()).toEqual(expected.map(p => p.odsCode).sort())

    for (const decile of await surgeries(page).locator('[data-test="area"]').allInnerTexts()) {
      expect(['2', '3', '4', '5', '6', '7']).toContain(decile.trim())
    }

    await expectAccessible(page)
    await expectGoodStructure(page)
  })

  test('people who choose deciles that are not next to each other see surgeries in each', async ({ page }) => {
    await chooseDeciles(page, 1, 10)

    await expect(page.getByRole('heading', { level: 1 })).toHaveText('GP surgeries in IMD deciles 1 and 10')
    await expect(page.getByText(`We found ${practicesIn(1, 10).length} GP surgeries.`)).toBeVisible()
  })

  test('the surgeries found are shown on a map', async ({ page }) => {
    const count = practicesIn(1).length
    await chooseDeciles(page, 1)

    const map = page.getByRole('region', { name: 'Map of GP surgeries' })
    await expect(map.locator('[data-surgery]')).toHaveCount(count)
    await expect(page.getByRole('status')).toHaveText(`Showing ${count} GP surgeries on the map.`)
    // there are no area shapes for deciles, so the hint does not mention shaded areas
    await expect(page.getByText(/shaded/)).toHaveCount(0)
    await expectAccessible(page)
  })

  test('people who do not choose a decile stay on the question', async ({ page }) => {
    await page.goto('/deprivation')
    await page.getByRole('button', { name: 'Continue' }).click()
    await expect(page).toHaveURL('/deprivation')
  })

  test('people who go straight to the results without choosing are sent to the question', async ({ page }) => {
    await page.goto('/gp-surgeries-by-deprivation')
    await expect(page).toHaveURL('/deprivation')
  })

  test('the deciles people chose are still ticked when they go back', async ({ page }) => {
    await chooseDeciles(page, 2, 3)
    await page.getByRole('link', { name: 'Back' }).click()

    await expect(page).toHaveURL('/deprivation')
    await expect(decileBox(page, 2)).toBeChecked()
    await expect(decileBox(page, 3)).toBeChecked()
    await expect(decileBox(page, 4)).not.toBeChecked()
  })

  test('people can move to the next page of results', async ({ page }) => {
    await chooseDeciles(page, 5)
    await page.getByRole('link', { name: /Next/ }).click()
    await expect(page).toHaveURL('/gp-surgeries-by-deprivation?page=2')
    await expect(page.getByText(`Showing 26 to 50 of ${practicesIn(5).length} GP surgeries`)).toBeVisible()
    await expectAccessible(page)
  })
})
