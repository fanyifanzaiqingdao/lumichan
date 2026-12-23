import { canonicalJourneyId } from '../lib/inquiryNavigation.js'
import { canonicalServiceId } from '../lib/servicesPage.js'
import { getLanguage, t } from '../i18n/runtime.js'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from '../i18n/router.jsx'

const INTERESTS = ['Flexibility', 'Comfort', 'Culture', 'Nature', 'Budget clarity', 'Easy planning']
const JOURNEYS = {
  'cultural-gateway': 'City Discovery',
  'western-sichuan-private-road-trip': 'Western Sichuan Road Trip',
  'deep-cultural-journey': 'Heritage Journey',
}
const journeySource = (value) => ['/', '/traveler', '/traveler/contact', '/traveler/services', '/traveler/services/educational-tours', '/traveler/about', '/journeys'].includes(value) || /^\/journeys\/(cultural-gateway|western-sichuan-private-road-trip|deep-cultural-journey)$/.test(value || '') ? value : '/traveler'
const CONTACTS = ['Email', 'Ins', 'WeChat']

function ErrorText({ message, field }) {
  return message ? <span className="inquiry-error" id={`error-${field}`}>{t(message)}</span> : null
}

export default function InquiryForm({ services, track, config }) {
  const formRef = useRef(null)
  const preferencesRef = useRef(null)
  const requestId = useRef(null)
  const started = useRef(false)
  const sending = useRef(false)
  const [months, setMonths] = useState([])
  const firstYear = new Date().getFullYear()
  const [lastYear, setLastYear] = useState(firstYear + 1)
  const monthFormat = new Intl.DateTimeFormat(getLanguage(), { month: 'long', year: 'numeric' })
  const years = Array.from({ length: lastYear - firstYear + 1 }, (_, i) => firstYear + i)

  function selectMonth(value) {
    if (value === 'more-years') {
      setLastYear(year => Math.min(year + 2, 9999))
    } else if (value) {
      setMonths(current => current.length < 12 && !current.includes(value) ? [...current, value].sort() : current)
    }
  }
  const [journey, setJourney] = useState('')
  const [journeyName, setJourneyName] = useState('')
  const [sourcePage, setSourcePage] = useState('/traveler')
  const [contact, setContact] = useState('Email')
  const [service, setService] = useState('')
  const [children, setChildren] = useState(false)
  const [status, setStatus] = useState('idle')
  const [errors, setErrors] = useState({})
  const [serverError, setServerError] = useState('')
  const location = useLocation()
  useEffect(() => {
    const params = new URLSearchParams(location.search)
    const id = canonicalJourneyId(params.get('journey') || '')
    const valid = Object.hasOwn(JOURNEYS, id)
    const display = (params.get('journey_name') || '').trim()
    setJourney(valid ? id : '')
    setJourneyName(valid ? (display && display.length <= 100 && !/[\x00-\x1f\x7f]/.test(display) ? display : JOURNEYS[id]) : '')
    setSourcePage(journeySource(params.get('sourcePage')))
  }, [location.search])
  useEffect(() => {
    const selected = services.find((item) => item.id === canonicalServiceId(new URLSearchParams(location.search).get('service') || ''))
    if (!selected) return
    setService(selected.title)
    formRef.current.elements.name.focus({ preventScroll: true })
  }, [location.key, location.search, services])

  function markStarted(event) {
    const field = event.target.name
    setErrors((current) => {
      const next = { ...current }
      delete next[field]
      if (field === 'preferred_service') delete next.travelers
      if (field === 'preferred_contact') delete next.contact_handle
      return next
    })
    if (!started.current) {
      started.current = true
      track('form_start', { source_section: 'contact' })
    }
  }

  async function submit(event) {
    event.preventDefault()
    if (sending.current) return
    const form = formRef.current
    const values = new FormData(form)
    const nextErrors = {}
    const name = String(values.get('name') || '').trim()
    const email = String(values.get('email') || '').trim()
    const rawTravelers = String(values.get('travelers') || '').trim()
    const travelers = rawTravelers ? Number(rawTravelers) : null
    const country = String(values.get('country') || '').trim()
    const dates = months.slice().sort().join(',')
    const handle = String(values.get('contact_handle') || '').trim()
    if (name.length < 2 || name.length > 100) nextErrors.name = 'Enter a name between 2 and 100 characters.'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) nextErrors.email = 'Enter a valid email address.'
    if (contact !== 'Email' && !handle) nextErrors.contact_handle = `Enter your ${contact} account.`
    if (rawTravelers && (!Number.isInteger(travelers) || travelers < 1 || travelers > 999)) nextErrors.travelers = 'Enter at least one traveler.'
    if (!country) nextErrors.country = 'Enter your country or region.'
    if (!values.has('privacy_consent')) nextErrors.privacy_consent = 'Please agree to the Privacy Policy.'
    if (service === 'Educational & Cultural Journeys' && travelers > 0 && travelers < 6) nextErrors.travelers = 'Educational journeys require at least six travelers.'
    setErrors(nextErrors)
    if (Object.keys(nextErrors).length) {
      const firstInvalid = form.elements[Object.keys(nextErrors)[0]]
      if (preferencesRef.current?.contains(firstInvalid)) preferencesRef.current.open = true
      firstInvalid?.focus()
      return
    }

    if (!requestId.current) requestId.current = crypto.randomUUID()
    const params = new URLSearchParams(window.location.search)
    const payload = {
      request_id: requestId.current,
      name,
      email,
      preferred_contact: contact,
      contact_handle: contact === 'Email' ? '' : handle,
      country: String(values.get('country') || '').trim(),
      travelers,
      travel_dates: dates,
      destinations: String(values.get('destinations') || '').trim(),
      preferred_service: service || 'Not sure yet',
      traveling_with_children: children,
      child_age_band: children ? String(values.get('child_age_band') || '') : '',
      english_guide: String(values.get('english_guide') || 'Not sure'),
      interests: values.getAll('interests'),
      message: String(values.get('message') || '').trim(),
      privacy_consent: true,
      consent_version: config.consentVersion,
      journey_id: journey,
      journey_name: journeyName,
      source_page: sourcePage,
      utm: Object.fromEntries(['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term'].filter((key) => params.has(key)).map((key) => [key, params.get(key)])),
      language: getLanguage(),
      website: String(values.get('website') || ''),
    }
    sending.current = true
    setStatus('sending')
    setServerError('')
    try {
      const response = await fetch('/api/inquiry.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify(payload),
      })
      const result = await response.json().catch(() => ({}))
      if (!response.ok || !result.ok) throw new Error(result.error || 'server_error')
      setStatus('success')
      track('form_submit', { inquiry_id: result.inquiry_id, service_type: payload.preferred_service })
      requestId.current = null
      form.reset()
      setContact('Email')
      setJourney('')
      setJourneyName('')
      setService('')
      setChildren(false)
      setMonths([])
      preferencesRef.current.open = false
      started.current = false
    } catch (error) {
      setStatus('error')
      setServerError(config.errorMessage)
      track('form_error', { error_code: error.message === 'Failed to fetch' ? 'network' : 'server' })
    } finally {
      sending.current = false
    }
  }

  return (
    <form className="inquiry-form" ref={formRef} onSubmit={submit} onChange={markStarted} noValidate>
      {t(status === 'success' && <div className="inquiry-success" role="status"><h3>{t(config.successTitle)}</h3><p>{t(config.successBody)}</p></div>)}
      <label>{t("Name *")}<input required name="name" autoComplete="name" maxLength={100} aria-invalid={!!errors.name} aria-describedby={errors.name ? 'error-name' : undefined} /><ErrorText field="name" message={errors.name} /></label>
      <label>{t("Email *")}<input required name="email" type="email" autoComplete="email" maxLength={200} aria-invalid={!!errors.email} aria-describedby={errors.email ? 'error-email' : undefined} /><ErrorText field="email" message={errors.email} /></label>
      <label>{t("Country *")}<input required name="country" autoComplete="country-name" maxLength={100} aria-invalid={!!errors.country} aria-describedby={errors.country ? 'error-country' : undefined} /><ErrorText field="country" message={errors.country} /></label>
      <label>{t("Travel months (optional)")}
        <select name="travel_month" value="" onChange={event => selectMonth(event.target.value)} disabled={months.length >= 12}>
          <option value="">{t(months.length >= 12 ? '12 months selected' : 'Choose one or more months')}</option>
          {years.map(year => <optgroup key={year} label={String(year)}>
            {Array.from({ length: 12 }, (_, i) => {
              const value = `${year}-${String(i + 1).padStart(2, '0')}`
              return <option key={value} value={value} disabled={months.includes(value)}>{monthFormat.format(new Date(year, i, 1))}</option>
            })}
          </optgroup>)}
          {lastYear < 9999 && <option value="more-years">{t('More years')}…</option>}
        </select>
      </label>
      {months.length > 0 && <div className="inquiry-months__selected inquiry-form__wide">
        {months.map(value => {
          const [year, month] = value.split('-').map(Number)
          const label = monthFormat.format(new Date(year, month - 1, 1))
          return <button type="button" key={value} aria-label={`${t('Remove')} ${label}`} onClick={() => setMonths(current => current.filter(item => item !== value))}>{label} ×</button>
        })}
      </div>}
      <label>{t("Journey (optional)")}<select name="journey_id" value={journey} onChange={(event) => { setJourney(event.target.value); setJourneyName(JOURNEYS[event.target.value] || '') }}><option value="">{t("No journey / Not sure yet")}</option>{Object.entries(JOURNEYS).map(([id, title]) => <option key={id} value={id}>{t(title)}</option>)}</select></label>
      {journey && <label>{t("Journey name")}<input name="journey_name" value={journeyName} onChange={(event) => setJourneyName(event.target.value)} maxLength={100} /></label>}
      <details className="inquiry-preferences inquiry-form__wide" ref={preferencesRef}>
        <summary>{t("More travel preferences ")}<span>{t("(optional)")}</span></summary>
        <div className="inquiry-preferences__fields">
      <label>{t("Preferred contact")}<select name="preferred_contact" value={contact} onChange={(event) => setContact(event.target.value)}>{t(CONTACTS.map((option) => <option key={option} value={option}>{t(option)}</option>))}</select></label>
      <label>{t("Number of travelers (optional)")}<input name="travelers" type="number" min="1" max="999" step="1" aria-invalid={!!errors.travelers} /><ErrorText field="travelers" message={errors.travelers} /></label>
      {t(contact !== 'Email' && <label>{t(contact)}{t(" account *")}<input required name="contact_handle" autoComplete="off" maxLength={80} aria-invalid={!!errors.contact_handle} aria-describedby={errors.contact_handle ? 'error-contact_handle' : undefined} /><ErrorText field="contact_handle" message={errors.contact_handle} /></label>)}
      <label>{t("Destinations")}<input name="destinations" placeholder={t("Not sure yet")} maxLength={200} /></label>
      <label>{t("Preferred service")}<select name="preferred_service" value={service} onChange={(event) => setService(event.target.value)}><option value="">{t("Not sure yet")}</option>{t(services.map((item) => <option key={item.id} value={item.title}>{t(item.title)}</option>))}</select></label>
      <label>{t("Traveling with children")}<select name="traveling_with_children" value={children ? 'yes' : 'no'} onChange={(event) => setChildren(event.target.value === 'yes')}><option value="no">{t("No")}</option><option value="yes">{t("Yes")}</option></select></label>
      {t(children && <label>{t("Children's age range (optional)")}<select name="child_age_band"><option value="">{t("Prefer not to say")}</option><option value={"0-5"}>0-5</option><option value={"6-12"}>6-12</option><option value={"13-17"}>13-17</option></select></label>)}
      <label>{t("English-speaking guide")}<select name="english_guide"><option value={"Not sure"}>{t("Not sure")}</option><option value={"Yes"}>{t("Yes")}</option><option value={"No"}>{t("No")}</option></select></label>
      <fieldset className="inquiry-form__wide"><legend>{t("What matters most")}</legend><div className="inquiry-interests">{t(INTERESTS.map((interest) => <label key={interest}><input type="checkbox" name="interests" value={interest} />{t(interest)}</label>))}</div></fieldset>
      <label className="inquiry-form__wide">{t("What would you love to experience in China?")}<textarea name="message" rows={5} maxLength={1000} /></label>
        </div>
      </details>
      <label className="inquiry-form__consent inquiry-form__wide"><input type="checkbox" name="privacy_consent" aria-invalid={!!errors.privacy_consent} aria-describedby={errors.privacy_consent ? 'error-privacy_consent' : undefined} /><span>{t("I agree that Lumichan may use my information to respond to this inquiry. Read the ")}<Link to="/traveler/privacy">{t("Privacy Policy")}</Link>.<ErrorText field="privacy_consent" message={errors.privacy_consent} /></span></label>
      <input className="inquiry-honeypot" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      {t(serverError && <p className="inquiry-server-error inquiry-form__wide" role="alert">{t(serverError)}</p>)}
      <button type="submit" className="btn btn-gold inquiry-form__submit" disabled={status === 'sending'}>{t(status === 'sending' ? 'Sending...' : config.submitLabel)}</button>
      <p className="inquiry-form__note inquiry-form__wide">{t("Enquiry only · No payment required to submit")}</p>
    </form>
  )
}
