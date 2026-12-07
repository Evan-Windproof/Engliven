import { mkdtemp, readFile, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { chromium, expect, test, type Page } from '@playwright/test'

const desktop = (page: Page) => page.getByRole('region', { name: 'Virtual desktop' })
const win = (page: Page, name: string) => page.getByRole('region', { name: name + ' window' })
const shortcut = (page: Page, name: string) => page.locator('.desktop-icons').getByRole('button', { name, exact: true })

async function openComputer(page: Page) {
  await page.goto('/Engliven/')
  await page.getByRole('button', { name: 'Enter room' }).click()
  await expect(page.getByRole('region', { name: 'Study, first-person view' })).toBeVisible()
  await page.getByRole('button', { name: 'Use computer' }).click()
  await expect(desktop(page)).toBeVisible()
}

test('first-person room, launcher, Files, and multi-window controls', async ({ page }) => {
  const errors: string[] = []
  page.on('pageerror', error => errors.push(error.message))
  await openComputer(page)
  await expect(page.locator('html')).toHaveAttribute('lang', 'en')
  await shortcut(page, 'Files').click()
  await win(page, 'Files').getByRole('button', { name: /Welcome.txt/ }).click()
  await expect(win(page, 'Files').getByText(/Welcome home/)).toBeVisible()
  await win(page, 'Files').getByRole('button', { name: 'Downloads' }).click()
  await expect(win(page, 'Files').getByRole('button', { name: /Reading list.txt/ })).toBeVisible()

  await shortcut(page, 'Notes').click()
  const files = win(page, 'Files')
  const notes = win(page, 'Notes')
  await expect(files).toBeVisible()
  await expect(notes).toHaveClass(/active/)
  await page.getByRole('button', { name: 'Files task' }).click()
  await expect(files).toHaveClass(/active/)
  const start = (await files.boundingBox())!
  await page.mouse.move(start.x + 190, start.y + 18)
  await page.mouse.down()
  await page.mouse.move(start.x + 247, start.y + 55)
  await page.mouse.up()
  const moved = (await files.boundingBox())!
  expect(moved.x - start.x).toBe(57)
  expect(moved.y - start.y).toBe(37)
  await page.mouse.move(moved.x + moved.width - 4, moved.y + moved.height - 4)
  await page.mouse.down()
  await page.mouse.move(moved.x + moved.width + 52, moved.y + moved.height + 25)
  await page.mouse.up()
  const resized = (await files.boundingBox())!
  expect(resized.width).toBeGreaterThan(moved.width)
  expect(resized.height).toBeGreaterThan(moved.height)

  await files.getByRole('button', { name: 'Maximize Files' }).click()
  await expect(files).toHaveClass(/maximized/)
  await files.getByRole('button', { name: 'Restore Files' }).click()
  expect(await files.boundingBox()).toEqual(resized)
  await files.getByRole('button', { name: 'Minimize Files' }).click()
  await expect(files).toBeHidden()
  await expect(notes).toHaveClass(/active/)
  await page.getByRole('button', { name: 'Files task' }).click()
  await files.getByRole('button', { name: 'Close Files' }).click()
  await expect(page.getByRole('button', { name: 'Files task' })).toHaveCount(0)

  await page.getByRole('button', { name: 'Apps' }).click()
  await page.getByRole('button', { name: 'Chat Unavailable' }).click()
  await expect(win(page, 'Chat').getByText('Chat is not available yet.')).toBeVisible()
  await page.getByRole('button', { name: 'Return to room' }).click()
  await expect(page.getByRole('button', { name: 'Use computer' })).toBeVisible()
  await page.getByRole('button', { name: 'Use computer' }).click()
  await expect(desktop(page)).toBeVisible()
  expect(errors).toEqual([])
})

test('notes, settings, reload, and versioned save round trip', async ({ page }) => {
  await openComputer(page)
  await shortcut(page, 'Notes').click()
  await page.getByRole('button', { name: 'New note' }).click()
  await page.getByRole('textbox', { name: 'Note title' }).fill('Groceries')
  await page.getByRole('textbox', { name: 'Note text' }).fill('Apples and bread')
  await page.getByRole('button', { name: 'Save note' }).click()
  await expect(page.getByRole('status')).toHaveText('Note saved.')
  await shortcut(page, 'Settings').click()
  await page.getByLabel('Wallpaper').selectOption('forest')
  await page.getByLabel('Appearance').selectOption('dark')
  await win(page, 'Settings').getByRole('checkbox', { name: 'Sound effects' }).check()
  await expect(desktop(page)).toHaveAttribute('data-wallpaper', 'forest')
  await page.getByRole('button', { name: 'Toggle fullscreen' }).click()
  await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(true)
  await page.getByRole('button', { name: 'Toggle fullscreen' }).click()
  await expect.poll(() => page.evaluate(() => Boolean(document.fullscreenElement))).toBe(false)
  const downloadPromise = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export save' }).click()
  const download = await downloadPromise
  const original = JSON.parse(await readFile((await download.path())!, 'utf8'))
  expect(original).toMatchObject({
    scene: 'desktop', version: 3, settings: { wallpaper: 'forest', appearance: 'dark', sound: true },
    notes: [{ title: 'Groceries', body: 'Apples and bread' }],
  })

  await page.reload()
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(desktop(page)).toHaveAttribute('data-appearance', 'dark')
  await shortcut(page, 'Notes').click()
  await expect(page.getByRole('textbox', { name: 'Note text' })).toHaveValue('Apples and bread')
  await shortcut(page, 'Settings').click()
  await expect(win(page, 'Settings').getByRole('checkbox')).toBeChecked()
  const input = win(page, 'Settings').locator('input[type=file]')
  await input.setInputFiles({ name: 'invalid.json', mimeType: 'application/json', buffer: Buffer.from('{"version":99}') })
  await expect(page.getByRole('status')).toHaveText('Unsupported save version.')
  await page.getByLabel('Wallpaper').selectOption('slate')
  await input.setInputFiles({ name: 'engliven-save.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(original)) })
  await expect(page.getByRole('status')).toHaveText('Game save imported.')
  await expect(desktop(page)).toHaveAttribute('data-wallpaper', 'forest')
  await shortcut(page, 'Notes').click()
  await expect(page.getByRole('textbox', { name: 'Note text' })).toHaveValue('Apples and bread')
})

test('install and launch the production PWA from a static subpath', async () => {
  const profile = await mkdtemp(join(tmpdir(), 'engliven-chromium-'))
  try {
    const context = await chromium.launchPersistentContext(profile, {
      executablePath: process.env.CHROMIUM_PATH,
      baseURL: 'http://127.0.0.1:4173',
      env: { ...process.env, XDG_DATA_HOME: profile, XDG_CONFIG_HOME: profile },
    })
    try {
      const [page] = context.pages()
      await openComputer(page)
      await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true)
      const cdp = await context.newCDPSession(page)
      const manifest = await cdp.send('Page.getAppManifest')
      expect(manifest.errors).toEqual([])
      expect(manifest.url).toContain('/Engliven/manifest.webmanifest')
      const installability = await cdp.send('Page.getInstallabilityErrors')
      expect(installability.installabilityErrors).toEqual([])
      const manifestId = 'http://127.0.0.1:4173/Engliven/'
      await cdp.send('PWA.install', { manifestId, installUrlOrBundleUrl: manifestId })
      try {
        await cdp.send('PWA.changeAppUserSettings', { manifestId, displayMode: 'standalone' })
        const opened = context.waitForEvent('page')
        const launched = await cdp.send('PWA.launch', { manifestId })
        expect(launched.targetId).toBeTruthy()
        const app = await opened
        await expect(app.getByRole('heading', { name: 'Engliven' })).toBeVisible()
        expect(await app.evaluate(() => matchMedia('(display-mode: standalone)').matches)).toBe(true)
      } finally {
        await cdp.send('PWA.uninstall', { manifestId })
      }
    } finally {
      await context.close()
    }
  } finally {
    await rm(profile, { recursive: true, force: true })
  }
})

test('cold navigation works offline after the first cache load', async ({ page, context }) => {
  await openComputer(page)
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true)
  const offline = await context.newPage()
  const errors: string[] = []
  offline.on('pageerror', error => errors.push(error.message))
  await page.close()
  await context.setOffline(true)
  await offline.goto('/Engliven/')
  await offline.getByRole('button', { name: 'Continue' }).click()
  await shortcut(offline, 'Files').click()
  await win(offline, 'Files').getByRole('button', { name: /Welcome.txt/ }).click()
  await expect(win(offline, 'Files').getByText(/Welcome home/)).toBeVisible()
  expect(errors).toEqual([])
})

test('narrow viewport keeps application and room controls usable', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 700 })
  await openComputer(page)
  await shortcut(page, 'Settings').click()
  await expect(win(page, 'Settings')).toBeInViewport({ ratio: 1 })
  await page.getByLabel('Wallpaper').selectOption('slate')
  await page.getByRole('button', { name: 'Return to room' }).click()
  await expect(page.getByRole('button', { name: 'Use computer' })).toBeVisible()
})
