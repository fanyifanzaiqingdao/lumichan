// Supplied guest comments, in the placement order from Sheet1!A2:D6.
// Approved for public use with their paired photos. Verified CMS reviews take precedence.
import lia from '../assets/reviews/lia.webp'
import stevieHome from '../assets/reviews/stevie-home.webp'
import felicica from '../assets/reviews/felicica.webp'
import alesia from '../assets/reviews/alesia.webp'
import alesiaCard from '../assets/reviews/alesia-card.webp'
import meiyi from '../assets/reviews/meiyi.webp'
import meiyiCard from '../assets/reviews/meiyi-card.webp'
import stevieServices from '../assets/reviews/stevie-services.webp'
import stevieServicesCard from '../assets/reviews/stevie-services-card.webp'

const stevie = {
  displayName: 'Stevie',
  country: 'England',
  text: 'Hi team, thank you so much for the trip, special thanks for the organisation and the expert driving and guiding. The highlight was the Muya Monastery, definitely an otherworldly experience',
}

export const homeReviews = [
  {
    displayName: 'Lia',
    country: 'Switzerland',
    text: 'Dear Jason, Thank you so much for these amazing five days we got to spend with you in Western Sichuan. We will remember this trip for the rest of our lives, especially our karaoke sessions in the car. :)\n\nWe wish you all the best & hope to see you again in Chengdu some day!\n\nElin, Rosheen, Nicolas, Lia, Ian ♡',
    image: { authorized: true, src: lia, alt: 'A handwritten thank-you note over a mountain valley in Western Sichuan' },
  },
  {
    ...stevie,
    image: { authorized: true, src: stevieHome, alt: 'A red monastery with golden roofs against green hills', focalPoint: '50% 70%' },
  },
  {
    displayName: 'Felicica',
    country: 'Italy',
    text: 'Yes our tour on western sichuan ended and we really enjoy it!\nthank you for your continuous support, for the daily program and for the flexibility in arranging adjustment once problems came up!',
    image: { authorized: true, src: felicica, alt: 'A waterfall below snow-capped peaks in Western Sichuan' },
  },
]

export const serviceReviews = [
  {
    displayName: 'Alesia',
    country: 'Italy',
    text: 'Ciao Serena it was a marvelous experience. We really enjoyed everything. Nothing to improve, all perfect from our side. @WANG was a perfect driver and guide for the whole time. We are really happy with everything. We will for sure leave a good review for you! Thanks and thanks to @WANG',
    image: { authorized: true, src: alesia, srcSet: `${alesiaCard} 800w, ${alesia} 1440w`, alt: 'A bend in the mountain expressway in Sichuan' },
  },
  {
    displayName: 'Meiyi',
    country: 'Italy',
    text: 'Thank you for all 🤗 and for ALL support! All was perfect 🤩  WANG is very good，he has been absolutley amazing, extremly hospitable and have exceeded our expectations! thanks for everything！',
    image: { authorized: true, src: meiyi, srcSet: `${meiyiCard} 800w, ${meiyi} 1440w`, alt: 'Two alpine lakes beneath the peaks of Haizishan' },
  },
  {
    ...stevie,
    image: { authorized: true, src: stevieServices, srcSet: `${stevieServicesCard} 800w, ${stevieServices} 1440w`, alt: 'White stupas and the golden roof of a monastery' },
  },
]
