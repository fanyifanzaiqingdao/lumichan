import { createContext, useContext, useRef, useState } from 'react'
import {
  ArrowUpRight, BadgeCheck, Check, CircleHelp, Compass, Contact, FileText, Image,
  ListOrdered, Mail, Map, MessagesSquare, RefreshCw, Save, Search, Tags, Waypoints,
} from 'lucide-react'
import { t } from '../i18n/runtime.js'
import { homeGalleryPhoto } from '../lib/galleryPhotos.js'
import { Fields } from './ServicesPageEditor.jsx'

const sections = [
  ['hero', '首页首屏', Image], ['journeys', '旅程卡片', Map], ['services', '服务卡片', Compass],
  ['why', 'Why Lumichan', BadgeCheck], ['process', 'How it works', ListOrdered],
  ['reviews', 'Guest reviews', MessagesSquare], ['faq', 'Questions', CircleHelp], ['inquiry', '咨询行动区', Mail],
]
const settings = [
  ['pricing', '价格与预订政策', Tags], ['formConfig', '咨询表单文案', FileText],
  ['footer', '页脚联系信息', Contact], ['seo', 'SEO', Search], ['legalIdentity', '企业登记信息', Waypoints],
]
const groups = [['首页内容', sections], ['通用设置', settings]]
const EditContext = createContext(null)

function Field({ path, label, rows, list, wide, ...props }) {
  const { home, onChange } = useContext(EditContext)
  const value = path.reduce((item, key) => item?.[key], home)
  const Control = rows ? 'textarea' : 'input'
  return <label className={wide ? 'span-2' : undefined}>{t(label)}
    <Control {...props} aria-label={t(label)} rows={rows} value={list ? (value || []).join('\n') : value ?? ''}
      onChange={event => onChange(path, list ? event.target.value.split('\n') : event.target.value)} />
  </label>
}

function Toggle({ path, label, defaultChecked = false }) {
  const { home, onChange } = useContext(EditContext)
  const checked = path.reduce((item, key) => item?.[key], home) ?? defaultChecked
  return <label className="editor-check">
    <input type="checkbox" checked={checked} onChange={event => onChange(path, event.target.checked)} />
    {t(label)}
  </label>
}

function Approval({ path, value }) {
  const { onChange } = useContext(EditContext)
  return <label>{t('审批')}
    <select value={value || 'draft'} onChange={event => onChange(path, event.target.value)}>
      <option value="draft">{t('草稿')}</option><option value="approved">{t('已审批')}</option>
    </select>
  </label>
}

function Picture({ path, item }) {
  const { onUpload } = useContext(EditContext)
  const [type] = path
  const photo = type === 'reviews' ? item : homeGalleryPhoto(item)
  return <div className="editor-photo span-2">
    {photo.image && <img src={photo.image} alt={photo.imageAlt || ''} style={{objectPosition: photo.imageFocalPoint}} />}
    <div>
      <label>{t('上传替换图片')}
        <input type="file" accept="image/jpeg,image/png,image/webp"
          onChange={event => onUpload(event.target.files?.[0], [...path, 'image'])} />
      </label>
      {type === 'services' && <Toggle path={[...path,'media','published']} label="发布服务图片" defaultChecked />}
    </div>
    <details className="span-2">
      <summary>{t('图片设置')}</summary>
      <div className="admin-form-grid">
        <Field path={[...path,'image']} label="图片路径" wide />
        {type !== 'hero' && <Field path={[...path,'imageAlt']} label="图片替代文字" />}
        <Field path={[...path,'imageFocalPoint']} label="裁切焦点（横向% 纵向%）" placeholder="50% 50%" />
        {type === 'hero' && <>
          <Field path={[...path,'mobileImage']} label="手机首屏图片（留空沿用桌面图）" wide />
          <label>{t('上传照片')}<input type="file" accept="image/jpeg,image/png,image/webp"
            onChange={event => onUpload(event.target.files?.[0], [...path,'mobileImage'])} /></label>
          {photo.mobileImage && <img src={photo.mobileImage} alt="" />}
        </>}
        {type === 'services' && <>
          <Field path={[...path,'imageCaption']} label="图片说明" />
          <Toggle path={[...path,'media','aiGenerated']} label="AI 生成示意图" />
        </>}
      </div>
    </details>
    {type === 'services' && item.media?.published === false && <p className="span-2">{t('替换图片后默认未发布，请填写新图片的来源和授权记录后再发布。下架图片不影响服务文案和预约入口。')}</p>}
    {type === 'services' && <div className="span-2 admin-form-grid">
      <Field path={[...path,'media','source']} label="图片来源" />
      <Field path={[...path,'media','consentOrLicenseRecord']} label="图片授权记录" />
    </div>}
  </div>
}

function Hero({ hero }) {
  const { onChange } = useContext(EditContext)
  return <div className="admin-form-grid">
    <Field path={['hero','title']} label="标题" rows={2} maxLength={500} wide />
    <Field path={['hero','eyebrow']} label="小标题" wide />
    <Picture path={['hero']} item={hero} />
    <Field path={['hero','primaryCta','label']} label="主按钮文字" />
    <Field path={['hero','secondaryCta','label']} label="次按钮文字" />
    <details className="span-2">
      <summary>{t('按钮链接')} · {t('副标题')}</summary>
      <div className="admin-form-grid">
        <label>{t('主按钮链接')}
          <select value={hero.primaryCta.href} onChange={event => onChange(['hero','primaryCta','href'], event.target.value)}>
            <option value="/traveler/contact">/traveler/contact</option>
            <option value="#inquiry">#inquiry</option><option value="/traveler#inquiry">/traveler#inquiry</option>
          </select>
        </label>
        <Field path={['hero','secondaryCta','href']} label="次按钮链接" readOnly />
        <Field path={['hero','subtitle']} label="副标题（供屏幕阅读器使用）" rows={2} wide />
      </div>
    </details>
    <details className="span-2">
      <summary>{t('信任点（每行一个）')}</summary>
      <div className="admin-form-grid">{hero.trustPoints.map((_, index) =>
        <Field key={index} path={['hero','trustPoints',index]} label={String(index + 1)} wide />)}</div>
    </details>
  </div>
}

function JourneyCard({ item, index }) {
  const path = ['journeys', index]
  return <div className="admin-form-grid">
    <Field path={[...path,'title']} label="标题" wide />
    <Field path={[...path,'summary']} label="简介" rows={2} wide />
    <Field path={[...path,'tags']} label="标签（每行一个）" rows={3} list wide />
    <Picture item={item} path={path} />
    <details className="span-2">
      <summary>{t('价格')}</summary>
      <div className="admin-form-grid">
        <Toggle path={[...path,'showHomepagePrice']} label="首页显示已审批价格（默认关闭）" />
        <Field path={[...path,'priceBadge']} label="图片上的起价标签（如 From USD 299，留空不显示）" wide />
        <Toggle path={[...path,'priceBadgeApproved']} label="起价标签已批准发布（不代表最终报价）" />
        <Field path={[...path,'price']} label="价格" />
        <Field path={[...path,'groupBasis']} label="团型说明" />
        <Toggle path={[...path,'priceApproved']} label="价格和成团人数已批准发布" />
      </div>
    </details>
  </div>
}

function ServiceCard({ item, index }) {
  const path = ['services', index]
  const featured = ['road-trip','signature'].includes(item.id)
  return <div className="admin-form-grid">
    <Field path={[...path,'title']} label="标题" wide />
    {featured && <Field path={[...path,'introEyebrow']} label="小标题" wide />}
    <Field path={[...path,'summary']} label="简介" rows={3} wide />
    <Field path={[...path,'ctaLabel']} label="按钮文案" />
    {!featured && <Field path={[...path,'number']} label="编号" />}
    {featured && <>
      <Field path={[...path,'photoEyebrow']} label="图片小标题" />
      <Field path={[...path,'photoSubtitle']} label="图片副标题" wide />
      <details className="span-2"><summary>{t('Highlights')}</summary>
        {item.facts?.length ? item.facts.map((fact,i) =>
          <div className="admin-form-grid" key={i}>
            <Field path={[...path,'facts',i,'label']} label="小标题" />
            <Field path={[...path,'facts',i,'title']} label="标题" />
            <Field path={[...path,'facts',i,'body']} label="正文" rows={2} wide />
          </div>) : <Field path={[...path,'includedHighlights']} label="包含亮点（每行一项，共三项）" list rows={3} wide />}
      </details>
    </>}
    <Picture item={item} path={path} />
    {item.id !== 'education' && <details className="span-2">
      <summary>{t('服务详情地址')}</summary>
      <div className="admin-form-grid">
        <Field path={[...path,'detailPageUrl']} placeholder={item.href} label="服务详情地址" wide />
        <Toggle path={[...path,'titleLinkEnabled']} label="标题链接" defaultChecked />
        <Toggle path={[...path,'imageLinkEnabled']} label="主图链接" defaultChecked />
      </div>
    </details>}
  </div>
}

function Pricing({ item, index }) {
  const { onQuote } = useContext(EditContext)
  const path = ['services', index]
  const policy = [...path,'bookingPolicy']
  return <div className="admin-form-grid">
    <Field path={[...path,'price']} label="价格" />
    <Field path={[...path,'unit']} label="计价单位" />
    <Field path={[...path,'priceNote']} label="价格说明" rows={2} wide />
    {['road-trip','signature'].includes(item.id) &&
      <Toggle path={[...path,'unitApproved']} label="计价单位已获业务确认（请先填写准确单位）" />}
    <details className="span-2">
      <summary>{t('Booking Terms')} · {t('审批')}</summary>
      <div className="admin-form-grid">
        <p className="span-2">{t('首页固定引用第 1 档 100% 摘要。修改条款时请更新审批记录和版本；完整档位及脚注同步用于详情、条款页和报价模板。')}</p>
        <Toggle path={[...path,'bookingApproved']} label="取消/改期条款已审批" />
        <Approval path={[...policy,'status']} value={item.bookingPolicy?.status} />
        <Field path={[...policy,'version']} label="版本" />
        {item.bookingPolicy?.refundSteps?.map((step,i) =>
          <div key={i} className="span-2 admin-form-grid">
            <Field path={[...policy,'refundSteps',i,'when']} label="适用时间 / 阶段" />
            <Field path={[...policy,'refundSteps',i,'refund']} label="退款比例 / 状态" />
          </div>)}
        <Field path={[...policy,'dateChange']} label="改期说明" wide />
        <Field path={[...policy,'footnotes']} label="政策脚注（每行一项）" list rows={3} wide />
        <Field path={[...policy,'termsHref']} label="链接" wide />
        <Field path={[...policy,'confirmedBy']} label="审核人" />
        <Field path={[...policy,'confirmedOn']} label="审核日期" />
        <Field path={[...policy,'sourceDocument']} label="核验来源" />
        <Field path={[...policy,'sourceSha256']} label="SHA-256" />
      </div>
    </details>
    <button type="button" className="editor-link span-2" onClick={() => onQuote(item.id)}>
      {t('下载报价模板（使用已保存的政策）')}
    </button>
  </div>
}

function Reviews({ reviews }) {
  const { onChange } = useContext(EditContext)
  const [expanded, setExpanded] = useState(null)
  function addReview() {
    const review = {
      id: crypto.randomUUID(), order: reviews.length + 1, quote: '', guestDisplayName: '', tripContext: '',
      image: '', imageAlt: '', imageFocalPoint: '50% 50%', imageConsentRecord: '', reviewConsentRecord: '',
      reviewSource: '', layoutOnly: false, aiGenerated: false, status: 'draft', published: false,
    }
    onChange(['reviews'], [...reviews, review])
    setExpanded(review.id)
  }
  return <>
    <p>{t('评价与照片需核验并授权后发布。测试站的示例不写入后台。')}</p>
    {reviews.map((item,index) => {
      const path = ['reviews',index]
      return <details key={item.id} open={expanded === item.id} onToggle={e => {
        if (e.currentTarget.open) setExpanded(item.id)
        else setExpanded(id => id === item.id ? null : id)
      }}>
        <summary>{item.guestDisplayName || t('新增 Review')} · {t(item.published ? '已发布' : '草稿')}</summary>
        <div className="admin-form-grid">
          <Field path={[...path,'guestDisplayName']} label="旅客姓名" />
          <Field path={[...path,'tripContext']} label="国家或行程" />
          <Field path={[...path,'quote']} label="评价原文" rows={5} wide />
          <Picture path={path} item={item} />
          <Field path={[...path,'reviewSource']} label="核验来源" wide />
          <Field path={[...path,'imageConsentRecord']} label="图片授权记录" />
          <Field path={[...path,'reviewConsentRecord']} label="评价授权记录" />
          <label>{t('排序')}<input type="number" min="1" value={item.order ?? index+1}
            onChange={e => onChange([...path,'order'], Number(e.target.value))} /></label>
          <Approval path={[...path,'status']} value={item.status} />
          <Toggle path={[...path,'published']} label="发布" />
          <button className="editor-link" type="button" onClick={() => {
            if (window.confirm(t('确定删除这条评价？'))) onChange(['reviews'], reviews.filter((_,i) => i !== index))
          }}>{t('删除')}</button>
        </div>
      </details>
    })}
    <button type="button" className="editor-link" onClick={addReview}>＋ {t('添加真实评价草稿')}</button>
  </>
}

function SectionContent({ section, home, onSection, onTab, onChange }) {
  if (section === 'hero') return <Hero hero={home.hero} />
  if (section === 'footer' || section === 'legalIdentity') return <>
    {section === 'legalIdentity' && <p>{t('附件登记地址为待核验草稿。填写审核人与生效日期并审核通过后，才对正式页面发布。')}</p>}
    <Fields path={[section]} value={home[section]} change={onChange} />
  </>
  if (section === 'seo') return <div className="admin-form-grid">
    <Field path={['seo','title']} label="SEO 标题" maxLength={80} wide />
    <Field path={['seo','description']} label="SEO 描述" rows={3} maxLength={180} wide />
  </div>
  if (section === 'formConfig') return <div className="admin-form-grid">
    <Field path={['formConfig','submitLabel']} label="按钮文案" wide />
    <Field path={['formConfig','successTitle']} label="提交成功标题" wide />
    <Field path={['formConfig','successBody']} label="提交成功提示" rows={3} wide />
    <Field path={['formConfig','errorMessage']} label="提交失败提示" rows={3} wide />
    <Field path={['formConfig','consentVersion']} label="授权版本" />
  </div>
  if (section === 'pricing') return <>
    {home.services.map((item,index) => <details key={item.id}>
      <summary>{item.title}<small>{item.price}</small></summary>
      <Pricing item={item} index={index} />
    </details>)}
    <details><summary>{t('Booking policy version（运营和法律批准后填写）')}</summary>
      <div className="admin-form-grid"><Field path={['bookingPolicyVersion']} label="版本" wide /></div>
    </details>
  </>

  const journeys = section === 'journeys'
  const cards = journeys || section === 'services'
  // Match the visible order, retaining the API's fixed indices when editing.
  const cardRows = cards ? home[section].map((item,index) => ({item,index})) : []
  if (journeys) cardRows.sort((a,b) => Number(b.item.slug.includes('western-sichuan')) - Number(a.item.slug.includes('western-sichuan')))
  const items = { why: home.whyItems, process: home.process.steps, faq: home.faqs }[section]
  const copy = (
    <div className="admin-form-grid">
      <Field path={['copy',section,'eyebrow']} label="小标题" />
      <Field path={['copy',section,'title']} label="标题" rows={2} />
      <Field path={['copy',section,'intro']} label="简介" rows={2} wide />
      {['services','inquiry'].includes(section) && <Field path={['copy',section,'reassurance']} label="补充说明" wide />}
      {section === 'services' && <Field path={['copy',section,'disclaimer']} label="价格说明" rows={2} wide />}
    </div>
  )
  return <>
    {section === 'inquiry' ? copy : <details>
      <summary>{t('页面文案')} <small>{home.copy[section]?.title}</small></summary>
      {copy}
    </details>}
    {cards && <>
      <div className="editor-links">
        <button type="button" className="editor-link" onClick={() => onTab(journeys ? 'journeys' : 'services-page')}>
          {t(journeys ? '编辑旅程详情' : '编辑服务详情')} <ArrowUpRight size={16} aria-hidden="true" />
        </button>
        {!journeys && <button type="button" className="editor-link" onClick={() => onSection('pricing')}>
          {t('编辑共用价格与政策')} <ArrowUpRight size={16} aria-hidden="true" />
        </button>}
      </div>
      {cardRows.map(({item,index}) => <details key={item.id || item.slug}>
          <summary>
            {item.image && <img src={homeGalleryPhoto(item).image} alt="" />}
            {item.title}
          </summary>
          {journeys ? <JourneyCard item={item} index={index} /> : <ServiceCard item={item} index={index} />}
        </details>)}
    </>}
    {items?.map((item,index) => {
      const step = section === 'process'
      const faq = section === 'faq'
      const path = step ? ['process','steps',index] : [faq ? 'faqs' : 'whyItems', index]
      return <details key={index}>
        <summary><span>{String(index + 1).padStart(2, '0')}</span>{step ? item.title : item[0]}</summary>
        <div className="admin-form-grid">
          <Field path={[...path,step ? 'title' : 0]} label={faq ? '问题' : '标题'} wide />
          <Field path={[...path,step ? 'body' : 1]} label={faq ? '回答' : '正文'} rows={3} wide />
          {step && <Field path={[...path,'reassurance']} label="补充说明" wide />}
        </div>
      </details>
    })}
    {section === 'reviews' && <Reviews reviews={home.reviews} />}
    {section === 'inquiry' && <button type="button" className="editor-link" onClick={() => onSection('formConfig')}>
      {t('咨询表单文案')} <ArrowUpRight size={16} aria-hidden="true" />
    </button>}
  </>
}

export default function HomepageEditor(props) {
  const { home, section, onSave, onReload, busy, error, dirty, saved } = props
  const pane = useRef(null)
  function onSection(next) {
    if (pane.current.getBoundingClientRect().top < 0) pane.current.scrollIntoView({ block:'start' })
    props.onSection(next)
  }
  const [, title] = [...sections, ...settings].find(([key]) => key === section)
  return <section className="admin-homepage-editor home-editor">
    <nav className="editor-nav" aria-label={t('首页表单配置')}>
      {groups.map(([name,items]) => <div key={name}>
        <h3>{t(name)}</h3>
        {items.map(([key,label,Icon]) =>
          <button type="button" key={key} aria-current={key === section ? 'true' : undefined} onClick={() => onSection(key)}>
            <Icon size={17} aria-hidden="true" />{t(label)}
          </button>)}
      </div>)}
    </nav>
    <select className="editor-select" aria-label={t('首页表单配置')} value={section} onChange={e => onSection(e.target.value)}>
      {groups.map(([name,items]) => <optgroup key={name} label={t(name)}>
        {items.map(([key,label]) => <option key={key} value={key}>{t(label)}</option>)}
      </optgroup>)}
    </select>
    <div className="editor-pane" ref={pane}>
      <div className="editor-bar">
        <h2>{t(title)}</h2>
        <span role="status">{dirty ? t('有未保存修改') : saved && <><Check size={16} />{t('配置已保存')}</>}</span>
        <button type="button" aria-label={t('重新加载')} title={t('重新加载')} disabled={busy} onClick={onReload}><RefreshCw size={16} /></button>
        <button type="button" disabled={!home || busy || !dirty} onClick={onSave}>
          <Save size={16} aria-hidden="true" />{t(busy ? '保存中…' : '保存')}
        </button>
        {error && <p role="alert" className="admin-error">{t(error)}</p>}
      </div>
      {home && <fieldset disabled={busy} className="editor-fields" key={section}>
        <EditContext.Provider value={props}><SectionContent {...props} onSection={onSection} /></EditContext.Provider>
      </fieldset>}
    </div>
  </section>
}
