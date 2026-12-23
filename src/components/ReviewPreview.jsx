import { homeReviews } from '../data/guestReviews.js'
import { t } from '../i18n/runtime.js'
import HomeReviewCard from './HomeReviewCard.jsx'

export default function ReviewPreview() {
  return <div className="review-grid">{homeReviews.map(({ displayName, country, text, image }) => (
    <HomeReviewCard key={displayName} preview lang="en" image={image} text={text}
      byline={displayName + ' / ' + t('From ' + country)} />
  ))}</div>
}
