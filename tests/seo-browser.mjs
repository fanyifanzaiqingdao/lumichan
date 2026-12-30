import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { SEO_ROUTES } from '../src/i18n/seo.js'
import { SITE } from '../src/config/site.js'
import { LOCALES } from '../src/i18n/locales.js'
import { canonicalPath } from '../src/i18n/routes.js'
import handoff from './fixtures/seo-pages-v1.1.json' with { type: 'json' }

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = process.env.TEST_URL || 'http://127.0.0.1:5196'
assert.ok(['127.0.0.1','localhost'].includes(new URL(base).hostname))
const browser = await chromium.launch({ channel: 'chrome', headless: true })
const seed = async name => JSON.parse(await readFile('public/api/data/' + name + '.json'))
const home = await seed('homepage'), journeys = await seed('journeys'), services = await seed('services-page')
try {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  const errors = []
  page.setDefaultTimeout(6500)
  page.on('pageerror', e => errors.push(e.message))
  // Exercise the production hostname in the browser, serving only local build
  // files and fixtures. Neither the site nor a live API receives a request.
  await page.route('**/*', async r => {
    const url = new URL(r.request().url())
    if (url.origin === base) return r.continue()
    if (![SITE.siteUrl, 'https://lumichan.com.cn'].includes(url.origin)) return r.abort()
    const response = await r.fetch({url: base + url.pathname + url.search, maxRedirects: 0})
    return r.fulfill({response})
  })
  await page.route('**/api/**', r => {
    const url = new URL(r.request().url()).pathname
    const json = url.endsWith('/homepage.php') ? {ok:true, homepage:home}
      : url.endsWith('/journeys.php') ? {ok:true, page:journeys}
      : url.endsWith('/services-page.php') ? {ok:true, page:services}
      : {ok:true, entries:[]}
    return r.fulfill({json})
  })
  const study = '/traveler/services/educational-tours'
  const targets = handoff.pages.filter(p => p.targetSitelinkLabel)
  for (const path of [...handoff.pages.map(p => p.path.replace(/\/$/, '') || '/'), study]) {
    await page.goto(base + canonicalPath(path,'en'))
    await page.locator('h1').first().waitFor()
    assert.equal(await page.title(), SEO_ROUTES[path].title)
    assert.equal(await page.locator('meta[name="description"]').getAttribute('content'), SEO_ROUTES[path].description)
    assert.equal(await page.locator('meta[name="robots"]').getAttribute('content'),'noindex,nofollow')
    assert.equal(await page.locator('link[rel=canonical]').getAttribute('href'), SITE.siteUrl + canonicalPath(path,'en'))
    assert.equal(await page.locator('link[hreflang]').count(),10)
    assert.equal(await page.locator('meta[property="og:title"]').getAttribute('content'), await page.title())
    assert.equal(await page.locator('.footer-contact a').getAttribute('href'), 'mailto:'+SITE.contactEmail)
  }
  for (const entry of handoff.pages) {
    const response = await page.goto(entry.canonical)
    assert.equal(response.status(), 200)
    await page.locator('h1').waitFor()
    await page.locator('meta[name="robots"][content="index,follow"]').waitFor({state:'attached'})
    assert.equal(await page.title(), entry.title)
    assert.equal(await page.locator('meta[name="description"]').getAttribute('content'), entry.description)
    assert.equal(await page.locator('meta[property="og:description"]').getAttribute('content'), entry.description)
    assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'), entry.canonical)
    assert.equal(await page.locator('meta[name="keywords"]').count(), 0)
    const graph = JSON.parse(await page.locator('#lumichan-brand').textContent())['@graph']
    const current = graph.find(n => n['@type'] === 'WebPage')
    assert.deepEqual([current.url, current.name, current.description], [entry.canonical, entry.title, entry.description])
    assert.ok((await page.locator('main').innerText()).length > 350, entry.path)
    const anchors = await page.locator('footer a[href]').evaluateAll(links => links.map(a => [a.pathname, a.innerText.trim()]))
    for (const target of targets) {
      assert.ok(anchors.some(([url, text]) => url.replace(/\/?$/, '/') === target.path && text === target.targetSitelinkLabel), target.path)
    }
  }
  await page.goto(SITE.siteUrl + '/')
  const cards = page.locator('.journey-card h3 a')
  await cards.first().waitFor()
  assert.deepEqual(await cards.evaluateAll(links => links.map(a => a.pathname.replace(/\/?$/, '/'))), targets.slice(0, 3).map(p => p.path))
  for (const width of [320, 390, 1440]) {
    await page.setViewportSize({ width, height: 900 })
    await page.evaluate(async () => {
      await document.fonts.ready
      await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    })
    assert.ok(await page.locator('.home-journey-arrow').evaluateAll(arrows => arrows.length === 3 && arrows.every(a => {
      const box = a.getBoundingClientRect()
      return box.left >= 0 && box.right <= innerWidth && a.scrollHeight <= box.height
    })), 'Journey controls fit at ' + width)
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width)
  }
  await cards.first().click()
  await page.locator('.jv-detail h1').waitFor()
  assert.equal(await page.title(), targets[0].title)
  assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'), targets[0].canonical)
  // An earlier API response must not overwrite the new HTML during a rolling upgrade.
  const oldHome = { ...home, seoRevision: 1, seo: {title:'Stale title', description:'Stale description'} }
  await page.route('**/api/homepage.php', route => route.fulfill({json:{ok:true, homepage:oldHome}}))
  await page.goto(SITE.siteUrl + '/', {waitUntil:'networkidle'})
  assert.equal(await page.title(), handoff.pages[0].title)
  assert.equal(await page.locator('meta[name="description"]').getAttribute('content'), handoff.pages[0].description)
  await page.unroute('**/api/homepage.php')
  for (const path of ['/', '/journeys/', '/zh/', '/traveler/services/']) {
    await page.goto(SITE.siteUrl + path)
    await page.locator('h1').first().waitFor()
    await page.locator('meta[name="robots"][content="index,follow"]').waitFor({state:'attached'})
    assert.equal(await page.locator('meta[name="robots"]').count(),1)
    assert.equal(await page.locator('link[rel="canonical"]').getAttribute('href'),SITE.siteUrl + path)
    assert.equal(await page.locator('meta[property="og:url"]').getAttribute('content'),SITE.siteUrl + path)
  }
  const reminder = 'https://lumichan.com.cn/traveler/?chat=1'
  await page.goto(reminder)
  await page.waitForURL(SITE.siteUrl + '/?chat=1')
  await page.addInitScript(() => {
    if (location.hostname === 'lumichan.com.cn') {
      localStorage.setItem('lumichan-support-v1', JSON.stringify({
        id:'old-browser-session', token:'local-fixture', expires:new Date(Date.now()+60000).toISOString()
      }))
    }
  })
  const resumed = page.waitForRequest(req => req.url().startsWith('https://lumichan.com.cn/api/support.php?id=old-browser-session'))
  await page.goto(reminder)
  await resumed
  assert.equal(new URL(page.url()).hostname,'lumichan.com.cn')
  await page.goto(base + '/traveler/services/')
  await page.locator('.sp-education a').click()
  await page.locator('.study-page h1').waitFor()
  assert.equal(await page.title(), SEO_ROUTES[study].title)
  await page.locator('.study-page .sp-hero-actions a').click()
  await page.locator('[name=preferred_service]').waitFor({state:'attached'})
  assert.equal(new URL(page.url()).searchParams.get('sourcePage'), study)
  assert.equal(await page.locator('[name=preferred_service]').inputValue(),services.services.find(s => s.id === 'education').title)
  for (const { code } of LOCALES) {
    await page.goto(base + canonicalPath(study,code))
    await page.locator('.study-program h2').waitFor()
    for (const width of [320,390,1440]) {
      await page.setViewportSize({ width, height: 900 })
      // A viewport change can replace the responsive image during decode().
      await page.waitForFunction(() => {
        const image = document.querySelector('.study-page .sp-hero img')
        return image?.complete && image.naturalWidth > 0 &&
          (innerWidth > 767 || image.currentSrc.endsWith(image.parentNode.querySelector('source').srcset))
      })
      const report = await page.locator('.study-page').evaluate(async page => {
        await document.fonts.ready
        await new Promise(resolve => requestAnimationFrame(resolve))
        await page.querySelector('.sp-hero img').decode()
        const box = page.querySelector('.sp-hero').getBoundingClientRect()
        const cta = page.querySelector('.sp-hero-actions a').getBoundingClientRect()
        return [document.documentElement.scrollWidth, cta.bottom <= box.bottom + 1]
      })
      assert.deepEqual(report,[width,true], code + ' at ' + width)
    }
  }
  assert.deepEqual(errors, [])
  console.log('Passed six SEO routes, multilingual layouts, preview robots, contact address and inquiry preselection')
} finally { await browser.close() }
