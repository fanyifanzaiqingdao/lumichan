import { apiErrorMessage } from '../i18n/errors.js'
import { t } from '../i18n/runtime.js'
import { useEffect, useState } from 'react'
import seed, { serviceModules } from '../lib/servicesPage.js'

const LABELS = {inclusionNote:'补充说明',country:'Country / region',detailImage:'展开详情图片',title:'标题',description:'说明',intervalMs:'轮换间隔（毫秒，2500–15000）',enabled:'显示故事',frames:'静帧',entityName:'登记主体',registeredAddressChinese:'登记地址（中文）',registeredAddressEnglish:'登记地址（英文）',version:'版本',reviewedBy:'审核人',reviewedAt:'审核日期',effectiveDate:'生效日期',contactAddress:'页脚联系地址',email:'页脚邮箱',eyebrow:'小标题',body:'正文',note:'说明',emptyText:'暂无评价文案',order:'排序',visible:'显示模块',ctaLabel:'按钮文案',ctaUrl:'按钮链接',subtitle:'简介',points:'可见卖点（每行一项）',included:'包含内容（每行一项）',bestFor:'适合人群',image:'图片',src:'图片路径',alt:'图片描述 alt',focalPoint:'裁切焦点（横向% 纵向%）',aiGenerated:'AI 示意素材',authorized:'已有正式展示授权',licenseRecord:'素材来源／授权记录',published:'显示图片',items:'内容项',stripTitle:'说明条标题',stripBody:'说明条正文',primaryLabel:'主按钮文案',primaryUrl:'主按钮链接',secondaryLabel:'次按钮文案',secondaryUrl:'次按钮链接',text:'评价原文',source:'核验来源',permission:'评价授权记录',displayName:'展示名（可留空）',verified:'来源已核验',status:'发布状态'}
const emptyImage = () => ({src:'',alt:'',focalPoint:'50% 50%',aiGenerated:false,licenseRecord:'',authorized:false,published:true})
function editableField(value, key) {
  if (['id','anchor','schemaVersion','aiSample','experienceBody','experienceTitle'].includes(key)) return false
  if (value.anchor && (key === 'ctaUrl' || (key === 'points' && /\s+Highlights:?\s+/.test(value.bestFor)))) return false
  if (value.id === 'reviews' && key === 'note') return false
  return !(['services','vehicles','reviews','final'].includes(value.id) && ['ctaLabel','ctaUrl'].includes(key))
}

export function Fields({ value, path, change }) {
  return <div className="admin-form-grid">{t(Object.entries(value).filter(([key]) => editableField(value,key)).map(([key, item]) => {
    const name = LABELS[key] || key
    const nextPath = [...path, key]
    if (key === 'bestFor' && / Highlights:? /.test(item)) {
      const [audience, highlights] = item.split(/ Highlights:? /, 2)
      return <div className="span-2 admin-form-grid" key={key}>
        <label>{t(name)}<textarea rows={3} value={audience} onChange={e => change(nextPath, e.target.value+' Highlights '+highlights)} /></label>
        <label>{t('Highlights')}<textarea rows={3} value={highlights} onChange={e => change(nextPath, audience+' Highlights '+e.target.value)} /></label>
      </div>
    }
    if (Array.isArray(item)) {
      if (item.every((entry) => typeof entry === 'string')) return <label className="span-2" key={key}>{t(name)}<textarea aria-label={t(name)} rows={Math.max(3,item.length)} value={item.join('\n')} onChange={(e) => change(nextPath,e.target.value.split('\n'))} /></label>
      return <div className="span-2" key={key}>{t(item.map((entry,index) => <fieldset key={index}><legend>{t(name)} {t(index+1)}</legend><Fields value={entry} path={[...nextPath,index]} change={change} /></fieldset>))}</div>
    }
    if (item && typeof item === 'object') return <fieldset className="span-2" key={key}><legend>{t(name)}</legend><Fields value={item} path={nextPath} change={change} />{t(['image','detailImage'].includes(key) && <ImageUpload path={nextPath} change={change} />)}</fieldset>
    if (typeof item === 'boolean') return <label key={key}><span><input type="checkbox" checked={item} onChange={(e) => change(nextPath,e.target.checked)} /> {t(name)}</span></label>
    if (key === 'status') return <label key={key}>{t(name)}<select aria-label={t(name)} value={item} onChange={(e) => change(nextPath,e.target.value)}><option value="draft">{t("草稿")}</option><option value={value.registeredAddressChinese !== undefined ? "approved" : "published"}>{t(value.registeredAddressChinese !== undefined ? "审核通过" : "发布（需核验及授权）")}</option></select></label>
    if (typeof item === 'number') return <label key={key}>{t(name)}<input aria-label={t(name)} type="number" min={key === "intervalMs" ? 2500 : 0} max={key === "intervalMs" ? 15000 : 100} value={item} onChange={(e) => change(nextPath,Number(e.target.value))} /></label>
    return <label className={['body','note','text','bestFor','subtitle','permission','licenseRecord'].includes(key) ? 'span-2' : ''} key={key}>{t(name)}{t(['body','note','text','bestFor','subtitle','permission','licenseRecord','title'].includes(key) ? <textarea aria-label={t(name)} rows={key === 'text' ? 4 : 2} value={item || ''} onChange={(e) => change(nextPath,e.target.value)} /> : <input aria-label={t(name)} value={item || ''} onChange={(e) => change(nextPath,e.target.value)} />)}</label>
  }))}</div>
}
function ImageUpload({path, change}) {
  const [message,setMessage] = useState('')
  return <label>{t("上传替换图片（JPEG / PNG / WebP，5MB 内）")}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={async (event) => {
    const file=event.target.files?.[0]; if(!file)return
    setMessage('上传中…')
    try {const body=new FormData();body.append('image',file);const res=await fetch('/api/admin-upload.php',{method:'POST',credentials:'include',body});const data=await res.json();if(!res.ok||!data.ok)throw new Error(apiErrorMessage(data.error,res.status));change([...path,'src'],data.path);change([...path,'authorized'],false);change([...path,'licenseRecord'],'');setMessage('已上传。请填写 alt、来源与授权状态后保存。')} catch(error){setMessage(error.message)}
  }} /><span role="status">{t(message)}</span></label>
}
export default function ServicesPageEditor({onSharedSettings, onDirtyChange}) {
  const [group,setGroup]=useState('modules')
  const [page,setPage]=useState(null)
  const [csrf,setCsrf]=useState('')
  const [status,setStatus]=useState('')
  const [saving,setSaving]=useState(false)
  useEffect(()=>{const controller=new AbortController();fetch('/api/admin-services-page.php',{credentials:'include',signal:controller.signal}).then(async res=>{const data=await res.json();if(!res.ok||!data.ok)throw new Error(apiErrorMessage(data.error,res.status));setPage(data.page || structuredClone(seed));setCsrf(data.csrf)}).catch(error=>{if(error.name!=='AbortError')setStatus(error.message)});return()=>controller.abort()},[])
  function change(path,value) {setPage(previous=>{const copy=structuredClone(previous);let target=copy;for(const key of path.slice(0,-1))target=target[key];target[path.at(-1)]=value;if(path.at(-1)==='src' && previous && value!==path.slice(0,-1).reduce((node,key)=>node[key],previous).src){target.authorized=false;target.licenseRecord=''}return copy});onDirtyChange(true);setStatus('有未保存修改')}
  function moveImage(index, delta) {
    const gallery=[...page.gallery];const target=index+delta;if(target<0||target>=gallery.length)return;[gallery[index],gallery[target]]=[gallery[target],gallery[index]];change(['gallery'],gallery)
  }
  async function save() {
    setSaving(true);setStatus('保存中…')
    try {const res=await fetch('/api/admin-services-page.php',{method:'PUT',credentials:'include',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:JSON.stringify({page})});const data=await res.json();if(!res.ok||!data.ok)throw new Error(apiErrorMessage(data.error,res.status));setPage(data.page);onDirtyChange(false);setStatus('服务页配置已保存，刷新前台即可查看')}catch(error){setStatus(error.message)}finally{setSaving(false)}
  }
  const groups = [['modules','页面模块'],['services','服务项目'],['gallery','车辆画廊'],['reviews','真实旅客评价']]
  const modules = page ? serviceModules([...page.modules].sort((a,b) => a.order-b.order), true) : []
  return <section className="admin-homepage-editor admin-services-editor">
    <div className="admin-toolbar">
      <h2>{t("Services 页面")}</h2>
      <button className="btn btn-outline" onClick={onSharedSettings}>{t("编辑共用价格与政策")}</button>
    </div>
    <p role="status" className="admin-muted">{t(status)}</p>
    {page && <>
      <div className="admin-subnav">
        {groups.map(([key,label]) => <button type="button" key={key} aria-pressed={group===key}
          onClick={() => setGroup(key)}>{t(label)}</button>)}
        <button className="btn btn-gold" disabled={saving} onClick={save}>{t(saving?'保存中…':'保存服务页配置')}</button>
      </div>
      {group === 'modules' && modules.map((module, index) =>
        <details className="admin-service-module" key={module.id}>
          <summary>{index+1}. {module.title.replaceAll('\n',' ')}{!module.visible && t('（隐藏）')}</summary>
          <Fields value={module} path={['modules',page.modules.indexOf(module)]} change={change}/>
        </details>)}
      {group === 'services' && t(page.services.map((service,index)=><details className="admin-service-module" key={service.id}><summary>{t(service.title)}</summary><Fields value={service} path={['services',index]} change={change}/></details>))}
      {group === 'gallery' && <>
      {t(page.gallery.map((image,index)=><details className="admin-service-module" key={index}><summary>{t("图片 ")}{t(index+1)}：{t(image.alt || '待填写')}</summary><Fields value={image} path={['gallery',index]} change={change}/><ImageUpload path={['gallery',index]} change={change}/><button className="btn btn-outline" disabled={index === 0} onClick={()=>moveImage(index,-1)}>{t("上移")}</button><button className="btn btn-outline" disabled={index === page.gallery.length-1} onClick={()=>moveImage(index,1)}>{t("下移")}</button><button className="btn btn-outline" onClick={()=>change(['gallery'],page.gallery.filter((_,i)=>i!==index))}>{t("移除此图片")}</button></details>))}
      <button className="btn btn-outline" onClick={()=>change(['gallery'],[...page.gallery,emptyImage()])}>{t("添加画廊图片")}</button>
      </>}
      {group === 'reviews' && <>
      <p>{t('评价与照片需核验并授权后发布。测试站的示例不写入后台。')}</p>{t(page.reviews.map((review,index)=><details className="admin-service-module" key={index}><summary>{t("评价 ")}{t(index+1)}（{t(review.status)}）</summary><Fields value={review} path={['reviews',index]} change={change}/><button className="btn btn-outline" onClick={()=>change(['reviews'],page.reviews.filter((_,i)=>i!==index))}>{t("移除此评价")}</button></details>))}
      <button className="btn btn-outline" onClick={()=>change(['reviews'],[...page.reviews,{text:'',source:'',permission:'',displayName:'',status:'draft',verified:false,aiSample:false,image:emptyImage()}])}>{t("添加真实评价草稿")}</button>
      </>}
    </>}
  </section>
}
