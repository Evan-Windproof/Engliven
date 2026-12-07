import { pbkdf2Sync } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { expect, test, type Page } from '@playwright/test'

const path = '/Engliven/'
const room = (page: Page, name: string) => page.getByRole('region', { name: name + ', first-person view' })
const action = (page: Page, name: string) => page.getByRole('button', { name, exact: true })

async function travel(page: Page, name: string) {
  await action(page, 'Go to ' + name).click()
  await expect(room(page, name)).toBeVisible()
}

async function toggle(page: Page, name: string, first: string, next: string, status: string) {
  await action(page, name).click()
  await action(page, first).click()
  await expect(page.getByRole('status').filter({ hasText: status })).toBeVisible()
  await expect(action(page, next)).toBeVisible()
  await action(page, 'Done').click()
}

test('explore the connected house and restore its room, view and object states offline', async ({ page, context }) => {
  const errors: Error[] = []
  page.on('pageerror', error => errors.push(error))
  await page.goto(path)
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true)
  await context.setOffline(true)
  await action(page, 'Enter room').click()
  await expect(room(page, 'Study')).toBeVisible()

  const camera = page.locator('.home-picture')
  const before = await camera.evaluate(element => getComputedStyle(element).transform)
  const stage = (await page.locator('.home-stage').boundingBox())!
  await page.mouse.move(stage.x + stage.width * .7, stage.y + stage.height * .34)
  await expect.poll(() => camera.evaluate(element => getComputedStyle(element).transform)).not.toBe(before)
  const pointerView = await camera.evaluate(element => getComputedStyle(element).transform)
  await page.keyboard.press('ArrowLeft')
  await expect.poll(() => camera.evaluate(element => getComputedStyle(element).transform)).not.toBe(pointerView)
  const studyView = await camera.evaluate(element => getComputedStyle(element).transform)
  await action(page, 'Use computer').focus()
  await page.keyboard.press('Enter')
  await expect(page.getByRole('region', { name: 'Virtual desktop' })).toBeVisible()
  await action(page, 'Return to room').click()
  await expect(room(page, 'Study')).toBeVisible()
  expect(await camera.evaluate(element => getComputedStyle(element).transform)).toBe(studyView)

  await travel(page, 'Hallway')
  await travel(page, 'Bedroom')
  await action(page, 'Pillow').click()
  await expect(page.getByText('The pillows are at the head of the bed.')).toBeVisible()
  await action(page, 'Done').click()
  await toggle(page, 'Drawer', 'Open the drawer', 'Close the drawer', 'The drawer is open.')
  await expect(page.locator('[data-state-art=drawer][data-active=true]')).toBeVisible()
  await toggle(page, 'Wardrobe', 'Open the wardrobe', 'Close the wardrobe', 'The wardrobe is open.')
  await toggle(page, 'Curtains', 'Close the curtains', 'Open the curtains', 'The curtains are closed.')
  await expect(page.locator('[data-state-art=curtains]')).toBeVisible()
  await toggle(page, 'Lamp', 'Turn off the lamp', 'Turn on the lamp', 'The lamp is off.')
  await expect(page.locator('.effect-light')).toBeVisible()
  await toggle(page, 'Lamp', 'Turn on the lamp', 'Turn off the lamp', 'The lamp is on.')
  await expect(page.locator('.effect-light')).toBeHidden()

  await travel(page, 'Hallway')
  await travel(page, 'Bathroom')
  await toggle(page, 'Tap', 'Turn on the tap', 'Turn off the tap', 'The tap is on.')
  await expect(page.locator('.effect-water')).toBeVisible()
  await travel(page, 'Hallway')
  await travel(page, 'Entrance')
  await toggle(page, 'Front Door', 'Open the front door', 'Close the front door', 'The front door is open.')
  await expect(page.locator('[data-state-art=front-door]')).toBeVisible()
  await toggle(page, 'Front Door', 'Close the front door', 'Open the front door', 'The front door is closed.')
  await travel(page, 'Hallway')
  await travel(page, 'Kitchen')

  const fridge = (await action(page, 'Refrigerator').boundingBox())!
  await page.mouse.click(fridge.x + fridge.width / 2, fridge.y + fridge.height / 2)
  await action(page, 'Open the refrigerator').click()
  await expect(page.getByText('The refrigerator is open.')).toBeVisible()
  await expect(page.locator('[data-state-art=refrigerator][data-active=true]')).toBeVisible()
  await action(page, 'Done').click()
  await travel(page, 'Living Room')
  await toggle(page, 'Television', 'Turn on the television', 'Turn off the television', 'The television is on.')
  await expect(page.locator('.effect-screen')).toBeVisible()
  await travel(page, 'Kitchen')
  await expect(page.locator('[data-state-art=refrigerator][data-active=true]')).toBeVisible()
  await expect.poll(() => page.evaluate(() => new Promise<boolean>((resolve, reject) => {
    const request = indexedDB.open('engliven', 1)
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const database = request.result
      const read = database.transaction('game').objectStore('game').get(location.pathname)
      read.onerror = () => reject(read.error)
      read.onsuccess = () => {
        resolve(read.result.home.room === 'kitchen' && read.result.home.visited.length === 7)
        database.close()
      }
    }
  }))).toBe(true)
  await page.reload()
  await action(page, 'Enter room').click()
  await expect(room(page, 'Kitchen')).toBeVisible()
  await expect(page.locator('[data-state-art=refrigerator][data-active=true]')).toBeVisible()
  await toggle(page, 'Refrigerator', 'Close the refrigerator', 'Open the refrigerator', 'The refrigerator is closed.')
  await expect(page.locator('[data-state-art=refrigerator]')).toBeHidden()

  await travel(page, 'Hallway')
  await travel(page, 'Study')
  await action(page, 'Use computer').click()
  await page.locator('.desktop-icons').getByRole('button', { name: 'Settings', exact: true }).click()
  const download = page.waitForEvent('download')
  await action(page, 'Export save').click()
  const exported = JSON.parse(await readFile((await (await download).path())!, 'utf8'))
  expect(exported.home).toMatchObject({
    room: 'study',
    objects: { 'bedroom:drawer': true, 'bedroom:wardrobe': true, 'living:television': true, 'kitchen:refrigerator': false },
  })
  await page.locator('.settings-content input[type=file]').setInputFiles({
    name: 'home-v3.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(exported)),
  })
  await expect(page.getByText('Game save imported.')).toBeVisible()
  await action(page, 'Return to room').click()
  await travel(page, 'Hallway')
  await travel(page, 'Bedroom')
  await expect(page.locator('[data-state-art=wardrobe]:visible, [data-state-art=drawer]:visible')).toHaveCount(2)
  expect(errors).toEqual([])
})

test('Phase 2 mailbox migration preserves credentials, mail and story IDs', async ({ page }) => {
  const password = 'game-test-password'
  const salt = '01'.repeat(16)
  const verifier = pbkdf2Sync(password, Buffer.from(salt, 'hex'), 600000, 32, 'sha256').toString('hex')
  const date = '2026-01-01T12:00:00.000Z'
  const legacy = {
    version: 2, scene: 'desktop',
    settings: { wallpaper: 'forest', appearance: 'dark', sound: false },
    files: { Documents: [{ name: 'Old file.txt', content: 'Still here' }] },
    notes: [{ id: 'note-1', title: 'Keys', body: 'Bring the keys.' }],
    mail: {
      account: { displayName: 'Sam', username: 'sam', salt, verifier },
      signedIn: false, onboardingSeen: true,
      messages: [
        { id: 'alex-welcome', from: 'alex@engliven.example', to: 'sam@engliven.example', subject: 'Welcome to the neighborhood!', body: 'Hi Sam!', date, folder: 'Inbox', read: true },
        { id: 'draft', from: 'sam@engliven.example', to: 'alex@engliven.example', subject: 'Re: Welcome', body: 'From: alex@engliven.example\n\nThanks!', date, folder: 'Drafts', read: true, replyTo: 'alex-welcome' },
        { id: 'trashed', from: 'sam@engliven.example', to: 'alex@engliven.example', subject: 'Old reply', body: 'Hello', date, folder: 'Trash', originalFolder: 'Sent', read: true, replyTo: 'alex-welcome' },
      ],
    },
    story: { chapter: 'a-new-beginning', events: [{ type: 'email-received', date, messageId: 'alex-welcome' }] },
  }
  await page.goto(path)
  await expect(action(page, 'Enter room')).toBeVisible()
  await page.evaluate(data => new Promise<void>((resolve, reject) => {
    const request = indexedDB.open('engliven', 1)
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const database = request.result
      const transaction = database.transaction('game', 'readwrite')
      transaction.oncomplete = () => { database.close(); resolve() }
      transaction.onabort = () => reject(transaction.error)
      transaction.objectStore('game').put(data, location.pathname)
    }
  }), legacy)
  await page.reload()
  await action(page, 'Continue').click()
  const shortcuts = page.locator('.desktop-icons')
  await shortcuts.getByRole('button', { name: 'Mail', exact: true }).click()
  const mail = page.getByRole('region', { name: 'Mail window' })
  await mail.getByLabel('Username or virtual email').fill('sam@engliven.example')
  await mail.getByLabel('Password', { exact: true }).fill(password)
  await action(page, 'Sign in').click()
  await expect(mail.getByText('sam@mail.com', { exact: true })).toBeVisible()
  await expect(action(page, 'Welcome to the neighborhood!')).toHaveCount(1)
  await action(page, 'Drafts').click()
  await action(page, 'Re: Welcome').click()
  await expect(mail.getByLabel('To')).toHaveValue('alex@mail.com')
  await expect(mail.getByLabel('Message')).toHaveValue('From: alex@mail.com\n\nThanks!')
  await action(page, 'Send').click()
  await expect(page.getByText('Email sent.', { exact: true })).toBeVisible()

  await shortcuts.getByRole('button', { name: 'Settings', exact: true }).click()
  const download = page.waitForEvent('download')
  await action(page, 'Export save').click()
  const migrated = JSON.parse(await readFile((await (await download).path())!, 'utf8'))
  expect(migrated).toMatchObject({
    version: 3, scene: 'desktop', settings: legacy.settings, files: legacy.files, notes: legacy.notes,
    home: { room: 'study' },
    mail: { account: legacy.mail.account, signedIn: true, messages: [
      { id: 'alex-welcome', from: 'alex@mail.com', to: 'sam@mail.com', read: true },
      { id: 'draft', from: 'sam@mail.com', to: 'alex@mail.com', folder: 'Sent', replyTo: 'alex-welcome' },
      { id: 'trashed', folder: 'Trash', originalFolder: 'Sent', replyTo: 'alex-welcome' },
    ] },
    story: { events: expect.arrayContaining(legacy.story.events) },
  })
  expect(JSON.stringify(migrated)).not.toContain('@engliven.example')

  const input = page.locator('.settings-content input[type=file]')
  await input.setInputFiles({ name: 'legacy-v2.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(legacy)) })
  await expect(page.getByText('Game save imported.')).toBeVisible()
  await shortcuts.getByRole('button', { name: 'Mail', exact: true }).click()
  await mail.getByLabel('Username or virtual email').fill('sam@mail.com')
  await mail.getByLabel('Password', { exact: true }).fill(password)
  await action(page, 'Sign in').click()
  await expect(mail.getByText('sam@mail.com', { exact: true })).toBeVisible()
})
