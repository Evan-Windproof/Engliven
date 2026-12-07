import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'

const path = '/Engliven/'
const welcome = 'Welcome to the neighborhood!'
const mail = (page: Page) => page.getByRole('region', { name: 'Mail window' })
const notice = (page: Page) => page.getByRole('status')
const folder = (page: Page, name: string) => mail(page).getByRole('navigation', { name: 'Mail folders' }).getByRole('button', { name, exact: true })
const shortcut = (page: Page, name: string | RegExp) => page.locator('.desktop-icons').getByRole('button', { name, exact: typeof name === 'string' })

async function exportSave(page: Page) {
  await shortcut(page, 'Settings').click()
  const downloaded = page.waitForEvent('download')
  await page.getByRole('button', { name: 'Export save' }).click()
  return JSON.parse(await readFile((await (await downloaded).path())!, 'utf8'))
}

test('offline onboarding, account verification, Mail operations, and story persistence', async ({ page, context }) => {
  const errors: Error[] = []
  page.on('pageerror', error => errors.push(error))
  await page.goto(path)
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true)
  await context.setOffline(true)
  await page.getByRole('button', { name: 'Enter room' }).click()
  await page.getByRole('button', { name: 'Use computer' }).click()
  await page.getByRole('button', { name: 'Set up Mail' }).click()
  await mail(page).getByLabel('Display name').fill('Sam')
  await mail(page).getByLabel('Username', { exact: true }).fill('alex')
  await mail(page).getByLabel('Password', { exact: true }).fill('game-pass')
  await mail(page).getByLabel('Confirm password').fill('game-pass')
  await mail(page).getByRole('button', { name: 'Create account' }).click()
  await expect(mail(page).getByRole('alert')).toHaveText('That username is already taken.')
  await mail(page).getByLabel('Username', { exact: true }).fill('sam')
  await mail(page).getByRole('button', { name: 'Create account' }).click()
  await expect(notice(page)).toHaveText('Account created. New email from Alex.')
  await expect(shortcut(page, 'Mail, 1 unread')).toBeVisible()
  await mail(page).getByRole('button', { name: 'Unread: ' + welcome }).click()
  await expect(mail(page).getByText(/supermarket down the street/)).toBeVisible()
  await expect(shortcut(page, 'Mail')).toBeVisible()
  await mail(page).getByRole('button', { name: 'Mark as unread' }).click()
  await expect(shortcut(page, 'Mail, 1 unread')).toBeVisible()
  await mail(page).getByRole('button', { name: 'Mark as read' }).click()
  await mail(page).getByRole('button', { name: 'Reply' }).click()
  await expect(mail(page).getByLabel('To')).toHaveValue('alex@engliven.example')
  await mail(page).getByLabel('Message').fill('Thanks, Alex. See you soon!')
  await mail(page).getByRole('button', { name: 'Save draft' }).click()
  await expect(notice(page)).toHaveText('Draft saved.')
  await mail(page).getByRole('button', { name: 'Re: ' + welcome, exact: true }).click()
  await expect(mail(page).getByLabel('Message')).toHaveValue('Thanks, Alex. See you soon!')
  await mail(page).getByRole('button', { name: 'Send', exact: true }).click()
  await expect(notice(page)).toHaveText('Email sent.')
  await expect(mail(page).getByRole('button', { name: 'Re: ' + welcome, exact: true })).toBeVisible()

  await folder(page, 'Inbox').click()
  await mail(page).getByRole('button', { name: welcome, exact: true }).click()
  await mail(page).getByRole('button', { name: 'Forward' }).click()
  await expect(mail(page).getByLabel('Message')).toHaveValue(/Forwarded message/)
  await mail(page).getByLabel('To').fill('missing@engliven.example')
  await mail(page).getByRole('button', { name: 'Send', exact: true }).click()
  await expect(notice(page)).toHaveText('Delivery failed.')
  await expect(mail(page).getByRole('alert')).toHaveText('That virtual address could not be found.')
  await mail(page).getByLabel('To').fill('sam@engliven.example')
  await mail(page).getByRole('button', { name: 'Send', exact: true }).click()
  await expect(notice(page)).toHaveText('Email sent. New email in Inbox.')
  await folder(page, 'Inbox').click()
  await mail(page).getByRole('button', { name: /Unread: Fwd:/ }).click()
  await mail(page).getByRole('button', { name: 'Delete', exact: true }).click()
  await folder(page, 'Trash').click()
  await mail(page).getByRole('button', { name: 'Fwd: ' + welcome, exact: true }).click()
  await mail(page).getByRole('button', { name: 'Restore', exact: true }).click()
  await folder(page, 'Inbox').click()
  await expect(mail(page).getByRole('button', { name: 'Fwd: ' + welcome, exact: true })).toBeVisible()

  await mail(page).getByRole('button', { name: 'Compose' }).click()
  await mail(page).getByLabel('To').fill('alex@engliven.example')
  await mail(page).getByLabel('Subject').fill('A quick hello')
  await mail(page).getByLabel('Message').fill('Hello again!')
  await mail(page).getByRole('button', { name: 'Send', exact: true }).click()
  await expect(notice(page)).toHaveText('Email sent.')
  await expect(mail(page).getByRole('button', { name: 'A quick hello' })).toBeVisible()

  await mail(page).getByRole('button', { name: 'Sign out' }).click()
  await expect(notice(page)).toHaveText('Signed out.')
  await mail(page).getByRole('button', { name: 'Sign up' }).click()
  await mail(page).getByLabel('Username', { exact: true }).fill('SAM')
  await mail(page).getByRole('button', { name: 'Create account' }).click()
  await expect(mail(page).getByRole('alert')).toHaveText('That username is already taken.')
  await mail(page).getByRole('button', { name: 'Sign in' }).click()
  await mail(page).getByLabel('Username or virtual email').fill('sam@engliven.example')
  await mail(page).getByLabel('Password', { exact: true }).fill('wrong-pass')
  await mail(page).getByRole('button', { name: 'Sign in' }).click()
  await expect(mail(page).getByRole('alert')).toHaveText('The username or password is incorrect.')
  await mail(page).getByLabel('Password', { exact: true }).fill('game-pass')
  await mail(page).getByRole('button', { name: 'Sign in' }).click()
  await expect(notice(page)).toHaveText('Signed in.')

  await page.getByRole('button', { name: 'Return to room' }).click()
  await page.getByRole('button', { name: 'Use computer' }).click()
  await page.reload()
  await page.getByRole('button', { name: 'Continue' }).click()
  await expect(page.getByText('Welcome to your new computer.')).toBeHidden()
  await shortcut(page, 'Mail').click()
  await expect(mail(page).getByRole('button', { name: welcome, exact: true })).toHaveCount(1)

  const saved = await exportSave(page)
  expect(saved.version).toBe(2)
  expect(saved.mail).toMatchObject({ signedIn: true, onboardingSeen: true, account: { username: 'sam' } })
  expect(JSON.stringify(saved)).not.toContain('game-pass')
  const events = saved.story.events.map((event: { type: string }) => event.type)
  expect(events).toEqual(expect.arrayContaining([
    'game-started', 'computer-opened', 'computer-exited', 'account-created', 'signed-in',
    'email-received', 'email-opened', 'email-sent', 'email-replied',
  ]))
  expect(saved.story.events.filter((event: { type: string; messageId: string }) =>
    event.type === 'email-received' && event.messageId === 'alex-welcome')).toHaveLength(1)

  await page.locator('.settings-content input[type=file]').setInputFiles({
    name: 'engliven-v2.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(saved)),
  })
  await expect(notice(page)).toHaveText('Game save imported.')
  await shortcut(page, 'Mail').click()
  await expect(mail(page).getByRole('button', { name: welcome, exact: true })).toHaveCount(1)
  expect(errors).toEqual([])
})

test('migrate Phase 1 IndexedDB and JSON saves while preserving player data', async ({ page }) => {
  const legacy = {
    version: 1, scene: 'desktop',
    settings: { wallpaper: 'slate', appearance: 'dark', sound: false },
    files: { Documents: [{ name: 'Old file.txt', content: 'Before the move' }] },
    notes: [{ id: 'old-note', title: 'Old note', body: 'Remember the keys' }],
  }
  await page.goto(path)
  await expect(page.getByRole('button', { name: 'Enter room' })).toBeVisible()
  await page.evaluate(async data => {
    await new Promise<void>((resolve, reject) => {
      const request = indexedDB.open('engliven', 1)
      request.onerror = () => reject(request.error)
      request.onsuccess = () => {
        const database = request.result
        const transaction = database.transaction('game', 'readwrite')
        transaction.oncomplete = () => { database.close(); resolve() }
        transaction.onabort = () => reject(transaction.error)
        transaction.objectStore('game').put(data, location.pathname)
      }
    })
  }, legacy)
  await page.reload()
  await page.getByRole('button', { name: 'Continue' }).click()
  await page.getByRole('button', { name: 'Later' }).click()
  await shortcut(page, 'Notes').click()
  await expect(page.getByRole('textbox', { name: 'Note text' })).toHaveValue('Remember the keys')
  await shortcut(page, 'Files').click()
  await page.getByRole('button', { name: /Old file.txt/ }).click()
  await expect(page.getByText('Before the move')).toBeVisible()
  const migrated = await exportSave(page)
  expect(migrated).toMatchObject({ ...legacy, version: 2, mail: { account: null, messages: [], onboardingSeen: true } })

  await page.locator('.settings-content input[type=file]').setInputFiles({
    name: 'engliven-v1.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(legacy)),
  })
  await expect(notice(page)).toHaveText('Game save imported.')
  await expect(page.getByRole('button', { name: 'Set up Mail' })).toBeVisible()
  expect(await exportSave(page)).toMatchObject({ ...legacy, version: 2 })
})
