// The static SEO generator and Vite client must use the same release target.
// Old-domain builds are only for rolling back a domain migration.
const travel = process.env.LUMICHAN_TRAVEL_DOMAIN !== '0'
const host = travel ? 'www.lumichantravel.com' : 'lumichan.com.cn'

/** Site-wide contact settings */
export const SITE = {
  brand: 'Lumichan',
  businessName: 'Lumichan Travel',
  siteUrl: 'https://' + host,
  indexHosts: travel ? [host] : [host, 'www.lumichan.com.cn'],
  contactEmail: 'jin.lu@lumichan.com.cn',
  legalCompanyName: '寰宇纵横国际旅行社（重庆）有限公司四川第四分公司',
  wechatHandle: 'lumichan_china',
  phoneDisplay: '+86 13551117121',
  // International format, digits only (no + / spaces)
  whatsappNumber: import.meta.env?.VITE_WHATSAPP_NUMBER || '',
  // Contact location; legal registration is separately reviewed in homepage.legalIdentity.
  address:
    'No. 140, Annex to No. 198 Shijicheng Road, Chengdu High-tech Zone, Chengdu, Sichuan, China',
  whatsappPrefill: "Hi Lumichan! I'd like to book a consultation.",
}

export function whatsappUrl(prefill = SITE.whatsappPrefill) {
  const n = String(SITE.whatsappNumber || '').replace(/\D/g, '')
  if (!n) return null
  const text = encodeURIComponent(prefill || '')
  return `https://wa.me/${n}${text ? `?text=${text}` : ''}`
}
