<?php
// Queue mutations run under the parent conversation lock, alongside message writes.
function support_notification_site(): string {
    return hash('sha256', rtrim(api_config()['support_public_url'] ?? '', '/'));
}
function support_notification_queue(string $id, string $reason): void {
    if (!in_array($reason, ['first','handoff','messages','manual'], true)) throw new InvalidArgumentException('Invalid notification');
    $urgent = $reason !== 'messages';
    support_query("INSERT INTO support_notifications (site_key,conversation_id,reason,due_at) VALUES (?,?,?,UTC_TIMESTAMP()) ON DUPLICATE KEY UPDATE
      reason=IF(? OR version=sent_version,VALUES(reason),reason),
      due_at=IF(?,UTC_TIMESTAMP(),IF(version>sent_version,due_at,GREATEST(UTC_TIMESTAMP(),COALESCE(DATE_ADD(last_sent_at,INTERVAL 5 MINUTE),UTC_TIMESTAMP())))),
      version=version+1,status='pending',attempts=0", [support_notification_site(),$id,$reason,$urgent?1:0,$urgent?1:0]);
}
function support_notification_status(string $id, string $fallback): string {
    return support_query('SELECT status FROM support_notifications WHERE site_key=? AND conversation_id=?',[support_notification_site(),$id])->fetchColumn() ?: $fallback;
}
function support_notification_content(string $id, string $reason, int $count): string {
    $base = rtrim(api_config()['support_public_url'] ?? '', '/');
    $heading = ['first'=>'网站新咨询','handoff'=>'客户明确请求人工接待','messages'=>'网站咨询有后续消息','manual'=>'客服手动提醒'][$reason] ?? '网站咨询提醒';
    $site = parse_url($base, PHP_URL_HOST) ?: 'Lumichan';
    if (str_starts_with($site,'test.')) $heading='[测试站] '.$heading;
    return "**{$heading}**\n站点：{$site}\n会话：".substr($id,0,8)."\n合并待处理事件：{$count}\n[查看并回复]({$base}/support?conversation={$id})\n请登录客服工作台查看。";
}
function support_notify(string $id, ?callable $transport = null): void {
    $site = support_notification_site(); $lease = bin2hex(random_bytes(16));
    db()->beginTransaction();
    try {
        $conversation = support_query('SELECT state,expires_at FROM support_conversations WHERE id=? FOR UPDATE',[$id])->fetch();
        $job = support_query('SELECT *, due_at<=UTC_TIMESTAMP() AS ready, (lease_until IS NULL OR lease_until<=UTC_TIMESTAMP()) AS free FROM support_notifications WHERE site_key=? AND conversation_id=? FOR UPDATE',[$site,$id])->fetch();
        if (!$conversation || !$job || $conversation['state']==='closed' || strtotime($conversation['expires_at'].' UTC')<=time() || !$job['ready'] || !$job['free'] || $job['version'] <= $job['sent_version'] || $job['attempts']>=5 || $job['status']==='unconfigured') { db()->commit(); return; }
        support_query("UPDATE support_notifications SET lease_token=?,lease_until=DATE_ADD(UTC_TIMESTAMP(),INTERVAL 1 MINUTE),attempts=attempts+1,status='sending' WHERE site_key=? AND conversation_id=?",[$lease,$site,$id]);
        db()->commit();
    } catch (Throwable $e) { if(db()->inTransaction())db()->rollBack(); throw $e; }
    $config = api_config(); $hook = $config['support_wecom_webhook'] ?? ''; $base = $config['support_public_url'] ?? '';
    $status = 'unconfigured';
    if (preg_match('~^https://qyapi\.weixin\.qq\.com/cgi-bin/webhook/send\?key=[a-zA-Z0-9_-]+$~',$hook) && filter_var($base,FILTER_VALIDATE_URL) && str_starts_with($base,'https://')) {
        $status='failed';
        try {
            $payload=['msgtype'=>'markdown','markdown'=>['content'=>support_notification_content($id,$job['reason'],(int)$job['version']-(int)$job['sent_version'])]];
            $result = $transport ? $transport($hook,$payload) : support_notification_send($hook,$payload);
            if (($result['errcode'] ?? -1)===0) $status='sent';
        } catch (Throwable $e) { /* Do not log credentials or message contents. */ }
    }
    // A concurrent message/handoff increments version. Acknowledge only the claimed batch.
    support_query("UPDATE support_notifications SET
      status=IF(version>?,'pending',?),
      due_at=IF(version>? AND reason IN ('handoff','manual') AND reason<>?,UTC_TIMESTAMP(),DATE_ADD(UTC_TIMESTAMP(),INTERVAL 5 MINUTE)),
      reason=IF(version>? AND reason=?,'messages',reason),
      sent_version=IF(?='sent',?,sent_version),last_sent_at=IF(?='sent',UTC_TIMESTAMP(),last_sent_at),
      attempts=IF(version>? OR ?='sent',0,attempts),lease_token=NULL,lease_until=NULL
      WHERE site_key=? AND conversation_id=? AND lease_token=?",
      [$job['version'],$status,$job['version'],$job['reason'],$job['version'],$job['reason'],$status,$job['version'],$status,$job['version'],$status,$site,$id,$lease]);
}
function support_notification_send(string $hook,array $payload): ?array {
    $ch=curl_init($hook);
    curl_setopt_array($ch,[CURLOPT_RETURNTRANSFER=>true,CURLOPT_POST=>true,CURLOPT_HTTPHEADER=>['Content-Type: application/json'],CURLOPT_POSTFIELDS=>json_encode($payload,JSON_UNESCAPED_UNICODE),CURLOPT_CONNECTTIMEOUT=>2,CURLOPT_TIMEOUT=>5,CURLOPT_FOLLOWLOCATION=>false]);
    $raw=curl_exec($ch);$http=curl_getinfo($ch,CURLINFO_HTTP_CODE);curl_close($ch);
    return is_string($raw) && $http>=200 && $http<300 ? json_decode($raw,true) : null;
}
function support_notify_after_response(string $id): void {
    register_shutdown_function(static function() use ($id) {
        if (function_exists('fastcgi_finish_request')) fastcgi_finish_request();
        try { support_notify($id); } catch (Throwable $e) { error_log('Support notification deferred to scheduled worker'); }
    });
}
