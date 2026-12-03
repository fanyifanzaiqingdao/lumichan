import sampleCopy from '../data/homeReviewCopy.json'
import { galleryMedia } from '../lib/galleryPhotos.js'
import { t } from '../i18n/runtime.js'
import SoftImage from './SoftImage.jsx'

const scenes = ['road-trip', 'culture', 'family']

export default function ReviewPreview() {
  return <>
    <p className="home-sample-intro">{t('Fictional examples of travel experiences.')}</p>
    <div className="review-grid">{sampleCopy.map((item, index) => {
      const photo = galleryMedia({ src: `/images/lumichan-v4/review-${scenes[index]}-ai.webp` })
      return <article className="review-preview" key={scenes[index]}>
        <div className="review-preview__image"><SoftImage src={photo.src} srcSet={photo.srcSet} sizes="(min-width: 768px) min(32vw, 420px), 100vw" mobileSrc={photo.mobileSrc} alt={photo.alt} style={{ objectPosition: photo.focalPoint }} width={1000} height={600} /></div>
        <div className="review-card__body"><strong className="home-sample-label">{t('SAMPLE / FICTIONAL COPY · NOT A CUSTOMER REVIEW')}</strong><p>“{t(item.quote)}”</p><small>{t(item.context)}</small></div>
      </article>
    })}</div>
  </>
}
