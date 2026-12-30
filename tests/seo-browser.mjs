import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { SEO_ROUTES } from '../src/i18n/seo.js'
import { SITE } from '../src/config/site.js'
import { LOCALES } from '../src/i18n/locales.js'
import { canonicalPath } from '../src/i18n/routes.js'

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
  for (const path of Object.keys(SEO_ROUTES).filter(p => SEO_ROUTES[p].keywords)) {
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
  const study = '/traveler/services/educational-tours'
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
      const report = await page.locator('.study-page').evaluate(async page => {
        await document.fonts.ready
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
