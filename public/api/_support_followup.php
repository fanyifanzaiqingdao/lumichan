<?php
// All state transitions share the parent conversation lock with staff and visitor messages.
function support_reopen(array $row, array $staff): void {
    if (empty($staff['can_reply'])) throw new InvalidArgumentException('Read-only access');
    if ($row['state']==='human' && $row['assignee']===$staff['email']) return;
    if ($row['state']!=='closed') throw new InvalidArgumentException('Only closed conversations can be reopened');
    if ($row['assignee']!=='' && $row['assignee']!==$staff['email'] && empty($staff['admin'])) throw new InvalidArgumentException('Only the previous assignee or an administrator can reopen this conversation');
    if (strtotime($row['expires_at'].' UTC')<=time()) throw new InvalidArgumentException('Conversation expired');
    support_query("UPDATE support_conversations SET state='human',assignee=?,updated_at=UTC_TIMESTAMP() WHERE id=?",[$staff['email'],$row['id']]);
    support_message($row['id'],'system',support_content_language($row['language'])==='zh'?'Lumichan 团队已重新接待此会话，你可以继续回复。AI 自动回复已暂停。':'The Lumichan team has reopened this conversation. You can reply here; automated replies are paused.');
}
// A staff reply can only schedule a reminder on the site where the visitor saved an email.
// The conversation and staff inbox can be shared between sites.
function support_followup_register(string $id): void {
    support_query("INSERT INTO support_followups (site_key,conversation_id) VALUES (?,?) ON DUPLICATE KEY UPDATE conversation_id=conversation_id",[support_notification_site(),$id]);
}
function support_followup_queue(string $id): void {
    $last=(int)support_query("SELECT MAX(id) FROM support_messages WHERE conversation_id=? AND role='agent'",[$id])->fetchColumn();
    if (!$last) return;
    support_query("UPDATE support_followups SET
        due_at=IF(status='pending',due_at,GREATEST(DATE_ADD(UTC_TIMESTAMP(),INTERVAL 1 MINUTE),COALESCE(DATE_ADD(last_sent_at,INTERVAL 10 MINUTE),UTC_TIMESTAMP()))),
        message_id=GREATEST(message_id,?),status='pending',attempts=0 WHERE site_key=? AND conversation_id=?",[$last,support_notification_site(),$id]);
}
function support_followup_seen(string $id,int $seen): void {
    // A caller cannot acknowledge future/foreign/non-agent message IDs.
    if (!$seen || !support_query("SELECT id FROM support_messages WHERE conversation_id=? AND id=? AND role='agent'",[$id,$seen])->fetchColumn()) return;
    support_query("UPDATE support_followups SET seen_id=GREATEST(seen_id,?),status=IF(message_id<=? AND status IN ('pending','failed','unconfigured'),'read',status) WHERE site_key=? AND conversation_id=?",[$seen,$seen,support_notification_site(),$id]);
}
function support_followup_status(string $id): string {
    return support_query('SELECT status FROM support_followups WHERE site_key=? AND conversation_id=?',[support_notification_site(),$id])->fetchColumn() ?: 'none';
}
function support_followup_send(string $id,?callable $send=null): void {
    $site=support_notification_site(); $lease=bin2hex(random_bytes(16));
    db()->beginTransaction();
    try {
        $row=support_query('SELECT * FROM support_conversations WHERE id=? FOR UPDATE',[$id])->fetch();
        $job=support_query('SELECT *,due_at<=UTC_TIMESTAMP() AS ready,(lease_until IS NULL OR lease_until<=UTC_TIMESTAMP()) AS free FROM support_followups WHERE site_key=? AND conversation_id=? FOR UPDATE',[$site,$id])->fetch();
        if (!$row || !$job || !$job['ready'] || !$job['free'] || !in_array($job['status'],['pending','failed','sending'],true) || $job['attempts']>=5 || $job['message_id']<=max($job['seen_id'],$job['sent_id'])) { db()->commit(); return; }
        if (strtotime($row['expires_at'].' UTC')<=time() || !filter_var($row['email'],FILTER_VALIDATE_EMAIL)) {
            support_query("UPDATE support_followups SET status='skipped' WHERE site_key=? AND conversation_id=?",[$site,$id]);db()->commit();return;
        }
        $base=rtrim((string)(api_config()['support_public_url']??''),'/');
        if (empty(api_config()['send_mail']) || !filter_var($base,FILTER_VALIDATE_URL) || !str_starts_with($base,'https://')) {
            support_query("UPDATE support_followups SET status='unconfigured' WHERE site_key=? AND conversation_id=?",[$site,$id]);db()->commit();return;
        }
        support_query("UPDATE support_followups SET status='sending',attempts=attempts+1,lease_token=?,lease_until=DATE_ADD(UTC_TIMESTAMP(),INTERVAL 2 MINUTE) WHERE site_key=? AND conversation_id=?",[$lease,$site,$id]);db()->commit();
    } catch(Throwable $e) { if(db()->inTransaction())db()->rollBack();throw $e; }
    $zh=support_content_language($row['language'])==='zh';
    $url=$base.'/traveler?chat=1';
    $subject=$zh?'Lumichan 客服有新回复':'A new reply from Lumichan';
    // No transcript, contact details, or bearer tokens in email URLs.
    $body=$zh?"Lumichan 团队已回复你的咨询。\n\n请使用之前咨询的浏览器打开：\n{$url}\n\n如果更换了设备或浏览器，请直接回复此邮件联系团队。\n聊天记录自创建起保留 30 天；过期后请通过邮件继续联系。\n这是一封咨询跟进提醒。":"The Lumichan team has replied to your enquiry.\n\nOpen this link in the browser you used for your chat:\n{$url}\n\nIf you are on a different device or browser, reply to this email to contact our team.\nChat records are kept for 30 days from creation. After expiry, please continue by email.\nThis is a follow-up to your enquiry.";
    try { $ok=$send?$send($row['email'],$subject,$body):api_send_mail($row['email'],$subject,$body,SUPPORT_EMAIL); } catch(Throwable $e) { $ok=false; }
    support_query("UPDATE support_followups SET
        status=IF(message_id>?,IF(message_id<=seen_id,'read','pending'),?),
        sent_id=IF(?,GREATEST(sent_id,?),sent_id),last_sent_at=IF(?,UTC_TIMESTAMP(),last_sent_at),
        attempts=IF(message_id>? OR ?,0,attempts),due_at=DATE_ADD(UTC_TIMESTAMP(),INTERVAL 10 MINUTE),lease_token=NULL,lease_until=NULL
        WHERE site_key=? AND conversation_id=? AND lease_token=?",[$job['message_id'],$ok?'sent':'failed',$ok?1:0,$job['message_id'],$ok?1:0,$job['message_id'],$ok?1:0,$site,$id,$lease]);
}
function support_followup_drain(): int {
    $jobs=support_query("SELECT conversation_id FROM support_followups WHERE site_key=? AND status IN ('pending','failed','sending') AND attempts<5 AND due_at<=UTC_TIMESTAMP() AND (lease_until IS NULL OR lease_until<=UTC_TIMESTAMP()) AND message_id>GREATEST(seen_id,sent_id) ORDER BY due_at LIMIT 20",[support_notification_site()])->fetchAll();
    foreach($jobs as $job) support_followup_send($job['conversation_id']);
    return count($jobs);
}
