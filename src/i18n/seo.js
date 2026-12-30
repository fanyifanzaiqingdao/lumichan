import { SITE } from '../config/site.js'

export const DEFAULT_SEO = {
  title: 'Private China Tours & Tailor-Made Travel | Lumichan',
  description: 'Plan a private China tour with Lumichan Travel. Our Chengdu team designs tailor-made China travel around local food, living traditions and the Sichuan highlands.',
  keywords: 'China Private Tours, Tailor-Made China Travel',
  image: '/images/gallery01/01-0760b052b.webp',
}

export const SEO_ROUTES = {
  '/admin': { title: 'Operations Admin | Lumichan', description: 'Lumichan operations workspace.' },
  '/support': { title: 'Support Center | Lumichan', description: 'Lumichan staff support workspace.' },
  '/': DEFAULT_SEO,
  '/traveler': DEFAULT_SEO,
  '/traveler/': DEFAULT_SEO,
  '/traveler/services': {
    title: 'China Travel Planning & Custom China Tours | Lumichan',
    description: 'Choose the help you need for a custom China tour, from a day-by-day itinerary and local support to a private driver or a fully planned journey.',
    keywords: 'China Travel Planning, Custom China Tours',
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
    title: 'Chengdu Private Tours & Local Experiences | Lumichan',
    description: 'Explore Chengdu with a private guide. Pair a panda visit with a neighborhood teahouse, local food and Sichuan opera, or continue to Chongqing.',
    keywords: 'Chengdu Private Tours, Chengdu Local Experiences',
    image: '/images/gallery01/05-a7cd660f0.webp',
  },
  '/journeys/western-sichuan-private-road-trip': {
    title: 'Western Sichuan Road Trip | Sichuan Private Tours | Lumichan',
    description: 'Start your Western Sichuan road trip in Chengdu. Choose your pace through mountain valleys, Tibetan villages and the grasslands of Tagong with a private driver.',
    keywords: 'Western Sichuan Road Trip, Sichuan Private Tours',
    image: '/images/gallery01/04-5ee672182.webp',
  },
  '/journeys/deep-cultural-journey': {
    title: 'China Cultural Tours & Heritage Experiences | Lumichan',
    description: 'Find authentic China experiences in Sichuan. Explore Daoist temples, learn bamboo weaving, visit a Chinese herbal pharmacy or trace your family roots.',
    keywords: 'China Cultural Tours, Authentic China Experiences',
    image: '/images/journeys-v7/deep-v2-ancient-shu-bronze-illustrative-hero.webp',
  },
  '/traveler/about': {
    title: 'About Lumichan — Go Deeper. Travel Personally.',
    description:
      'Learn about Lumichan’s vision and team. Private journeys connecting travelers with a deeper, more human side of China.',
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
