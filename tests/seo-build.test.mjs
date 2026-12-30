import { SITE } from '../src/config/site.js'
import { SEO_ROUTES } from '../src/i18n/seo.js'
import handoff from './fixtures/seo-pages-v1.1.json' with { type: 'json' }
import {LOCALES} from '../src/i18n/locales.js'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFile,access} from 'node:fs/promises'
import {PUBLIC_PATHS,canonicalPath} from '../src/i18n/routes.js'
import {sitemap} from '../scripts/seo-build.mjs'
import {runInNewContext} from 'node:vm'

test('the new www site is indexable, other hosts and private screens are not', async () => {
 const origin = 'https://www.lumichantravel.com'
 assert.equal(SITE.siteUrl, origin)
 assert.deepEqual(SITE.indexHosts, ['www.lumichantravel.com'])
 const html = await readFile('dist/index.html','utf8')
 const guard = html.match(/<script>(if\(![^<]+location\.hostname[^<]*)<\/script>/)[1]
 for (const hostname of ['www.lumichantravel.com','lumichantravel.com','lumichan.com.cn','www.lumichan.com.cn','test.lumichan.com.cn','localhost']) {
  const tags = []
  runInNewContext(guard, { location: {hostname}, document: {
    createElement: () => ({}), head: { appendChild: tag => tags.push(tag.content) },
  }})
  assert.deepEqual(tags, hostname === 'www.lumichantravel.com' ? [] : ['noindex,nofollow'], hostname)
 }
 const robots = await readFile('dist/robots.txt','utf8')
 assert.match(robots, /^Allow: \/api\/homepage\.php$/m)
 assert.deepEqual(robots.match(/^Sitemap: .*$/gm), ['Sitemap: '+origin+'/sitemap.xml'])
 assert.equal(await readFile('public/sitemap.xml','utf8'),sitemap())
 assert.equal(await readFile('dist/sitemap.xml','utf8'),sitemap())
})
test('sitemap pairs all language URLs with reciprocal and self-referencing alternates',()=>{
 const xml=sitemap();assert.equal((xml.match(/<url>/g)||[]).length,PUBLIC_PATHS.length*LOCALES.length)
 for(const path of PUBLIC_PATHS)for(const {code:lang} of LOCALES)assert.ok(xml.includes(`<loc>https://www.lumichantravel.com${canonicalPath(path,lang)}</loc>`))
 assert.ok(!xml.includes('<loc>https://www.lumichantravel.com/traveler</loc>'))
 assert.equal((xml.match(/hreflang="x-default"/g)||[]).length,PUBLIC_PATHS.length*LOCALES.length)
})
test('built HTML has the correct language and canonical before JavaScript',async()=>{
 for(const root of ['dist','dist-dev'])for(const path of PUBLIC_PATHS)for(const {code:language,html:htmlLanguage} of LOCALES){
  const localized=canonicalPath(path,language)
  const html=await readFile(`${root}${localized.replace(/\/$/,'')}/index.html`,'utf8')
  assert.ok(html.includes(`<html lang="${htmlLanguage}"`))
  assert.ok(html.includes(`<link rel="canonical" href="https://www.lumichantravel.com${localized}"`),root+localized)
  for(const [code,lang]of [...LOCALES.map(locale=>[locale.html,locale.code]),['x-default','en']])assert.ok(html.includes(`hreflang="${code}" href="https://www.lumichantravel.com${canonicalPath(path,lang)}"`))
  if(root==='dist-dev')assert.match(html,/name="robots" content="noindex,nofollow"/)
 }
 for(const path of ['admin','support'])assert.match(await readFile(`dist/${path}/index.html`,'utf8'),/name="robots" content="noindex,nofollow"/)
 await assert.rejects(access('dist-dev/sitemap.xml'))
 await assert.rejects(access('dist/api/data/translations.live.json'))
})

test('V1.1 titles, descriptions, canonical URLs, rich navigation and page schema match the handoff', async () => {
  assert.equal(handoff.pages.length, 6)
  const icon = await readFile('dist/favicon.png')
  assert.ok(icon.readUInt32BE(16) >= 48)
  assert.equal(icon.readUInt32BE(16), icon.readUInt32BE(20))
  const escaped = value => value.replaceAll('&', '&amp;')
  for (const root of ['dist', 'dist-dev']) for (const expected of handoff.pages) {
    const html = await readFile(root + expected.path + 'index.html', 'utf8')
    const single = pattern => assert.equal(html.match(pattern)?.length, 1, root + expected.path + ' ' + pattern)
    single(/<title>/g)
    single(/<link rel="canonical"/g)
    single(/<link rel="icon"/g)
    single(/<script type="application\/ld\+json"/g)
    single(/<h1>/g)
    assert.ok(html.includes('<title>' + escaped(expected.title) + '</title>'))
    assert.ok(html.includes('rel="canonical" href="' + expected.canonical + '"'))
    assert.ok(html.includes('rel="icon" type="image/png" href="/favicon.png"'))
    assert.doesNotMatch(html, /name="keywords"|targetSitelinkLabel|previewSnippet/)
    for (const [attr, key, value] of [
      ['name', 'description', expected.description],
      ['property', 'og:site_name', handoff.siteName],
      ['property', 'og:url', expected.canonical],
      ['property', 'og:title', expected.title],
      ['property', 'og:description', expected.description],
      ['name', 'twitter:title', expected.title],
      ['name', 'twitter:description', expected.description],
    ]) {
      const tag = '<meta ' + attr + '="' + key + '"'
      assert.equal(html.split(tag).length, 2, key)
      assert.ok(html.includes(tag + ' content="' + escaped(value) + '"'), key)
    }
    const graph = JSON.parse(html.match(/id="lumichan-brand">(.+?)<\/script>/)[1])['@graph']
    for (const type of ['WebSite', 'Organization', 'WebPage']) assert.equal(graph.filter(n => n['@type'] === type).length, 1)
    const page = graph.find(n => n['@type'] === 'WebPage')
    const site = graph.find(n => n['@type'] === 'WebSite')
    const org = graph.find(n => n['@type'] === 'Organization')
    assert.deepEqual([page.name, page.description, page.url], [expected.title, expected.description, expected.canonical])
    assert.equal(site.publisher['@id'], org['@id'])
    assert.equal(page.isPartOf['@id'], site['@id'])
    assert.equal(site['@id'], handoff.baseUrl + '/#website')
    assert.equal(org['@id'], handoff.baseUrl + '/#organization')
    await access(root + new URL(org.logo).pathname)
    const main = html.match(/<noscript><main[^>]*>([\s\S]+?)<\/main>/)[1]
    assert.ok(main.split('<p>').length >= 3, expected.path)
    for (const entry of handoff.pages.filter(p => p.targetSitelinkLabel)) {
      assert.ok(main.includes('<a href="' + entry.path + '">' + escaped(entry.targetSitelinkLabel) + '</a>'), entry.path)
    }
  }
})

test('sharing previews, CMS seeds and all locale pages agree', async () => {
  const journeys = JSON.parse(await readFile('public/api/data/journeys.json','utf8')).journeys
  const homepage = JSON.parse(await readFile('public/api/data/homepage.json','utf8'))
  const targeted = handoff.pages.map(p => p.path.replace(/\/$/, '') || '/')
  assert.ok(!targeted.includes('/journeys') && PUBLIC_PATHS.includes('/journeys'))
  assert.equal(homepage.seoRevision, 2)
  assert.equal(JSON.parse(await readFile('public/api/data/journeys.json','utf8')).seoRevision, 2)
  assert.equal(homepage.footer.email, SITE.contactEmail)
  assert.equal(homepage.seo.title, SEO_ROUTES['/'].title)
  assert.equal(homepage.seo.description, SEO_ROUTES['/'].description)
  for (const item of journeys) {
    const {title, description} = SEO_ROUTES['/journeys/' + item.slug]
    assert.equal(item.seoTitle, title)
    assert.equal(item.seoDescription, description)
  }
  for (const locale of LOCALES) {
    const titles = new Set()
    for (const path of PUBLIC_PATHS) {
      const canonical = canonicalPath(path, locale.code)
      const html = await readFile('dist'+canonical+'index.html','utf8')
      const graph = JSON.parse(html.match(/id="lumichan-brand">(.+?)<\/script>/)[1])['@graph']
      const org = graph.find(node => node['@type'] === 'Organization')
      const site = graph.find(node => node['@type'] === 'WebSite')
      assert.equal(site.name, 'Lumichan')
      assert.equal(site.alternateName, 'Lumichan Travel')
      assert.equal(site.url, SITE.siteUrl + '/')
      assert.equal(org.url, site.url)
      assert.ok(html.includes('<noscript><main'))
      assert.ok(html.includes('<a href="' + canonicalPath('/journeys',locale.code) + '">'))
      const page = graph.find(node => node['@type'] === 'WebPage')
      assert.equal(org.email, SITE.contactEmail)
      assert.equal(org.name, 'Lumichan Travel')
      assert.equal(page.url, SITE.siteUrl + canonical)
      assert.equal(page.inLanguage, locale.html)
      assert.ok(!titles.has(page.name), locale.code + ' duplicate ' + page.name)
      titles.add(page.name)
      const title = html.match(/<title>(.*)<\/title>/)[1]
      assert.equal(html.match(/property="og:title" content="([^"]+)"/)[1], title)
      assert.equal(html.match(/name="twitter:title" content="([^"]+)"/)[1], title)
      assert.ok(!html.includes('name="robots" content="noindex'))
      await access('dist' + new URL(page.image).pathname)
      if (locale.code === 'en' && SEO_ROUTES[path].keywords) {
        assert.ok(html.includes('name="keywords" content="' + SEO_ROUTES[path].keywords + '"'))
      } else assert.ok(!html.includes('name="keywords"'))
      if (locale.code === 'en') {
        assert.equal(page.name, SEO_ROUTES[path].title)
        assert.equal(page.description, SEO_ROUTES[path].description)
      } else if (targeted.includes(path) || path === '/traveler/services/educational-tours') {
        assert.notEqual(page.name, SEO_ROUTES[path].title)
        assert.notEqual(page.description, SEO_ROUTES[path].description)
      }
    }
  }
})
