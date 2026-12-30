<?php
declare(strict_types=1);
require_once __DIR__.'/_sample_copy.php';
function journeys_scope(): string {
    $scope = (string)(api_config()['content_environment'] ?? '');
    if (!in_array($scope, ['production', 'staging', 'local'], true)) throw new RuntimeException('Set content_environment in config.php');
    return $scope;
}
function journeys_record(): array {
    $pdo = db(); $scope = journeys_scope();
    $query = $pdo->prepare('SELECT payload, revision FROM journey_content WHERE environment = ?');
    $query->execute([$scope]); $row = $query->fetch(PDO::FETCH_ASSOC);
    if (!$row) {
        // Import existing edits once; subsequent reads and writes use MySQL only.
        $file = __DIR__.'/data/journeys.live.json';
        if (!is_file($file)) $file = __DIR__.'/data/journeys.json';
        $page = json_decode((string)file_get_contents($file), true, 64, JSON_THROW_ON_ERROR);
        if (!is_array($page) || journeys_validate($page) !== null) throw new RuntimeException('Invalid migration source');
        $insert = $pdo->prepare('INSERT IGNORE INTO journey_content (environment, payload, revision) VALUES (?, ?, 1)');
        $insert->execute([$scope, json_encode($page, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR)]);
        $query->execute([$scope]); $row = $query->fetch(PDO::FETCH_ASSOC);
    }
    $page = json_decode($row['payload'], true, 64, JSON_THROW_ON_ERROR);
    // Add the new editable V4 panel to legacy records; preserve all saved content.
    $seed = json_decode(file_get_contents(__DIR__.'/data/journeys.json'), true);
    foreach ($page['journeys'] as &$journey) {
        if ($journey['slug'] === 'cultural-gateway' && count($journey['experience']['items']) === 3) {
            foreach ($seed['journeys'] as $default) if ($default['slug'] === 'cultural-gateway') $journey['experience']['items'][] = $default['experience']['items'][3];
        }
    }
    unset($journey);
    $page = journeys_upgrade_heritage(sample_copy_upgrade($page, 'journeys'), $seed);
    return ['page'=>journeys_upgrade_seo($page, $seed), 'revision'=>(int)$row['revision']];
}

// Match the old sample defaults by slug so that editor-written SEO is retained.
function journeys_upgrade_seo(array $page, array $seed): array {
    if (($page['seoRevision'] ?? 0) >= $seed['seoRevision']) return $page;
    $defaults = array_column($seed['journeys'], null, 'slug');
    $sample = json_decode(file_get_contents(__DIR__.'/data/sample-copy-v4.json'), true, 64, JSON_THROW_ON_ERROR);
    $legacy = [];
    foreach ($sample['pages']['journeys'] as $op) {
        $path = $op['path'];
        if (($path[0] ?? '') === 'journeys' && in_array($path[2] ?? '', ['seoTitle','seoDescription'], true)) {
            $legacy[$path[1]['value']][$path[2]] = $op['value'];
        }
    }
    $previous = [
        'western-sichuan-private-road-trip' => [
            'seoTitle' => 'Western Sichuan Road Trip | Sichuan Private Tours | Lumichan',
            'seoDescription' => 'Start your Western Sichuan road trip in Chengdu. Choose your pace through mountain valleys, Tibetan villages and the grasslands of Tagong with a private driver.',
        ],
        'cultural-gateway' => [
            'seoTitle' => 'Chengdu Private Tours & Local Experiences | Lumichan',
            'seoDescription' => 'Explore Chengdu with a private guide. Pair a panda visit with a neighborhood teahouse, local food and Sichuan opera, or continue to Chongqing.',
        ],
        'deep-cultural-journey' => [
            'seoTitle' => 'China Cultural Tours & Heritage Experiences | Lumichan',
            'seoDescription' => 'Find authentic China experiences in Sichuan. Explore Daoist temples, learn bamboo weaving, visit a Chinese herbal pharmacy or trace your family roots.',
        ],
    ];
    foreach ($page['journeys'] as $index => $journey) {
        $slug = $journey['slug'];
        if (!isset($defaults[$slug])) continue;
        foreach (['seoTitle','seoDescription'] as $key) {
            $old = $journey[$key] ?? '';
            if ($old === '' || $old === ($legacy[$slug][$key] ?? null) ||
                $old === ($previous[$slug][$key] ?? null) ||
                ($slug === 'deep-cultural-journey' && $key === 'seoDescription' &&
                 $old === 'Discover Daoist traditions, heritage crafts, Chinese medicine and your family roots through personalized experiences.')) {
                $page['journeys'][$index][$key] = $defaults[$slug][$key];
            }
        }
    }
    $page['seoRevision'] = $seed['seoRevision'];
    return $page;
}
// The old six-stop itinerary used a shared cover. Keep the card and publication
// state intact when switching to the four-topic template. Only a CMS save persists it.
function journeys_upgrade_heritage(array $page, array $seed): array {
    foreach ($page['journeys'] as $index => $journey) {
        if ($journey['slug'] !== 'deep-cultural-journey' || isset($journey['detailHero'])) continue;
        foreach ($seed['journeys'] as $new) {
            if ($new['slug'] !== $journey['slug']) continue;
            $page['journeys'][$index] = array_intersect_key($journey, array_flip(['title','hero','status'])) + $new;
        }
    }
    return $page;
}
function journeys_load(): array { return journeys_record()['page']; }
function journeys_save(array $page, int $revision): bool {
    $stmt = db()->prepare('UPDATE journey_content SET payload = ?, revision = revision + 1, updated_at = CURRENT_TIMESTAMP WHERE environment = ? AND revision = ?');
    $stmt->execute([json_encode($page, JSON_UNESCAPED_UNICODE | JSON_THROW_ON_ERROR), journeys_scope(), $revision]);
    return $stmt->rowCount() === 1;
}
// Real photographs require verified rights, source, usage and portrait permission.
// AI illustrative assets are allowed, but may never use private/watermarked reference files.
function journeys_media_publishable(array $m): bool {
    return ($m['illustrative']??false) === true ? ($m['rightsStatus']??'') === 'illustrative' :
        (($m['rightsStatus']??'') === 'verified' && trim($m['source']??'')!=='' && trim($m['usage']??'')!=='' && trim($m['realLocation']??'')!=='' && in_array($m['portraitPermission']??'', ['verified','not-required','not-applicable','not applicable'],true));
}
function journeys_validate(array $page): ?string {
    try {
        $text=function($v) {if(!is_string($v)||strlen($v)>12000||preg_match('/[\x00-\x1f]/',str_replace(["\n","\r","\t"],'',$v))) throw new Exception('Invalid text');};
        $fields=function($v,$keys) use($text){if(!is_array($v))throw new Exception('Invalid object');foreach(explode(' ',$keys) as $k)$text($v[$k]??null);};
        $list=function($v) {if(!is_array($v)||!array_is_list($v)||count($v)>100)throw new Exception('Invalid list');return $v;};
        $strings=function($v)use($list,$text){foreach($list($v) as $s)$text($s);};
        $publishing=true;
        $media=function($m)use($fields,&$publishing){
            if(array_key_exists('order',$m)&&(!is_int($m['order'])||$m['order']<0))throw new Exception('Invalid media order');
            $fields($m,'assetId src mobileSrc alt caption focalPoint mobileFocalPoint rightsStatus source realLocation portraitPermission usage replacementStatus');
            if(!is_bool($m['illustrative']))throw new Exception('Invalid illustrative flag');
            foreach(['src','mobileSrc'] as $k){$u=rawurldecode($m[$k]);if($u!=='' && (!preg_match('~^(?:/(?!/)|https://[a-z0-9.-]+(?::443)?/)~i',$u)||preg_match('~[\\\\\s<>]|\.\.|/(?:private|references?|reference_photos_internal_only|reference_samples|source-assets)(?:/|$)|/[^/]*(?:watermark|qingcheng_pdf|profile[-_]chongqing)[^/]*$~i',$u)))throw new Exception('Unsafe or reference image URL');}
            foreach(['focalPoint','mobileFocalPoint'] as $k)if(!preg_match('/^(?:100|\d{1,2})% (?:100|\d{1,2})%$/',$m[$k]))throw new Exception('Invalid focal point');
            if($m['src']===''||trim($m['alt'])==='')throw new Exception('Image source and alt required');
            if($m['illustrative'] && $m['rightsStatus']!=='illustrative')throw new Exception('Illustrative media requires illustrative rights');
            if($publishing && !journeys_media_publishable($m))throw new Exception('Real photographs require verified rights, source, usage and portrait permission');
        };
        if(($page['schemaVersion']??null)!==1)throw new Exception('Unsupported schema');
        $l=$page['landing']??null;$fields($l,'title eyebrow body finalTitle finalBody ctaLabel');
        if(count($list($l['hero']??null))===0)throw new Exception('Landing hero required');
        foreach($l['hero'] as $m)$media($m);if(isset($l['finalImage']))$media($l['finalImage']);
        $slugs=['cultural-gateway','western-sichuan-private-road-trip','deep-cultural-journey'];$seen=[];
        foreach($list($page['journeys']??null) as $j){
            $fields($j,'slug title eyebrow body seoTitle seoDescription status inquiryJourneyId');
            foreach(['featuredBody','goodToKnowTitle'] as $key)if(array_key_exists($key,$j))$text($j[$key]);
            if(!in_array($j['slug'],$slugs,true)||in_array($j['slug'],$seen,true)||!in_array($j['status'],['draft','published'],true))throw new Exception('Invalid slug or status');$seen[]=$j['slug'];
            if($j['inquiryJourneyId']!==$j['slug'])throw new Exception('Inquiry ID must equal slug');
            $publishing=$j['status']==='published';
            if(isset($j['finalImage']))$media($j['finalImage']);
            $media($j['hero']??null);
            if ($j['slug'] === 'deep-cultural-journey' && isset($j['detailHero'])) {
                $fields($j, 'featuredBody ctaLabel goodToKnowTitle');
                $media($j['detailHero']);
                $topics = ['daoist-culture', 'heritage-crafts', 'chinese-medicine', 'family-roots'];
                $items = $list($j['experience']['items'] ?? null);
                if (count($items) !== 4) throw new Exception('Incorrect experience count');
                foreach ($items as $item) {
                    $fields($item, 'topic title navLabel ctaLabel');
                    $key = array_search($item['topic'], $topics, true);
                    if ($key === false || !is_int($item['order'] ?? null) || $item['order'] < 0) throw new Exception('Invalid heritage topic');
                    unset($topics[$key]);
                    $strings($item['paragraphs'] ?? null);
                    $slides = $list($item['slides'] ?? null);
                    if (!$slides) throw new Exception('Image source and alt required');
                    foreach ($slides as $slide) $media($slide);
                }
                $fields($j['story'] ?? null, 'title eyebrow body ctaLabel');
                $gtk = $list($j['goodToKnow'] ?? null);
                if (!in_array(count($gtk), [4,5], true)) throw new Exception('Incorrect good-to-know count');
                foreach ($gtk as $item) $fields($item, 'title body');
                $fields($j['cta'] ?? null, 'title primaryLabel');
                $strings($j['cta']['paragraphs'] ?? null);
                continue;
            }
            $fields($j,'subtitle');
            $fields($j['intro']??null,'eyebrow title');$strings($j['intro']['paragraphs']??null);$strings($j['intro']['regionCues']??null);
            if(isset($j['travelInformation']))$strings($j['travelInformation']);
            $gateway=$j['slug']==='cultural-gateway';$fields($j['experience']??null,'eyebrow title body');$items=$list($j['experience']['items']??null);
            if($gateway ? !in_array(count($items),[3,4],true) : count($items)!==6)throw new Exception('Incorrect experience count');
            foreach($items as $i){$fields($i,'title body');if(!is_int($i['order']??null)||$i['order']<0)throw new Exception('Invalid order');$media($i['image']??null);if(isset($i['layout']) && $i['layout']!=='panorama')throw new Exception('Invalid experience layout');if(($gateway && ($i['layout']??'')!=='panorama')||isset($i['slides'])){if(count($list($i['slides']??null))!==4)throw new Exception('Exactly four slides required');foreach($i['slides'] as $m)$media($m);}}
            $fields($j['gallery']??null,'eyebrow title body');$gallery=$list($j['gallery']['items']??null);if(!$gateway&&count($gallery)!==6)throw new Exception('Six gallery images required');foreach($gallery as $m)$media($m);
            $fields($j['story']??null,'eyebrow title');$strings($j['story']['paragraphs']??null);$media($j['story']['image']??null);
            $gtk=$list($j['goodToKnow']??null);if(!in_array(count($gtk),$gateway?[5]:[4,5],true))throw new Exception('Incorrect good-to-know count');foreach($gtk as $i)$fields($i,'title body icon');
            $fields($j['cta']??null,'title primaryLabel secondaryLabel note');$strings($j['cta']['paragraphs']??null);$media($j['cta']['image']??null);
        }
        if(count($seen)!==3)throw new Exception('All three journeys required');
        $publishing=true;
        foreach(['featured','moods'] as $key)if(count($list($l[$key]??null))!==3||count(array_unique(array_column($l[$key],'slug')))!==3)throw new Exception('Exactly three unique featured and mood journeys required');
        foreach($list($l['featured']??null) as $i)if(!in_array($i['slug']??null,$slugs,true)||!is_int($i['order']??null)||$i['order']<0)throw new Exception('Invalid featured record');
        foreach($list($l['moods']??null) as $i){$fields($i,'title body slug');if(!in_array($i['slug'],$slugs,true))throw new Exception('Invalid mood slug');$media($i['image']??null);}
        return null;
    }catch(Throwable $e){return $e->getMessage();}
}
function journeys_public(array $page): array {
    $page['journeys']=array_values(array_filter($page['journeys'],fn($j)=>$j['status']==='published'));
    $slugs=array_column($page['journeys'],'slug');
    foreach(['featured','moods'] as $key)$page['landing'][$key]=array_values(array_filter($page['landing'][$key],fn($i)=>in_array($i['slug'],$slugs,true)));
    $walk=function($v)use(&$walk){if(!is_array($v))return $v;if(isset($v['src'])&&!journeys_media_publishable($v))return null;if(isset($v['src']))$v=array_intersect_key($v,array_flip(['src','mobileSrc','alt','caption','focalPoint','mobileFocalPoint','illustrative','order']));foreach($v as $k=>$i)$v[$k]=$walk($i);if(array_is_list($v)&&isset($v[0]['order']))usort($v,fn($a,$b)=>$a['order']<=>$b['order']);return $v;};
    return $walk($page);
}
