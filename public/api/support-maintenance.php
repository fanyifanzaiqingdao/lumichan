<?php
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require __DIR__.'/_support.php';
$deleted=support_cleanup();
echo 'Expired conversations removed: '.$deleted."\n";
