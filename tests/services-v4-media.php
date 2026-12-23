<?php
require __DIR__.'/../public/api/_services_page.php';
function check($condition, $message) { if (!$condition) throw new RuntimeException($message); }
$seed=json_decode(file_get_contents(__DIR__.'/../public/api/data/services-page.json'),true);
check(services_page_validate($seed)===null,'Seed validates');
$legacy=$seed;unset($legacy['visualRevision']);
unset($legacy['services'][0]['detailImage']);
$legacy['services'][0]['image']['src']='/images/services/planning.webp';
$legacy['services'][0]['image']['published']=false;
$legacy['services'][1]['image']['src']='/uploads/custom-road.webp';
$legacy['services'][1]['detailImage']['src']='/uploads/custom-interior.webp';
$updated=services_page_with_defaults($legacy);
check($updated['services'][0]['detailImage']['src']==='/images/services/planning.webp','Backfills independent detail image');
check($updated['services'][0]['image']['published']===false,'Respects unpublished image');
check($updated['services'][1]['image']['src']==='/uploads/custom-road.webp','Preserves custom overview');
check($updated['services'][1]['detailImage']['src']==='/uploads/custom-interior.webp','Preserves custom detail');
check(services_page_with_defaults($updated)===$updated,'Idempotent defaults');
$bad=$seed;$bad['services'][0]['detailImage']['src']='javascript:alert(1)';
check(services_page_validate($bad)!==null,'Rejects unsafe detail image');
$bad=$seed;$bad['services'][0]['detailImage']['authorized']=true;$bad['services'][0]['detailImage']['licenseRecord']='';
check(services_page_validate($bad)!==null,'Requires authorization record for detail');
echo "Service detail images: migration, custom preservation and validation passed\n";
