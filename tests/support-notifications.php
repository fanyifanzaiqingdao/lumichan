<?php
// Isolated local MySQL only. No enterprise messages are sent.
$pdo=new PDO('mysql:host=127.0.0.1;port=33079;charset=utf8mb4','root','',[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC]);
$pdo->exec('CREATE DATABASE IF NOT EXISTS lumichan_notification_test');$pdo->exec('USE lumichan_notification_test');
$pdo->exec(file_get_contents(__DIR__.'/../public/api/support-schema.sql'));
$pdo->exec(file_get_contents(__DIR__.'/../public/api/support-notifications-schema.sql'));
$site='https://test.lumichan.com.cn';
function db(){global $pdo;return $pdo;}
function api_config(){global $site;return ['support_public_url'=>$site,'support_wecom_webhook'=>'https://qyapi.weixin.qq.com/cgi-bin/webhook/send?key=unit-test'];}
function support_query($sql,$args=[]){$q=db()->prepare($sql);$q->execute($args);return $q;}
require __DIR__.'/../public/api/_support_notifications.php';
function check($v,$label){if(!$v)throw new RuntimeException($label);echo "PASS $label\n";}
$id=bin2hex(random_bytes(16));
support_query("INSERT INTO support_conversations(id,token_hash,consent_version,created_at,updated_at,expires_at) VALUES (?,?,'test',UTC_TIMESTAMP(),UTC_TIMESTAMP(),DATE_ADD(UTC_TIMESTAMP(),INTERVAL 1 DAY))",[$id,str_repeat('0',64)]);
function queue($reason){global $id;db()->beginTransaction();support_query('SELECT id FROM support_conversations WHERE id=? FOR UPDATE',[$id]);support_notification_queue($id,$reason);db()->commit();}
function job(){global $id;return support_query('SELECT * FROM support_notifications WHERE site_key=? AND conversation_id=?',[support_notification_site(),$id])->fetch();}
$calls=[];$send=function($url,$payload)use(&$calls){$calls[]=$payload;return ['errcode'=>0];};
try{
 check(!job(),'opening empty chat does not create notification');
 queue('first');support_notify($id,$send);support_notify($id,$send);
 check(count($calls)===1 && job()['status']==='sent','first event sends once');
 check(str_contains($calls[0]['markdown']['content'],'网站新咨询'),'first label');
 queue('messages');queue('messages');support_notify($id,$send);
 check(count($calls)===1 && job()['version']-job()['sent_version']===2,'followups merged during cooldown');
 support_query('UPDATE support_notifications SET due_at=UTC_TIMESTAMP() WHERE conversation_id=?',[$id]);support_notify($id,$send);
 check(count($calls)===2 && str_contains($calls[1]['markdown']['content'],'合并待处理事件：2'),'scheduled trailing batch delivered');
 queue('handoff');support_notify($id,$send);check(count($calls)===3,'handoff bypasses cooldown');
 queue('messages');support_query('UPDATE support_notifications SET due_at=UTC_TIMESTAMP() WHERE conversation_id=?',[$id]);
 support_notify($id,function($u,$p)use(&$calls){$calls[]=$p;queue('handoff');return ['errcode'=>0];});
 check(job()['version']>job()['sent_version'] && job()['reason']==='handoff','new handoff survives in-flight send');
 support_notify($id,$send);check(count($calls)===5,'in-flight handoff sent promptly');
 queue('handoff');support_notify($id,function($u,$p)use(&$calls){$calls[]=$p;queue('messages');return ['errcode'=>0];});
 check(job()['reason']==='messages' && strtotime(job()['due_at'].' UTC')>time()+200,'followup during handoff is delayed and relabeled');
 support_query('UPDATE support_notifications SET due_at=UTC_TIMESTAMP() WHERE conversation_id=?',[$id]);support_notify($id,fn()=>['errcode'=>45009]);
 check(job()['status']==='failed' && job()['version']>job()['sent_version'],'failure retains unsent batch');
 for($i=0;$i<4;$i++){support_query('UPDATE support_notifications SET due_at=UTC_TIMESTAMP() WHERE conversation_id=?',[$id]);support_notify($id,fn()=>['errcode'=>45009]);}
 check(job()['attempts']===5,'failed send limited to five attempts');
 $before=count($calls);support_notify($id,$send);check(count($calls)===$before,'retry cap respected');
 $site='https://lumichan.com.cn';support_notify($id,$send);check(count($calls)===$before && !job(),'shared database site isolation');$site='https://test.lumichan.com.cn';
 queue('manual');support_query("UPDATE support_conversations SET state='closed' WHERE id=?",[$id]);support_notify($id,$send);check(count($calls)===$before,'closed chat not notified');
}finally{support_query('DELETE FROM support_conversations WHERE id=?',[$id]);}
