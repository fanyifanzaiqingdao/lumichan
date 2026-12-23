import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import journeys from '../public/api/data/journeys.json' with { type: 'json' }
import photos from '../src/data/gallery02.json' with { type: 'json' }
import { LOCALES } from '../src/i18n/locales.js'
import { galleryMedia } from '../src/lib/galleryPhotos.js'

test('journey experiences, galleries and stories use the handoff photo numbers', () => {
  const expected = {
    'cultural-gateway': [25, 26, 27, 28, 25, 26, 29, 30, 27],
    'western-sichuan-private-road-trip': [31, 32, 33, 34, 35, 36, 32, 37, 34, 33, 38, 31, 33],
  }
  for (const journey of journeys.journeys) {
    if (journey.slug === 'deep-cultural-journey') continue
    const media = [...journey.experience.items.map(item => item.image), ...journey.gallery.items]
    if (journey.slug !== 'cultural-gateway') media.push(journey.story.image)
    const images = media.map(galleryMedia)
    assert.deepEqual(images.map(image => Number(image.src.split('/').pop().split('-')[0])), expected[journey.slug])
    for (const image of images) {
      assert.equal(image.illustrative, false)
      assert.doesNotMatch(image.caption, /AI illustration/i)
    }
  }
})

test('Heritage retains card 24 and has independent artwork for its four topics', () => {
  const journey = journeys.journeys.find(j => j.slug === 'deep-cultural-journey')
  assert.match(galleryMedia(journey.hero).src, /^\/images\/gallery01\/24-/)
  assert.match(journey.detailHero.src, /ancient-shu-bronze/)
  const { items } = journey.experience
  assert.deepEqual(items.map(i => i.topic), ['daoist-culture','heritage-crafts','chinese-medicine','family-roots'])
  assert.deepEqual(items.map(i => i.slides.length), [2,2,1,1])
  assert.match(items[0].slides[1].src, /^\/images\/gallery02\/45-/)
  for (const image of items.flatMap(item => item.slides)) {
    for (const src of [image.src, image.mobileSrc]) {
      const file = readFileSync(new URL('../public' + src, import.meta.url))
      assert.equal(file.toString('ascii', 8, 12), 'WEBP', src)
    }
  }
})

test('new journey photos have responsive assets and translated captions', () => {
  const dictionaries = LOCALES.filter(locale => locale.code !== 'en').map(({ code }) =>
    JSON.parse(readFileSync(new URL('../src/i18n/' + code + '.json', import.meta.url), 'utf8')))
  for (const photo of Object.values(photos)) {
    for (const src of [photo.src, photo.mobileSrc, ...(photo.mediumSrc ? [photo.mediumSrc] : [])]) {
      const file = readFileSync(new URL('../public' + src, import.meta.url))
      assert.equal(file.toString('ascii', 8, 12), 'WEBP', src)
    }
    for (const dictionary of dictionaries) assert.ok(dictionary[photo.alt]?.trim(), photo.alt)
  }
})

test('the legacy story placeholder resolves to IMG-033 without replacing CMS uploads', () => {
  const src = '/images/journeys-v7/road-grassland-illustrative-panel.webp'
  assert.match(galleryMedia({ src }).src, /^\/images\/gallery02\/33-/)
  const upload = { src: '/uploads/village.jpg', alt: 'Village' }
  assert.equal(galleryMedia(upload), upload)
  assert.equal(galleryMedia({ src, mobileSrc: upload.src }).mobileSrc, upload.src)
})
