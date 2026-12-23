import assert from 'node:assert/strict'
import {readFile,mkdir,writeFile} from 'node:fs/promises'
import {localizedPath} from '../src/i18n/routes.js'
const {chromium}=await import(process.env.PLAYWRIGHT_MODULE||'playwright')
const out=process.env.QA_OUTPUT||'/tmp/lumi-v4-details';await mkdir(out,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
const page=await browser.newPage({reducedMotion:'reduce'}),errors=[],checks=[]
page.on('pageerror',e=>errors.push(e.message))
const data={}
for(const name of ['homepage','services-page','journeys'])data[name]=JSON.parse(await readFile(`public/api/data/${name}.json`,'utf8'))
await page.route('**/api/**',route=>{const path=new URL(route.request().url()).pathname;if(!path.startsWith('/api/'))return route.continue();const name=path.slice(5,-4);return route.fulfill(data[name]?{json:{[name==='homepage'?'homepage':'page']:data[name]}}:{status:503,json:{ok:false}})})
const base=process.env.TEST_URL||'http://127.0.0.1:5191'
async function ready(){await page.locator('h1').first().waitFor();await page.evaluate(()=>document.fonts.ready)}
async function imageReady(locator){await locator.evaluateAll(images=>Promise.all(images.map(async image=>{image.loading='eager';await image.decode()})))}
try{
 for(const width of (process.env.LOCALE_ONLY ? [] : [1440,390])){
  await page.setViewportSize({width,height:1000});await page.goto(base+'/traveler/services');await ready()
  for(let i=0;i<4;i++){
   const toggle=page.locator('.sp-service-toggle').nth(i);await toggle.click();const panel=page.locator('.sp-service-panel:visible')
   assert.equal(await panel.count(),1);assert.equal(await panel.locator('img').first().getAttribute('src'),data['services-page'].services[i].detailImage.src)
   await imageReady(panel.locator('img'));await page.locator('.sp-service').nth(i).screenshot({path:`${out}/${width}-service-${i+1}.png`});await toggle.click()
  }
  await page.getByRole('button',{name:'Next vehicle images',exact:true}).click();await imageReady(page.locator('.sp-gallery img'))
  assert.deepEqual(await page.locator('.sp-gallery img').evaluateAll(imgs=>imgs.map(img=>img.getAttribute('src'))),data['services-page'].gallery.slice(3).map(i=>i.src))
  await page.locator('.sp-vehicles').screenshot({path:`${out}/${width}-gallery-2.png`})
  await page.getByRole('button',{name:'Previous vehicle images',exact:true}).click();assert.equal(await page.locator('.sp-gallery-page').textContent(),'1 / 2')
  await page.goto(base+'/');await ready()
  const color=await page.locator('.service-feature--planning h3 a').evaluate(el=>getComputedStyle(el).color)
  assert.equal(color,'rgb(32, 55, 46)','Planning title must remain dark on light panel')
  await imageReady(page.locator('.home-journeys img'));await imageReady(page.locator('.home-services img'));await page.locator('.home-journeys').screenshot({path:`${out}/${width}-home-journeys.png`})
  await page.locator('.home-services').screenshot({path:`${out}/${width}-home-services.png`})
  if(width===390){await page.locator('.nav-toggle').click();assert.equal(await page.locator('#primary-navigation').isVisible(),true);await page.keyboard.press('Escape');assert.equal(await page.locator('.nav-toggle').getAttribute('aria-expanded'),'false')}
 }
 const routes=['/','/traveler/services','/journeys','/journeys/cultural-gateway','/journeys/western-sichuan-private-road-trip','/journeys/deep-cultural-journey','/traveler/about','/traveler/contact']
 for(const locale of (process.env.LOCALE_ONLY ? process.env.LOCALE_ONLY.split(',') : ['zh','de','fr']))for(const path of routes){
  console.log('Checking',locale,path);await page.goto(base+localizedPath(path,locale));await ready()
  for(const width of [390,1440]){await page.setViewportSize({width,height:900});await page.evaluate(()=>new Promise(requestAnimationFrame));assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+1),`overflow ${locale} ${path} ${width}`);checks.push({locale,path,width})}
 }
 assert.deepEqual(errors,[]);await writeFile(out+'/checks.json',JSON.stringify({interaction:'4 independent detail images, gallery next/previous, mobile menu, light panel title',layouts:checks,errors},null,2))
 console.log('Passed: 8 service-panel screenshots, 2 gallery states, mobile menu, heading contrast color, 48 Chinese/German/French layout checks; no page errors.')
}catch(error){console.error('Widths:',await page.evaluate(()=>({inner:innerWidth,doc:document.documentElement.scrollWidth,body:document.body.scrollWidth})));console.error('Overflow elements:',await page.locator('body *').evaluateAll(nodes=>nodes.filter(n=>{const r=n.getBoundingClientRect();return r.width>0&&(r.right>innerWidth+1||r.left < -1)}).slice(0,20).map(n=>({tag:n.tagName,class:n.className,text:n.textContent.slice(0,80),width:n.getBoundingClientRect().width}))));await page.screenshot({path:out+'/failure.png',fullPage:true});console.error('Page:',page.url(),'Errors:',errors,'Body:',(await page.locator('body').innerText()).slice(0,600));throw error}finally{await browser.close()}
