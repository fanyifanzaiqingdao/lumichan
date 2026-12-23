import { Link } from '../i18n/router.jsx'
import { t } from '../i18n/runtime.js'
import { track } from '../lib/analytics.js'
import SoftImage from './SoftImage.jsx'
import './HomePlanningCard.css'

// The planning strip has its own sample layout, separate from the large service cards.
export default function HomePlanningCard({ service, image, href }) {
  const education = service.id === 'education'
  const linkedImage = !education && service.imageLinkEnabled !== false
  const Visual = linkedImage ? Link : 'div'
  const hasFrom = /^From\s+/i.test(service.price || '')
  const amount = hasFrom ? service.price.replace(/^From\s+/i, '') : service.price

  return (
    <article className={`home-planning-card${education ? ' home-planning-card--education' : ''}${!image ? ' home-planning-card--text-only' : ''}`}>
      {image && <Visual className="home-planning-card__visual" to={linkedImage ? href : undefined} aria-label={linkedImage ? t(`View ${service.title}`) : undefined}>
        <SoftImage src={image} srcSet={service.imageSrcSet} sizes="135px" mobileSrc={service.mobileImage} alt={t(service.imageAlt || service.title)} style={{ objectPosition: service.imageFocalPoint || '50% 50%' }} loading="lazy" width={120} height={108} />
      </Visual>}
      <div className="home-planning-card__copy">
        <span className="home-planning-card__kicker">{service.number || '01'} / {t(education ? 'Learn together' : 'Plan independently')}</span>
        <h3>{!education && service.titleLinkEnabled !== false ? <Link to={href}>{t(service.title)}</Link> : t(service.title)}</h3>
        <p>{t(service.summary)}</p>
      </div>
      <div className="home-planning-card__pricing">
        <div className="home-planning-card__price">
          {!education && hasFrom && <span className="home-planning-card__from">{t('From')}</span>}
          <strong>{t(education ? 'Program-based quote' : amount)}</strong>
          {!education && <span className="home-planning-card__unit">{t(service.unit)}</span>}
        </div>
        <small>{t(education ? service.unit : service.priceNote)}</small>
        <Link className="home-planning-card__link" to={`/traveler/contact?service=${encodeURIComponent(service.id)}`} onClick={() => track('cta_click', { service_id: service.id, section: 'services' })}>
          {t(service.ctaLabel || 'Explore planning')} <span aria-hidden="true">↗</span>
        </Link>
      </div>
    </article>
  )
}
