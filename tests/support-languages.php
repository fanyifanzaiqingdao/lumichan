<?php
require __DIR__ . '/../public/api/_support.php';
require __DIR__ . '/../public/api/_support_reply.php';

function verify(bool $ok, string $label): void {
    if (!$ok) throw new RuntimeException($label);
}

$locales=json_decode(file_get_contents(__DIR__ . '/../public/api/data/locales.json'),true);
verify(support_languages()===array_column($locales,'code'),'Language choices must match site locales');
$phrases=support_phrases();
$custom=['answer_en'=>"Original English.\nSecond line.",'answer_zh'=>'中文原文','source'=>'/traveler/about'];
foreach ($locales as $locale) {
    $code=$locale['code'];
    verify(support_language($code)===$code && strlen($code)<=8,'Unsupported conversation language: '.$code);
    verify(support_content_language($code)===(in_array($code,['zh','zh-TW'],true)?'zh':'en'),'Legacy staff notification locale');
    verify(support_language_request($locale['name'])===$code,'Native language name: '.$code);
    foreach (['reply-language','languages','welcome','handoff'] as $key) {
        verify(!empty($phrases[$key][$code]),"Missing $code $key");
    }
    foreach (['greeting','no_match','consent_required','timeout','quota_exceeded'] as $reason) {
        verify(support_guidance($reason,$code)!=='',"Missing $code $reason");
    }
    if (in_array($code,['en','zh'],true)) continue;
    foreach ($phrases as $key=>$variants) verify(!empty($variants[$code]),"Missing $code $key");
    $notice=$phrases['missing'][$code];
    verify(support_answer($custom,$code)===$notice."\n".$custom['answer_en']."\n".$custom['source'],'Missing translation: '.$code);
    $entry=$custom+['translations'=>[$code=>$phrases['services'][$code]]];
    verify(support_answer($entry,$code)===$phrases['services'][$code]."\n".$custom['source'],'Translation priority: '.$code);
}
foreach (['invalid',['en'],null] as $value) verify(support_language($value)==='en','Unknown site language');
foreach ([
    'can you say chinese?'=>'zh','Can you speak Mandarin?'=>'zh','请用英文回答'=>'en','請用繁體中文回答'=>'zh-TW',
    'Could you reply in Spanish?'=>'es','日本語でお願いします'=>'ja','한국어로 해주세요'=>'ko',
    'En français, s’il vous plaît'=>'fr','Auf Deutsch bitte'=>'de','Italiano, please'=>'it',
] as $text=>$expected) verify(support_language_request($text)===$expected,$text);
foreach (['有英语导游吗？','English-speaking driver','Can your guide speak Spanish?','I do not speak French',
    "Don’t reply in French.",'中文导游费用？','Do you speak Portuguese?', 'Chinese, English and French guides?'] as $text) {
    verify(support_language_request($text)===null && support_language_instruction($text)===null,'False switch: '.$text);
}
foreach (['请用法语回答，五天规划多少钱？'=>'fr','How much does it cost? Please reply in Chinese.'=>'zh'] as $text=>$code) {
    verify(support_language_request($text)===null && support_language_instruction($text)===$code,'Mixed intent: '.$text);
}

$catalog=['services'=>['published'=>true],'reply-language'=>['published'=>true],'draft'=>['published'=>false]];
$diag=['called'=>true];
$ids=support_classification('{"ids":["reply-language","services"],"detected_language":"en","requested_language":"ja","answer":"unexpected generated reply"}',$catalog,$diag);
verify($ids===['services'] && !isset($diag['answer']) && $diag['status']==='matched','Business answer takes priority');
verify(support_reply_language(['language'=>'en'],null,$diag)==='ja','Requested language beats input language');
verify(support_reply_language(['language'=>'zh','language_explicit'=>1],null,['detected_language'=>'fr'])==='zh','Follow-up keeps preference');
verify(support_reply_language(['language'=>'zh','language_explicit'=>1],null,$diag)==='ja','New request changes preference');
verify(support_reply_language(['language'=>'en'],null,['detected_language'=>'fr'])==='fr','Detect automatically');
verify(support_reply_language(['language'=>'zh-TW'],null,['detected_language'=>'zh','called'=>false])==='zh-TW','Ambiguous greeting preserves traditional Chinese');
$diag=[];
verify(support_classification('{"ids":["reply-language"],"requested_language":"de"}',$catalog,$diag)===['reply-language'],'Language only');
foreach (['{"ids":["draft"],"requested_language":"zh"}','{}','{"ids":["reply-language"],"requested_language":"ru"}','{"ids":["unknown"]}'] as $json) {
    $diag=[];
    verify(support_classification($json,$catalog,$diag)===[] && $diag['status']==='invalid_response' && !isset($diag['requested_language']),'Unsafe selection: '.$json);
}
$diag=[];
verify(support_classification('{"ids":[],"detected_language":"ko","requested_language":["en"]}',$catalog,$diag)===[] && $diag['status']==='no_match' && $diag['detected_language']==='ko' && !isset($diag['requested_language']),'No match still detects language');
verify(support_validate_translations(['fr'=>' texte ','ko'=>' '])===['fr'=>'texte'],'Trim and clear');
foreach ([['en'=>'override'],['zh'=>'override'],['ru'=>'test'],['es'=>[]],['it'=>str_repeat('a',4001)],'bad'] as $invalid) {
    try { support_validate_translations($invalid); throw new RuntimeException('Invalid translation accepted'); }
    catch (InvalidArgumentException $e) {}
}
echo "PASS nine reply languages, explicit and automatic selection, mixed requests, catalog validation and English fallback\n";
