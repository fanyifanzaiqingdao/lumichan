import { galleryMedia } from '../lib/galleryPhotos.js'
import SoftImage from '../components/SoftImage.jsx'
import { publicContent } from '../lib/publicContent.js'
import { t } from '../i18n/runtime.js'
import { useEffect, useRef, useState } from 'react'
import { Link, Navigate, useLocation } from '../i18n/router.jsx'
import { Users, Compass, CarFront, ShieldCheck, Headphones, ChevronLeft, ChevronRight, X } from 'lucide-react'
import defaultHomepage from '../data/homepage.js'
import { normalizeHomepage } from '../lib/homepageContent.js'
import { normalizeServicesPage, serviceModules, safeServiceLink, servicesPreview, visibleServiceMedia } from '../lib/servicesPage.js'
import BookingPolicy from '../components/BookingPolicy.jsx'
import { track } from '../lib/analytics.js'
import './Services.css'

const serviceKinds = {
  planning: 'Plan independently',
  'road-trip': 'Independent small-group travel',
  signature: 'Elevated private travel',
  education: 'Learn together',
}

function ServiceSummary({ service, number }) {
  // The original CMS stores both lines in bestFor, separated by an English label.
  const [audience, highlights] = service.bestFor.split(/\s+Highlights:?\s+/, 2)
  const kind = serviceKinds[service.id]
  return <div className="sp-service-copy">
    <div className="sp-number">{String(number).padStart(2, '0')}{kind && <> / {t(kind)}</>}</div>
    <h3>{t(service.title)}</h3>
    <p>{t(service.subtitle)}</p>
    <div className="sp-service-facts">
      <p><strong>{t('Best for')}</strong> {t(audience)}</p>
      <p><strong>{t('Highlights')}</strong> {highlights ? t(highlights) : service.points.map(point => t(point)).join(' · ')}</p>
    </div>
  </div>
}
const vehicleIcons = [CarFront, Users, ShieldCheck, Headphones]
const icons = (list, index) => { const Icon = list[index % list.length]; return <Icon aria-hidden="true" strokeWidth={1.5} /> }

// Use the supplied gallery photograph in place of its old illustration.
function servicePhoto(image) {
  if (!image || image.published === false) return null
  const photo = galleryMedia(image)
  return photo !== image ? photo : visibleServiceMedia(image)
}

function ServiceImage({ image, className = '', eager = false, sizes = '(min-width: 768px) min(46vw, 610px), 100vw' }) {
  const media = servicePhoto(image)
  if (!media) return <div className={'sp-image-empty ' + className} aria-hidden="true"><Compass /></div>
  return <div className={'sp-image ' + className}>
    <SoftImage src={media.src} srcSet={media.srcSet} sizes={sizes} mobileSrc={media.mobileSrc} alt={t(media.alt)} style={{ objectPosition: media.focalPoint }} loading={eager ? 'eager' : 'lazy'} fetchPriority={eager ? 'high' : undefined} />
    {media.aiGenerated && <span className="sp-image-label">{t("AI illustration")}</span>}
  </div>
}
function SectionHead({ module, centered = false }) {
  const title = t(module.title)
  return <div className={'sp-section-head' + (centered ? ' is-centered' : '')}>
    {module.eyebrow && <p className="eyebrow">{t(module.eyebrow)}</p>}
    <h2>{title === 'Moments a Journey Could Make Possible' ? <>Moments a Journey<br/>Could Make Possible</> : title}</h2>{module.body && <p>{t(module.body)}</p>}
  </div>
}
function Action({ label = 'Plan My Journey', to = '/traveler/contact', section, className = '' }) {
  const href = safeServiceLink(to)
  return <Link to={href} className={'btn btn-gold ' + className} onClick={() => track('cta_click', { label, destination: href, section })}>{t(label)} <span aria-hidden="true">↗</span></Link>
}

function Education({ service }) {
  if (!service?.visible) return <Navigate to="/traveler/services" replace />
  return <div className="services-page sp-page study-page">
    <section className="sp-hero" aria-labelledby="study-title">
      <ServiceImage image={service.image} className="sp-hero-image" sizes="100vw" eager />
      <div className="sp-container sp-hero-copy">
        <p className="eyebrow">{t('Learn together')}</p>
        <h1 id="study-title">{t('China Educational Tours')}</h1>
        <p className="sp-lead">{t(service.subtitle)}</p>
        <div className="sp-hero-actions">
          <Action label={service.ctaLabel} to="/traveler/contact?service=education" section="education" />
        </div>
      </div>
    </section>
    <section className="sp-section sp-container study-program">
      <div>
        <p className="eyebrow">{t('China Study Tours')}</p>
        <h2>{t(service.title)}</h2>
        <p>{t(service.experienceBody)}</p>
        <p>{t(service.inclusionNote)}</p>
      </div>
      <div>
        <h3>{t("What's included")}</h3>
        <ul>{service.included.map(item => <li key={item}>{t(item)}</li>)}</ul>
        <Link to="/traveler/services#educational-cultural-journeys">← {t('Services')}</Link>
      </div>
    </section>
  </div>
}

export default function Services({ educationOnly = false }) {
  const [content, setContent] = useState(() => normalizeServicesPage())
  const [home, setHome] = useState(defaultHomepage)
  const [previewReviews, setPreviewReviews] = useState([])
  const [fullImage, setFullImage] = useState(null)
  const dialog = useRef(null)
  const opener = useRef(null)
  const [galleryPage, setGalleryPage] = useState(0)
  const location = useLocation()
  useEffect(() => {
    const controller = new AbortController()
    publicContent('/api/services-page.php', { signal: controller.signal }).then((r) => r.ok ? r.json() : Promise.reject()).then((data) => setContent(normalizeServicesPage(data.page))).catch(() => {})
    publicContent('/api/homepage.php', { signal: controller.signal }).then((r) => r.ok ? r.json() : Promise.reject()).then((data) => setHome(normalizeHomepage(data.homepage))).catch(() => {})
    if (import.meta.env.DEV || import.meta.env.MODE === 'staging') import('../data/guestReviews.js').then(({ serviceReviews }) => {
      if (!controller.signal.aborted) setPreviewReviews(serviceReviews)
    })
    return () => controller.abort()
  }, [])
  useEffect(() => {
    // Preserve existing links from homepage and older shared URLs.
    if (location.hash !== '#educational-cultural-journeys') return
    document.getElementById('educational-cultural-journeys')?.scrollIntoView()
  }, [location.hash, content])
  useEffect(() => {
    if (!fullImage) return
    const element = dialog.current
    const overflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    element.showModal()
    return () => { element.close(); document.body.style.overflow = overflow; opener.current?.focus() }
  }, [fullImage])
  const galleryImages = content.gallery.filter(servicePhoto)
  const galleryPages = galleryImages.length > 3 ? [galleryImages.slice(0, Math.ceil(galleryImages.length / 2)), galleryImages.slice(Math.ceil(galleryImages.length / 2))] : [galleryImages]
  const activeGalleryPage = Math.min(galleryPage, galleryPages.length - 1)
  function moveGallery(direction) {
    setGalleryPage(Math.max(0, Math.min(galleryPages.length - 1, activeGalleryPage + direction)))
  }
  const [expandedService, setExpandedService] = useState(null)
  const reviews = content.reviews.length ? content.reviews : servicesPreview ? previewReviews : []
  const program = content.services.find(service => service.id === 'education')
  if (educationOnly) return <Education service={program} />
  const render = {
    hero: (m) => <section className="sp-hero" aria-labelledby="sp-title">
      <ServiceImage image={m.image} className="sp-hero-image" sizes="100vw" eager />
      <div className="sp-container sp-hero-copy"><p className="eyebrow">{t(m.eyebrow)}</p><h1 id="sp-title">{m.title.split('\n').map((line, i) => <span key={i} className={i ? 'text-gold' : ''}>{t(line)}</span>)}</h1><p className="sp-lead">{t(m.body)}</p><p className="sp-hero-note">{t(m.note)}</p><div className="sp-hero-actions"><Link className="btn btn-outline" to={safeServiceLink(m.ctaUrl, "/traveler/services#services")}>{t(m.ctaLabel)} <span aria-hidden="true">↗</span></Link><Link className="btn sp-hero-plan" to="/traveler/contact">{t("Plan My Journey")} <span aria-hidden="true">↗</span></Link></div></div>
    </section>,
    services: (m) => <section className="sp-section sp-services" id="services"><div className="sp-container"><SectionHead module={m} /><div className="sp-service-list">{content.services.filter((s) => s.visible).map((service, i) => {
      const shared = home.services.find((item) => item.id === service.id)
      const price = shared?.price || ''
      const customQuote = service.id === 'education' && (!price || price === 'Custom pricing' || price === 'Custom quote')
      const note = service.id === 'planning' ? shared?.priceNote : shared?.unit && shared.unitApproved === true ? shared.unit : 'Starting reference · pricing basis confirmed in your written quote'
      const expanded = expandedService === service.id
      return <article key={service.id} id={service.anchor} className={`sp-service${expanded ? ' is-expanded' : ''}`}>
        <ServiceImage image={service.image} className="sp-service-image" sizes="170px" />
        <ServiceSummary service={service} number={i + 1} />
        <div className="sp-price">
          <span>{t(customQuote ? 'Program pricing' : 'Starting reference')}</span>
          <strong className={customQuote ? 'sp-custom-quote' : undefined}>{t(customQuote ? 'Custom quote' : price.replace(/^From\s+/i, '') || 'Custom quote')}</strong>
          <p>{customQuote ? [t('Program-based pricing'), t(shared?.unit)].filter(Boolean).join(' · ') : t(note)}</p>
        </div>
        <button type="button" className="btn sp-service-toggle" aria-expanded={expanded} aria-controls={`service-panel-${service.id}`} onClick={() => setExpandedService(expanded ? null : service.id)}>{t(expanded ? 'Close details' : 'View details')} {expanded ? '−' : '+'}</button>
        <div id={`service-panel-${service.id}`} className="sp-service-panel" hidden={!expanded}><ServiceImage image={service.detailImage || service.image} className="sp-service-panel-image" /><div><h4>{t("What's included")}</h4><ul>{service.included.map(item => <li key={item}>{t(item)}</li>)}</ul>{service.inclusionNote && <p>{t(service.inclusionNote)}</p>}<h4>{t('Flexible booking')}</h4><BookingPolicy service={{...shared, title:service.title}} version={home.bookingPolicyVersion} plain /><p>{t('Refund calculations, date cut-offs and any non-refundable third-party costs are confirmed in your written agreement.')}</p><Link to="/traveler/booking-terms">{t('Read Booking Terms →')}</Link><div className="sp-section-cta"><Action label={service.ctaLabel} to={`/traveler/contact?service=${service.id}&sourcePage=/traveler/services`} section={service.id} /></div></div></div>
      </article>
    })}</div><p className="sp-note sp-price-note">{t(m.note.replace(/USD (?:99|299|699)\b/g, (amount) => {
      const id = { 'USD 99':'planning', 'USD 299':'road-trip', 'USD 699':'signature' }[amount]
      return (home.services.find((service) => service.id === id)?.price || amount).replace(/^From\s+/i, '')
    }))}</p>{program?.visible && <p className="sp-education">{t("Planning an educational or cultural group journey? ")}<Link to="/traveler/services/educational-tours">{t('China Study Tours')} →</Link></p>}</div></section>,
    pricing: (m) => <section className="sp-section sp-pricing"><div className="sp-container"><SectionHead module={m} centered /><ol className="sp-four-grid sp-pricing-steps">{m.items.map((item, i) => <li key={i}><span className="sp-step-icon">{String(i + 1).padStart(2, '0')}</span><h3>{t(item.title)}</h3><p>{t(item.body)}</p></li>)}</ol>{m.stripTitle && <div className="sp-direct"><div><ShieldCheck aria-hidden="true" /><div><strong>{t(m.stripTitle)}</strong><p>{t(m.stripBody)}</p></div></div><Action label={m.ctaLabel} to={m.ctaUrl} section="pricing" /></div>}</div></section>,
    vehicles: (m) => <section className="sp-section sp-vehicles"><div className="sp-container"><SectionHead module={m} centered /><div className="sp-four-grid sp-vehicle-points">{m.points.map((point, i) => <div key={point}>{t(icons(vehicleIcons, i))}<span>{t(point)}</span></div>)}</div><div className="sp-gallery-wrap"><button type="button" className="sp-gallery-arrow is-prev" aria-label={t("Previous vehicle images")} disabled={activeGalleryPage === 0} onClick={() => moveGallery(-1)}><ChevronLeft /></button><div className="sp-gallery sp-gallery--paged" tabIndex={0} role="region" aria-label={t("Vehicle and journey images")} onKeyDown={(event) => { if (['ArrowLeft', 'ArrowRight'].includes(event.key)) { event.preventDefault(); moveGallery(event.key === 'ArrowLeft' ? -1 : 1) } }}>{galleryPages[activeGalleryPage].map((image, i) => <ServiceImage key={i} image={image} />)}</div><button type="button" className="sp-gallery-arrow is-next" aria-label={t("Next vehicle images")} disabled={activeGalleryPage === galleryPages.length - 1} onClick={() => moveGallery(1)}><ChevronRight /></button><span className="sp-gallery-page" role="status" aria-live="polite">{activeGalleryPage + 1} / {galleryPages.length}</span></div><p className="sp-note">{t(m.note)}</p></div></section>,
    reviews: (m) => reviews.length > 0 && <section className="sp-section sp-reviews"><div className="sp-container">
      <SectionHead module={m.eyebrow === 'Guest reviews / illustrative preview' ? { ...m, eyebrow: 'Guest reviews' } : m} />
      <div className="sp-review-grid">{reviews.map((review, i) => (
        <article key={i}>
          {visibleServiceMedia(review.image) && <button className="sp-review-image" aria-label={`${t('Full travel image')} ${i + 1}`}
            onClick={(event) => { opener.current = event.currentTarget; setFullImage(galleryMedia(review.image)) }}>
            <ServiceImage image={review.image} sizes="(min-width: 768px) min(32vw, 420px), 100vw" />
          </button>}
          <div>
            {review.displayName && <p className="sp-review-author">{review.displayName}{review.country && <> / {t(review.country)}</>}</p>}
            <blockquote lang={content.reviews.length ? undefined : 'en'}>“{content.reviews.length ? t(review.text) : review.text}”</blockquote>
          </div>
        </article>
      ))}</div>
    </div></section>,
    final: (m) => <section className="sp-section sp-final"><div className="sp-container"><p className="eyebrow">{t(m.eyebrow)}</p><h2>{t(m.title)}</h2><p>{t(m.body)}</p><div><Action label={m.primaryLabel} to={m.primaryUrl} section="services_final" />{m.secondaryLabel && <Link className="btn btn-outline" to={safeServiceLink(m.secondaryUrl, '/traveler/itineraries')}>{t(m.secondaryLabel)}</Link>}</div></div></section>,
  }
  return <div className="services-page sp-page">{serviceModules(content.modules).map((module) => <div key={module.id} data-service-module={module.id}>{t(render[module.id]?.(module))}</div>)}
    {servicesPreview && <p className="sp-prototype-note">{t("Service page design preview. Images marked AI are illustrative concepts.")}</p>}
    <dialog ref={dialog} className="sp-lightbox" aria-label={t("Full travel image")} onCancel={(event) => { event.preventDefault(); setFullImage(null) }} onClick={(event) => { if (event.target === event.currentTarget) setFullImage(null) }}><button type="button" aria-label={t("Close full image")} onClick={() => setFullImage(null)}><X /></button>{fullImage && <img src={fullImage.src} alt={t(fullImage.alt)} />}{fullImage?.aiGenerated && <p>{t("AI illustration · not a customer photograph")}</p>}</dialog>
  </div>
}
