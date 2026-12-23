import assert from 'node:assert/strict'
import { readFile, mkdir } from 'node:fs/promises'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = process.env.TEST_URL || 'http://127.0.0.1:5193'
const dir = process.env.HERITAGE_SCREENSHOTS
const data = async key => JSON.parse(await readFile('public/api/data/' + key + '.json', 'utf8'))
const seed = await data('journeys'), homepage = await data('homepage')
const slug = 'deep-cultural-journey', path = '/journeys/' + slug
const journey = seed.journeys.find(j => j.slug === slug)
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  await page.route('**/api/**', route => {
    const url = new URL(route.request().url()).pathname
    if (!url.endsWith('.php')) return route.continue()
    const json = url.endsWith('/journeys.php') ? { ok: true, page: seed }
      : url.endsWith('/homepage.php') ? { ok: true, homepage } : { ok: true, entries: [] }
    return route.fulfill({ json })
  })
  page.setDefaultTimeout(8000)
  const ready = async locator => locator.evaluate(async el => {
    const images = [...el.querySelectorAll('img')]
    for (const img of images) img.loading = 'eager'
    await Promise.all(images.map(i => i.decode()))
    await document.fonts.ready
  })
  if (dir) await mkdir(dir, { recursive: true })
  for (const width of [1440,390,768,320]) {
    await page.setViewportSize({ width, height: 900 })
    await page.goto(base + path)
    const detail = page.locator('.heritage')
    await ready(detail)
    assert.equal(await detail.locator('h1').textContent(), 'Heritage Journey')
    assert.equal(await detail.locator('.jv-image-note').count(), 0)
    assert.equal(await detail.locator('.heritage-info li').count(), 5)
    assert.equal(await detail.locator('.heritage-topics article').count(), 4)
    assert.equal(await detail.locator('.jv-hero img').getAttribute('src'), journey.detailHero.src)
    const eyebrow = await detail.locator('.jv-final .jv-eyebrow').boundingBox()
    assert.ok(Math.abs(eyebrow.x + eyebrow.width/2 - width/2) < 1,'Centered final heading')
    const rects = await detail.locator('section,article,.heritage-photos').evaluateAll(els => els.map(el => {
      const {x,y,width,height} = el.getBoundingClientRect()
      return [el.id || el.className, ...[x,y,width,height].map(Math.round)]
    }))
    if (dir && [1440,390].includes(width)) {
      console.log(width, rects)
      await page.screenshot({ path: dir + '/detail-' + width + '.png', fullPage: true })
    }
    assert.ok(rects.every(([,x,,w]) => x >= 0 && x + w <= width+1), 'fits ' + width)
    for (const item of journey.experience.items) {
      const article = detail.locator('#' + item.topic)
      const href = new URL(await article.locator('.heritage-link').getAttribute('href'), base)
      assert.equal(href.searchParams.get('journey'), slug)
      assert.equal(href.searchParams.get('journey_name'), journey.title + ' — ' + item.navLabel)
      if (item.slides.length > 1) {
        for (const [label,index] of [['Next image',1],['Previous image',0]]) {
          await article.getByRole('button',{name:label}).click()
          await ready(article)
          assert.equal(await article.locator('img').getAttribute('src'),item.slides[index].src)
        }
      } else assert.equal(await article.locator('button').count(), 0)
    }
  }
  await page.setViewportSize({width:1440,height:900})
  for (const [url,selector,strings] of [
    ['/','.journey-card',[...homepage.journeys.find(j=>j.slug===slug).tags, homepage.journeys.find(j=>j.slug===slug).summary]],
    ['/journeys','.jv-feature',['03 / 03', journey.eyebrow,journey.featuredBody]]
  ]) {
    await page.goto(base + url)
    const card = page.locator(selector).filter({hasText:journey.title})
    await ready(card)
    const content = await card.textContent()
    for (const str of strings) assert.ok(content.includes(str), str + ' missing in ' + content)
    if (dir) {
      await card.evaluate(el => el.scrollIntoView({block:'center',behavior:'instant'}))
      await card.screenshot({path:dir+(url==='/'?'/home':'/journeys')+'.png'})
    }
    await page.locator(selector+'[href="'+path+'"], '+selector+' a[href="'+path+'"]').first().click()
    await page.waitForURL(base + path)
    await page.locator('.heritage-nav').waitFor()
  }
  await page.locator('.heritage-nav [href="#family-roots"]').click()
  await page.waitForURL(base + path + '#family-roots')
  await page.locator('#family-roots .heritage-link').click()
  await page.locator('[name=journey_name]').waitFor()
  assert.equal(await page.locator('[name=journey_id]').inputValue(),slug)
  assert.equal(await page.locator('[name=journey_name]').inputValue(),'Heritage Journey — Family Roots')
  assert.deepEqual(errors,[])
  console.log('Heritage cards, layouts, slides, topic links and inquiry prefill passed.')
} finally { await browser.close() }
