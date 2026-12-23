<?php
require __DIR__.'/../public/api/_journeys.php';
function verify($condition,$label){if(!$condition)throw new RuntimeException($label);}
$page=json_decode(file_get_contents(__DIR__.'/../public/api/data/journeys.json'),true);
verify(journeys_validate($page)===null,'V4 seed must be saveable');
$legacy=$page;
foreach($legacy['journeys'] as &$journey)if($journey['slug']!=='cultural-gateway')$journey['goodToKnow']=array_slice($journey['goodToKnow'],0,4);
unset($journey);
verify(journeys_validate($legacy)===null,'Legacy four-item panels must remain saveable');
verify(journeys_validate(sample_copy_upgrade($legacy,'journeys'))===null,'Upgraded content must be saveable');
$bad=$page;$bad['journeys'][1]['goodToKnow']=[];
verify(journeys_validate($bad)==='Incorrect good-to-know count','Empty panel must be rejected');
$bad=$page;$bad['journeys'][1]['goodToKnow'][0]['body']=123;
verify(journeys_validate($bad)==='Invalid text','Field validation must remain enforced');
echo "PASS: V4, legacy, upgraded content, invalid count and invalid fields\n";
