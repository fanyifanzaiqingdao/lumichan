import { useId, useLayoutEffect, useRef, useState } from 'react'
import { ArrowUpRight, X } from 'lucide-react'
import { t } from '../i18n/runtime.js'
import SoftImage from './SoftImage.jsx'

export default function HomeReviewCard({ image, text, byline, lang, preview = false }) {
  const excerpt = useRef(null)
  const dialog = useRef(null)
  const titleId = useId()
  const [clipped, setClipped] = useState(false)
  const [reading, setReading] = useState(false)

  useLayoutEffect(() => {
    if (reading) dialog.current.showModal()
  }, [reading])

  useLayoutEffect(() => {
    const element = excerpt.current
    const measure = () => setClipped(element.scrollHeight > element.clientHeight + 1)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(element)
    // A font swap can change the number of lines without changing the clamped box.
    document.fonts.addEventListener('loadingdone', measure)
    return () => {
      observer.disconnect()
      document.fonts.removeEventListener('loadingdone', measure)
    }
  }, [text])

  return <article className={preview ? 'review-card review-preview' : 'review-card'}>
    <SoftImage src={image.src} alt={image.alt} style={{ objectPosition: image.focalPoint }} />
    <div className="review-card__body">
      <p ref={excerpt} className="review-excerpt" lang={lang}>“{text.replace(/(\r?\n){2,}/g, '\n')}”</p>
      <div className="review-card__footer">
        <small>{byline}</small>
        {clipped && <button type="button" className="review-expand" aria-haspopup="dialog" onClick={() => setReading(true)}>
          {t('Read full review')}<ArrowUpRight size={16} aria-hidden="true" />
        </button>}
      </div>
    </div>
    {reading && <dialog ref={dialog} className="review-dialog" aria-labelledby={titleId} onClose={() => setReading(false)}
      onClick={event => { if (event.target === event.currentTarget) dialog.current.close() }}>
      <div className="review-dialog__content">
        <header>
          <h3 id={titleId}>{byline}</h3>
          <button type="button" aria-label={t('Close')} onClick={() => dialog.current.close()}><X size={20} /></button>
        </header>
        <p lang={lang}>“{text}”</p>
      </div>
    </dialog>}
  </article>
}
