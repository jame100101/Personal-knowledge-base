import { expect, test } from '@playwright/test'

test.describe('2026-12-02 site reconstruction verification', () => {
  test('homepage offers Start Here onboarding and hides desktop kbd on mobile', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/')
    await expect(page.getByRole('heading', { name: '从哪里开始？' })).toBeVisible()
    await expect(page.locator('.start-card')).toHaveCount(3)
    await expect(page.locator('.folder-card').first()).toBeVisible()
    await expect(page.locator('.command-search kbd')).toBeVisible()

    await page.setViewportSize({ width: 390, height: 844 })
    await expect(page.locator('.command-search kbd')).toBeHidden()
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth + 1,
      ),
    ).toBe(true)
  })

  test('desktop chapter map uses side inspector, filters nodes, and restores context on return', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto('/')
    const firstCard = page.locator('.folder-card').first()
    await firstCard.click()
    await expect(page.locator('.chapter-overview')).toBeVisible()

    await page.getByRole('button', { name: '全部展开' }).click()
    const inspector = page.locator('.map-inspector')
    await expect(inspector).toBeVisible()
    const firstSectionLink = inspector.locator('.map-sections li a').first()
    await expect(firstSectionLink).toBeVisible()
    const chapterUrl = page.url()

    // Jump to an article section from the inspector
    const href = await firstSectionLink.getAttribute('href')
    await firstSectionLink.click()
    await expect(page).toHaveURL((url) => url.pathname + url.hash === href)

    // Article page should not render a duplicate H1 inside .markdown-body
    await expect(page.locator('.markdown-body h1')).toHaveCount(0)

    // Returning via browser back restores the expanded chapter map and highlights last-read article
    await page.goBack()
    await expect(page).toHaveURL(chapterUrl)
    await expect(page.locator('.map-inspector')).toBeVisible()
    await expect(page.locator('.map-status-badge', { hasText: '刚读过' })).toBeVisible()

    // Direct return button on article page also links cleanly to parent chapter map
    await firstSectionLink.click()
    await expect(page.locator('.chapter-return-bar a', { hasText: '返回章节导图' })).toBeVisible()
    await page.locator('.chapter-return-bar a', { hasText: '返回章节导图' }).click()
    await expect(page.locator('.chapter-overview')).toBeVisible()
    await expect(page.locator('.map-status-badge', { hasText: '刚读过' })).toBeVisible()
  })

  test('mobile chapter map renders one-hand outline and keeps jumped heading visible', async ({
    page,
  }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/')
    await page.locator('.folder-card').first().click()
    await expect(page.locator('.chapter-overview')).toBeVisible()

    await page.getByRole('button', { name: '全部展开' }).click()
    await expect(page.locator('.map-inspector')).toHaveCount(0)
    const inlineSection = page.locator('.map-sections-inline li a').first()
    await expect(inlineSection).toBeVisible()
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth + 1,
      ),
    ).toBe(true)

    const href = await inlineSection.getAttribute('href')
    await inlineSection.click()
    await expect(page).toHaveURL((url) => url.pathname + url.hash === href)
    await expect
      .poll(() =>
        page.evaluate(() => {
          const heading = document.getElementById(decodeURIComponent(location.hash.slice(1)))
          const top = heading?.getBoundingClientRect().top ?? -1
          const headerBottom =
            document.querySelector('.mobile-header')?.getBoundingClientRect().bottom ?? 0
          return top >= headerBottom && top < window.innerHeight
        }),
      )
      .toBe(true)
  })
})
