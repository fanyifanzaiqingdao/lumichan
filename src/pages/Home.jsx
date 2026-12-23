import { publicContent } from '../lib/publicContent.js'
import { t } from '../i18n/runtime.js'
import { useLanguage } from '../i18n/LanguageProvider.jsx'
import { lazy, Suspense, useEffect, useState } from 'react'
import { Link } from '../i18n/router.jsx'
import { homeGalleryPhoto } from '../lib/galleryPhotos.js'
import SoftImage from '../components/SoftImage.jsx'
import HomePlanningCard from '../components/HomePlanningCard.jsx'
import defaultHomepage from '../data/homepage.js'
import { track } from '../lib/analytics.js'
import BookingPolicy from '../components/BookingPolicy.jsx'
import servicesPageSeed, { safeServiceLink } from '../lib/servicesPage.js'
import { Car, UserRound, Route, ChevronDown } from 'lucide-react'
import { journeyPriceBadge, normalizeHomepage, publishedReviews, serviceImage } from '../lib/homepageContent.js'
import './HomeBase.css'

const ReviewPreview = import.meta.env.DEV || import.meta.env.MODE === 'staging'
  ? lazy(() => import('../components/ReviewPreview.jsx'))
  : null

function HeadingText({ text, accent }) {
  text = t(text)
  accent = t(accent)
  const index = text.indexOf(accent)
  if (index < 0) return text
  return <>{t(text.slice(0, index))}<span className="heading-accent">{t(accent)}</span>{t(text.slice(index + accent.length))}</>
}

function safeList(items, fallback) {
  return Array.isArray(items) ? items : fallback
}

function HeroTitle({ text }) {
  const translated = String(t(text))
  const standard = translated.replace(/\s+/g, ' ').trim()
  if (/^Explore China More Deeply\.\s*Travel With Confidence\.?$/i.test(standard)) {
    return <><span>Explore China</span><span>More Deeply.</span><em><span>Travel With</span><span>Confidence.</span></em></>
  }
  return <SentenceLines text={text} />
}

function SentenceLines({ text }) {
  return String(t(text)).split(/\n+|(?<=[.!?])\s+/).map((line, index) => (
    <span className="sentence-line" key={index}>{t(index > 0 && ' ')}{t(line)}</span>
  ))
}

function ReviewQuote({ item }) {
  const [expanded, setExpanded] = useState(false)
  const long = item.quote.length > 280
  return <blockquote>
    <SoftImage src={item.image} alt={t(item.imageAlt)} style={{ objectPosition: item.imageFocalPoint || '50% 50%' }} loading="lazy" width={1600} height={1000} />
    <div className="review-card__body">
    <p>“{t(long && !expanded ? `${item.quote.slice(0, 277)}…` : item.quote)}”</p>
    {long && <button type="button" className="review-expand" aria-expanded={expanded} onClick={() => setExpanded((value) => !value)}>{t(expanded ? 'Show less' : 'Read more')}</button>}
    <footer>{t(item.guestDisplayName)} · {t(item.tripContext)}</footer>
    </div>
  </blockquote>
}

export default function Home() {
  const { language, revision } = useLanguage()
  const [openFaq, setOpenFaq] = useState(0)
  const [content, setContent] = useState(defaultHomepage)
  const [serviceDetails, setServiceDetails] = useState(servicesPageSeed.services)
  const [serviceMediaReady, setServiceMediaReady] = useState(true)

  useEffect(() => {
    let cancelled = false
    publicContent('/api/services-page.php').then((res) => res.ok ? res.json() : Promise.reject()).then((json) => { if (!cancelled && json.page?.services) setServiceDetails(json.page.services) }).catch(() => {})
    publicContent('/api/homepage.php', { headers: { Accept: 'application/json' } })
      .then((res) => (res.ok ? res.json() : Promise.reject(new Error('Homepage API unavailable'))))
      .then((json) => {
        if (!cancelled && json.homepage) {
          setContent(normalizeHomepage(json.homepage))
          setServiceMediaReady(true)
        }
      })
      .catch(() => {})
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    const seo = content.seo || defaultHomepage.seo
    if (seo.title) document.title = t(seo.title)
    for (const [selector, value] of [
      ['meta[name="description"]', seo.description],
      ['meta[property="og:title"]', seo.title],
      ['meta[property="og:description"]', seo.description],
    ]) {
      const element = document.head.querySelector(selector)
      if (element && value) element.setAttribute('content', t(value))
    }
    const script = document.createElement('script')
    script.type = 'application/ld+json'
    script.textContent = JSON.stringify({
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: safeList(content.faqs, defaultHomepage.faqs).map(([question, answer]) => ({
        '@type': 'Question',
        name: t(question),
        acceptedAnswer: { '@type': 'Answer', text: t(answer) },
      })),
    })
    document.head.appendChild(script)
    return () => script.remove()
  }, [content, language, revision])

  const hero = homeGalleryPhoto({ ...defaultHomepage.hero, ...content.hero })
  const copy = Object.fromEntries(Object.entries(defaultHomepage.copy).map(([key, value]) => [key, { ...value, ...content.copy?.[key] }]))
  const services = safeList(content.services, defaultHomepage.services).map(homeGalleryPhoto)
  const journeys = safeList(content.journeys, defaultHomepage.journeys).map(homeGalleryPhoto).sort((a,b) => Number(b.slug.includes('western-sichuan')) - Number(a.slug.includes('western-sichuan')))
  const whyItems = safeList(content.whyItems, defaultHomepage.whyItems)
  const steps = safeList(content.process?.steps, defaultHomepage.process.steps).slice().sort((a, b) => a.order - b.order)
  const faqs = safeList(content.faqs, defaultHomepage.faqs)
  const reviews = publishedReviews(safeList(content.reviews, []))

  return (
    <div className="home home--reference home--v22">
      <section className="home-hero"><img className="v4-slogan v4-slogan--hero" src="/images/lumichan-v4/brand-slogan.webp" alt="More than just seeing" />
        <div className="home-hero__media" aria-hidden="true">
          <SoftImage srcSet={hero.imageSrcSet} sizes="100vw" mobileSrc={hero.mobileImage} src={hero.image || defaultHomepage.hero.image} style={{ objectPosition: hero.imageFocalPoint || "50% 50%" }} alt={t("")} loading="eager" fetchPriority="high" width={1920} height={1080} />
        </div>
        <div className="section home-hero__content">
          <p className="eyebrow">{t(hero.eyebrow)}</p>
          <h1 className="font-serif"><HeroTitle text={hero.title} /></h1>
          <p className="home-hero__subtitle sr-only">{t(hero.subtitle)}</p>
          <div className="home-hero__actions">
            <Link to={hero.primaryCta?.href || '/traveler/contact'} className="btn btn-gold" onClick={() => track('cta_click', { label: 'Plan my journey', destination: '/traveler/contact', section: 'hero' })}>{t(hero.primaryCta?.label || 'Plan my journey')}<span aria-hidden="true">↗</span></Link>
            <Link to={hero.secondaryCta?.href || '/traveler/services'} className="btn btn-ghost" onClick={() => track('cta_click', { label: 'Explore services', destination: '/traveler/services', section: 'hero' })}>{t(hero.secondaryCta?.label || 'Explore services')}<span aria-hidden="true">↗</span></Link>
          </div>
          <ul className="home-hero__trust">
            {safeList(hero.trustPoints, defaultHomepage.hero.trustPoints).map((point) => <li key={point}>{t(point)}</li>)}
          </ul>
        </div>
      </section>

      <section className="home-journeys section-pad" id="journeys">
        <div className="section">
          <div className="section-head">
            <p className="eyebrow">{t(copy.journeys.eyebrow)}</p>
            <h2 className="font-serif"><HeadingText text={copy.journeys.title} accent="Journeys" /></h2>
            <p>{t(copy.journeys.intro)}</p>
          </div>
          <div className="journey-grid">
            {journeys.filter((journey) => journey.published !== false).map((journey) => (
              <article className="journey-card" key={journey.slug}>
                <div className="journey-card__media">
                  <SoftImage src={journey.image} srcSet={journey.imageSrcSet} sizes="(min-width: 1440px) 660px, (min-width: 768px) 50vw, 100vw" mobileSrc={journey.mobileImage} style={{ objectPosition: journey.imageFocalPoint }} alt={t(journey.imageAlt || journey.title)} loading="lazy" width={640} height={480} />
                  {journey.showHomepagePrice === true && journeyPriceBadge(journey) && <span>{t(journeyPriceBadge(journey))}</span>}
                </div>
                <div className="journey-card__body">
                  <h3 className="font-serif">{t(journey.title)}</h3>
                  <p>{t(journey.summary)}</p>
                  <div className="journey-card__tags">{safeList(journey.tags, []).map((tag) => <span key={tag}>{t(tag)}</span>)}</div>
                  {journey.showHomepagePrice === true && journey.priceApproved && journey.price && journey.groupBasis && !/\[|placeholder|RMB\s*[—-]/i.test(`${journey.price} ${journey.groupBasis}`) ? (
                    <div className="journey-card__price"><strong>{t(journey.price)}</strong><small>{t(journey.groupBasis)}</small></div>
                  ) : null}
                  <Link to={`/journeys/${journey.slug === 'chengdu-cultural-gateway' ? 'cultural-gateway' : journey.slug}`} className="home-journey-arrow" aria-label={`${t("View journey")} — ${t(journey.title)}`} onClick={() => track('journey_view', { journey_slug: journey.slug, placeholder: false })}><span aria-hidden="true">↗</span></Link>
                </div>
              </article>
            ))}
          </div>
          <div className="section-cta"><Link to="/journeys" className="text-gold-link">{t("Explore all journeys ")}<span aria-hidden="true">↗</span></Link></div>
        </div>
      </section>

      <section className="home-services section-pad" id="services">
        <div className="section">
        <div className="section-head">
          <p className="eyebrow">{t(copy.services.eyebrow)}</p>
          <h2 className="font-serif"><HeadingText text={copy.services.title} accent="Your Way" /></h2>
          <p>{t(copy.services.intro)}</p>
        </div>
        <div className="service-feature-list">
          {[...services].sort((a, b) => ["planning", "road-trip", "signature", "education"].indexOf(a.id) - ["planning", "road-trip", "signature", "education"].indexOf(b.id)).map((service, index) => {
            const image = serviceMediaReady ? serviceImage(service) : null
            const imageAlt = service.imageAlt || service.title
            const detail = serviceDetails.find((item) => item.id === service.id)
            const href = safeServiceLink(service.detailPageUrl || service.href)
            if (['planning', 'education'].includes(service.id)) return <HomePlanningCard key={service.id} service={service} image={image} href={href} />
            const featured = ['road-trip','signature'].includes(service.id)
            const linkedTitle = service.id !== 'education' && service.titleLinkEnabled !== false
            const linkedImage = service.id !== 'education' && service.imageLinkEnabled !== false
            const Visual = linkedImage ? Link : 'div'
            return (
            <article className={`service-feature service-feature--${service.id}${serviceMediaReady && !image ? ' service-feature--text-only' : ''}`} key={service.id}>
              <div className="service-feature__copy">
                {(!featured || !image) && <h3 className="font-serif">{linkedTitle ? <Link to={href}>{t(service.title)}</Link> : t(service.title)}</h3>}
                <p>{service.introEyebrow && <span className="eyebrow">{t(service.introEyebrow)}</span>}{t(service.summary)}</p>
                <ul className="service-feature__highlights">{service.facts?.length ? service.facts.map(item => <li key={item.label}><span className="service-fact-label">{featured && (item.label === 'Vehicle' ? <Car size={14} /> : ['People', 'Guide'].includes(item.label) ? <UserRound size={14} /> : <Route size={14} />)}{t(item.label)}</span><strong>{t(item.title)}</strong><p>{t(item.body)}</p></li>) : safeList(service.includedHighlights, []).map(item => <li key={item}>{t(item)}</li>)}</ul>
                <div className="service-feature__quote">
                  <div className="service-feature__price">{featured ? <><span className="road-price-label">{t(service.unit)}</span><strong><small>{t("From")}</small> {t(service.price.replace(/^From\s+/, ""))}</strong></> : <><strong>{t(service.price)}</strong><span>{t(service.unit)}</span></>}</div>
                  <p className="service-feature__price-note">{t(service.priceNote)}</p>
                  <div className="service-feature__actions">
                    <Link to={`/traveler/contact?service=${encodeURIComponent(service.id)}`} className="btn btn-gold" onClick={() => track('cta_click', { service_id: service.id, section: 'services' })}>{t(service.ctaLabel || "Plan my journey")}<span aria-hidden="true">↗</span></Link>
                  </div>
                </div>
                <details className="service-feature__policy">
                  <summary>{t("Service and booking details ")}<ChevronDown size={18} aria-hidden="true" /></summary>
                  {detail && <ul className="home-service-inclusions">{detail.included.map((item) => <li key={item}>{t(item)}</li>)}</ul>}
                  <BookingPolicy service={service} version={content.bookingPolicyVersion} summary />
                </details>
              </div>
              {(!serviceMediaReady || image) && <Visual to={linkedImage ? href : undefined} aria-label={t(linkedImage ? `View ${service.title}` : undefined)} className="service-feature__visual">
                {image && <SoftImage src={image} srcSet={service.imageSrcSet} sizes="(min-width: 1440px) 1260px, 94vw" mobileSrc={service.mobileImage} alt={t(imageAlt)} style={{ objectPosition: service.imageFocalPoint || '50% 50%' }} loading="lazy" width={800} height={900} />}
                {featured && <div className="service-feature__photo-title">{service.photoEyebrow && <p className="eyebrow">{t(service.photoEyebrow)}</p>}<h3>{service.id === 'road-trip' && t(service.title) === 'Private Road Trip' ? <>Private<br />Road Trip</> : t(service.title)}</h3>{service.photoSubtitle && <p>{t(service.photoSubtitle)}</p>}</div>}
                {service.media?.aiGenerated && <span className="ai-image-label">{t("AI-generated illustration")}</span>}

              </Visual>}
            </article>
          )})}
        </div>
        <div className="services-footer">
          <div><strong>{t(copy.services.reassurance)}</strong><p>{t(copy.services.disclaimer)} <Link to="/traveler/booking-terms">{t("Booking Terms")}</Link></p></div>
          <Link to="/traveler/services" className="btn btn-forest" onClick={() => track('cta_click', { label: 'Explore all services', destination: '/traveler/services', section: 'services' })}>{t("Explore all services ")}<span aria-hidden="true">↗</span></Link>
        </div>
        </div>
      </section>

      <section className="home-why section section-pad" id="why">
        <img className="v4-slogan v4-slogan--why" src="/images/lumichan-v4/brand-slogan.webp" alt="More than just seeing" loading="lazy" />
        <div className="home-why__copy">
          <p className="eyebrow">{t(copy.why.eyebrow)}</p>
          <h2 className="font-serif"><HeadingText text={copy.why.title} accent="Room to Explore." /></h2>
          <p>{t(copy.why.intro)}</p>
          <div className="home-why__items">
            {whyItems.slice(0, 4).map(([title, body], index) => <article key={title}><span className="home-why__number">{String(index + 1).padStart(2, '0')}</span><h3>{t(title)}</h3><p>{t(body)}</p></article>)}
          </div>
        </div>
      </section>

      <section className="home-process section-pad" id="how">
        <div className="section">
          <div className="section-head">
            <p className="eyebrow">{t(copy.process.eyebrow)}</p>
            <h2 className="font-serif"><HeadingText text={copy.process.title} accent="Lumichan" /></h2>
            <p>{t(copy.process.intro)}</p>
          </div>
          <ol className="home-timeline">
            {steps.map(({ number, title, body, reassurance }) => <li key={number}><span className="home-timeline__number">{t(number)}</span><div><h3>{t(title)}</h3><p>{t(body)}</p><small>{t(reassurance)}</small></div></li>)}
          </ol>
          <div className="home-why__cta"><Link to="/traveler/contact" className="btn btn-gold">{t("Plan my journey ")}<span aria-hidden="true">↗</span></Link></div>
        </div>
      </section>

      <section className="home-reviews section section-pad" id="reviews" aria-labelledby="reviews-heading">
        <div className="section-head"><p className="eyebrow">{t(copy.reviews.eyebrow)}</p><h2 id="reviews-heading" className="font-serif"><HeadingText text={copy.reviews.title} accent="Stay With You." /></h2><p>{t(copy.reviews.intro)}</p></div>
        {reviews.length > 0
          ? <div className="review-grid">{reviews.map((item) => <ReviewQuote key={item.id} item={item} />)}</div>
          : ReviewPreview ? <Suspense fallback={null}><ReviewPreview /></Suspense> : <p className="home-review-empty">{t("Traveler stories will appear here once their sources and photo permissions have been verified.")}</p>}
      </section>

      <section className="home-faq section-pad" id="faq">
        <div className="section">
        <div className="section-head"><p className="eyebrow">{t(copy.faq.eyebrow)}</p><h2 className="font-serif"><HeadingText text={copy.faq.title} accent="Worth Knowing." /></h2><p>{t(copy.faq.intro || defaultHomepage.copy.faq.intro)}</p></div>
        <div className="faq-list">{faqs.map(([question, answer], index) => {
          const isOpen = openFaq === index
          return <div className="faq-item" key={question}>
            <h3><button type="button" aria-expanded={isOpen} aria-controls={`faq-answer-${index}`} onClick={() => { setOpenFaq(isOpen ? -1 : index); if (!isOpen) track('faq_open', { faq_id: index + 1 }) }}><span>{t(question)}</span><span aria-hidden="true">{t(isOpen ? '−' : '+')}</span></button></h3>
            <div id={`faq-answer-${index}`} hidden={!isOpen}><p>{t(answer)}</p></div>
          </div>
        })}</div>
        </div>
      </section>

      <section className="home-inquiry section-pad" id="inquiry">
        <div className="section home-inquiry__layout">
        <div className="home-inquiry__intro">
          <p className="eyebrow">{t(copy.inquiry.eyebrow)}</p>
          <h2 id="inquiry-heading" tabIndex={-1} className="font-serif"><HeadingText text={copy.inquiry.title} accent="Starts Here." /></h2>
          <p>{t(copy.inquiry.intro)} {t(copy.inquiry.reassurance)}</p>
        </div>
        <Link className="btn btn-forest" to="/traveler/contact">{t("Start planning my journey")} <span aria-hidden="true">↗</span></Link>
        </div>
      </section>
    </div>
  )
}
