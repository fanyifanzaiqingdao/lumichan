import { applySampleCopy } from '../lib/sampleCopy.js'
import { publicContent } from '../lib/publicContent.js'
import { useEffect, useState } from 'react'
import { ArrowUpRight } from 'lucide-react'
import { t } from '../i18n/runtime.js'
import { Link, Navigate, useParams, useLocation } from '../i18n/router.jsx'
import seed from '../../public/api/data/journeys.json'
import { journeyPath, journeyInquiry, journeySlug, ordered, usableJourneysPage } from '../lib/journeys.js'
import JourneyMedia from '../components/JourneyMedia.jsx'
import JourneyExperience from '../components/JourneyExperience.jsx'
import { track } from '../lib/analytics.js'
import './JourneysV7.css'
import HeritageJourney from '../components/HeritageJourney.jsx'

function currentPage(page) {
  const current = applySampleCopy(page, 'journeys')
  // During a rolling release the public endpoint may still serve the six-stop layout.
  const journeys = current.journeys.map(j => {
    if (j.slug !== 'deep-cultural-journey' || j.detailHero) return j
    return { ...seed.journeys.find(item => item.slug === j.slug), hero: j.hero, status: j.status, title: j.title }
  })
  return { ...current, journeys }
}

const featuredThemes = {
  'cultural-gateway': 'Culture & City Life',
  'western-sichuan-private-road-trip': 'Mountain Landscapes · Road Trip · Tibetan Culture',
}

function featuredCopy(journey) {
  const body = journey.featuredBody || journey.body
  return body === 'Explore mountain roads, Jiarong villages and Kham culture around Tagong and Kangding at your own pace.'
    ? 'Explore mountain valleys, open grasslands and Kham Tibetan culture at your own pace.'
    : body
}
function JourneyFinalTitle({ text }) {
 const title = t(text)
 return /^Your Journey\s+Starts Here[.!]?$/.test(title) ? <>Your Journey<br/><em>Starts Here.</em></> : title
}
function Action({journey,children,outline=false,source}) {return <Link className={'btn '+(outline?'btn-outline':'btn-gold')} to={journeyInquiry(journey,source)} onClick={()=>track('cta_click',{label:'Journey inquiry',journey_slug:journey?.slug||'',source_page:source||journeyPath(journey?.slug)})}>{t(children)}<ArrowUpRight size={15} aria-hidden="true"/></Link>}
function Heading({ eyebrow, title, body }) {
  let label = t(title)
  if (label === 'One Region. Many Cultural Worlds.') label = <>One Region.<br/>Many Cultural Worlds.</>
  if (label === 'More Than Just a Road Trip.') label = <>More Than Just<br/>a Road Trip.</>
  return <div className="jv-heading"><div><p className="jv-eyebrow">{t(eyebrow)}</p><h2>{label}</h2></div>{body && <p>{t(body)}</p>}</div>
}
function Landing({page,journeys}) {
  const list=ordered(page.featured).map(ref=>journeys.find(j=>j.slug===ref.slug)).filter(Boolean)
  return <div className="jv-page jv-landing">
    <section className="jv-hero jv-landing-hero"><div className="jv-hero-triptych" style={{'--jv-hero-columns':page.hero.length,'--jv-mobile-columns':Math.min(page.hero.length,2)}} aria-hidden="true">{page.hero.map((image,i)=><JourneyMedia key={i} media={{...image,alt:''}} hero caption={false} sizes="(min-width: 768px) 40vw, 50vw"/>)}</div><div className="jv-shell jv-hero-copy"><p className="jv-eyebrow">{t(page.eyebrow)}</p><h1>{t(page.title)}</h1><p>{t(page.body)}</p><div className="jv-actions"><Action source="/journeys">{t('Plan My Journey')}</Action><a className="jv-text-link" href="#featured-journeys">{t('Explore Journeys')} ↓</a></div></div></section>
    <section className="jv-shell jv-section" id="featured-journeys"><Heading eyebrow="Featured Journeys" title="Choose the feeling, then shape the details."/><div className="jv-featured">{list.map((j,i)=><Link to={journeyPath(j.slug)} key={j.slug} className={'jv-feature jv-feature-'+i}><JourneyMedia media={j.hero} caption={false} sizes="(min-width: 768px) min(33vw, 440px), 100vw"/><div className="jv-feature-copy"><span className="jv-feature-number">{String(i+1).padStart(2,'0')} / {String(list.length).padStart(2,'0')}</span><h3>{t(j.title)}</h3><p className="jv-eyebrow">{t(featuredThemes[j.slug] || j.eyebrow)}</p><p>{t(featuredCopy(j))}</p><span className="jv-text-link">{t('View Journey')} ↗</span></div></Link>)}</div></section>
    <section className="jv-final jv-landing-final"><div className="jv-shell"><p className="jv-eyebrow">{t("Let's Plan Together")}</p><h2><JourneyFinalTitle text={page.finalTitle}/></h2><p>{t(page.finalBody)}</p><Action source="/journeys">{page.ctaLabel}</Action></div></section>
  </div>
}
function Detail({journey:j}) {return <div className="jv-page jv-detail" data-journey={j.slug}>
  <section className="jv-hero"><JourneyMedia media={j.hero} hero caption={false}/><div className="jv-shell jv-hero-copy"><Link className="jv-back" to="/journeys">← {t('All Journeys')}</Link><p className="jv-eyebrow">{t(j.eyebrow)}</p><h1>{t(j.title)}</h1>{j.subtitle&&<h2 className="jv-subtitle">{t(j.subtitle)}</h2>}<p>{t(j.body)}</p>{j.travelInformation?.length>0 && <p className="jv-travel-info">{j.travelInformation.map((item,i)=><span key={i}>{t(item)}</span>)}</p>}<div className="jv-actions"><Action journey={j}>{j.cta.primaryLabel}</Action><a className="btn btn-outline" href="#journey-experiences">{t('Explore Experiences')}</a></div></div></section>

  <section className="jv-shell jv-section" id="journey-experiences"><Heading eyebrow={j.experience.eyebrow} title={j.experience.title} body={j.experience.body}/><details className="jv-intro-note"><summary>{t(j.intro.title)}</summary><div>{j.intro.paragraphs.map((p,i)=><p key={i}>{t(p)}</p>)}<p>{j.intro.regionCues.map(t).join(' · ')}</p></div></details><div className="jv-experiences">{ordered(j.experience.items).map((item,i)=><JourneyExperience key={item.title} item={item} index={i}/>)}</div></section>
  <section className="jv-gallery-section"><div className="jv-shell jv-section"><Heading eyebrow={j.gallery.eyebrow} title={j.gallery.title} body={j.gallery.body}/><div className="jv-gallery">{ordered(j.gallery.items).map((media,i)=><JourneyMedia key={i} media={media}/>)}</div></div></section>
  {j.slug !== 'cultural-gateway' && <div className="jv-story-section"><section className="jv-shell jv-section jv-story"><JourneyMedia media={j.story.image}/><div><Heading eyebrow={j.story.eyebrow} title={j.story.title}/>{j.story.paragraphs.map((p,i)=><p key={i}>{t(p)}</p>)}</div></section></div>}
  <section className="jv-know-final"><div className="jv-shell jv-section jv-know"><Heading eyebrow="Good to Know" title={j.goodToKnowTitle || (j.slug==='western-sichuan-private-road-trip'?'Travel With Confidence.':'Good to Know')}/><div className="jv-know-grid" style={{'--jv-know-count':j.goodToKnow.length}}>{j.goodToKnow.map((item,i)=><div key={i}><span className="jv-know-number" aria-hidden="true">{String(i+1).padStart(2,'0')}</span><h3>{t(item.title)}</h3><p>{t(item.body)}</p></div>)}</div></div><div className="jv-final"><div className="jv-shell"><p className="jv-eyebrow">{t("Let's Plan Together")}</p><h2><JourneyFinalTitle text={j.cta.title}/></h2>{j.cta.paragraphs.map((p,i)=><p key={i}>{t(p)}</p>)}<div className="jv-actions"><Action journey={j}>{j.cta.primaryLabel}</Action></div>{j.cta.note&&<small>{t(j.cta.note)}</small>}</div></div></section>
  </div>}
export default function Journeys() {
 const {slug}=useParams(),location=useLocation();const [page,setPage]=useState(()=>currentPage(seed))
 useEffect(()=>{const controller=new AbortController();publicContent('/api/journeys.php',{signal:controller.signal}).then(r=>r.ok?r.json():Promise.reject()).then(data=>{if(usableJourneysPage(data.page))setPage(currentPage(data.page))}).catch(()=>{});return()=>controller.abort()},[])
 const journeys=page.journeys.filter(j=>j.status==='published').map(j => ({...j, title: ({'Cultural Gateway':'City Discovery','Western Sichuan Private Road Trip':'Western Sichuan Road Trip','Deep Cultural Journey':'Heritage Journey'})[j.title] || j.title})), normalized=journeySlug(slug),selected=journeys.find(j=>j.slug===normalized)
 if(slug&&slug!==normalized)return <Navigate replace to={journeyPath(normalized)+location.search+location.hash}/>
 if(slug&&!selected)return <div className="jv-page jv-not-found"><h1>{t('Journey unavailable')}</h1><p>{t('This journey is not currently published. Explore our other journeys or contact us for help.')}</p><Link className="btn btn-gold" to="/journeys">{t('All Journeys')}</Link></div>
 if(selected?.slug==='deep-cultural-journey')return <HeritageJourney journey={selected}/>
 return selected?<Detail key={selected.slug} journey={selected}/>:<Landing page={page.landing} journeys={journeys}/>
}
