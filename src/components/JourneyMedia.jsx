import { galleryMedia } from '../lib/galleryPhotos.js'
import mobileImages from '../data/mobileImages.json'
import { t } from '../i18n/runtime.js'
export default function JourneyMedia({ media: original, hero = false, className = '', caption = true, detailArtwork = false, sizes = hero ? '100vw' : '(min-width: 768px) min(65vw, 900px), 100vw' }) {
  const media = detailArtwork ? original : galleryMedia(original)
  if (!media?.src) return null
  const mobileBreakpoint = media.srcSet && media.mobileSrc !== original.mobileSrc ? 767 : 600
  return <figure className={'jv-media ' + className} style={{'--jv-focus':media.focalPoint || '50% 50%','--jv-mobile-focus':media.mobileFocalPoint || media.focalPoint || '50% 50%'}}>
    <picture>{media.mobileSrc && <source media={`(max-width: ${mobileBreakpoint}px)`} srcSet={media.mobileSrc}/>}{mobileImages[media.src] && <source media="(max-width: 767px)" srcSet={mobileImages[media.src]} />}<img src={media.src} srcSet={media.srcSet} sizes={media.srcSet ? sizes : undefined} alt={t(media.alt ?? media.caption ?? '')} width="1600" height="1000" loading={hero ? 'eager' : 'lazy'} fetchpriority={hero ? 'high' : undefined} decoding="async" /></picture>
    {media.illustrative && !detailArtwork && <span className="jv-image-note">{t('AI illustration')}</span>}
    {caption && media.caption && <figcaption>{t(media.caption)}</figcaption>}
  </figure>
}
