import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { resolve } from 'node:path'
import { PUBLIC_PATHS, canonicalPath } from '../src/i18n/routes.js'
import { LOCALES } from '../src/i18n/locales.js'
import { SEO_ROUTES, pageSeo, structuredData } from '../src/i18n/seo.js'
import { SITE } from '../src/config/site.js'
const origin = SITE.siteUrl
const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;')
const alternates=()=>[...LOCALES,{code:'en',html:'x-default'}]
// Give script-free clients the same page summary and public navigation.
// Keep it in noscript so a slow bundle never flashes a second layout.
function fallback(page, locale, translate) {
 const nav = [
  ['/', 'Home'], ['/journeys', 'Journeys'], ['/traveler/services', 'Services'],
  ['/traveler/about', 'About'], ['/traveler/contact', 'Contact Us'], ['/guide', 'Become a Guide'],
 ]
 const links = nav.map(([path, label]) =>
  `<a href="${canonicalPath(path,locale.code)}">${escape(translate(label))}</a>`
 ).join(' · ')
 return `<noscript><main style="max-width:48rem;margin:8vh auto;padding:1.5rem">
  <strong>${escape(SITE.businessName)}</strong>
  <h1>${escape(page.title)}</h1>
  <p>${escape(page.description)}</p>
  <nav>${links}</nav>
 </main></noscript>`
}
export function sitemap(){
 return '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n'+PUBLIC_PATHS.flatMap(path=>LOCALES.map(locale=>{
  const links=alternates().map(other=>`    <xhtml:link rel="alternate" hreflang="${other.html}" href="${origin}${escape(canonicalPath(path,other.code))}" />`).join('\n')
  return `  <url>\n    <loc>${origin}${escape(canonicalPath(path,locale.code))}</loc>\n${links}\n  </url>`
 })).join('\n')+'\n</urlset>\n'
}
export async function writeSeoPages(root,staging){
 const template=await readFile(resolve(root,'index.html'),'utf8')
 for(const locale of LOCALES){
  const dictionary=locale.code==='en'?{}:JSON.parse(await readFile(new URL(`../src/i18n/${locale.code}.json`,import.meta.url),'utf8'))
  if(locale.code!=='en'&&Object.keys(dictionary).length<100)throw new Error('Incomplete locale catalog: '+locale.code)
  for(const path of PUBLIC_PATHS){
   const localized=canonicalPath(path,locale.code),url=origin+localized
   if (!SEO_ROUTES[path]) throw new Error('Missing page metadata for ' + path)
   const translate = value => dictionary[value] || value
   const page = pageSeo(path, locale.code, translate)
   const metadata = [
     ['name', 'description', page.description],
     ['name', 'keywords', page.keywords],
     ['property', 'og:type', 'website'],
     ['property', 'og:site_name', SITE.brand],
     ['property', 'og:locale', locale.og],
     ['property', 'og:title', page.title],
     ['property', 'og:description', page.description],
     ['property', 'og:url', url],
     ['property', 'og:image', page.image],
     ['name', 'twitter:card', 'summary_large_image'],
     ['name', 'twitter:title', page.title],
     ['name', 'twitter:description', page.description],
     ['name', 'twitter:image', page.image],
   ].filter(([, , value]) => value)
     .map(([attr, name, value]) => '    <meta ' + attr + '="' + name + '" content="' + escape(value) + '" />')
   const schema = JSON.stringify(structuredData(url, locale.html, page)).replaceAll('<', '\\u003c')
   const head = [
     '    <link rel="canonical" href="' + url + '" />',
     ...(staging ? [] : ['<script>if(!' + JSON.stringify(SITE.indexHosts) + '.includes(location.hostname)){const m=document.createElement("meta");m.name="robots";m.content="noindex,nofollow";document.head.appendChild(m)}</script>']),
     ...metadata,
     ...alternates().map(other => '<link rel="alternate" hreflang="' + other.html + '" href="' + origin + canonicalPath(path,other.code) + '" data-lumichan-alternate="true" />'),
     '<script type="application/ld+json" id="lumichan-brand">' + schema + '</script>',
   ].join('\n')
   const html = template.replace('<html lang="en"', '<html lang="' + locale.html + '"')
     .replace(/<title>[\s\S]*?<\/title>/, () => '<title>' + escape(page.title) + '</title>')
     .replace('</head>', () => head + '\n</head>')
     .replace('<div id="root"></div>', () => '<div id="root">' + fallback(page,locale,translate) + '</div>')
   const directory=resolve(root,localized.replace(/^\//,''));await mkdir(directory,{recursive:true});await writeFile(resolve(directory,'index.html'),html)
  }
  // Keep old static entrances usable even before the Nginx 301 snippet is installed.
  for(const slug of ['', 'chengdu-cultural-gateway', 'cultural-gateway', 'western-sichuan-private-road-trip', 'deep-cultural-journey']) {
   const canonical='/journeys'+(slug?'/'+(slug==='chengdu-cultural-gateway'?'cultural-gateway':slug):'')
   const legacy=(locale.prefix?locale.prefix+'/':'')+'traveler/journeys'+(slug?'/'+slug:'')
   await mkdir(resolve(root,legacy),{recursive:true});await writeFile(resolve(root,legacy,'index.html'),await readFile(resolve(root,canonicalPath(canonical,locale.code).slice(1),'index.html'),'utf8'))
  }
  const oldGateway=(locale.prefix?locale.prefix+'/':'')+'journeys/chengdu-cultural-gateway'
  await mkdir(resolve(root,oldGateway),{recursive:true});await writeFile(resolve(root,oldGateway,'index.html'),await readFile(resolve(root,canonicalPath('/journeys/cultural-gateway',locale.code).slice(1),'index.html'),'utf8'))
  const home=canonicalPath('/',locale.code),legacy=locale.prefix?locale.prefix+'/traveler':'traveler'
  await mkdir(resolve(root,legacy),{recursive:true});await writeFile(resolve(root,legacy,'index.html'),await readFile(resolve(root,home.slice(1),'index.html'),'utf8'))
 }
 for(const path of ['/admin','/support']){
  let html=template.replace(/<title>[\s\S]*?<\/title>/,`<title>${SEO_ROUTES[path].title}</title>`).replace('</head>','<meta name="robots" content="noindex,nofollow" />\n</head>')
  const directory=resolve(root,path.slice(1));await mkdir(directory,{recursive:true});await writeFile(resolve(directory,'index.html'),html)
 }
 if(!staging){
  await writeFile(resolve(root,'sitemap.xml'),sitemap())
  const robots = resolve(root,'robots.txt')
  const rules = await readFile(robots,'utf8')
  await writeFile(robots,rules.replace(/^Sitemap:.*$/m,'Sitemap: '+origin+'/sitemap.xml'))
 }
}
if(process.argv.includes('--sitemap'))await writeFile(new URL('../public/sitemap.xml',import.meta.url),sitemap())
