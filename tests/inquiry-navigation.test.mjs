import assert from 'node:assert/strict'
import { inquiryNavigation, canonicalJourneyId } from '../src/lib/inquiryNavigation.js'
const source={pathname:'/journeys/cultural-gateway',search:'?utm_source=campaign&utm_campaign=summer'}
let url=new URL(inquiryNavigation('/traveler?journey=city-discovery#inquiry',source),'https://example.test')
assert.equal(url.pathname,'/traveler/contact');assert.equal(url.hash,'')
assert.equal(url.searchParams.get('journey'),'cultural-gateway')
assert.equal(url.searchParams.get('sourcePage'),source.pathname)
assert.equal(url.searchParams.get('utm_source'),'campaign')
assert.equal(new URL(inquiryNavigation('/journeys?utm_source=explicit',source),'https://example.test').searchParams.get('utm_source'),'explicit')
assert.equal(inquiryNavigation('https://other.test/',source),'https://other.test/')
assert.equal(inquiryNavigation('/admin',source),'/admin')
assert.equal(canonicalJourneyId('western-sichuan-road-trip'),'western-sichuan-private-road-trip')
assert.equal(canonicalJourneyId('heritage-journey'),'deep-cultural-journey')
assert.equal(new URL(inquiryNavigation('#inquiry',{pathname:'/traveler',search:''}),'https://example.test').pathname,'/traveler/contact')
console.log('Inquiry navigation and campaign attribution passed')
