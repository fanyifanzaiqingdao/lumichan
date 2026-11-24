import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { applySampleCopy } from '../src/lib/sampleCopy.js'
import { normalizeHomepage } from '../src/lib/homepageContent.js'
const seed=JSON.parse(readFileSync(new URL('../public/api/data/homepage.json',import.meta.url)))
test('old API copy upgrades by identity and later CMS edits remain editable',()=>{
 const old=structuredClone(seed);delete old.sampleCopyRevision
 old.copy.services.intro='Previous introduction'
 old.services.reverse();old.services[0].image='/uploads/editor-photo.jpg'
 old.services[0].media.published=false
 const next=normalizeHomepage(old)
 assert.equal(next.copy.services.intro,seed.copy.services.intro)
 const item=next.services.find(x=>x.id===old.services[0].id)
 assert.equal(item.image,'/uploads/editor-photo.jpg');assert.equal(item.media.published,false)
 next.copy.services.intro='Saved after migration'
 assert.equal(normalizeHomepage(next).copy.services.intro,'Saved after migration')
 assert.deepEqual(applySampleCopy(next,'homepage'),next)
})
test('missing CMS records are not fabricated by path updates',()=>{
 const next=applySampleCopy({services:[],journeys:[]},'homepage')
 assert.deepEqual(next.services,[]);assert.deepEqual(next.journeys,[])
})
