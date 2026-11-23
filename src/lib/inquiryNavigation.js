const UTM_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term']
export const journeyAliases = {
  'city-discovery': 'cultural-gateway',
  'chengdu-cultural-gateway': 'cultural-gateway',
  'western-sichuan-road-trip': 'western-sichuan-private-road-trip',
  'heritage-journey': 'deep-cultural-journey',
}
export const canonicalJourneyId = value => journeyAliases[value] || value

// Carry campaign attribution through public navigation, without persisting personal data.
export function inquiryNavigation(to, location) {
  if (typeof to !== 'string' || !location || !/^(?:\/(?!\/)|#inquiry$)/.test(to)) return to
  const target = new URL(to, `https://local.invalid${location.pathname || '/'}`)
  if (target.hash === '#inquiry' && ['/', '/traveler', location.pathname].includes(target.pathname)) {
    target.pathname = '/traveler/contact'
    target.hash = ''
  }
  const isPublic = path => path === '/' || path === '/guide' || /^\/(traveler|journeys)(?:\/|$)/.test(path)
  if (!isPublic(target.pathname) || !isPublic(location.pathname)) return to
  const current = new URLSearchParams(location.search)
  for (const key of UTM_KEYS) if (!target.searchParams.has(key) && current.has(key)) target.searchParams.set(key, current.get(key))
  if (target.pathname === '/traveler/contact') {
    if (!target.searchParams.has('sourcePage')) target.searchParams.set('sourcePage', location.pathname)
    const journey = target.searchParams.get('journey')
    if (journey) target.searchParams.set('journey', canonicalJourneyId(journey))
  }
  return target.pathname + target.search + target.hash
}
