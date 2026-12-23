<?php
// Fixed, isolated local database; mail transport is always mocked.
$pdo=new PDO('mysql:host=127.0.0.1;port=33079;charset=utf8mb4','root','',[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION,PDO::ATTR_DEFAULT_FETCH_MODE=>PDO::FETCH_ASSOC]);
$pdo->exec('CREATE DATABASE IF NOT EXISTS lumichan_followup_test');$pdo->exec('USE lumichan_followup_test');
$pdo->exec(file_get_contents(__DIR__.'/../public/api/support-schema.sql'));
$site='https://test.lumichan.com.cn';$enabled=true;
function db(){global $pdo;return $pdo;}
function api_config(){global $site,$enabled;return ['support_public_url'=>$site,'send_mail'=>$enabled];}
function support_query($s,$a=[]){$q=db()->prepare($s);$q->execute($a);return $q;}
function support_content_language($l){return $l==='zh'?'zh':'en';}
function support_message($id,$role,$body,$author='',$request=null){support_query('INSERT INTO support_messages(conversation_id,role,author,body,request_id,created_at) VALUES(?,?,?,?,?,UTC_TIMESTAMP())',[$id,$role,$author,$body,$request]);}
require __DIR__.'/../public/api/_support_notifications.php';require __DIR__.'/../public/api/_support_followup.php';
function check($v,$msg){if(!$v)throw new RuntimeException($msg);echo "PASS $msg\n";}
function denied($fn){try{$fn();return false;}catch(InvalidArgumentException $e){return true;}}
$id=bin2hex(random_bytes(16));$staff=['email'=>'jin.lu@lumichan.com.cn','can_reply'=>true,'admin'=>false];
support_query("INSERT INTO support_conversations(id,token_hash,consent_version,state,assignee,email,created_at,updated_at,expires_at) VALUES (?,?,'test','closed',?,'visitor@example.com',UTC_TIMESTAMP(),UTC_TIMESTAMP(),DATE_ADD(UTC_TIMESTAMP(),INTERVAL 1 DAY))",[$id,str_repeat('0',64),$staff['email']]);
function row(){global $id;return support_query('SELECT * FROM support_conversations WHERE id=?',[$id])->fetch();}
function job(){global $id;return support_query('SELECT * FROM support_followups WHERE site_key=? AND conversation_id=?',[support_notification_site(),$id])->fetch();}
function due(){global $id;support_query('UPDATE support_followups SET due_at=UTC_TIMESTAMP() WHERE conversation_id=?',[$id]);}
function reply(){global $id;support_message($id,'agent','Private reply','jin.lu@lumichan.com.cn');support_followup_queue($id);return job()['message_id'];}
$calls=[];$send=function($to,$subject,$body)use(&$calls){$calls[]=[$to,$subject,$body];return true;};
try{
 check(denied(fn()=>support_reopen(row(),['email'=>$staff['email'],'can_reply'=>false])),'read-only user denied');
 check(denied(fn()=>support_reopen(row(),['email'=>'other@lumichan.com.cn','can_reply'=>true,'admin'=>false])),'other assignee denied');
 support_reopen(row(),$staff);check(row()['state']==='human' && row()['assignee']===$staff['email'],'reopen claims and pauses AI');
 $count=support_query('SELECT COUNT(*) FROM support_messages WHERE conversation_id=?',[$id])->fetchColumn();support_reopen(row(),$staff);
 check(support_query('SELECT COUNT(*) FROM support_messages WHERE conversation_id=?',[$id])->fetchColumn()===$count,'reopen retry creates no duplicate event');
 support_followup_register($id);
 $site='https://lumichan.com.cn';
 support_message($id,'agent','Reply from a different site');support_followup_queue($id);
 check(!job(),'a reply cannot enroll an email saved on another site');
 $site='https://test.lumichan.com.cn';
 $mid=reply();support_followup_register($id);check(job()['status']==='pending','saving the same email cannot reset a pending reminder');support_followup_send($id,$send);check(!$calls,'initial read grace');
 support_followup_seen($id,$mid+999);check(job()['seen_id']===0,'cannot mark a future message read');
 support_followup_seen($id,$mid);due();support_followup_send($id,$send);check(!$calls && job()['status']==='read','online seen suppresses email');
 reply();due();support_followup_send($id,$send);support_followup_send($id,$send);check(count($calls)===1 && job()['status']==='sent','unread reply emails once');
 check(!str_contains($calls[0][2],'Private reply') && str_contains($calls[0][2],'/traveler?chat=1'),'mail excludes transcript and uses safe return URL');
 reply();reply();support_followup_send($id,$send);check(count($calls)===1,'followups merged within cooldown');
 due();support_followup_send($id,function($a,$b,$c)use($send){reply();return $send($a,$b,$c);});
 check(job()['message_id']>job()['sent_id'] && job()['status']==='pending','new reply survives in-flight mail');
 due();support_followup_send($id,fn()=>false);check(job()['status']==='failed','SMTP failure recorded');
 for($i=0;$i<4;$i++){due();support_followup_send($id,fn()=>false);}check(job()['attempts']===5,'retry bounded');
 $before=count($calls);due();support_followup_send($id,$send);check(count($calls)===$before,'failed job does not retry indefinitely');
 reply();due();$site='https://lumichan.com.cn';support_followup_send($id,$send);check(count($calls)===$before,'shared database site isolation');$site='https://test.lumichan.com.cn';
 support_query("UPDATE support_conversations SET email='' WHERE id=?",[$id]);support_followup_send($id,$send);check(job()['status']==='skipped','removed email prevents notification');
 support_query("UPDATE support_conversations SET email='visitor@example.com' WHERE id=?",[$id]);reply();due();$enabled=false;support_followup_send($id,$send);check(job()['status']==='unconfigured','disabled SMTP explicit status');$enabled=true;
 reply();due();support_query("UPDATE support_conversations SET expires_at=DATE_SUB(UTC_TIMESTAMP(),INTERVAL 1 DAY),state='closed' WHERE id=?",[$id]);
 check(denied(fn()=>support_reopen(row(),$staff)),'expired conversation cannot reopen');support_followup_send($id,$send);check(job()['status']==='skipped','expired conversation not emailed');
}finally{support_query('DELETE FROM support_conversations WHERE id=?',[$id]);}
