// The handoff uses one IMG number for every placement of the same photograph.
// Match bundled defaults so a later upload in the CMS still takes precedence.
import photos from '../data/gallery01.json'
import mobileImages from '../data/mobileImages.json'

export function galleryMedia(media) {
  const photo = photos[media?.src]
  if (!photo) return media
  const customMobile = media.mobileSrc && media.mobileSrc !== mobileImages[media.src]
  return {
    ...media,
    src: photo.src,
    srcSet: [
      `${photo.mobileSrc} ${photo.mobileWidth}w`,
      photo.mediumSrc && `${photo.mediumSrc} 1600w`,
      `${photo.src} ${photo.width}w`,
    ].filter(Boolean).join(', '),
    mobileSrc: customMobile ? media.mobileSrc : photo.mobileSrc,
    alt: media.alt === '' ? '' : photo.alt,
    caption: media.caption ? photo.alt : '',
    focalPoint: photo.focalPoint,
    mobileFocalPoint: customMobile ? media.mobileFocalPoint : photo.focalPoint,
    illustrative: false,
    aiGenerated: false,
  }
}

export function homeGalleryPhoto(item) {
  if (!photos[item.image]) return item
  const photo = galleryMedia({ src: item.image, mobileSrc: item.mobileImage })
  return {
    ...item,
    image: photo.src,
    imageSrcSet: photo.srcSet,
    mobileImage: photo.mobileSrc,
    imageAlt: photo.alt,
    imageFocalPoint: photo.focalPoint,
    media: { ...item.media, aiGenerated: false },
  }
}
