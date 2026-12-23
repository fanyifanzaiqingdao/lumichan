import assert from 'node:assert/strict'
import { readFile, mkdir } from 'node:fs/promises'
import { execFileSync } from 'node:child_process'

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright')
const base = process.env.TEST_URL || 'http://127.0.0.1:5198'
const output = process.env.QA_OUTPUT || '/tmp/lumichan-admin-qa'
await mkdir(output, { recursive: true })
const home = JSON.parse(await readFile('public/api/data/homepage.json', 'utf8'))
home.services[0].details = { description: 'Retained old detail' }
home.journeys[0].details = { highlights: ['Retained old highlight'] }
const browser = await chromium.launch({ channel: 'chrome', headless: true })
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 990 } })
  const errors = [], requests = []
  let saved
  page.setDefaultTimeout(6000)
  page.on('pageerror', error => errors.push(error.message))
  await page.addInitScript(() => localStorage.setItem('lumichan-language', 'zh'))
  await page.route('**/api/**', async route => {
    const request = route.request()
    const path = new URL(request.url()).pathname
    requests.push(path)
    const data = { ok: true }
    if (path.endsWith('/admin-auth.php')) data.logged_in = true
    if (path.endsWith('/admin-homepage.php')) {
      if (request.method() === 'PUT') saved = request.postDataJSON().homepage
      data.homepage = saved || home
    }
    if (path.endsWith('/admin-translations.php')) {
      data.inventory = [{path:'homepage.hero.title',source:'Current title'}, {path:'homepage.copy.stories.title',source:'Old stories',legacy:true}]
      data.entries = []
    }
    await route.fulfill({json:data})
  })
  const button = name => page.getByRole('button', { name, exact:true })
  const edit = page.locator('.editor-fields')
  const section = key => page.locator('.editor-select').selectOption(key, { force:true })
  const save = async () => {
    await page.locator('.editor-bar').getByRole('button',{name:'保存',exact:true}).click()
    await page.locator('.editor-bar [role=status]').filter({hasText:'配置已保存'}).waitFor()
    // Check the actual editor output with the PHP save validator, without writing to a server.
    const php = 'require "public/api/_homepage.php"; echo homepage_validate(json_decode(stream_get_contents(STDIN),true));'
    assert.equal(execFileSync('php',['-r',php],{input:JSON.stringify(saved),encoding:'utf8'}),'')
  }
  const snap = async file => {
    await page.evaluate(async () => {
      window.scrollTo(0,0)
      await document.fonts.ready
      await Promise.all([...document.images].filter(img => img.clientWidth).map(img => img.decode()))
    })
    await page.screenshot({path:output+'/'+file+'.png', animations:'disabled'})
  }
  await page.goto(base+'/admin')
  await page.locator('.admin-tabs').waitFor()
  await snap('desktop')
  await edit.getByLabel('标题',{exact:true}).waitFor()
  assert.equal(await edit.getByLabel('标题',{exact:true}).inputValue(),home.hero.title)
  assert.equal(await page.getByText('产品管理',{exact:true}).isVisible(),false)
  assert(!requests.some(path=>/admin-(products|guides|leads)/.test(path)))
  assert.equal(await edit.locator('input:visible,textarea:visible').count(),5)
  await button('服务卡片').click()
  await snap('cards')
  await button('首页首屏').click()
  await edit.getByLabel('标题',{exact:true}).fill('A new heading\nSecond line')
  await button('常见问题').click()
  const first = edit.locator(':scope > details').nth(1)
  await first.locator('summary').click()
  await first.getByLabel('回答').fill('Travel | with a guide')
  await button('如何开启旅程').click()
  await first.locator('summary').click()
  await first.getByLabel('正文').fill('Changed first step')
  await button('旅程卡片').click()
  await first.locator('summary').first().click()
  await first.getByLabel('标题',{exact:true}).fill('Changed Western Sichuan')
  await button('更多工具').click()
  await Promise.all([page.waitForResponse('**/admin-products.php'),button('产品管理').click()])
  await button('首页配置').click()
  await button('首页首屏').click()
  assert.equal(await edit.getByLabel('标题',{exact:true}).inputValue(),'A new heading\nSecond line')
  page.once('dialog', dialog=>dialog.dismiss())
  await button('重新加载').click()
  await save()
  assert.equal(saved.hero.title,'A new heading\nSecond line')
  assert.equal(saved.faqs[0][1],'Travel | with a guide')
  assert.equal(saved.steps[0][2],'Changed first step')
  assert.equal(saved.process.steps[0].body,saved.steps[0][2])
  assert.equal(saved.journeys[1].title,'Changed Western Sichuan')
  assert.deepEqual(saved.journeys[0],home.journeys[0])
  for (const key of ['whyGallery','whyImage','storySequences','services','legalIdentity','vlogs','copy']) {
    assert.deepEqual(saved[key],home[key],key)
  }
  await button('服务卡片').click()
  await first.locator('summary').first().click()
  await first.getByText('图片设置',{exact:true}).click()
  await first.getByLabel('图片路径',{exact:true}).fill('/uploads/new-photo.jpg')
  assert.equal(await first.getByLabel('发布服务图片').isChecked(),false)
  await button('编辑共用价格与政策').click()
  const price=edit.locator('details').first()
  await price.locator('summary').first().click()
  await price.getByLabel('价格说明').fill('Updated price note')
  await save()
  assert.equal(saved.services[0].priceNote,'Updated price note')
  assert.equal(saved.services[0].media.published,false)
  assert.equal(saved.services[0].media.consentOrLicenseRecord,'')
  assert.deepEqual(saved.services[0].bookingPolicy,home.services[0].bookingPolicy)
  await button('多语言文案').click()
  const filter=page.getByLabel('文案范围')
  await page.getByText('Current title',{exact:true}).waitFor()
  assert.equal(await page.getByText('Old stories',{exact:true}).count(),0)
  await filter.selectOption('all')
  await page.locator('.translation-editor input[type=text],.translation-editor input:not([type])').first().fill('Old stories')
  await page.getByText('Old stories',{exact:true}).waitFor()
  saved = null
  await page.goto(base+'/admin')
  await edit.waitFor()
  for (const width of [390,320,768]) {
    await page.setViewportSize({width,height:912})
    const keys=await page.locator('.editor-select option').evaluateAll(options=>options.map(o=>o.value))
    assert.equal(keys.length,13)
    for (const key of keys) {
      await section(key)
      if (key === 'hero' && width === 390) await snap('mobile')
      if (key === 'reviews') await edit.getByRole('button',{name:/添加真实评价草稿/}).click()
      await edit.locator('details').evaluateAll(nodes=>nodes.forEach(d=>d.open=true))
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width,key+' at '+width)
    }
  }
  assert.deepEqual(errors,[])
  console.log('Passed: homepage sections, draft retention, shared prices, image rights, translation scope, PHP validation, legacy data and responsive layout.')
} finally { await browser.close() }
