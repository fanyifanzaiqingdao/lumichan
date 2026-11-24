<?php
require __DIR__.'/../public/api/_sample_copy.php';
function check($value, $message) { if (!$value) throw new RuntimeException($message); }
foreach (['homepage','services-page','journeys'] as $name) {
    $seed = json_decode(file_get_contents(__DIR__.'/../public/api/data/'.$name.'.json'),true);
    unset($seed['sampleCopyRevision']);
    if ($name==='homepage') { $seed['services']=array_reverse($seed['services']); $seed['services'][0]['image']='/uploads/custom.jpg'; $seed['hero']['title']='Old'; }
    if ($name==='journeys') { $seed['journeys']=array_reverse($seed['journeys']); $seed['journeys'][0]['status']='draft'; }
    $upgraded=sample_copy_upgrade($seed,$name);
    check($upgraded['sampleCopyRevision']==='2026-11-24','revision');
    check(sample_copy_upgrade($upgraded,$name)===$upgraded,'idempotent');
    if ($name==='homepage') { check($upgraded['services'][0]['image']==='/uploads/custom.jpg','custom image'); check($upgraded['hero']['title']==='Old','only selected text paths'); $upgraded['copy']['services']['intro']='Later CMS edit'; check(sample_copy_upgrade($upgraded,$name)['copy']['services']['intro']==='Later CMS edit','later edit'); }
    if ($name==='journeys') check($upgraded['journeys'][0]['status']==='draft','draft unchanged');
}
echo "PASS: revision, idempotency, reordered records, media, draft status, later CMS edits\n";
