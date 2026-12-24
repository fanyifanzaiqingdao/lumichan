<?php
declare(strict_types=1);

// Only match a whole, unambiguous request here. Travel questions with a language
// request still go to the normal catalog classifier, with the original context.
function support_language_request(string $text, bool $allowBare=true): ?string {
    $request = trim(preg_replace('/[\s.!?。！？,，]+$/u','',$text));
    if (!$allowBare && !preg_match('/^(?:please\b|(?:say|speak|chat|talk|answer|reply|respond|write|use|switch|continue)\b|(?:请|請|用|使用|说|說|切换到|切換到|换成|換成))/iu',$request)) return null;
    $aliases = [
        'zh-TW'=>'traditional chinese|繁[体體](?:中文|字)?|繁中',
        'zh'=>'(?:simplified )?chinese|mandarin(?: chinese)?|简体中文|簡體中文|中文|汉语|漢語|普通[话話]|简中|中国語',
        'en'=>'english|英[文语語]|영어',
        'ja'=>'japanese|日本語|日[文语語]',
        'es'=>'spanish|español|西班牙[文语語]|西语',
        'ko'=>'korean|한국어|[韩韓][文语語]',
        'fr'=>'french|français|法[文语語]',
        'de'=>'german|deutsch|德[文语語]',
        'it'=>'italian|italiano|意大利[文语語]|義大利[文語]',
    ];
    $pattern = <<<'REGEX'
~^
(?:
  (?:(?:(?:can|could|would|do|will)\s+(?:you|we)\s+)?(?:please\s+)?(?:say|speak|chat|talk|answer|reply|respond|write|use|switch|continue)\s+(?:(?:in|to)\s+)?|(?:please\s+)?in\s+)?
  (LANG)(?:,?\s+please)?
 |(?:请|請|麻烦|麻煩|你|您)?(?:可以|能不能|能|会|會|可不可以)?(?:请|請)?(?:用|使用|说|說|讲|講|切换到|切換到|换成|換成)\s*(LANG)\s*(?:回答|回复|回覆|交流|聊天|沟通|溝通)?(?:我)?(?:吗|嗎|吧|可以吗|可以嗎)?
 |(LANG)(?:可以吗|可以嗎|でお願いします|で答えてください|로\s*(?:부탁합니다|답해주세요|해주세요))
 |(?:en|auf|in)\s+(LANG)[,\s]+(?:s’il\s+vous\s+plaît|s'il\s+vous\s+plaît|por\s+favor|bitte|per\s+favore)
)$~iux
REGEX;
    foreach ($aliases as $code=>$names) {
        if (preg_match(str_replace('LANG',str_replace(' ','\s+',$names),$pattern),$request)) return $code;
    }
    return null;
}

// For a combined request, a bare language name might describe a tour instead.
function support_language_instruction(string $text): ?string {
    $clauses=preg_split('/[.!?。！？,，:：;\n]+/u',$text,-1,PREG_SPLIT_NO_EMPTY);
    if (count($clauses)<2) return null;
    return support_language_request(trim(end($clauses)),false) ?? support_language_request(trim($clauses[0]),false);
}

function support_greeting_language(string $text): ?string {
    $greeting=mb_strtolower(preg_replace('/[!！。.?？\s]+$/u','',trim($text)));
    return match ($greeting) {
        '你好','您好','你好啊','你好呀','你好吗','嗨','哈喽'=>'zh',
        '你好嗎','哈囉'=>'zh-TW',
        'hello','hi','hey'=>'en',
        'こんにちは','おはようございます','こんばんは'=>'ja',
        '안녕하세요'=>'ko',
        'hola','¡hola'=>'es',
        'bonjour','salut'=>'fr',
        'hallo','guten tag'=>'de',
        'ciao','buongiorno'=>'it',
        default=>null,
    };
}

// A deliberate choice persists across follow-ups even when written in another
// language. Until then, detect the visitor's language per message when possible.
function support_reply_language(array $row, ?string $request, array $classification): string {
    $requested=$request ?? $classification['requested_language'] ?? null;
    if (in_array($requested,support_languages(),true)) return $requested;
    $detected=$classification['detected_language'] ?? null;
    if ($row['language']==='zh-TW' && $detected==='zh' && empty($classification['called'])) return 'zh-TW';
    if (empty($row['language_explicit']) && in_array($detected,support_languages(),true)) return $detected;
    return support_language($row['language']);
}

function support_validate_translations(mixed $translations): array {
    if (!is_array($translations)) throw new InvalidArgumentException('Invalid translations');
    $optional=array_diff(support_languages(),['en','zh']);
    $result=[];
    foreach ($translations as $code=>$value) {
        if (!in_array($code,$optional,true)) throw new InvalidArgumentException('Unsupported answer language');
        $text=support_text($value,4000);
        if ($text!=='') $result[$code]=$text;
    }
    return $result;
}

function support_answer(array $entry, string $language): string {
    $answer=match($language) {
        'en','zh'=>$entry['answer_'.$language],
        default=>$entry['translations'][$language] ?? '',
    };
    if (trim($answer)==='') $answer=support_phrase('missing',$language)."\n".$entry['answer_en'];
    return $answer.(!empty($entry['source'])?"\n".$entry['source']:'');
}

function support_guidance(string $reason,string $language): string {
    if (in_array($language,['zh','en'],true)) return support_auto_fallback($reason,$language==='zh');
    $key=in_array($reason,['greeting','no_match','consent_required'],true)?$reason:'unavailable';
    return support_phrase($key,$language);
}

function support_phrase(string $key,string $language): string {
    $phrases=support_phrases();
    return $phrases[$key][$language] ?? $phrases[$key]['en'];
}

function support_phrases(): array {
    static $phrases;
    return $phrases ??= require __DIR__.'/_support_phrases.php';
}
