import { SITE } from '../config/site.js'

// Keep the static navigation and the rendered footer in sync.
export const JOURNEY_LINKS = [
  ['/journeys/western-sichuan-private-road-trip', 'Western Sichuan Road Trip'],
  ['/journeys/cultural-gateway', 'Chengdu City Discovery'],
  ['/journeys/deep-cultural-journey', 'China Cultural & Heritage Journeys'],
]

export const DEFAULT_SEO = {
  title: 'Lumichan Travel | Private China Tours & Tailor-Made Journeys',
  description: 'Explore China with Lumichan, a Chengdu-based team offering tailor-made private tours, Western Sichuan road trips and local cultural experiences.',
  image: '/images/gallery01/01-0760b052b.webp',
}

export const SEO_ROUTES = {
  '/admin': { title: 'Operations Admin | Lumichan', description: 'Lumichan operations workspace.' },
  '/support': { title: 'Support Center | Lumichan', description: 'Lumichan staff support workspace.' },
  '/': DEFAULT_SEO,
  '/traveler': DEFAULT_SEO,
  '/traveler/': DEFAULT_SEO,
  '/traveler/services': {
    title: 'Private China Travel Services & Trip Planning | Lumichan',
    description: 'Travel your way with personalized itinerary planning, local support, private vehicles, English-speaking guides and tailored cultural journeys.',
    image: '/images/gallery01/14-a89d3985e.webp',
  },
  '/traveler/services/educational-tours': {
    title: 'China Educational Tours & Study Trips | Lumichan',
    description: 'Design China study tours for schools and universities. Combine language learning, hands-on arts workshops and local exchanges around your curriculum.',
    keywords: 'China Educational Tours, China Study Tours',
    image: '/images/gallery01/10-e99918cc6.webp',
  },
  '/journeys': {
    title: 'Private Journeys in Chengdu & Western Sichuan | Lumichan',
    description: 'Compare three ways to explore China with Lumichan, from city walks in Chengdu and highland road trips to craft workshops and family history visits.',
    image: '/images/gallery01/06-be4d224cc.webp',
  },
  '/journeys/cultural-gateway': {
    title: 'Chengdu City Discovery | Private Chengdu Tours | Lumichan',
    description: 'Explore Chengdu with a private guide, from giant pandas and Sichuan cuisine to traditional teahouses, historic streets and local life.',
    image: '/images/gallery01/05-a7cd660f0.webp',
  },
  '/journeys/western-sichuan-private-road-trip': {
    title: 'Western Sichuan Road Trip | Private Sichuan Tours | Lumichan',
    description: 'Discover Western Sichuan with a private driver. Explore mountain valleys, Tibetan villages and the grasslands of Tagong at your own pace.',
    image: '/images/gallery01/04-5ee672182.webp',
  },
  '/journeys/deep-cultural-journey': {
    title: 'China Cultural Tours & Heritage Journeys | Lumichan',
    description: "Discover China's living traditions through Daoist culture, traditional crafts, Chinese medicine and personalized family heritage journeys.",
    image: '/images/journeys-v7/deep-v2-ancient-shu-bronze-illustrative-hero.webp',
  },
  '/traveler/about': {
    title: 'About Lumichan | Your Local China Travel Experts',
    description: "Meet Lumichan, a Chengdu-based travel team connecting travelers with China's landscapes, living traditions and local communities through private journeys.",
  },
  '/traveler/itineraries': {
    title: 'Itineraries — Private Journeys by Lumichan',
    description:
      'Browse Lumichan’s private itineraries across Western Sichuan and beyond. Travel through what you do, not what you see.',
  },
  '/traveler/contact': {
    title: 'Book a Consultation — Lumichan',
    description:
      'Contact Lumichan to plan a private, tailor-made journey in China. Email jin.lu@lumichan.com.cn.',
  },
  '/traveler/careers': {
    title: 'Careers — Join Lumichan',
    description:
      'Join Lumichan in creating meaningful travel experiences in China. Send your CV to jasonlee@lumichan.com.cn.',
  },
  '/traveler/booking-terms': {
    title: 'Booking Terms and Conditions — Lumichan',
    description: 'Booking terms and conditions for Lumichan private journeys.',
  },
  '/traveler/privacy': {
    title: 'Privacy Policy — Lumichan',
    description: 'How Lumichan collects, uses and protects your personal information.',
  },
  '/traveler/terms': {
    title: 'Terms of Use — Lumichan',
    description: 'Terms of use for the Lumichan website.',
  },
  '/guide': {
    title: 'Become a Guide — Lumichan',
    description: 'Apply to become a Lumichan local guide and share China’s living cultures with travelers.',
  },
}

export function pageSeo(path, language, translate, cms = null) {
  const base = SEO_ROUTES[path] || DEFAULT_SEO
  const title = translate(cms?.title || base.title)
  const description = translate(cms?.description || base.description)
  return {
    title, description,
    keywords: language === 'en' ? base.keywords : undefined,
    image: SITE.siteUrl + (base.image || '/lumichan-logo.png'),
  }
}

export function structuredData(url, locale, page) {
  const home = SITE.siteUrl + '/'
  const organization = { '@id': home + '#organization' }
  const website = { '@id': home + '#website' }
  return {
    '@context': 'https://schema.org',
    '@graph': [
      { '@type': 'WebSite', ...website, url: home, name: SITE.brand, alternateName: SITE.businessName, publisher: organization },
      {
        '@type': 'Organization', ...organization,
        name: SITE.businessName, alternateName: SITE.brand, url: home,
        logo: SITE.siteUrl + '/lumichan-logo.png', email: SITE.contactEmail,
      },
      {
        '@type': 'WebPage', '@id': url + '#webpage', url, isPartOf: website,
        inLanguage: locale, name: page.title, description: page.description,
        image: page.image, publisher: organization,
      },
    ],
  }
}
