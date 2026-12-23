import {galleryMedia} from '../lib/galleryPhotos.js'
import {useEffect,useState} from 'react'
import {apiErrorMessage} from '../i18n/errors.js'
import {t} from '../i18n/runtime.js'
export default function JourneysPageEditor({onDirtyChange}){
  const [page,setPage]=useState(null)
  const [revision,setRevision]=useState(null)
  const [csrf,setCsrf]=useState('')
  const [status,setStatus]=useState('')
  const [saving,setSaving]=useState(false)
  useEffect(()=>{const controller=new AbortController();fetch('/api/admin-journeys.php',{credentials:'include',signal:controller.signal}).then(async res=>{const data=await res.json();if(!res.ok||!data.ok)throw new Error(apiErrorMessage(data.error,res.status));setPage(data.page);setRevision(data.revision);setCsrf(data.csrf)}).catch(error=>{if(error.name!=='AbortError')setStatus(error.message)});return()=>controller.abort()},[])
  function change(path,value) {setPage(previous=>{const copy=structuredClone(previous);let target=copy;for(const key of path.slice(0,-1))target=target[key];target[path.at(-1)]=value;if(path.at(-1)==='src' && previous && value!==path.slice(0,-1).reduce((node,key)=>node[key],previous).src){target.rightsStatus=target.illustrative?'illustrative':'pending';target.source='' }return copy});onDirtyChange(true);setStatus('有未保存修改')}
  async function save() {
    setSaving(true);setStatus('保存中…')
    try {const res=await fetch('/api/admin-journeys.php',{method:'PUT',credentials:'include',headers:{'Content-Type':'application/json','X-CSRF-Token':csrf},body:JSON.stringify({page,revision})});const data=await res.json();if(!res.ok||!data.ok)throw new Error(apiErrorMessage(data.error,res.status));setPage(data.page);setRevision(data.revision);onDirtyChange(false);setStatus('Journeys saved')}catch(error){setStatus(error.message)}finally{setSaving(false)}
  }
  return <section className="admin-homepage-editor journeys-editor">
    <h2>{t('旅程内容管理')}</h2>
    <p role="status">{t(status)}</p>
    {page && <>
      <JourneyGroup title={t('旅程总览页')} value={page.landing} path={['landing']} change={change}/>
      {page.journeys.map((journey,index) =>
        <JourneyGroup key={journey.slug} title={journey.title+' · '+t(journey.status==='draft'?'草稿':'已发布')}
          value={journey} path={['journeys',index]} change={change}/>)}
      <button className="btn btn-gold" disabled={saving} onClick={save}>{t('保存旅程内容')}</button>
    </>}
  </section>
}

function JourneyGroup({title, ...props}) {
  const [opened, setOpened] = useState(false)
  return <details className="journeys-editor-group" onToggle={e => setOpened(e.currentTarget.open)}>
    <summary>{title}</summary>
    {opened && <JourneyFields {...props}/>}
  </details>
}

function editableField(value, path, key) {
  if (key === 'topic') return false
  if (path.length === 1 && path[0] === 'landing') return !['moods','finalImage'].includes(key)
  if (path.length === 2 && path[0] === 'journeys') {
    if (key === 'story' && value.slug === 'cultural-gateway') return false
    if (['slug','inquiryJourneyId'].includes(key)) return false
  }
  if (path.at(-1) === 'cta') return !['secondaryLabel','image'].includes(key)
  if (path.at(-1) === 'intro' && key === 'eyebrow') return false
  return true
}

const labels={detailHero:'首屏图片',navLabel:'导航标题',travelInformation:'出行须知',featuredBody:'精选旅程简介',goodToKnowTitle:'出行须知标题',title:'标题',eyebrow:'小标题',body:'正文',hero:'首屏图片',featured:'精选旅程',moods:'旅程氛围',finalTitle:'结尾标题',finalBody:'结尾正文',finalImage:'结尾图片',ctaLabel:'按钮文字',slug:'固定旅程标识',inquiryJourneyId:'固定咨询标识',subtitle:'副标题',seoTitle:'搜索标题',seoDescription:'搜索描述',status:'发布状态',intro:'旅程介绍',experience:'旅程体验',gallery:'图片画廊',story:'旅程故事',goodToKnow:'出行须知',cta:'咨询行动区',paragraphs:'段落',regionCues:'地区提示',items:'内容项目',image:'图片',slides:'轮播图片',order:'排序',icon:'图标',primaryLabel:'主按钮',secondaryLabel:'次按钮',note:'备注',assetId:'素材编号',src:'图片地址',mobileSrc:'手机图片地址',alt:'图片替代文字',caption:'图片说明',focalPoint:'桌面裁切焦点',mobileFocalPoint:'手机裁切焦点',illustrative:'AI 示意图',rightsStatus:'权利核验状态',source:'来源及授权记录',realLocation:'真实拍摄地点',portraitPermission:'肖像许可',usage:'授权使用范围',replacementStatus:'替换状态'}
export function JourneyFields({value,path,change}){
  const media=value && !Array.isArray(value) && typeof value.src==='string'
  return <div className="admin-form-grid">{media&&<MediaUpload media={value} path={path} change={change}/ >}{Object.entries(value).filter(([key]) => editableField(value,path,key)).map(([key,item])=>{
    const next=[...path,key],label=t(value.detailHero && key === 'hero' ? '卡片图片' : labels[key]||key)
    if(Array.isArray(item))return <details className="span-2 journeys-editor-group" key={key}><summary>{label} ({item.length})</summary>{item.map((entry,index)=><details className="journeys-editor-item" key={index}><summary>{index+1}. {typeof entry==='string'?(entry.length>100?entry.slice(0,100)+'…':entry):entry.title||entry.alt||entry.slug||label}</summary>{typeof entry==='string'?<textarea aria-label={label} value={entry} onChange={e=>change([...next,index],e.target.value)}/>:<JourneyFields value={entry} path={[...next,index]} change={change}/>}<button className="btn btn-outline" disabled={index===0} onClick={()=>move(index,-1)}>{t('上移')}</button><button className="btn btn-outline" disabled={index===item.length-1} onClick={()=>move(index,1)}>{t('下移')}</button></details>)}</details>
    function move(index,delta){const copy=[...item];[copy[index],copy[index+delta]]=[copy[index+delta],copy[index]];change(next,copy.map((v,i)=>v&&typeof v==='object'&&'order'in v?{...v,order:i+1}:v))}
    if(item&&typeof item==='object')return <details className="span-2 journeys-editor-group" key={key}><summary>{label}</summary><JourneyFields value={item} path={next} change={change}/></details>
    if(key==='slug' && path[0]==='landing')return <label key={key}>{label}<select value={item} onChange={e=>change(next,e.target.value)}>{['cultural-gateway','western-sichuan-private-road-trip','deep-cultural-journey'].map(slug=><option key={slug} value={slug}>{slug}</option>)}</select></label>
    if(key==='status')return <label key={key}>{label}<select value={item} onChange={e=>change(next,e.target.value)}><option value="draft">{t('草稿')}</option><option value="published">{t('发布')}</option></select></label>
    return <label key={key}>{label}{typeof item==='boolean'?<input type="checkbox" checked={item} onChange={e=>change(next,e.target.checked)}/>:typeof item==='number'?<input type="number" value={item} onChange={e=>change(next,Number(e.target.value))}/>:<textarea readOnly={['slug','inquiryJourneyId'].includes(key)} value={item||''} onChange={e=>change(next,e.target.value)}/>}</label>
  })}</div>
}
function MediaUpload({media,path,change}){
  const [message,setMessage]=useState('')
  const preview=path.at(-1)==='detailHero'?media:galleryMedia(media)
  return <div className="span-2"><p>{t('真实照片发布须核验权利、来源、用途及肖像许可；草稿允许待核验。AI 示意图的权利状态必须为 illustrative。保存仅更新内容，不部署网站。')}</p><img loading="lazy" src={preview.src} alt={preview.alt} style={{maxWidth:280,maxHeight:180,objectFit:'cover'}}/><label>{t('上传替换图片')}<input type="file" accept="image/jpeg,image/png,image/webp" onChange={async e=>{try{const file=e.target.files?.[0];if(!file)return;const body=new FormData();body.append('image',file);const res=await fetch('/api/admin-upload.php',{method:'POST',credentials:'include',body});const data=await res.json();if(!res.ok||!data.ok)throw Error(data.error||'Upload failed');change(path,{...media,src:data.path,mobileSrc:'',illustrative:false,rightsStatus:'pending',source:'',usage:'',portraitPermission:'pending'});setMessage('图片已上传，请核验授权后发布')}catch(err){setMessage(err.message)}}}/></label><p role="status">{t(message)}</p></div>}
