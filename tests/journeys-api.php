<?php
require __DIR__.'/../public/api/_journeys.php';
function check($ok,$message){if(!$ok)throw new RuntimeException($message);}
$seed=json_decode(file_get_contents(__DIR__.'/../public/api/data/journeys.json'),true,64,JSON_THROW_ON_ERROR);
check(journeys_validate($seed)===null,'Seed validates');
function fails($mutate,$message){global $seed;$p=$seed;$mutate($p);check(journeys_validate($p)!==null,$message);}
fails(function(&$p){$p['schemaVersion']=2;},'Version');
fails(function(&$p){$p['landing']['hero']=[];},'Hero required');
fails(function(&$p){$p['landing']['featured'][1]=$p['landing']['featured'][0];},'Unique featured');
fails(function(&$p){array_pop($p['landing']['moods']);},'Three moods');
fails(function(&$p){$p['journeys'][0]['inquiryJourneyId']='wrong';},'Canonical inquiry');
fails(function(&$p){array_pop($p['journeys'][0]['experience']['items'][0]['slides']);},'Four slides');
fails(function(&$p){array_pop($p['journeys'][1]['gallery']['items']);},'Six gallery images');
fails(function(&$p){$p['journeys'][2]['experience']['items'][0]['topic']='family-roots';},'Unique Heritage anchors');
fails(function(&$p){$p['journeys'][2]['experience']['items'][0]['slides']=[];},'Heritage topic requires media');
fails(function(&$p){$p['journeys'][2]['detailHero']['src']='javascript:alert(1)';},'Safe Heritage cover');
fails(function(&$p){$p['journeys'][2]['experience']['items'][0]['slides'][0]['rightsStatus']='pending';},'Published Heritage photos need verified rights');
$legacy=$seed;
$legacy['journeys']=array_reverse($legacy['journeys']);
unset($legacy['journeys'][0]['detailHero']);
$legacy['journeys'][0]['status']='draft';
$legacy['journeys'][0]['hero']['src']='/uploads/custom.jpg';
$legacy['journeys'][0]['experience']['items']=array_fill(0,6,[]);
$upgraded=journeys_upgrade_heritage($legacy,$seed);
check(journeys_validate($upgraded)===null && count($upgraded['journeys'][0]['experience']['items'])===4,'Upgrade by slug');
check($upgraded['journeys'][0]['hero']['src']==='/uploads/custom.jpg','Keep custom cover');
check(count(journeys_public($upgraded)['journeys'])===2,'Keep draft private');
$upgraded['journeys'][0]['story']['body']='Custom copy';
check(journeys_upgrade_heritage($upgraded,$seed)===$upgraded,'Preserve later Heritage edits');
// Both four and five items are valid on the non-gateway templates.
fails(function(&$p){$p['journeys'][2]['goodToKnow']=array_slice($p['journeys'][2]['goodToKnow'],0,3);},'GTK count');
fails(function(&$p){array_pop($p['journeys'][0]['goodToKnow']);},'Gateway needs five items');
fails(function(&$p){$p['landing']['hero'][0]['rightsStatus']='pending';},'Illustrative rights');
fails(function(&$p){$p['landing']['finalImage']=[];},'Optional final image validated');
foreach(['javascript:alert(1)','//evil/a.jpg','/private/a.jpg','/references/a.jpg','/reference_photos_internal_only/4.jpg','/images/qingcheng_pdf_p7.jpg','/images/profile-chongqing-city-reference.jpg','/images/watermarked-photo.jpg','/images/%2e%2e/a.jpg','https://evil.com@safe.com/a.jpg'] as $url)fails(function(&$p)use($url){$p['landing']['hero'][0]['src']=$url;},'Unsafe URL '.$url);
$p=$seed;$p['landing']['hero'][0]['src']='/images/private-road-trip.jpg';check(journeys_validate($p)===null,'Private word in filename allowed');
$p=$seed;$p['journeys'][0]['status']='draft';$m=&$p['journeys'][0]['hero'];$m['illustrative']=false;$m['rightsStatus']='pending';$m['source']='';$m['usage']='';$m['portraitPermission']='pending';unset($m);
check(journeys_validate($p)===null,'Pending photo in draft');$public=journeys_public($p);check(count($public['journeys'])===2,'Draft excluded');check(count($public['landing']['featured'])===2,'Draft featured excluded');
$p['journeys'][0]['status']='published';check(journeys_validate($p)!==null,'Unverified publication rejected');check(journeys_public($p)['journeys'][0]['hero']===null,'Unverified media never exposed');
$public=journeys_public($seed);$json=json_encode($public);foreach(['rightsStatus','portraitPermission','replacementStatus','realLocation','assetId'] as $key)check(!str_contains($json,'"'.$key.'"'),'Internal metadata stripped '.$key);
echo "Journeys seed, validation failures and projection tests passed\n";

foreach(['featuredBody','goodToKnowTitle'] as $key){$p=$seed;$p['journeys'][0][$key]='Optional text';check(journeys_validate($p)===null,'Optional text accepted');$p['journeys'][0][$key]=[];check(journeys_validate($p)!==null,'Optional text validated');}
$p=$seed;$p['landing']['finalImage']=$p['landing']['hero'][0];check(journeys_validate($p)===null,'Landing final image accepted');
$p=$seed;$items=&$p['journeys'][1]['gallery']['items'];foreach($items as $i=>&$image)$image['order']=count($items)-$i;unset($image,$items);$r=journeys_public($p);check(array_column($r['journeys'][1]['gallery']['items'],'order')===[1,2,3,4,5,6],'Media order survives and sorts');
echo "Optional fields and media ordering tests passed\n";

$p=$seed;$p['journeys'][0]['hero']['illustrative']=false;$p['journeys'][0]['hero']['rightsStatus']='verified';$p['journeys'][0]['hero']['realLocation']='';check(journeys_validate($p)!==null,'Real photo requires an actual location');
$oldSeo = $seed;
unset($oldSeo['seoRevision'], $oldSeo['sampleCopyRevision']);
$oldSeo = sample_copy_upgrade($oldSeo, 'journeys');
$oldSeo['journeys'] = array_reverse($oldSeo['journeys']);
$oldSeo['journeys'][0]['seoDescription'] = 'Editor text';
$newSeo = journeys_upgrade_seo($oldSeo, $seed);
check($newSeo['journeys'][0]['seoDescription'] === 'Editor text', 'Keep edited description');
check($newSeo['journeys'][0]['seoTitle'] === $seed['journeys'][2]['seoTitle'], 'New Heritage SEO');
check($newSeo['journeys'][2]['seoDescription'] === $seed['journeys'][0]['seoDescription'], 'New Chengdu SEO');
check(journeys_upgrade_seo($newSeo, $seed) === $newSeo, 'Idempotent SEO upgrade');
$previous = ['seoRevision'=>1, 'journeys'=>[
    ['slug'=>'deep-cultural-journey', 'seoTitle'=>'China Cultural Tours & Heritage Experiences | Lumichan', 'seoDescription'=>'Edited heritage overview'],
    ['slug'=>'western-sichuan-private-road-trip', 'seoTitle'=>'Editor title', 'seoDescription'=>'Start your Western Sichuan road trip in Chengdu. Choose your pace through mountain valleys, Tibetan villages and the grasslands of Tagong with a private driver.'],
    ['slug'=>'cultural-gateway', 'seoTitle'=>'Chengdu Private Tours & Local Experiences | Lumichan', 'seoDescription'=>'Explore Chengdu with a private guide. Pair a panda visit with a neighborhood teahouse, local food and Sichuan opera, or continue to Chongqing.'],
]];
$next = journeys_upgrade_seo($previous, $seed);
check($next['seoRevision'] === 2, 'Revision 2 SEO enabled');
check($next['journeys'][0]['seoTitle'] === $seed['journeys'][2]['seoTitle'] && $next['journeys'][0]['seoDescription'] === 'Edited heritage overview', 'Upgrade only default heritage title');
check($next['journeys'][1]['seoTitle'] === 'Editor title' && $next['journeys'][1]['seoDescription'] === $seed['journeys'][1]['seoDescription'], 'Upgrade only default road trip description');
foreach (['seoTitle','seoDescription'] as $field) check($next['journeys'][2][$field] === $seed['journeys'][0][$field], 'Upgrade city default '.$field);
