import sampleCopy from '../data/homeReviewCopy.json'
import { t } from '../i18n/runtime.js'
const examples = [
  { image: '/images/lumichan-v4/review-road-trip-ai.webp', quote: 'We wanted time to stop when the mountains surprised us. The sample itinerary gives that freedom a shape.', context: 'Illustrative road trip scenario · No customer attribution' },
  { image: '/images/lumichan-v4/review-culture-ai.webp', quote: 'A slower day with local context made the place feel easier to understand.', context: 'Illustrative culture journey scenario · No customer attribution' },
  { image: '/images/lumichan-v4/review-family-ai.webp', quote: 'The planning notes helped us know what to expect before we arrived.', context: 'Illustrative family journey scenario · No customer attribution' },
]
export default function ReviewPreview() {
  return <><p className="home-sample-intro">{t("Illustrative examples: AI-generated images and fictional sample comments. These are not customer reviews.")}</p><div className="review-grid">{examples.map((original,index) => { const item = { ...original, ...sampleCopy[index] }; return <article className="review-preview" key={index}>
    <div className="review-preview__image"><img src={item.image} alt={t("AI illustrative travel scene, not a customer photograph")} width="1600" height="1000" loading="lazy" /><span>{t("AI ILLUSTRATION")}</span></div>
    <div className="review-card__body"><strong className="home-sample-label">{t("SAMPLE / FICTIONAL COPY · NOT A CUSTOMER REVIEW")}</strong><p>“{t(item.quote)}”</p><small>{t(item.context)}</small></div>
  </article>})}</div></>
}
