import sampleCopy from './serviceReviewCopy.json'
export default [
  {
    "text": "English-language support on the road would let us focus more on the journey and less on logistics.",
    "image": {
      "src": "/images/lumichan-v4/service-review-road-v4.webp",
      "alt": "AI illustrative road trip scene, not a customer photograph",
      "focalPoint": "50% 50%",
      "aiGenerated": true,
      "licenseRecord": "Supplied service-page prototype assets, 2026-10-27; illustration only",
      "authorized": false,
      "published": true
    }
  },
  {
    "text": "The planning guidance made the route feel easier to understand while leaving room for our own pace.",
    "image": {
      "src": "/images/lumichan-v4/service-review-tea-v4.webp",
      "alt": "AI illustrative travel scene, not a customer photograph",
      "focalPoint": "50% 50%",
      "aiGenerated": true,
      "licenseRecord": "Supplied service-page prototype assets, 2026-10-27; illustration only",
      "authorized": false,
      "published": true
    }
  },
  {
    "text": "The mix of flexible travel and local help is exactly the kind of experience we would look for.",
    "image": {
      "src": "/images/lumichan-v4/service-review-craft-v4.webp",
      "alt": "AI illustrative cultural workshop, not a customer photograph",
      "focalPoint": "50% 50%",
      "aiGenerated": true,
      "licenseRecord": "Supplied service-page prototype assets, 2026-10-27; illustration only",
      "authorized": false,
      "published": true
    }
  }
].map((item, index) => ({ ...item, ...sampleCopy[index] }))
