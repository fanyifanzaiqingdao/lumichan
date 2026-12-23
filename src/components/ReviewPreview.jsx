import { homeReviews } from '../data/guestReviews.js'
import { t } from '../i18n/runtime.js'
import SoftImage from './SoftImage.jsx'

export default function ReviewPreview() {
  return <div className="review-grid">{homeReviews.map(({ displayName, country, text, image }) => (
    <article className="review-preview" key={displayName}>
      <div className="review-preview__image">
        <SoftImage src={image.src} alt={image.alt} style={{ objectPosition: image.focalPoint }} />
      </div>
      <div className="review-card__body">
        <p lang="en">“{text}”</p>
        <small>{displayName} / {t(`From ${country}`)}</small>
      </div>
    </article>
  ))}</div>
}
