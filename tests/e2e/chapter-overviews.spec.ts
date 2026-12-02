import { expect, test } from '@playwright/test'
import chapters from '../../app/data/chapter-overviews.json' with { type: 'json' }
import { slugify } from '../../app/utils/slug'

for (const id of [
  'software-engineering',
  'fe-vue',
  'java-electives',
  'agent-browser',
]) {
  const chapter = chapters.find((item) => item.id === id)!
  test('explore and read a section from ' + id, async ({ page }) => {
    await page.goto('/knowledge/' + chapter.key.split('/').map(slugify).join('/'))
    const map = page.locator('.chapter-overview')
    await expect(map).toContainText(chapter.summary)
    await map.getByRole('button', { name: '全部展开' }).click()
    const section = map.locator('.map-sections li a').first()
    await expect(section).toBeVisible()
    await map.getByRole('button', { name: '收起分支' }).click()
    await expect(map.locator('.map-sections')).toHaveCount(0)
    await page.setViewportSize({ width: 390, height: 844 })
    const first = map.locator('.map-node button').first()
    await first.click()
    await expect(first).toHaveAttribute('aria-expanded', 'true')
    await map.getByRole('button', { name: '放大', exact: true }).click()
    await expect(map.getByRole('button', { name: '恢复原始大小' })).toHaveText('125%')
    await map.getByRole('button', { name: '全部展开' }).click()
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1),
    ).toBe(true)
    const preview = map.getByRole('button', { name: /^预览小节/ }).first()
    await preview.click()
    await expect(map.locator('.map-preview').first()).toHaveText(/.+/)
    const text = await section.innerText()
    const href = await section.getAttribute('href')
    await section.click()
    await expect(page).toHaveURL((url) => url.pathname + url.hash === href)
    await expect(page.locator('.article-body :focus')).toHaveText(text)
    await expect
      .poll(() =>
        page.evaluate(() => {
          const heading = document.getElementById(location.hash.slice(1))
          const top = heading?.getBoundingClientRect().top ?? -1
          const headerBottom =
            document.querySelector('.mobile-header')?.getBoundingClientRect().bottom ??
            0
          return top >= headerBottom && top < innerHeight
        }),
      )
      .toBe(true)
    await expect(page.locator('.markdown-body')).toHaveCount(1)
  })
}
