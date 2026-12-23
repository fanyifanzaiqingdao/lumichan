<?php
if (PHP_SAPI !== 'cli') { http_response_code(404); exit; }
require __DIR__.'/_support.php';
$lock=fopen(sys_get_temp_dir().'/lumichan-notify-'.support_notification_site().'.lock','c');
if (!$lock || !flock($lock,LOCK_EX|LOCK_NB)) exit;
if (in_array('--email-only', $argv, true)) {
    echo 'Email follow-up jobs checked: '.support_followup_drain()."\n";
    exit;
}
$jobs=support_query("SELECT n.conversation_id FROM support_notifications n JOIN support_conversations c ON c.id=n.conversation_id WHERE n.site_key=? AND n.version>n.sent_version AND n.attempts<5 AND n.status<>'unconfigured' AND n.due_at<=UTC_TIMESTAMP() AND (n.lease_until IS NULL OR n.lease_until<=UTC_TIMESTAMP()) AND c.state<>'closed' AND c.expires_at>UTC_TIMESTAMP() ORDER BY n.due_at LIMIT 20",[support_notification_site()])->fetchAll();
foreach($jobs as $job) { try { support_notify($job['conversation_id']); } catch(Throwable $e) { error_log('Support notification worker failed'); } }
echo 'Notification jobs checked: '.count($jobs)."\n";

echo 'Email follow-up jobs checked: '.support_followup_drain()."\n";
