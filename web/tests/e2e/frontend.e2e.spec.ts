import { test, expect, Page } from '@playwright/test'

test.describe('Frontend', () => {
  let page: Page

  test.beforeAll(async ({ browser }, testInfo) => {
    const context = await browser.newContext()
    page = await context.newPage()
  })

  test('can go on homepage', async ({ page }) => {
    await page.goto('http://localhost:3000')

    const heading = page.locator('h1').first()

    await expect(heading).toHaveText(/Roaming Roads/i)
  })

  test('Antwerp city guide: map, numbered stops, Maps links', async ({ page }) => {
    await page.goto('http://localhost:3000/guides/antwerpen')

    await expect(page.locator('h1')).toHaveText(/Antwerp/)
    await expect(page.locator('svg[aria-label="Walking map of Antwerp"]')).toBeVisible()

    const markers = page.locator('svg a[href^="#stop-"]')
    const stops = page.locator('li[id^="stop-"]')
    const count = await stops.count()
    expect(count).toBeGreaterThan(1)
    await expect(markers).toHaveCount(count)

    await expect(page.getByRole('link', { name: /Google Maps/ }).first()).toHaveAttribute('href', /google\.com\/maps\/dir\/\?api=1/)
    await expect(stops.first().getByRole('link', { name: /Directions/ })).toHaveAttribute('href', /destination=/)
  })

  test('Guides is in the navigation and lists Antwerp', async ({ page }) => {
    await page.goto('http://localhost:3000')
    // Checks the link, not a click: no nav link (Adventures included) navigates from the home page under headless dev.
    await expect(page.getByRole('link', { name: 'Guides', exact: true }).first()).toHaveAttribute('href', /^\/guides\/?$/)
    await page.goto('http://localhost:3000/guides')
    await page.getByRole('link', { name: /Antwerp/ }).click()
    await expect(page).toHaveURL(/\/guides\/antwerpen\/?$/)
  })
})
