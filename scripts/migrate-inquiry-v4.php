<?php
/** Run on the intended server: php scripts/migrate-inquiry-v4.php [--apply] */
declare(strict_types=1);
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require __DIR__.'/../public/api/_lib.php';
$pdo = db();
$column = $pdo->query("SHOW COLUMNS FROM inquiries LIKE 'travelers'")->fetch();
if (!$column) throw new RuntimeException('inquiries.travelers is missing; install the schema first.');
if ($column['Null'] === 'YES') { echo "Already migrated: travelers permits NULL.\n"; exit; }
if (!in_array('--apply', $argv, true)) { echo "Pending: make travelers nullable. Existing rows will be preserved. Run with --apply to migrate.\n"; exit; }
$pdo->exec('ALTER TABLE inquiries MODIFY travelers SMALLINT UNSIGNED NULL DEFAULT NULL');
echo "Migrated: travelers permits NULL. Existing values preserved.\n";
