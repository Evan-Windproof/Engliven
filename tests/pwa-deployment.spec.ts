import { execFileSync } from 'node:child_process'
import { createServer } from 'node:http'
import { mkdtemp, readFile, readdir, rm } from 'node:fs/promises'
import { extname, join } from 'node:path'
import { tmpdir } from 'node:os'
import { build } from 'vite'
import { chromium, expect, test, type Page } from '@playwright/test'

const subpath = '/Engliven/'
const releaseIds = ['a', 'b', 'c', 'd', 'e'] as const
type Release = typeof releaseIds[number]

const contentTypes: Record<string, string> = {
  '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.webp': 'image/webp', '.png': 'image/png', '.webmanifest': 'application/manifest+json',
}

let releases: string
const modules = new Map<Release, string>()

test.beforeAll(async () => {
  test.setTimeout(90_000)
  releases = await mkdtemp(join(tmpdir(), 'engliven-deployments-'))
  for (const release of releaseIds) {
    const dir = join(releases, release)
    await build({
      logLevel: 'silent',
      build: { outDir: dir, emptyOutDir: true },
      plugins: [{
        name: 'engliven-test-release',
        transform(source, id) {
          if (id.endsWith('/src/main.ts')) return source + '\ndocument.documentElement.dataset.release = ' + JSON.stringify(release)
        },
      }],
    })
    execFileSync(process.execPath, ['scripts/build-worker.mjs', dir])
    const module = (await readdir(join(dir, 'assets'))).find(name => name.endsWith('.js'))
    if (!module) throw new Error('Missing Vite module')
    modules.set(release, 'assets/' + module)
  }
  expect(new Set(modules.values()).size).toBe(releaseIds.length)
})

let browserLog: string[]

test.beforeEach(({ page }) => {
  browserLog = []
  page.on('pageerror', error => browserLog.push(error.message))
  page.on('console', message => {
    if (message.type() !== 'log') browserLog.push(message.type() + ': ' + message.text())
  })
  page.on('requestfailed', request => browserLog.push(request.method() + ' ' + request.url() + ' ' + request.failure()?.errorText))
  page.on('response', response => {
    if (response.status() >= 400 || response.request().resourceType() === 'document') {
      browserLog.push(response.status() + ' ' + response.url())
    }
  })
})

test.afterEach(async ({ page }, info) => {
  await info.attach('browser and network log', { body: browserLog.join('\n'), contentType: 'text/plain' })
  if (info.status !== info.expectedStatus && !page.isClosed()) {
    const snapshot = await page.evaluate(async () => ({
      url: location.href, text: document.body?.innerText, scripts: Array.from(document.scripts, script => script.src),
      caches: await caches.keys(), controller: navigator.serviceWorker.controller?.state,
    })).catch(() => null)
    console.log(JSON.stringify({ browserLog, snapshot }))
  }
})

test.afterAll(async () => {
  if (releases) await rm(releases, { recursive: true, force: true })
})

async function deployment() {
  let release: Release = 'a'
  let fail: 'missing' | 'html' | 'disconnect' | 'stale' | 'legacy' | undefined
  let requests: { release: Release; path: string; status: number }[] = []
  const server = createServer((request, response) => {
    void (async () => {
      const current = release
      const name = new URL(request.url!, 'http://localhost').pathname.replace(/^\/(?:Engliven\/)?/, '')
      const path = name === 'recover' ? 'recover.html' : name || 'index.html'
      function respond(status: number, type: string, data: Buffer | string = '') {
        requests.push({ release: current, path, status })
        response.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' }).end(data)
      }
      if (fail === 'legacy' && path === 'sw.js') {
        // Model the old worker's interception of every navigation, including repair.
        return respond(200, 'text/javascript', `
          self.addEventListener('activate', event => event.waitUntil(clients.claim()));
          self.addEventListener('fetch', event => {
            if (event.request.mode === 'navigate') {
              event.respondWith(new Response('<h1>Legacy shell</h1>', {headers:{'Content-Type':'text/html'}}));
            }
          });
        `)
      }
      if (fail && fail !== 'legacy' && path === modules.get(current)) {
        if (fail === 'disconnect') {
          requests.push({ release: current, path, status: 0 })
          response.destroy()
          return
        }
        if (fail === 'html') return respond(200, 'text/html', '<h1>Host fallback</h1>')
        if (fail === 'stale') return respond(200, 'text/javascript', await readFile(join(releases, 'a', modules.get('a')!)))
        return respond(404, 'text/html', 'Not found')
      }
      if (path.split('/').includes('..')) return respond(404, 'text/plain')
      try {
        const content = await readFile(join(releases, current, path))
        respond(200, contentTypes[extname(path)] ?? 'application/octet-stream', content)
      } catch {
        respond(404, 'text/plain')
      }
    })().catch(() => response.destroy())
  })
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve))
  const bound = server.address()
  if (!bound || typeof bound === 'string') throw new Error('Local server did not bind')
  return {
    origin: 'http://127.0.0.1:' + bound.port,
    deploy(next: Release) { release = next; requests = [] },
    fault(next?: typeof fail) { fail = next },
    requests: () => requests,
    close: () => new Promise<void>((resolve, reject) => {
      server.close(error => error ? reject(error) : resolve())
      server.closeAllConnections()
    }),
  }
}

const started = (page: Page, release: Release) => expect(page.locator('html')).toHaveAttribute('data-release', release)
const action = (page: Page, name: string) => page.getByRole('button', { name, exact: true })
const shortcut = (page: Page, name: string) => page.locator('.desktop-icons').getByRole('button', { name, exact: true })

async function checkUpdate(page: Page) {
  await page.evaluate(async () => {
    const registration = await navigator.serviceWorker.ready
    await registration.update()
  })
}

async function start(page: Page, url: string, release: Release) {
  await page.goto(url)
  await started(page, release)
  await action(page, 'Enter room').click()
  await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true)
}

async function upgrade(page: Page, to: Release) {
  await checkUpdate(page)
  await action(page, 'Update and reload').click()
  await started(page, to)
}

async function record(page: Page) {
  const download = page.waitForEvent('download')
  await action(page, 'Export save').click()
  const file = await (await download).path()
  return JSON.parse(await readFile(file!, 'utf8'))
}

async function createProgress(page: Page) {
  await action(page, 'Go to Hallway').click()
  await action(page, 'Go to Bedroom').click()
  await action(page, 'Drawer').click()
  await action(page, 'Open the drawer').click()
  await action(page, 'Done').click()
  await action(page, 'Go to Hallway').click()
  await action(page, 'Go to Study').click()
  await action(page, 'Use computer').click()
  await action(page, 'Set up Mail').click()
  await page.getByLabel('Display name').fill('Sam')
  await page.getByLabel('Username', { exact: true }).fill('sam')
  await page.getByLabel('Password', { exact: true }).fill('fictional-pass')
  await page.getByLabel('Confirm password').fill('fictional-pass')
  await action(page, 'Create account').click()
  await expect(page.getByRole('status')).toHaveText('Account created. New email from Alex.')
  const mail = page.getByRole('region', { name: 'Mail window' })
  await mail.getByRole('button', { name: /Compose/ }).click()
  await mail.getByLabel('To').fill('alex@mail.com')
  await mail.getByLabel('Subject').fill('Before the update')
  await mail.getByLabel('Message').fill('This draft stays in the mailbox.')
  await action(page, 'Save draft').click()
  await expect(page.getByRole('status')).toHaveText('Draft saved.')
  await shortcut(page, 'Notes').click()
  await action(page, '+ New note').click()
  await page.getByLabel('Note title').fill('Keep this note')
  await page.getByLabel('Note text').fill('Saved before deployment.')
  await action(page, 'Save note').click()
  await expect(page.getByRole('status')).toHaveText('Note saved.')
}

test('same-origin update preserves the game, defers safely and keeps other tabs on their release', async ({ page, context }) => {
  const site = await deployment()
  const failures: string[] = []
  page.on('pageerror', error => failures.push(error.message))
  try {
    const address = site.origin + subpath + '?source=installed'
    await start(page, address, 'a')
    await createProgress(page)
    const stale = await context.newPage()
    stale.on('pageerror', error => failures.push(error.message))
    await stale.goto(site.origin + subpath)
    await started(stale, 'a')
    const oldAsset = modules.get('a')!
    site.deploy('b')
    await checkUpdate(page)
    await action(page, 'Later').click()
    await expect(action(page, 'Update available')).toBeVisible()
    await started(page, 'a')
    await expect(page.getByLabel('Note text')).toHaveValue('Saved before deployment.')
    await page.getByLabel('Note text').fill('Edited immediately before update.')
    await action(page, 'Update available').click()
    await action(page, 'Update and reload').click()
    await started(page, 'b')
    expect(new URL(page.url()).search).toBe('?source=installed')
    await action(page, 'Continue').click()
    await shortcut(page, 'Settings').click()
    expect(await record(page)).toMatchObject({
      mail: { account: { username: 'sam' }, signedIn: true, messages: expect.arrayContaining([
        expect.objectContaining({ id: 'alex-welcome', from: 'alex@mail.com' }),
        expect.objectContaining({ subject: 'Before the update', folder: 'Drafts' }),
      ]) },
      notes: [expect.objectContaining({ title: 'Keep this note', body: 'Edited immediately before update.' })],
      home: { objects: { 'bedroom:drawer': true } },
    })
    await started(stale, 'a')
    expect(await stale.evaluate(async filename => (await fetch(filename)).status, oldAsset)).toBe(200)
    expect(site.requests().some(request => request.path === oldAsset && request.status === 404)).toBe(false)

    site.deploy('c')
    await upgrade(page, 'c')
    await started(stale, 'a')
    expect(await stale.evaluate(async filename => (await fetch(filename + '?keep=1')).status, oldAsset)).toBe(200)
    await action(stale, 'Continue').click()
    await expect(stale.getByRole('status')).toHaveText(/Another Engliven tab saved newer progress/)
    await action(stale, 'Update and reload').click()
    await expect(stale.getByText(/Game progress could not be saved/)).toBeVisible()
    await started(stale, 'a')
    expect(failures).toEqual([])
  } finally {
    await site.close()
  }
})

test('rejects broken deployments and retries after an interrupted offline update', async ({ page, context }) => {
  const site = await deployment()
  try {
    await start(page, site.origin + '/', 'a')
    site.deploy('b')
    for (const fault of ['missing', 'html', 'stale', 'disconnect'] as const) {
      site.fault(fault)
      const outcome = await page.evaluate(async () => {
        const registration = await navigator.serviceWorker.ready
        const done = new Promise<string>(resolve => {
          registration.addEventListener('updatefound', () => {
            const worker = registration.installing
            worker?.addEventListener('statechange', () => {
              if (worker.state === 'redundant' || worker.state === 'installed') resolve(worker.state)
            })
          }, { once: true })
        })
        await registration.update()
        return done
      })
      expect(outcome).toBe('redundant')
      await expect(action(page, 'Update and reload')).toHaveCount(0)
      await started(page, 'a')
    }
    await test.info().attach('deployment requests', { body: JSON.stringify(site.requests(), null, 2), contentType: 'application/json' })
    expect(site.requests()).toEqual(expect.arrayContaining([
      expect.objectContaining({ path: modules.get('b'), status: 404 }),
      expect.objectContaining({ path: modules.get('b'), status: 200 }),
      expect.objectContaining({ path: modules.get('b'), status: 0 }),
    ]))
    await context.setOffline(true)
    await page.reload()
    await started(page, 'a')
    site.fault()
    await context.setOffline(false)
    // The online event performs the retry without clearing the old cache.
    await action(page, 'Update and reload').click()
    await started(page, 'b')
  } finally {
    await site.close()
  }
})

test('repairs incomplete storage, serves offline recovery and bounds old caches over repeated releases', async ({ page, context }) => {
  const site = await deployment()
  const address = site.origin + subpath
  try {
    await start(page, address, 'a')
    await createProgress(page)
    await page.evaluate(async () => {
      const names = await caches.keys()
      const name = names.find(name => /:[a-f\d]{16}$/.test(name))!
      const cache = await caches.open(name)
      const asset = (await cache.keys()).find(request => /\/assets\/.*\.css$/.test(request.url))!
      await cache.delete(asset)
    })
    await page.reload()
    await started(page, 'a')
    await expect(action(page, 'Continue')).toBeVisible()
    expect(site.requests().filter(request => request.path.endsWith('.css')).length).toBeGreaterThan(1)
    await page.evaluate(async () => {
      const name = (await caches.keys()).find(name => /:[a-f\d]{16}$/.test(name))!
      const cache = await caches.open(name)
      const script = (await cache.keys()).find(request => /\/assets\/.*\.js$/.test(request.url))!
      await cache.put(script, new Response('<h1>Unexpected HTML</h1>', {
        headers: { 'Content-Type': 'text/html' },
      }))
    })
    await page.reload()
    await started(page, 'a')
    expect(site.requests().filter(request => request.path === modules.get('a')).length).toBeGreaterThan(2)

    for (const release of ['b', 'c', 'd', 'e'] as const) {
      site.deploy(release)
      await upgrade(page, release)
      expect(await page.evaluate(async () => (await caches.keys()).filter(name => /:[a-f\d]{16}$/.test(name)).length))
        .toBeLessThanOrEqual(2)
    }
    await page.evaluate(async () => {
      const metadata = (await caches.keys()).find(name => name.endsWith(':metadata'))!
      const meta = await caches.open(metadata)
      const active = await (await meta.match(new URL('.__engliven_pwa__/active', location.href)))!.text()
      await caches.delete(active)
    })
    await context.setOffline(true)
    await page.reload()
    await started(page, 'd')
    await context.setOffline(false)
    await page.reload()
    await started(page, 'e')

    const extra = 'engliven:' + site.origin + '/Sibling/:0123456789abcdef'
    await page.evaluate(async sibling => {
      await caches.open(sibling)
      await Promise.all((await caches.keys()).filter(name => name.includes('/Engliven/:')).map(name => caches.delete(name)))
    }, extra)
    await context.setOffline(true)
    expect((await page.reload())?.status()).toBe(503)
    await expect(page.getByRole('heading', { name: 'Engliven could not load.' })).toBeVisible()
    await context.setOffline(false)
    await page.getByRole('link', { name: 'Retry' }).click()
    await started(page, 'e')

    await page.goto(address + 'recover.html')
    await expect(page.getByRole('heading', { name: 'Repair Engliven' })).toBeVisible()
    await action(page, 'Repair and reopen').click()
    await started(page, 'e')
    await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true)
    expect(await page.evaluate(sibling => caches.has(sibling), extra)).toBe(true)
    await action(page, 'Continue').click()
    await shortcut(page, 'Settings').click()
    expect(await record(page)).toMatchObject({
      notes: [expect.objectContaining({ body: 'Saved before deployment.' })],
      home: { objects: { 'bedroom:drawer': true } },
      mail: { account: { username: 'sam' } },
    })
  } finally {
    await site.close()
  }
})

test('network-only repair is reachable past an old navigation interceptor', async ({ page, context }) => {
  const site = await deployment()
  try {
    site.fault('legacy')
    const address = site.origin + subpath
    await page.goto(address)
    await expect.poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller))).toBe(true)
    await page.goto(address + 'recover.html')
    await expect(page.getByRole('heading', { name: 'Legacy shell' })).toBeVisible()

    const cdp = await context.newCDPSession(page)
    const loaded = page.waitForNavigation()
    await cdp.send('Page.reload', { ignoreCache: true })
    await loaded
    await expect(page.getByRole('heading', { name: 'Repair Engliven' })).toBeVisible()
    site.fault()
    await action(page, 'Repair and reopen').click()
    await started(page, 'a')
  } finally {
    await site.close()
  }
})


test('installed standalone app updates in place and reopens offline', async () => {
  const profile = await mkdtemp(join(tmpdir(), 'engliven-pwa-upgrade-'))
  const site = await deployment()
  try {
    const context = await chromium.launchPersistentContext(profile, {
      executablePath: process.env.CHROMIUM_PATH,
      env: { ...process.env, XDG_DATA_HOME: profile, XDG_CONFIG_HOME: profile },
    })
    try {
      const [page] = context.pages()
      const manifestId = site.origin + subpath
      await start(page, manifestId, 'a')
      const cdp = await context.newCDPSession(page)
      await cdp.send('PWA.install', { manifestId, installUrlOrBundleUrl: manifestId })
      try {
        await cdp.send('PWA.changeAppUserSettings', { manifestId, displayMode: 'standalone' })
        const opened = context.waitForEvent('page')
        await cdp.send('PWA.launch', { manifestId })
        const app = await opened
        await started(app, 'a')
        site.deploy('b')
        await upgrade(app, 'b')
        expect(await app.evaluate(() => matchMedia('(display-mode: standalone)').matches)).toBe(true)
        await context.setOffline(true)
        await app.reload()
        await started(app, 'b')
        await action(app, 'Enter room').click()
        await action(app, 'Use computer').click()
        await expect(shortcut(app, 'Files')).toBeVisible()
      } finally {
        await context.setOffline(false)
        await cdp.send('PWA.uninstall', { manifestId })
      }
    } finally {
      await context.close()
    }
  } finally {
    await site.close()
    await rm(profile, { recursive: true, force: true })
  }
})
