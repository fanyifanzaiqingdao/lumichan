// Run against the local staging build. All API responses are fixtures.
import assert from 'node:assert/strict'
import { mkdir } from 'node:fs/promises'
import { LOCALES } from '../src/i18n/locales.js'
const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = process.env.TEST_URL || 'http://127.0.0.1:5198'
assert.equal(new URL(base).hostname, '127.0.0.1')
const out = process.env.QA_OUTPUT || '/tmp/lumichan-reviews-chat'
await mkdir(out, { recursive: true })
const note = 'Leave your email so we can notify you when a team reply remains unread. Replies are handled during office hours.'
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  page.setDefaultTimeout(6000)
  const errors = []
  page.on('pageerror', e => errors.push(e.message))
  let conversation, actions, cmsReviews
  await page.route('**/*', async route => {
    const request = route.request()
    const url = new URL(request.url())
    if (url.origin !== new URL(base).origin) return route.abort()
    if (!url.pathname.startsWith('/api/')) return route.continue()
    if (cmsReviews && url.pathname === '/api/homepage.php') {
      return route.fulfill({ json: { ok: true, homepage: { reviews: cmsReviews } } })
    }
    if (url.pathname !== '/api/support.php') return route.fulfill({ json: { ok: true } })
    if (request.method() === 'GET' && !url.search) return route.fulfill({ json: { ok: true, settings: { enabled: true, office_open: true } } })
    if (request.method() === 'POST') {
      const {action, email} = request.postDataJSON()
      actions.push(action)
      if (action === 'contact') conversation.email = email
      if (action === 'handoff') conversation.state = 'waiting'
    }
    return route.fulfill({ json: { ok: true, token: 'fixture', conversation } })
  })

  const checkWidth = async selector => {
    const overflow = await page.locator(selector).evaluateAll(elements => elements.filter(el => el.scrollWidth > el.clientWidth + 1).map(el => el.className))
    assert.deepEqual(overflow, [])
  }
  const screenshots = { style: '.site-header,.lc-chat-launcher {visibility:hidden!important}' }
  for (const [width,height] of [[1440,960],[1024,768],[768,1024],[390,844],[320,568]]) {
    await page.setViewportSize({width,height})
    let firstStevie
    for (const home of [true,false]) {
      await page.goto(base + (home ? '/' : '/traveler/services/'))
      const section = page.locator(home ? '.home-reviews' : '.sp-reviews')
      const cards = section.locator('article')
      await cards.nth(2).waitFor()
      await page.evaluate(() => document.fonts.ready)
      const bylines = section.locator(home ? 'small' : '.sp-review-author')
      assert.equal(await bylines.first().evaluate(el => getComputedStyle(el).fontSize), '14px')
      const authors = await bylines.allTextContents()
      assert.deepEqual(authors, home ? ['Lia / From Switzerland','Stevie / From England','Felicica / From Italy'] : ['Alesia / Italy','Meiyi / Italy','Stevie / England'])
      assert.doesNotMatch(await section.innerText(), /fictional|illustrative preview|sample scenario|not a customer review/i)
      const quotes = await section.locator(home ? '.review-card__body p' : 'blockquote').allTextContents()
      assert.equal(quotes.length, 3)
      if (home) {
        assert.ok(quotes[0].includes('Ian ♡'))
        assert.ok(quotes[2].includes('problems came up!'))
        firstStevie = quotes[1]
      } else {
        assert.ok(quotes[0].includes('thanks to @WANG'))
        assert.ok(quotes[1].includes('🤗'))
        assert.equal(quotes[2], firstStevie)
      }
      const photos = home ? ['lia-', 'stevie-home-', 'felicica-'] : ['alesia-', 'meiyi-', 'stevie-services-']
      for (const [i,photo] of photos.entries()) {
        const img = cards.nth(i).locator('img')
        await img.scrollIntoViewIfNeeded()
        await img.evaluate(el => el.decode())
        assert.ok((await img.getAttribute('src')).includes(photo))
      }
      await checkWidth('html, .sp-review-grid article, .review-preview')
      for (const ratio of await cards.locator('img').evaluateAll(images => images.map(img => img.clientWidth / img.clientHeight))) {
        assert.ok(Math.abs(ratio - 5/3) < 0.02, 'unexpected crop at '+width+': '+ratio)
      }
      if (home || [1440,768,390].includes(width)) await section.screenshot({ ...screenshots, path: out+'/'+(home?'home':'services')+'-'+width+'.png' })
      if (home) {
        const metrics = await cards.evaluateAll(items => items.map(card => {
          const p = card.querySelector('.review-excerpt')
          const style = getComputedStyle(p)
          return {
            height: card.offsetHeight, top: card.offsetTop,
            author: card.querySelector('small').getBoundingClientRect().bottom,
            lines: p.clientHeight / parseFloat(style.lineHeight),
            overflow: p.scrollHeight > p.clientHeight + 1,
            link: !!card.querySelector('.review-expand'),
            size: style.fontSize, leading: style.lineHeight, font: style.fontFamily,
            inset: p.getBoundingClientRect().left - card.getBoundingClientRect().left,
          }
        }))
        for (const item of metrics) {
          assert.match(item.font, /DM Sans/)
          assert.ok(item.inset >= 16)
          assert.ok(item.lines <= 4.05)
          assert.equal(item.overflow, item.link)
          if (width === 1440) assert.deepEqual([item.size, item.leading], ['18px','27px'])
          if (item.top === metrics[0].top) {
            assert.equal(item.height, metrics[0].height)
            assert.ok(Math.abs(item.author - metrics[0].author) < 1)
          }
        }
        const link = cards.first().getByRole('button', {name:'Read full review'})
        if (metrics[0].overflow) {
          await link.click()
          const dialog = page.getByRole('dialog', {name: authors[0]})
          await dialog.waitFor()
          const fullText = await dialog.locator('p').textContent()
          assert.equal(fullText.replace(/\n{2,}/g, '\n'), quotes[0])
          assert.match(fullText, /\n\nWe wish you all the best/)
          assert.deepEqual(await cards.evaluateAll(items => items.map(x => x.offsetHeight)), metrics.map(x => x.height))
          if ([1440,390].includes(width)) await page.screenshot({path:out+'/full-'+width+'.png'})
          if (width === 390) await dialog.getByRole('button', {name:'Close'}).click()
          else await page.keyboard.press('Escape')
          await dialog.waitFor({state:'hidden'})
          assert.ok(await link.evaluate(el=>el === document.activeElement))
        }
        if (width === 1440) {
          const changeable = cards.nth(1).locator('.review-expand')
          await changeable.waitFor()
          await page.setViewportSize({width:768, height:1024})
          await changeable.waitFor({state:'detached'})
          await page.setViewportSize({width,height})
          await changeable.waitFor()
        }
      }
      if (!home) {
        await cards.first().getByRole('button').click()
        const full = page.locator('.sp-lightbox[open] img')
        await full.evaluate(el => el.decode())
        assert.equal(await full.evaluate(el => el.naturalWidth),1440)
        await page.keyboard.press('Escape')
        await full.waitFor({state:'hidden'})
      }
    }

    actions = []
    conversation = { id:'demo', expires_at:'2099-12-31 00:00:00', state:'ai', email:'', messages:[{id:1,role:'system',body:'Welcome to Lumichan. Which service would you like to explore?',created_at:'2026-12-01 01:00:00'}] }
    await page.goto(base+'/?chat=1')
    const panel = page.locator('.lc-chat-panel')
    const start = panel.getByRole('button',{name:'Start a conversation'})
    if (width === 1440) {
      await panel.getByRole('checkbox',{name:/I agree to storage/}).check()
      await start.click()
    }
    const followup = panel.locator('.lc-chat-followup')
    const help = followup.locator('.lc-chat-note')
    await help.waitFor()
    assert.equal(await help.innerText(),note)
    assert.equal(await panel.locator('.lc-chat-topics').count(),0)
    assert.equal(await panel.locator('.lc-chat-hours').evaluate(el=>getComputedStyle(el).fontSize),'13px')
    assert.equal(await panel.locator('.lc-chat-header .lc-chat-hours').count(),1)
    assert.equal(await panel.locator('.lc-chat-controls > :last-child.lc-chat-followup').count(),1)
    assert.equal(await panel.getByText('Your email for a reply',{exact:true}).count(),0)
    await followup.getByLabel('Your email for a reply').waitFor()
    await checkWidth('.lc-chat-panel,.lc-chat-controls,.lc-chat-contact,.lc-chat-followup')
    await panel.screenshot({path:out+'/chat-'+width+'.png'})
    if (width !== 1440) {
      await panel.getByRole('button',{name:'Human support'}).click()
      await panel.getByText('Waiting for a team reply').waitFor()
      assert.equal(await help.innerText(),note)
    }
    await followup.locator('input').fill('demo@example.com')
    await followup.locator('button[type=submit]').click()
    await panel.getByText('Waiting for a team reply').waitFor()
    await followup.getByText('demo@example.com',{exact:true}).waitFor()
    assert.deepEqual(actions,width===1440?['start','contact','handoff']:['handoff','contact'])
    assert.ok(!(await followup.innerText()).includes(note))
    await followup.getByRole('button',{name:'Change email'}).click()
    assert.equal(await help.innerText(),note)
    assert.equal(await panel.getByText('Waiting for the team',{exact:true}).count(),0)
    const sizes = await panel.evaluate(el=>['.lc-chat-header','.lc-chat-log','.lc-chat-followup'].map(sel=>el.querySelector(sel).offsetHeight))
    console.log(width,'header, messages, email heights',sizes)
    if (width === 1440) assert.ok(sizes[2] <= 152 && sizes[1] >= 320)
    if ([1440,390].includes(width)) {
      await followup.locator('input').fill('')
      await followup.locator('input').blur()
      await panel.screenshot({path:out+'/waiting-'+width+'.png'})
    }
    console.log('PASS', width, 'reviews, lightbox, chat and email handoff')
  }
  conversation.email = ''
  for (const {prefix} of LOCALES.filter(locale => locale.prefix)) {
    await page.goto(base+'/'+prefix+'/?chat=1')
    const help = page.locator('.lc-chat-followup .lc-chat-note')
    await help.waitFor()
    assert.ok((await help.innerText()).length > 12)
    assert.notEqual(await help.innerText(),note)
    const reviewLink = page.locator('.review-expand').first()
    await reviewLink.waitFor()
    assert.notEqual((await reviewLink.innerText()).trim(),'Read full review')
    await checkWidth('.review-card,.review-card__footer,.lc-chat-header')
    await checkWidth('.lc-chat-panel,.lc-chat-controls,.lc-chat-followup,.lc-chat-contact')
  }
  console.log('PASS localized email prompt and review links on mobile')
  cmsReviews = ['Short review.', 'First\nSecond\nThird\nFourth\nFifth'].map((quote, i) => ({
    id: String(i), quote, guestDisplayName: 'Guest ' + i, tripContext: 'Fixture',
    published: true, status: 'approved', image: '/favicon.webp', imageAlt: 'Test',
    imageConsentRecord: 'fixture', reviewConsentRecord: 'fixture', reviewSource: 'fixture',
  }))
  await page.goto(base + '/')
  const cms = page.locator('.home-reviews .review-card')
  await cms.first().locator('small').filter({hasText:'Guest 0 · Fixture'}).waitFor()
  assert.equal(await cms.first().locator('.review-expand').count(), 0)
  await cms.nth(1).getByRole('button',{name:'Read full review'}).click()
  assert.equal(await page.locator('.review-dialog[open] p').textContent(), '“' + cmsReviews[1].quote + '”')
  console.log('PASS short and five-line CMS reviews')
  assert.deepEqual(errors,[])
} finally { await browser.close() }
