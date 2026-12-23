<?php
declare(strict_types=1);
// Applied to the editable response once; the next CMS save persists the revision.
function sample_copy_upgrade(array $page, string $name): array {
    static $revision = null;
    $revision ??= json_decode(file_get_contents(__DIR__.'/data/sample-copy-v4.json'), true, 512, JSON_THROW_ON_ERROR);
    if (($page['sampleCopyRevision'] ?? '') === $revision['revision']) return $page;
    foreach ($revision['pages'][$name] ?? [] as $operation) {
        $node = &$page;
        foreach ($operation['path'] as $i => $part) {
            $key = $part;
            if (is_array($part)) {
                $key = null;
                foreach ($node as $index => $item) if (is_array($item) && ($item[$part['key']] ?? null) === $part['value']) { $key = $index; break; }
                if ($key === null) break;
            }
            if ($i === count($operation['path']) - 1) $node[$key] = $operation['value'];
            else { $node[$key] ??= []; $node = &$node[$key]; }
        }
        unset($node);
    }
    $page['sampleCopyRevision'] = $revision['revision'];
    return $page;
}
