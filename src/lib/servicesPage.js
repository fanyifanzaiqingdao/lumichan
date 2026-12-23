import { applySampleCopy } from './sampleCopy.js'
import seed from '../../public/api/data/services-page.json'

export const servicesPreview = import.meta.env.DEV || import.meta.env.MODE === 'staging'
export const serviceAliases = { 'journey-planning': 'planning', 'planning-support': 'planning', 'private-road-trip': 'road-trip', 'signature-private-journey': 'signature', 'educational-cultural-journeys': 'education' }
export const canonicalServiceId = (id = '') => serviceAliases[id] || id
export const safeServiceLink = (url, fallback = '/traveler/contact') => typeof url === 'string' && /^\/traveler(?:[/?#]|$)/.test(url) && !/[\s\\]/.test(url) ? url : fallback
export function visibleServiceMedia(image) {
  return image?.published !== false && (servicesPreview || image?.authorized === true && image?.aiGenerated !== true) && (image?.src?.startsWith('/') && !image.src.startsWith('//') || image?.src?.startsWith('https://')) ? image : null
}
export function verifiedServiceReview(review) {
  return review?.status === 'published' && review.verified === true && review.aiSample !== true && !!review.source?.trim() && !!review.permission?.trim() && !!review.text?.trim() && (!review.image?.src || review.image.authorized === true && review.image.aiGenerated !== true && !!review.image.licenseRecord?.trim())
}
// Older published layouts still include the retired sections and put pricing first.
export function serviceModules(modules, includeHidden = false) {
  const visible = modules.filter(m => (includeHidden || m.visible) && m.id !== 'why' && m.id !== 'idea')
  const pricing = visible.find(m => m.id === 'pricing')
  if (!pricing || !visible.some(m => m.id === 'vehicles')) return visible
  return visible.filter(m => m !== pricing).flatMap(m => m.id === 'vehicles' ? [m, pricing] : [m])
}

export function normalizeServicesPage(saved = {}) {
  const legacyGallery = ['/images/services/road-trip.webp','/images/services/interior.webp','/images/services/driver.webp','/images/services/signature.webp','/images/services/planning.webp']
  const replaceLegacyGallery = saved.visualRevision !== '4.0' && Array.isArray(saved.gallery) && saved.gallery.length === legacyGallery.length && saved.gallery.every((image,index) => image.src === legacyGallery[index] && image.authorized !== true && image.published !== false)

  return applySampleCopy({ ...seed, ...saved, sampleCopyRevision: saved.sampleCopyRevision,
    modules: seed.modules.map((module) => ({ ...module, ...saved.modules?.find((item) => item.id === module.id) })).sort((a, b) => a.order - b.order),
    services: seed.services.map((service) => {
      const current = saved.services?.find(item => item.id === service.id)
      const merged = {...service, ...current}
      const legacy = {planning:'/images/services/planning.webp', 'road-trip':'/images/services/road-trip.webp', signature:'/images/services/signature.webp'}
      if (saved.visualRevision !== '4.0' && current?.image && current.image.src === legacy[service.id] && current.image.authorized !== true && current.image.aiGenerated === true) merged.image = {...service.image, published:current.image.published, focalPoint:current.image.focalPoint}
      return merged
    }).sort((a, b) => a.order - b.order),
    gallery: replaceLegacyGallery ? seed.gallery : Array.isArray(saved.gallery) ? saved.gallery : seed.gallery,
    visualRevision: '4.0',
    reviews: (saved.reviews || []).filter(verifiedServiceReview),
  }, 'services-page')
}
export default seed
