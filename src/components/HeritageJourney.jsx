import { useState } from 'react'
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUpRight, Info } from 'lucide-react'
import { t } from '../i18n/runtime.js'
import { Link } from '../i18n/router.jsx'
import { journeyInquiry, journeyPath, ordered } from '../lib/journeys.js'
import { track } from '../lib/analytics.js'
import JourneyMedia from './JourneyMedia.jsx'
import './HeritageJourney.css'

const icons = {
  'daoist-culture': 'M2 13Q10 11 16 4Q22 11 30 13L27 16H5ZM7 16V26M11 16V26M21 16V26M25 16V26M4 26H28M2 29H30M10 12H22M14 20H18V26H14Z',
  'heritage-crafts': 'M2 11H30L26 27H6ZM8 10L12 3M24 10L20 3M4 16H28M5 21H27M9 11L12 27M23 11L20 27M16 11V27',
  'chinese-medicine': 'M3 17H29Q28 25 16 26Q4 25 3 17ZM10 28H22M16 17Q17 5 28 4Q27 14 16 14M16 17Q14 6 4 6Q5 14 15 14M16 16L23 9M15 16L9 11',
  'family-roots': 'M11 22A7 7 0 0 1 7 9Q16 -3 25 9A7 7 0 0 1 21 22M16 27V10M10 13L16 18L23 11M16 23L10 29M16 23L22 29',
}
const credits = {
  '/images/heritage/qingcheng.webp': ['Nyx Ning', '四川_青城山-道观一景_-_panoramio.jpg', '3.0'],
  '/images/gallery02/45-d967c5bea.webp': ['Kcx36', '青城山建福宫_01.jpg', '4.0'],
}

function PhotoCredit({ src }) {
  if (!credits[src]) return null
  const [name, file, version] = credits[src]
  return <details className="heritage-credit">
    <summary aria-label={t('Photo credit')}><Info size={14}/></summary>
    <div><a href={'https://commons.wikimedia.org/wiki/File:' + file}>{name}</a> · <a href={'https://creativecommons.org/licenses/by-sa/' + version + '/'}>CC BY-SA {version}</a> · {t('Resized and cropped')}</div>
  </details>
}

function Photos({ item }) {
  const [index, setIndex] = useState(0)
  const { slides } = item
  const current = slides[index % slides.length]
  const move = step => setIndex(i => (i + step + slides.length) % slides.length)
  return <div className="heritage-photos" role="group" aria-label={t(item.navLabel)}>
    <div aria-live="polite" aria-atomic="true">
      <JourneyMedia detailArtwork media={current} sizes="(max-width: 760px) 100vw, min(50vw, 680px)" />
    </div>
    <PhotoCredit key={current.src} src={current.src}/>
    {slides.length > 1 && <div className="heritage-controls">
      <button type="button" aria-label={t('Previous image')} onClick={() => move(-1)}><ArrowLeft size={19}/></button>
      <button type="button" aria-label={t('Next image')} onClick={() => move(1)}><ArrowRight size={19}/></button>
    </div>}
  </div>
}

function InquiryLink({ journey, label, topic, button }) {
  const name = topic ? journey.title + ' — ' + topic : journey.title
  const to = journeyInquiry({ ...journey, title: name.length <= 100 ? name : journey.title })
  return <Link className={button ? 'btn btn-gold' : 'heritage-link'} to={to}
    onClick={() => track('cta_click', { label, journey_slug: journey.slug, source_page: journeyPath(journey.slug) })}>
    {t(label)}<ArrowUpRight size={15} aria-hidden="true"/>
  </Link>
}

// The line breaks and italics in the English artwork only apply to the original headings.
function Title({ text }) {
  const title = t(text)
  switch (title) {
    case 'Heritage Journey': return <>Heritage <em>Journey</em></>
    case 'What else draws you to China?': return <>What else draws you <br/><em>to China?</em></>
    case 'Your Journey Starts Here.': return <>Your Journey <br/><em>Starts Here.</em></>
    case 'Discover Daoist Culture':
    case 'Hands-on Heritage Crafts':
    case 'Traditional Chinese Medicine':
    case 'Discover Your Roots':
      return <>{title.slice(0, title.indexOf(' '))} <br/>{title.slice(title.indexOf(' ') + 1)}</>
    default: return title
  }
}

export default function HeritageJourney({ journey }) {
  const items = ordered(journey.experience.items)
  const { story, cta } = journey
  return <div className="jv-page jv-detail heritage" data-journey={journey.slug}>
    <section className="jv-hero">
      <JourneyMedia detailArtwork media={journey.detailHero} hero caption={false}/>
      <div className="jv-hero-copy">
        <Link className="jv-back" to="/journeys">← {t('All Journeys')}</Link>
        <p className="jv-eyebrow">{t(journey.eyebrow)}</p>
        <h1><Title text={journey.title}/></h1>
        <p>{t(journey.body)}</p>
        <div className="jv-actions"><InquiryLink button journey={journey} label={journey.ctaLabel}/></div>
      </div>
    </section>
    <nav className="heritage-nav heritage-width" aria-label={t(journey.title)}>
      {items.map(({ topic, navLabel }) => <a key={topic} href={'#' + topic}>
        <svg width="32" height="32" viewBox="0 0 32 32" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icons[topic]}/></svg>
        {t(navLabel)} <ArrowDown size={18} aria-hidden="true"/>
      </a>)}
    </nav>
    <section className="heritage-topics heritage-width" id="journey-experiences">
      {items.map((item, index) => <article key={item.topic} id={item.topic}>
        <Photos item={item}/>
        <div className="heritage-copy">
          <span className="heritage-number" aria-hidden="true">0{index + 1} / 0{items.length}</span>
          <h2><Title text={item.title}/></h2>
          {item.paragraphs.map((text, i) => <p key={i}>{t(text)}</p>)}
          <InquiryLink journey={journey} label={item.ctaLabel} topic={item.navLabel}/>
        </div>
      </article>)}
    </section>
    <section className="heritage-more">
      <div className="heritage-width">
        <div><p className="jv-eyebrow">{t(story.eyebrow)}</p><h2><Title text={story.title}/></h2></div>
        <div><p>{t(story.body)}</p><InquiryLink journey={journey} label={story.ctaLabel}/></div>
      </div>
    </section>
    <section className="heritage-info">
      <div className="heritage-width">
        <h2>{t(journey.goodToKnowTitle)}</h2>
        <ol>{journey.goodToKnow.map(({ title, body }, index) => <li key={index}>
          <span aria-hidden="true">0{index + 1}</span><h3>{t(title)}</h3><p>{t(body)}</p>
        </li>)}</ol>
      </div>
    </section>
    <section className="jv-final">
      <div className="jv-shell">
        <p className="jv-eyebrow">{t("Let's Plan Together")}</p>
        <h2><Title text={cta.title}/></h2>
        {cta.paragraphs.map((text, i) => <p key={i}>{t(text)}</p>)}
        <div className="jv-actions"><InquiryLink button journey={journey} label={cta.primaryLabel}/></div>
      </div>
    </section>
  </div>
}
