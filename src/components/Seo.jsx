import { useEffect, useState } from 'react'
import { publicContent } from '../lib/publicContent.js'
import { t } from '../i18n/runtime.js'
import { useLanguage } from '../i18n/LanguageProvider.jsx'
import { useLocation } from '../i18n/router.jsx'
import { pageSeo, structuredData } from '../i18n/seo.js'
import { LOCALES, localeFor } from '../i18n/locales.js'
import { canonicalPath, PUBLIC_PATHS } from '../i18n/routes.js'
import { SITE } from '../config/site.js'

function setMeta(name, content) {
  const attr = name.startsWith('og:') ? 'property' : 'name'
  const [current, ...duplicates] = document.head.querySelectorAll('meta[' + attr + '="' + name + '"]')
  duplicates.forEach(el => el.remove())
  if (!content) return current?.remove()
  const el = current || document.createElement('meta')
  el.setAttribute(attr, name)
  el.content = content
  if (!current) document.head.appendChild(el)
}

export default function Seo() {
  const { pathname } = useLocation()
  const { language, revision } = useLanguage()
  const [content, setContent] = useState(null)
  const source = pathname === '/' ? '/api/homepage.php'
    : pathname.startsWith('/journeys/') ? '/api/journeys.php' : null

  useEffect(() => {
    if (!source) return
    const controller = new AbortController()
    publicContent(source, { signal: controller.signal })
      .then(response => response.ok ? response.json() : null)
      .then(data => {
        if (data?.ok && !controller.signal.aborted) setContent(data)
      }).catch(() => {})
    return () => controller.abort()
  }, [source])

  useEffect(() => {
    const locale = localeFor(language)
    const home = pathname === '/' ? content?.homepage : null
    const journeys = pathname.startsWith('/journeys/') ? content?.page?.journeys : null
    const journey = journeys?.find(item => item.slug === pathname.split('/')[2])
    const published = PUBLIC_PATHS.includes(pathname) && (!journeys || !!journey)
    // Older CMS responses may arrive briefly during a rolling release.
    const cms = home?.seoRevision >= 2 ? home.seo
      : journey && content.page.seoRevision >= 2 ? { title: journey.seoTitle, description: journey.seoDescription } : null
    const page = pageSeo(pathname, language, t, cms)
    const url = SITE.siteUrl + canonicalPath(pathname, language)
    const indexable = published && import.meta.env.MODE === 'production' && SITE.indexHosts.includes(window.location.hostname)
    document.title = page.title
    setMeta('description', page.description)
    setMeta('keywords', page.keywords)
    setMeta('robots', indexable ? 'index,follow' : 'noindex,nofollow')
    setMeta('og:type', 'website')
    setMeta('og:site_name', SITE.brand)
    setMeta('og:locale', locale.og)
    setMeta('og:url', url)
    setMeta('twitter:card', 'summary_large_image')
    for (const key of ['title', 'description', 'image']) {
      setMeta('og:' + key, page[key])
      setMeta('twitter:' + key, page[key])
    }
    const canonical = document.head.querySelector('link[rel="canonical"]') || document.createElement('link')
    const schema = document.getElementById('lumichan-brand') || document.createElement('script')
    document.head.querySelectorAll('link[data-lumichan-alternate]').forEach(el => el.remove())
    if (!published) {
      canonical.remove()
      schema.remove()
      return
    }
    canonical.rel = 'canonical'
    canonical.href = url
    if (!canonical.isConnected) document.head.appendChild(canonical)
    schema.id = 'lumichan-brand'
    schema.type = 'application/ld+json'
    schema.textContent = JSON.stringify(structuredData(url, locale.html, page))
    if (!schema.isConnected) document.head.appendChild(schema)
    for (const other of [...LOCALES, { code: 'en', html: 'x-default' }]) {
      const link = document.createElement('link')
      link.rel = 'alternate'
      link.hreflang = other.html
      link.href = SITE.siteUrl + canonicalPath(pathname, other.code)
      link.dataset.lumichanAlternate = 'true'
      document.head.appendChild(link)
    }
  }, [pathname, language, revision, content])

  return null
}
