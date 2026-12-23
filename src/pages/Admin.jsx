import { publicContent } from '../lib/publicContent.js'
import JourneysPageEditor from '../components/JourneysPageEditor.jsx'
import { apiErrorMessage } from '../i18n/errors.js'
import { t } from '../i18n/runtime.js'
import TranslationEditor from '../components/TranslationEditor.jsx'
import LanguageSwitcher from '../components/LanguageSwitcher.jsx'
import AdminChatHistory from '../components/AdminChatHistory.jsx'
import { useEffect, useMemo, useState } from 'react'
import { Link } from '../i18n/router.jsx'
import defaultHomepage from '../data/homepage.js'
import { normalizeHomepage, quotationTemplate } from '../lib/homepageContent.js'
import HomepageEditor from '../components/HomepageEditor.jsx'
import { ChevronDown, ExternalLink, LogOut } from 'lucide-react'
import ServicesPageEditor from '../components/ServicesPageEditor.jsx'
import './Admin.css'

const AUTH_API = '/api/admin-auth.php'
const PRODUCTS_API = '/api/admin-products.php'
const GUIDES_API = '/api/admin-guides.php'
const HOMEPAGE_API = '/api/admin-homepage.php'
const LEADS_API = '/api/admin-leads.php'
const INQUIRIES_API = '/api/admin-inquiries.php'
const UPLOAD_API = '/api/admin-upload.php'

const mainTabs = [
  ['homepage', '首页配置'], ['journeys', '旅程页面'], ['services-page', 'Services 页面'],
  ['translations', 'Translations'], ['inquiries', '咨询线索'], ['chat-history', '客户聊天记录'],
]
const otherTabs = [['products', '产品管理'], ['guides', '向导管理'], ['leads', '旅游线索']]
const previewUrls = {
  journeys: '/journeys', 'services-page': '/traveler/services', guides: '/traveler/guides',
  products: '/traveler/itineraries', inquiries: '/traveler/contact',
}

const EMPTY_PRODUCT = {
  id: '',
  title: '',
  subtitle: '',
  description: '',
  duration: '',
  price: '',
  rating: 5,
  review_count: 0,
  max_altitude: '',
  group_size: '',
  highlights: '',
  image: '',
  sort_order: 0,
  is_published: true,
}

const EMPTY_GUIDE = {
  id: '',
  full_name: '',
  email: '',
  phone: '',
  location: '',
  photo_url: '',
  has_vehicle: false,
  vehicle_type: '',
  vehicle_plate: '',
  languages: '',
  specialties: '',
  experience: '',
  bio: '',
  price_per_day: 100,
  rating: 5,
  reviews_count: 0,
  status: 'pending',
  admin_notes: '',
}

const STATUS_LABEL = {
  pending: '待审核',
  approved: '已通过',
  rejected: '已拒绝',
}

const LEAD_STATUS_LABEL = {
  new: '新线索',
  reviewing: '评估中',
  drafted: '已有草稿',
  posted: '已人工发布',
  replied: '有回复',
  ignored: '忽略',
}

const EMPTY_LEAD = {
  platform: 'Reddit',
  keyword: '',
  title: '',
  url: '',
  summary: '',
  author: '',
  status: 'new',
  score: 0,
  admin_notes: '',
  reply_draft: '',
}

function isSearchPageUrl(url = '') {
  try {
    const parsed = new URL(url)
    const host = parsed.hostname.replace(/^www\./, '')
    if (host === 'google.com' || host === 'duckduckgo.com') return true
    if (host === 'reddit.com' && parsed.pathname.startsWith('/search')) return true
    if (host === 'tripadvisor.com' && parsed.pathname.startsWith('/Search')) return true
    if (host === 'quora.com' && parsed.pathname.startsWith('/search')) return true
    if (host === 'youtube.com' && parsed.pathname.startsWith('/results')) return true
    return false
  } catch {
    return false
  }
}

async function api(url, options = {}) {
  const res = await fetch(url, {
    credentials: 'include',
    headers: {
      Accept: 'application/json',
      ...(options.body ? { 'Content-Type': 'application/json' } : {}),
      ...(options.headers || {}),
    },
    ...options,
  })
  const json = await res.json().catch(() => ({}))
  if (!res.ok || json.ok === false) {
    throw new Error(apiErrorMessage(json.error, res.status))
  }
  return json
}

export default function Admin() {
  const [booting, setBooting] = useState(true)
  const [loggedIn, setLoggedIn] = useState(false)
  const [password, setPassword] = useState('')
  const [tab, setTab] = useState('homepage')
  const [section, setSection] = useState('hero')
  const [showMore, setShowMore] = useState(false)
  const [dirty, setDirty] = useState({})
  const unsaved = Object.values(dirty).some(Boolean)
  const [reloading, setReloading] = useState(false)
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)

  const [products, setProducts] = useState([])
  const [productEditing, setProductEditing] = useState(null)
  const [productForm, setProductForm] = useState(EMPTY_PRODUCT)
  const [productQuery, setProductQuery] = useState('')

  const [guides, setGuides] = useState([])
  const [guideCounts, setGuideCounts] = useState({ all: 0, pending: 0, approved: 0, rejected: 0 })
  const [guideStatus, setGuideStatus] = useState('all')
  const [guideEditing, setGuideEditing] = useState(null)
  const [guideForm, setGuideForm] = useState(EMPTY_GUIDE)
  const [guideQuery, setGuideQuery] = useState('')
  const [homepage, setHomepage] = useState(null)
  const [inquiries, setInquiries] = useState([])
  const [homepageSaved, setHomepageSaved] = useState(false)
  const [leadKeywords, setLeadKeywords] = useState('')
  const [leadLinks, setLeadLinks] = useState([])
  const [leads, setLeads] = useState([])
  const [leadQuery, setLeadQuery] = useState('')
  const [leadStatus, setLeadStatus] = useState('all')
  const [leadEditing, setLeadEditing] = useState(null)
  const [leadForm, setLeadForm] = useState(EMPTY_LEAD)
  const [deepseekConfigured, setDeepseekConfigured] = useState(false)
  const [leadDiscovering, setLeadDiscovering] = useState(false)
  const [leadDiscoverResults, setLeadDiscoverResults] = useState([])

  async function refreshSession() {
    const data = await api(`${AUTH_API}?action=me`)
    setLoggedIn(!!data.logged_in)
    return !!data.logged_in
  }

  async function loadProducts() {
    const data = await api(PRODUCTS_API)
    setProducts(data.products || [])
  }

  async function loadGuides(status = guideStatus) {
    const q = status && status !== 'all' ? `?status=${encodeURIComponent(status)}` : ''
    const data = await api(`${GUIDES_API}${q}`)
    setGuides(data.guides || [])
    setGuideCounts(data.counts || { all: 0, pending: 0, approved: 0, rejected: 0 })
  }

  async function loadHomepage() {
    const data = await api(HOMEPAGE_API)
    const saved = normalizeHomepage(data.homepage || {})
    setHomepageSaved(false)
    markDirty('homepage', false)
    setHomepage({
      ...defaultHomepage,
      ...saved,
      copy: { ...defaultHomepage.copy, ...saved.copy },
      formConfig: { ...defaultHomepage.formConfig, ...saved.formConfig },
      services: defaultHomepage.services.map((item, index) => ({ ...item, ...(saved.services?.[index] || {}) })),
      journeys: defaultHomepage.journeys.map((item, index) => ({ ...item, ...(saved.journeys?.[index] || {}) })),
      whyImageAlt: saved.whyImageAlt || defaultHomepage.whyImageAlt,
      vlogs: saved.vlogs || [],
      reviews: saved.reviews || [],
    })
  }

  async function loadInquiries() {
    const data = await api(INQUIRIES_API)
    setInquiries(data.inquiries || [])
  }

  async function downloadQuotation(serviceId) {
    try {
      const response = await publicContent('/api/homepage.php')
      if (!response.ok) throw new Error('无法读取已发布的政策')
      const data = await response.json()
      const text = quotationTemplate(normalizeHomepage(data.homepage), serviceId)
      const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }))
      const link = document.createElement('a')
      link.href = url
      link.download = 'Lumichan-proposal-' + serviceId + '.txt'
      link.click()
      setTimeout(() => URL.revokeObjectURL(url), 1000)
    } catch (error) {
      window.alert(t(error.message))
    }
  }

  async function loadLeads() {
    const data = await api(LEADS_API)
    setLeadKeywords((data.keywords || []).join('\n'))
    setLeadLinks(data.search_links || [])
    setLeads(data.leads || [])
    setDeepseekConfigured(!!data.deepseek_configured)
  }

  function markDirty(key, value) {
    setDirty(previous => ({ ...previous, [key]: value }))
  }

  function selectTab(key) {
    setTab(key)
    setError('')
    if (!otherTabs.some(([id]) => id === key)) setShowMore(false)
    const load = { inquiries: loadInquiries, products: loadProducts, guides: loadGuides, leads: loadLeads }[key]
    if (load) load().catch(err => setError(err.message))
  }

  async function reloadHomepage() {
    if (dirty.homepage && !window.confirm(t('放弃未保存的修改？'))) return
    setReloading(true)
    setError('')
    try { await loadHomepage() }
    catch (err) { setError(err.message) }
    finally { setReloading(false) }
  }

  useEffect(() => {
    if (!unsaved) return
    const protect = event => {
      event.preventDefault()
      event.returnValue = ''
    }
    window.addEventListener('beforeunload', protect)
    return () => window.removeEventListener('beforeunload', protect)
  }, [unsaved])

  useEffect(() => {
    ;(async () => {
      try {
        const ok = await refreshSession()
        if (ok) await loadHomepage()
      } catch (err) {
        setError(err.message)
      } finally {
        setBooting(false)
      }
    })()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const filteredProducts = useMemo(() => {
    const q = productQuery.trim().toLowerCase()
    if (!q) return products
    return products.filter(
      (p) =>
        (p.title || '').toLowerCase().includes(q) ||
        (p.subtitle || '').toLowerCase().includes(q) ||
        (p.price || '').toLowerCase().includes(q),
    )
  }, [products, productQuery])

  const filteredGuides = useMemo(() => {
    const q = guideQuery.trim().toLowerCase()
    if (!q) return guides
    return guides.filter(
      (g) =>
        (g.full_name || '').toLowerCase().includes(q) ||
        (g.location || '').toLowerCase().includes(q) ||
        (g.email || '').toLowerCase().includes(q),
    )
  }, [guides, guideQuery])

  const filteredLeads = useMemo(() => {
    const q = leadQuery.trim().toLowerCase()
    return leads.filter((lead) => {
      if (leadStatus !== 'all' && lead.status !== leadStatus) return false
      if (!q) return true
      return [lead.title, lead.platform, lead.keyword, lead.summary, lead.url, lead.author]
        .join(' ')
        .toLowerCase()
        .includes(q)
    })
  }, [leads, leadQuery, leadStatus])

  async function handleLogin(e) {
    e.preventDefault()
    setError('')
    try {
      await api(AUTH_API, {
        method: 'POST',
        body: JSON.stringify({ action: 'login', password }),
      })
      setLoggedIn(true)
      setPassword('')
      await loadHomepage()
    } catch (err) {
      setError(err.message)
    }
  }

  async function handleLogout() {
    if (unsaved && !window.confirm(t('放弃未保存的修改？'))) return
    await api(AUTH_API, { method: 'POST', body: JSON.stringify({ action: 'logout' }) })
    setLoggedIn(false)
    setTab('homepage')
    setSection('hero')
    setShowMore(false)
    setDirty({})
    setLeads([])
    setInquiries([])
    setGuideCounts({ all: 0, pending: 0, approved: 0, rejected: 0 })
    setProducts([])
    setGuides([])
    setHomepage(null)
  }

  async function saveHomepage() {
    setSaving(true)
    setError('')
    try {
      const data = await api(HOMEPAGE_API, {
        method: 'PUT',
        body: JSON.stringify({ homepage }),
      })
      setHomepage(data.homepage || homepage)
      setHomepageSaved(true)
      markDirty('homepage', false)
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  function updateHomepage(path, value) {
    markDirty('homepage', true)
    setHomepageSaved(false)
    setHomepage((current) => {
      const next = structuredClone(current || {})
      let target = next
      path.slice(0, -1).forEach((key, index) => {
        if (target[key] == null) target[key] = typeof path[index + 1] === 'number' ? [] : {}
        target = target[key]
      })
      if (path[0] === 'services' && path.length === 3 && path[2] === 'image' && target.image !== value) {
        target.media = { ...target.media, source: '', consentOrLicenseRecord: '', published: false }
      }
      target[path.at(-1)] = value
      // Both step formats are required by the homepage API. Keep a single editing surface.
      if (path[0] === 'process' && path[1] === 'steps') {
        const { number, title, body, reassurance } = next.process.steps[path[2]]
        next.steps[path[2]] = [number, title, body, reassurance]
      }
      return next
    })
  }

  async function uploadHomepageImage(file, path) {
    if (!file) return
    setSaving(true)
    setError('')
    try {
      const body = new FormData()
      body.append('image', file)
      const response = await fetch(UPLOAD_API, { method: 'POST', credentials: 'include', body })
      const result = await response.json().catch(() => ({}))
      if (!response.ok || !result.ok) throw new Error(apiErrorMessage(result.error,response.status))
      updateHomepage(path, result.path)
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function changeGuideFilter(status) {
    setGuideStatus(status)
    setError('')
    try {
      await loadGuides(status)
    } catch (err) {
      setError(err.message)
    }
  }

  /* —— products —— */
  function openCreateProduct() {
    setProductForm({ ...EMPTY_PRODUCT, sort_order: (products.at(-1)?.sort_order || 0) + 1 })
    setProductEditing('new')
    setError('')
  }

  function openEditProduct(product) {
    setProductForm({
      id: product.id,
      title: product.title || '',
      subtitle: product.subtitle || '',
      description: product.description || '',
      duration: product.duration || '',
      price: product.price || '',
      rating: product.rating ?? 5,
      review_count: product.review_count ?? 0,
      max_altitude: product.max_altitude || '',
      group_size: product.group_size || '',
      highlights: Array.isArray(product.highlights) ? product.highlights.join('\n') : '',
      image: product.image || '',
      sort_order: product.sort_order ?? 0,
      is_published: !!product.is_published,
    })
    setProductEditing(product)
    setError('')
  }

  async function saveProduct(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    const payload = {
      ...productForm,
      rating: Number(productForm.rating) || 0,
      review_count: Number(productForm.review_count) || 0,
      sort_order: Number(productForm.sort_order) || 0,
      highlights: productForm.highlights,
      is_published: !!productForm.is_published,
    }
    try {
      if (productEditing === 'new') {
        await api(PRODUCTS_API, { method: 'POST', body: JSON.stringify(payload) })
      } else {
        await api(`${PRODUCTS_API}?id=${encodeURIComponent(productForm.id)}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        })
      }
      setProductEditing(null)
      await loadProducts()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function togglePublish(product) {
    setError('')
    try {
      await api(`${PRODUCTS_API}?id=${encodeURIComponent(product.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ id: product.id, is_published: !product.is_published }),
      })
      await loadProducts()
    } catch (err) {
      setError(err.message)
    }
  }

  async function removeProduct(product) {
    if (!confirm(t(`确定删除「${product.title}」？`))) return
    setError('')
    try {
      await api(`${PRODUCTS_API}?id=${encodeURIComponent(product.id)}`, { method: 'DELETE' })
      await loadProducts()
    } catch (err) {
      setError(err.message)
    }
  }

  /* —— guides —— */
  function openCreateGuide() {
    setGuideForm({ ...EMPTY_GUIDE })
    setGuideEditing('new')
    setError('')
  }

  function openEditGuide(guide) {
    setGuideForm({
      id: guide.id,
      full_name: guide.full_name || '',
      email: guide.email || '',
      phone: guide.phone || '',
      location: guide.location || '',
      photo_url: guide.photo_url || '',
      has_vehicle: !!guide.has_vehicle,
      vehicle_type: guide.vehicle_type || '',
      vehicle_plate: guide.vehicle_plate || '',
      languages: Array.isArray(guide.languages) ? guide.languages.join(', ') : '',
      specialties: Array.isArray(guide.specialties) ? guide.specialties.join(', ') : '',
      experience: guide.experience || '',
      bio: guide.bio || '',
      price_per_day: guide.price_per_day ?? 100,
      rating: guide.rating ?? 5,
      reviews_count: guide.reviews_count ?? 0,
      status: guide.status || 'pending',
      admin_notes: guide.admin_notes || '',
      id_document_url: guide.id_document_url || '',
      vehicle_photo_url: guide.vehicle_photo_url || '',
      insurance_document_url: guide.insurance_document_url || '',
      intro_video_url: guide.intro_video_url || '',
    })
    setGuideEditing(guide)
    setError('')
  }

  async function saveGuide(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    const payload = {
      ...guideForm,
      price_per_day: guideForm.price_per_day === '' ? null : Number(guideForm.price_per_day),
      rating: Number(guideForm.rating) || 5,
      reviews_count: Number(guideForm.reviews_count) || 0,
      has_vehicle: !!guideForm.has_vehicle,
      languages: guideForm.languages,
      specialties: guideForm.specialties,
    }
    try {
      if (guideEditing === 'new') {
        await api(GUIDES_API, { method: 'POST', body: JSON.stringify(payload) })
      } else {
        await api(`${GUIDES_API}?id=${encodeURIComponent(guideForm.id)}`, {
          method: 'PUT',
          body: JSON.stringify(payload),
        })
      }
      setGuideEditing(null)
      await loadGuides(guideStatus)
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function setGuideStatusQuick(guide, status) {
    setError('')
    try {
      await api(`${GUIDES_API}?id=${encodeURIComponent(guide.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({
          id: guide.id,
          status,
          admin_notes: guide.admin_notes || '',
          price_per_day: guide.price_per_day,
        }),
      })
      await loadGuides(guideStatus)
    } catch (err) {
      setError(err.message)
    }
  }

  async function removeGuide(guide) {
    if (!confirm(t(`确定删除向导「${guide.full_name}」？此操作不可撤销。`))) return
    setError('')
    try {
      await api(`${GUIDES_API}?id=${encodeURIComponent(guide.id)}`, { method: 'DELETE' })
      await loadGuides(guideStatus)
    } catch (err) {
      setError(err.message)
    }
  }

  async function saveLeadKeywords() {
    setSaving(true)
    setError('')
    try {
      const data = await api(LEADS_API, {
        method: 'POST',
        body: JSON.stringify({ action: 'keywords', keywords: leadKeywords }),
      })
      setLeadKeywords((data.keywords || []).join('\n'))
      setLeadLinks(data.search_links || [])
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function discoverLeadPages() {
    setLeadDiscovering(true)
    setError('')
    try {
      const data = await api(LEADS_API, {
        method: 'POST',
        body: JSON.stringify({ action: 'discover', keywords: leadKeywords }),
      })
      setLeadDiscoverResults(data.results || [])
    } catch (err) {
      setError(err.message)
    } finally {
      setLeadDiscovering(false)
    }
  }

  function openCreateLead(link = null) {
    const candidateUrl = link?.resultUrl || link?.url || ''
    setLeadForm({
      ...EMPTY_LEAD,
      platform: link?.platform || 'Reddit',
      keyword: link?.keyword || '',
      title: link?.title || '',
      url: candidateUrl && !isSearchPageUrl(candidateUrl) ? candidateUrl : '',
    })
    setLeadEditing('new')
    setError('')
  }

  function openEditLead(lead) {
    setLeadForm({ ...EMPTY_LEAD, ...lead })
    setLeadEditing(lead)
    setError('')
  }

  async function saveLead(e) {
    e.preventDefault()
    setSaving(true)
    setError('')
    try {
      if (leadEditing === 'new') {
        await api(LEADS_API, { method: 'POST', body: JSON.stringify(leadForm) })
      } else {
        await api(`${LEADS_API}?id=${encodeURIComponent(leadForm.id)}`, {
          method: 'PUT',
          body: JSON.stringify(leadForm),
        })
      }
      setLeadEditing(null)
      await loadLeads()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function updateLead(lead, patch) {
    setError('')
    try {
      await api(`${LEADS_API}?id=${encodeURIComponent(lead.id)}`, {
        method: 'PATCH',
        body: JSON.stringify({ ...lead, ...patch }),
      })
      await loadLeads()
    } catch (err) {
      setError(err.message)
    }
  }

  async function generateLeadDraft(lead) {
    setSaving(true)
    setError('')
    try {
      const data = await api(LEADS_API, {
        method: 'POST',
        body: JSON.stringify({ action: 'draft', id: lead.id }),
      })
      setLeadForm((form) => (form.id === lead.id ? { ...form, ...data.lead } : form))
      await loadLeads()
    } catch (err) {
      setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  async function removeLead(lead) {
    if (!confirm(t(`确定删除线索「${lead.title || lead.url}」？`))) return
    setError('')
    try {
      await api(`${LEADS_API}?id=${encodeURIComponent(lead.id)}`, { method: 'DELETE' })
      await loadLeads()
    } catch (err) {
      setError(err.message)
    }
  }

  if (booting) {
    return (
      <div className="admin-page">
        <p className="admin-muted">{t("加载中…")}</p>
      </div>
    )
  }

  if (!loggedIn) {
    return (
      <div className="admin-page admin-page--login">
        <form className="admin-login" onSubmit={handleLogin}><LanguageSwitcher />
          <h1 className="font-serif">{t("Lumichan 后台")}</h1>
          <p>{t("管理首页、行程产品与向导审核")}</p>
          <label>{t("管理密码")}<input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder={t("config.php 里的 admin_password")}
              required
            />
          </label>
          {t(error && <p className="admin-error">{t(error)}</p>)}
          <button type="submit" className="btn btn-gold">{t("登录")}</button>
          <Link to="/traveler" className="admin-back">{t("← 返回前台")}</Link>
        </form>
      </div>
    )
  }

  const counts = { guides: guideCounts.pending, leads: leads.filter(lead => lead.status === 'new').length }
  const activeTool = otherTabs.find(([key]) => key === tab)
  function tabButton([key, label]) {
    return <button type="button" key={key} className={tab === key ? 'is-active' : ''}
      aria-pressed={tab === key} aria-description={dirty[key] ? t('有未保存修改') : undefined} onClick={() => selectTab(key)}>
      {t(label)}
      {dirty[key] && <span className="admin-dirty" aria-hidden="true" title={t('有未保存修改')} />}
      {counts[key] > 0 && <span className="admin-tab-badge">{counts[key]}</span>}
    </button>
  }

  return (
    <div className="admin-page">
      <header className="admin-top">
        <h1>{t("运营后台")}</h1>
        <div className="admin-top__actions">
          <LanguageSwitcher />
          <Link to="/support" target="_blank" rel="noopener" className="btn btn-outline">{t("客服中心")}</Link>
          <Link to={previewUrls[tab] || '/traveler'} target="_blank" rel="noopener" className="btn btn-outline">
            {t("查看前台")} <ExternalLink size={15} aria-hidden="true" />
          </Link>
          <button type="button" className="btn btn-outline" onClick={handleLogout}><LogOut size={15} aria-hidden="true" />{t("退出")}</button>
          {tab === 'products' && <button type="button" className="btn btn-gold" onClick={openCreateProduct}>{t("+ 新建产品")}</button>}
          {tab === 'guides' && <button type="button" className="btn btn-gold" onClick={openCreateGuide}>{t("+ 新建向导")}</button>}
          {tab === 'leads' && <button type="button" className="btn btn-gold" onClick={() => openCreateLead()}>{t("+ 导入线索")}</button>}
        </div>
      </header>
      <nav className="admin-tabs" aria-label={t('运营后台')}>
        {mainTabs.map(tabButton)}
        <button className={activeTool ? 'is-active' : ''} type="button" aria-expanded={showMore}
          aria-controls="admin-tools" onClick={() => setShowMore(!showMore)}>
          {t(activeTool && !showMore ? activeTool[1] : '更多工具')} <ChevronDown size={15} aria-hidden="true" />
        </button>
        <div id="admin-tools" hidden={!showMore}>{otherTabs.map(tabButton)}</div>
      </nav>

      {tab !== 'homepage' && error && <p role="alert" className="admin-error">{t(error)}</p>}

      {/* Keep an edited page mounted when following a shortcut to another editor. */}
      {(tab === 'translations' || dirty.translations) && <div hidden={tab !== 'translations'}>
        <TranslationEditor onDirtyChange={value => markDirty('translations', value)} />
      </div>}
      {(tab === 'journeys' || dirty.journeys) && <div hidden={tab !== 'journeys'}>
        <JourneysPageEditor onDirtyChange={value => markDirty('journeys', value)} />
      </div>}
      {(tab === 'services-page' || dirty['services-page']) && <div hidden={tab !== 'services-page'}>
        <ServicesPageEditor onDirtyChange={value => markDirty('services-page', value)}
          onSharedSettings={() => { setSection('pricing'); selectTab('homepage') }} />
      </div>}
      {tab === 'chat-history' && <AdminChatHistory />}
      {tab === 'homepage' && <HomepageEditor home={homepage} section={section} onSection={setSection}
        onTab={selectTab} onChange={updateHomepage} onUpload={uploadHomepageImage} onQuote={downloadQuotation}
        onSave={saveHomepage} onReload={reloadHomepage} busy={saving || reloading} error={error}
        saved={homepageSaved} dirty={dirty.homepage} />}

      {t(tab === 'inquiries' && (
        <section className="admin-homepage-editor">
          <div className="admin-toolbar">
            <div><strong>{t("咨询线索")}</strong><p className="admin-muted">{t("最近 100 条。通知待发送时可手动重试。")}</p></div>
            <button type="button" className="btn btn-outline" onClick={() => loadInquiries().catch((err) => setError(err.message))}>{t("刷新")}</button>
          </div>
          <div className="admin-inquiry-list">
            {t(inquiries.map((item) => (
              <article className="admin-home-card" key={item.inquiry_id}>
                <h2>{t(item.name)} <small>{t(item.created_at)}</small></h2>
                <p>{t(item.email)} · {t(item.preferred_contact)} {t(item.contact_handle)}</p>
                <p>{t(item.preferred_service)} · {t(item.travelers)}{t(" traveler(s) · ")}{t(item.travel_dates)}</p>
                {(typeof item.journey?.name === 'string' || typeof item.journey?.id === 'string') && <p>{t('Journey')}: {[item.journey?.name, item.journey?.id].filter(value => typeof value === 'string' && value.trim()).join(' · ')}</p>}
                {[item.journey?.source_page, item.source_page].some(value => typeof value === 'string' && value.trim()) && <p>{t('Source page')}: {[item.journey?.source_page, item.source_page].find(value => typeof value === 'string' && value.trim())}</p>}
                {t(item.destinations && <p>{t("Destinations: ")}{t(item.destinations)}</p>)}
                {t(item.message && <p>{t(item.message)}</p>)}
                <p>{t("Notification: ")}{t(item.notification_status)}{t(" · Attempts: ")}{t(item.notification_attempts)}</p>
                {t(item.notification_status !== 'sent' && <button type="button" className="btn btn-outline" onClick={async () => {
                  try {
                    await api(INQUIRIES_API, { method: 'POST', body: JSON.stringify({ inquiry_id: item.inquiry_id }) })
                    await loadInquiries()
                  } catch (err) { setError(err.message) }
                }}>{t("重试通知")}</button>)}
              </article>
            )))}
            {t(inquiries.length === 0 && <p className="admin-muted">{t("暂无咨询线索")}</p>)}
          </div>
        </section>
      ))}

      {t(tab === 'products' && (
        <>
          <div className="admin-toolbar">
            <input
              value={productQuery}
              onChange={(e) => setProductQuery(e.target.value)}
              placeholder={t("搜索标题 / 价格…")}
            />
            <span className="admin-muted">共 {t(filteredProducts.length)} 条</span>
          </div>

          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>{t("排序")}</th>
                  <th>{t("产品")}</th>
                  <th>{t("价格")}</th>
                  <th>{t("状态")}</th>
                  <th>{t("操作")}</th>
                </tr>
              </thead>
              <tbody>
                {t(filteredProducts.map((p) => (
                  <tr key={p.id}>
                    <td>{t(p.sort_order)}</td>
                    <td>
                      <div className="admin-product-cell">
                        {t(p.image ? <img src={p.image} alt={t("")} /> : <div className="admin-product-cell__ph" />)}
                        <div>
                          <strong>{t(p.title)}</strong>
                          <div className="admin-muted">{t(p.duration || '—')}</div>
                        </div>
                      </div>
                    </td>
                    <td>{t(p.price || '—')}</td>
                    <td>
                      <span className={`admin-badge${p.is_published ? ' is-on' : ''}`}>
                        {t(p.is_published ? '已上架' : '已下架')}
                      </span>
                    </td>
                    <td className="admin-actions">
                      <button type="button" onClick={() => openEditProduct(p)}>{t("编辑")}</button>
                      <button type="button" onClick={() => togglePublish(p)}>
                        {t(p.is_published ? '下架' : '上架')}
                      </button>
                      <button type="button" className="is-danger" onClick={() => removeProduct(p)}>{t("删除")}</button>
                    </td>
                  </tr>
                )))}
              </tbody>
            </table>
          </div>
        </>
      ))}

      {t(tab === 'guides' && (
        <>
          <div className="admin-subfilters">
            {t([
              ['all', `全部 (${guideCounts.all})`],
              ['pending', `待审核 (${guideCounts.pending})`],
              ['approved', `已通过 (${guideCounts.approved})`],
              ['rejected', `已拒绝 (${guideCounts.rejected})`],
            ].map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={guideStatus === key ? 'is-active' : ''}
                onClick={() => changeGuideFilter(key)}
              >
                {t(label)}
              </button>
            )))}
          </div>

          <div className="admin-toolbar">
            <input
              value={guideQuery}
              onChange={(e) => setGuideQuery(e.target.value)}
              placeholder={t("搜索姓名 / 地点 / 邮箱…")}
            />
            <span className="admin-muted">共 {t(filteredGuides.length)} 条</span>
          </div>

          <div className="admin-table-wrap">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>{t("向导")}</th>
                  <th>{t("地点")}</th>
                  <th>{t("语言")}</th>
                  <th>{t("日价")}</th>
                  <th>{t("状态")}</th>
                  <th>{t("操作")}</th>
                </tr>
              </thead>
              <tbody>
                {t(filteredGuides.map((g) => (
                  <tr key={g.id}>
                    <td>
                      <div className="admin-product-cell">
                        {t(g.photo_url ? (
                          <img src={g.photo_url} alt={t("")} />
                        ) : (
                          <div className="admin-product-cell__ph" />
                        ))}
                        <div>
                          <strong>{t(g.full_name)}</strong>
                          <div className="admin-muted">{t(g.email)}</div>
                        </div>
                      </div>
                    </td>
                    <td>{t(g.location || '—')}</td>
                    <td className="admin-muted">{t((g.languages || []).join(', ') || '—')}</td>
                    <td>{t(g.price_per_day != null ? `$${g.price_per_day}` : '—')}</td>
                    <td>
                      <span className={`admin-badge admin-badge--${g.status}`}>
                        {t(STATUS_LABEL[g.status] || g.status)}
                      </span>
                    </td>
                    <td className="admin-actions">
                      <button type="button" onClick={() => openEditGuide(g)}>{t("查看")}</button>
                      {t(g.status !== 'approved' && (
                        <button type="button" onClick={() => setGuideStatusQuick(g, 'approved')}>{t("通过")}</button>
                      ))}
                      {t(g.status !== 'rejected' && (
                        <button type="button" onClick={() => setGuideStatusQuick(g, 'rejected')}>{t("拒绝")}</button>
                      ))}
                      <button type="button" className="is-danger" onClick={() => removeGuide(g)}>{t("删除")}</button>
                    </td>
                  </tr>
                )))}
              </tbody>
            </table>
          </div>
        </>
      ))}

      {t(tab === 'leads' && (
        <>
          <section className="admin-lead-grid">
            <div className="admin-lead-panel">
              <div>
                <strong>{t("关键词配置")}</strong>
                <p className="admin-muted">{t("每行一个关键词。系统生成搜索链接，管理员打开后手动筛选并导入帖子。")}</p>
              </div>
              <textarea
                rows={7}
                value={leadKeywords}
                onChange={(e) => setLeadKeywords(e.target.value)}
                spellCheck={false}
              />
              <button type="button" className="btn btn-gold" disabled={saving} onClick={saveLeadKeywords}>
                {t(saving ? '保存中…' : '保存关键词')}
              </button>
            </div>

            <div className="admin-lead-panel">
              <div>
                <strong>{t("发现具体页面")}</strong>
                <p className="admin-muted">{t("按关键词查找相关帖子/页面，点击标题可访问原网页，再决定是否导入。")}</p>
              </div>
              <button type="button" className="btn btn-gold" disabled={leadDiscovering} onClick={discoverLeadPages}>
                {t(leadDiscovering ? '查找中…' : '查找相关页面')}
              </button>
              {t(leadDiscoverResults.length > 0 && (
                <div className="admin-result-list">
                  {t(leadDiscoverResults.map((result) => (
                    <div key={result.url} className="admin-result-row">
                      <div>
                        <a href={result.url} target="_blank" rel="noreferrer">
                          {t(result.title)}
                        </a>
                        <p className="admin-muted">
                          {t(result.platform)} · {t(result.keyword)}
                          {t(result.is_search_page ? ' · 平台搜索入口' : '')}
                          {t(result.already_imported ? ' · 已导入' : '')}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={result.already_imported}
                        onClick={() =>
                          openCreateLead({
                            platform: result.platform,
                            keyword: result.keyword,
                            title: result.title,
                            resultUrl: result.url,
                          })
                        }
                      >
                        {t(result.is_search_page ? '手动导入' : '导入')}
                      </button>
                    </div>
                  )))}
                </div>
              ))}
              <div className="admin-link-list">
                <p className="admin-muted">{t("备用：直接打开平台搜索页")}</p>
                {t(leadLinks.slice(0, 18).map((link) => (
                  <div key={`${link.platform}-${link.keyword}`} className="admin-link-row">
                    <a href={link.url} target="_blank" rel="noreferrer">
                      {t(link.platform)} · {t(link.keyword)}
                    </a>
                    <button type="button" onClick={() => openCreateLead(link)}>{t("导入")}</button>
                  </div>
                )))}
              </div>
            </div>
          </section>

          <div className="admin-subfilters">
            {t(['all', 'new', 'reviewing', 'drafted', 'posted', 'replied', 'ignored'].map((key) => (
              <button
                key={key}
                type="button"
                className={leadStatus === key ? 'is-active' : ''}
                onClick={() => setLeadStatus(key)}
              >
                {t(key === 'all' ? '全部' : LEAD_STATUS_LABEL[key])}
              </button>
            )))}
          </div>

          <div className="admin-toolbar">
            <input
              value={leadQuery}
              onChange={(e) => setLeadQuery(e.target.value)}
              placeholder={t("搜索平台 / 标题 / 关键词 / 链接…")}
            />
            <span className="admin-muted">共 {t(filteredLeads.length)} 条</span>
            <span className={`admin-badge${deepseekConfigured ? ' is-on' : ''}`}>{t("DeepSeek ")}{t(deepseekConfigured ? '已配置' : '未配置')}
            </span>
          </div>

          <div className="admin-table-wrap">
            <table className="admin-table admin-table--leads">
              <thead>
                <tr>
                  <th>{t("评分")}</th>
                  <th>{t("线索")}</th>
                  <th>{t("平台")}</th>
                  <th>{t("状态")}</th>
                  <th>{t("操作")}</th>
                </tr>
              </thead>
              <tbody>
                {t(filteredLeads.map((lead) => (
                  <tr key={lead.id}>
                    <td>
                      <strong>{t(lead.score)}</strong>
                    </td>
                    <td>
                      <strong>{t(lead.title || '未命名线索')}</strong>
                      <div className="admin-muted">{t(lead.keyword || lead.summary || '—')}</div>
                    </td>
                    <td>{t(lead.platform || 'Manual')}</td>
                    <td>
                      <span className={`admin-badge admin-badge--lead-${lead.status}`}>
                        {t(LEAD_STATUS_LABEL[lead.status] || lead.status)}
                      </span>
                    </td>
                    <td className="admin-actions">
                      {t(lead.url && (
                        <a href={lead.url} target="_blank" rel="noreferrer">{t("打开原帖")}</a>
                      ))}
                      <button type="button" onClick={() => openEditLead(lead)}>{t("编辑")}</button>
                      <button type="button" disabled={saving} onClick={() => generateLeadDraft(lead)}>{t("AI 草稿")}</button>
                      {t(lead.status !== 'posted' && (
                        <button type="button" onClick={() => updateLead(lead, { status: 'posted' })}>{t("标记已发")}</button>
                      ))}
                      <button type="button" className="is-danger" onClick={() => removeLead(lead)}>{t("删除")}</button>
                    </td>
                  </tr>
                )))}
                {t(filteredLeads.length === 0 && (
                  <tr>
                    <td colSpan="5" className="admin-muted">{t("暂无符合条件的线索。先打开搜索链接，找到帖子后手动导入。")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ))}

      {t(productEditing && (
        <div className="admin-modal">
          <button
            type="button"
            className="admin-modal__backdrop"
            aria-label={t("关闭")}
            onClick={() => setProductEditing(null)}
          />
          <form className="admin-modal__panel" onSubmit={saveProduct}>
            <h2 className="font-serif">{t(productEditing === 'new' ? '新建产品' : '编辑产品')}</h2>
            <div className="admin-form-grid">
              <label className="span-2">{t("标题 *")}<input
                  required
                  value={productForm.title}
                  onChange={(e) => setProductForm((f) => ({ ...f, title: e.target.value }))}
                />
              </label>
              <label className="span-2">{t("副标题")}<input
                  value={productForm.subtitle}
                  onChange={(e) => setProductForm((f) => ({ ...f, subtitle: e.target.value }))}
                />
              </label>
              <label className="span-2">{t("简介")}<textarea
                  rows={3}
                  value={productForm.description}
                  onChange={(e) => setProductForm((f) => ({ ...f, description: e.target.value }))}
                />
              </label>
              <label>{t("价格")}<input
                  value={productForm.price}
                  onChange={(e) => setProductForm((f) => ({ ...f, price: e.target.value }))}
                  placeholder={t("$599")}
                />
              </label>
              <label>{t("天数")}<input
                  value={productForm.duration}
                  onChange={(e) => setProductForm((f) => ({ ...f, duration: e.target.value }))}
                  placeholder={t("5 Days")}
                />
              </label>
              <label>{t("评分")}<input
                  type="number"
                  step="0.1"
                  value={productForm.rating}
                  onChange={(e) => setProductForm((f) => ({ ...f, rating: e.target.value }))}
                />
              </label>
              <label>{t("评价数")}<input
                  type="number"
                  value={productForm.review_count}
                  onChange={(e) => setProductForm((f) => ({ ...f, review_count: e.target.value }))}
                />
              </label>
              <label>{t("海拔")}<input
                  value={productForm.max_altitude}
                  onChange={(e) => setProductForm((f) => ({ ...f, max_altitude: e.target.value }))}
                />
              </label>
              <label>{t("团型")}<input
                  value={productForm.group_size}
                  onChange={(e) => setProductForm((f) => ({ ...f, group_size: e.target.value }))}
                />
              </label>
              <label>{t("排序")}<input
                  type="number"
                  value={productForm.sort_order}
                  onChange={(e) => setProductForm((f) => ({ ...f, sort_order: e.target.value }))}
                />
              </label>
              <label>{t("封面图路径")}<input
                  value={productForm.image}
                  onChange={(e) => setProductForm((f) => ({ ...f, image: e.target.value }))}
                  placeholder={t("/itineraries/1-bipeng.jpg")}
                />
              </label>
              <label className="span-2">{t("亮点（每行一个）")}<textarea
                  rows={4}
                  value={productForm.highlights}
                  onChange={(e) => setProductForm((f) => ({ ...f, highlights: e.target.value }))}
                />
              </label>
              <label className="admin-check">
                <input
                  type="checkbox"
                  checked={!!productForm.is_published}
                  onChange={(e) => setProductForm((f) => ({ ...f, is_published: e.target.checked }))}
                />{t("上架（前台可见）")}</label>
            </div>
            {t(error && <p className="admin-error">{t(error)}</p>)}
            <div className="admin-modal__actions">
              <button type="button" className="btn btn-outline" onClick={() => setProductEditing(null)}>{t("取消")}</button>
              <button type="submit" className="btn btn-gold" disabled={saving}>
                {t(saving ? '保存中…' : '保存')}
              </button>
            </div>
          </form>
        </div>
      ))}

      {t(guideEditing && (
        <div className="admin-modal">
          <button
            type="button"
            className="admin-modal__backdrop"
            aria-label={t("关闭")}
            onClick={() => setGuideEditing(null)}
          />
          <form className="admin-modal__panel" onSubmit={saveGuide}>
            <h2 className="font-serif">{t(guideEditing === 'new' ? '新建向导' : '审核 / 编辑向导')}</h2>
            <div className="admin-form-grid">
              <label>{t("姓名 *")}<input
                  required
                  value={guideForm.full_name}
                  onChange={(e) => setGuideForm((f) => ({ ...f, full_name: e.target.value }))}
                />
              </label>
              <label>{t("邮箱 *")}<input
                  required
                  type="email"
                  value={guideForm.email}
                  onChange={(e) => setGuideForm((f) => ({ ...f, email: e.target.value }))}
                />
              </label>
              <label>{t("电话")}<input
                  value={guideForm.phone}
                  onChange={(e) => setGuideForm((f) => ({ ...f, phone: e.target.value }))}
                />
              </label>
              <label>{t("地点")}<input
                  value={guideForm.location}
                  onChange={(e) => setGuideForm((f) => ({ ...f, location: e.target.value }))}
                />
              </label>
              <label>{t("状态")}<select
                  value={guideForm.status}
                  onChange={(e) => setGuideForm((f) => ({ ...f, status: e.target.value }))}
                >
                  <option value="pending">{t("待审核")}</option>
                  <option value="approved">{t("已通过（前台可见）")}</option>
                  <option value="rejected">{t("已拒绝")}</option>
                </select>
              </label>
              <label>{t("日价 ($)")}<input
                  type="number"
                  value={guideForm.price_per_day}
                  onChange={(e) => setGuideForm((f) => ({ ...f, price_per_day: e.target.value }))}
                />
              </label>
              <label>{t("评分")}<input
                  type="number"
                  step="0.1"
                  value={guideForm.rating}
                  onChange={(e) => setGuideForm((f) => ({ ...f, rating: e.target.value }))}
                />
              </label>
              <label>{t("评价数")}<input
                  type="number"
                  value={guideForm.reviews_count}
                  onChange={(e) => setGuideForm((f) => ({ ...f, reviews_count: e.target.value }))}
                />
              </label>
              <label>{t("经验")}<input
                  value={guideForm.experience}
                  onChange={(e) => setGuideForm((f) => ({ ...f, experience: e.target.value }))}
                />
              </label>
              <label>{t("头像 URL")}<input
                  value={guideForm.photo_url}
                  onChange={(e) => setGuideForm((f) => ({ ...f, photo_url: e.target.value }))}
                />
              </label>
              <label className="span-2">{t("语言（逗号分隔）")}<input
                  value={guideForm.languages}
                  onChange={(e) => setGuideForm((f) => ({ ...f, languages: e.target.value }))}
                />
              </label>
              <label className="span-2">{t("专长（逗号分隔）")}<input
                  value={guideForm.specialties}
                  onChange={(e) => setGuideForm((f) => ({ ...f, specialties: e.target.value }))}
                />
              </label>
              <label className="span-2">{t("简介")}<textarea
                  rows={4}
                  value={guideForm.bio}
                  onChange={(e) => setGuideForm((f) => ({ ...f, bio: e.target.value }))}
                />
              </label>
              <label className="admin-check">
                <input
                  type="checkbox"
                  checked={!!guideForm.has_vehicle}
                  onChange={(e) => setGuideForm((f) => ({ ...f, has_vehicle: e.target.checked }))}
                />{t("有车辆")}</label>
              {t(guideForm.has_vehicle && (
                <>
                  <label>{t("车型")}<input
                      value={guideForm.vehicle_type}
                      onChange={(e) => setGuideForm((f) => ({ ...f, vehicle_type: e.target.value }))}
                    />
                  </label>
                  <label>{t("车牌")}<input
                      value={guideForm.vehicle_plate}
                      onChange={(e) => setGuideForm((f) => ({ ...f, vehicle_plate: e.target.value }))}
                    />
                  </label>
                </>
              ))}
              <label className="span-2">{t("管理员备注")}<textarea
                  rows={2}
                  value={guideForm.admin_notes}
                  onChange={(e) => setGuideForm((f) => ({ ...f, admin_notes: e.target.value }))}
                />
              </label>
              {t((guideForm.id_document_url ||
                guideForm.vehicle_photo_url ||
                guideForm.insurance_document_url ||
                guideForm.intro_video_url) && (
                <div className="span-2 admin-file-links">
                  <p className="admin-muted">{t("申请附件")}</p>
                  {t(guideForm.id_document_url && (
                    <a href={guideForm.id_document_url} target="_blank" rel="noreferrer">{t("证件")}</a>
                  ))}
                  {t(guideForm.vehicle_photo_url && (
                    <a href={guideForm.vehicle_photo_url} target="_blank" rel="noreferrer">{t("车辆照")}</a>
                  ))}
                  {t(guideForm.insurance_document_url && (
                    <a href={guideForm.insurance_document_url} target="_blank" rel="noreferrer">{t("保险")}</a>
                  ))}
                  {t(guideForm.intro_video_url && (
                    <a href={guideForm.intro_video_url} target="_blank" rel="noreferrer">{t("介绍视频")}</a>
                  ))}
                </div>
              ))}
            </div>
            {t(error && <p className="admin-error">{t(error)}</p>)}
            <div className="admin-modal__actions">
              <button type="button" className="btn btn-outline" onClick={() => setGuideEditing(null)}>{t("取消")}</button>
              <button type="submit" className="btn btn-gold" disabled={saving}>
                {t(saving ? '保存中…' : '保存')}
              </button>
            </div>
          </form>
        </div>
      ))}

      {t(leadEditing && (
        <div className="admin-modal">
          <button
            type="button"
            className="admin-modal__backdrop"
            aria-label={t("关闭")}
            onClick={() => setLeadEditing(null)}
          />
          <form className="admin-modal__panel admin-modal__panel--wide" onSubmit={saveLead}>
            <h2 className="font-serif">{t(leadEditing === 'new' ? '导入旅游线索' : '编辑旅游线索')}</h2>
            <div className="admin-form-grid">
              <label>{t("平台")}<input
                  value={leadForm.platform}
                  onChange={(e) => setLeadForm((f) => ({ ...f, platform: e.target.value }))}
                  placeholder={t("Reddit / Tripadvisor / Quora")}
                />
              </label>
              <label>{t("关键词")}<input
                  value={leadForm.keyword}
                  onChange={(e) => setLeadForm((f) => ({ ...f, keyword: e.target.value }))}
                />
              </label>
              <label className="span-2">{t("标题 *")}<input
                  required
                  value={leadForm.title}
                  onChange={(e) => setLeadForm((f) => ({ ...f, title: e.target.value }))}
                />
              </label>
              <label className="span-2">{t("原帖 URL")}<input
                  type="url"
                  value={leadForm.url}
                  onChange={(e) => setLeadForm((f) => ({ ...f, url: e.target.value }))}
                  placeholder={t("https://...")}
                />
              </label>
              <label>{t("作者 / 用户名")}<input
                  value={leadForm.author}
                  onChange={(e) => setLeadForm((f) => ({ ...f, author: e.target.value }))}
                />
              </label>
              <label>{t("状态")}<select
                  value={leadForm.status}
                  onChange={(e) => setLeadForm((f) => ({ ...f, status: e.target.value }))}
                >
                  {t(Object.entries(LEAD_STATUS_LABEL).map(([key, label]) => (
                    <option key={key} value={key}>
                      {t(label)}
                    </option>
                  )))}
                </select>
              </label>
              <label className="span-2">{t("帖子摘要 / 用户需求")}<textarea
                  rows={4}
                  value={leadForm.summary}
                  onChange={(e) => setLeadForm((f) => ({ ...f, summary: e.target.value }))}
                  placeholder={t("记录对方正在问什么、行程时间、目的地、预算或痛点")}
                />
              </label>
              <label>{t("评分")}<input
                  type="number"
                  min="0"
                  max="100"
                  value={leadForm.score}
                  onChange={(e) => setLeadForm((f) => ({ ...f, score: e.target.value }))}
                  placeholder={t("留空或 0 时自动评分")}
                />
              </label>
              <label>{t("发布记录")}<input value={leadForm.posted_at || '未发布'} readOnly />
              </label>
              <label className="span-2">{t("管理员备注")}<textarea
                  rows={2}
                  value={leadForm.admin_notes}
                  onChange={(e) => setLeadForm((f) => ({ ...f, admin_notes: e.target.value }))}
                />
              </label>
              <label className="span-2">{t("DeepSeek 英文回复草稿")}<textarea
                  rows={8}
                  value={leadForm.reply_draft}
                  onChange={(e) => setLeadForm((f) => ({ ...f, reply_draft: e.target.value }))}
                  placeholder={t("点击 AI 草稿生成后，可在这里人工修改，再去原帖手动发布。")}
                />
              </label>
            </div>
            {t(error && <p className="admin-error">{t(error)}</p>)}
            <div className="admin-modal__actions">
              {t(leadEditing !== 'new' && (
                <button
                  type="button"
                  className="btn btn-outline"
                  disabled={saving}
                  onClick={() => generateLeadDraft(leadForm)}
                >
                  {t(saving ? '生成中…' : '生成 AI 草稿')}
                </button>
              ))}
              {t(leadForm.url && (
                <a className="btn btn-outline" href={leadForm.url} target="_blank" rel="noreferrer">{t("打开原帖")}</a>
              ))}
              <button type="button" className="btn btn-outline" onClick={() => setLeadEditing(null)}>{t("取消")}</button>
              <button type="submit" className="btn btn-gold" disabled={saving}>
                {t(saving ? '保存中…' : '保存')}
              </button>
            </div>
          </form>
        </div>
      ))}
    </div>
  )
}
