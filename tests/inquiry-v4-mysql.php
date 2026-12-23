<?php
// Isolated Unix-socket database only. Never load live config or send notifications.
declare(strict_types=1);
require __DIR__.'/../public/api/_inquiry.php';
$socket=$argv[1]??'';
if(!str_starts_with($socket,'/tmp/lumichan-mysql-v4.')) throw new RuntimeException('Use a disposable test socket');
$p=new PDO('mysql:unix_socket='.$socket,'root','',[PDO::ATTR_ERRMODE=>PDO::ERRMODE_EXCEPTION]);
$p->exec('CREATE DATABASE IF NOT EXISTS inquiry_v4_test');$p->exec('USE inquiry_v4_test');
$sql=file_get_contents(__DIR__.'/../public/api/schema.sql');
preg_match('/CREATE TABLE IF NOT EXISTS `inquiries`.*?; /s',$sql,$match);
if(!$match) preg_match('/CREATE TABLE IF NOT EXISTS `inquiries`.*?;/s',$sql,$match);
$p->exec(str_replace('`travelers` smallint unsigned DEFAULT NULL','`travelers` smallint unsigned NOT NULL',$match[0]));
$p->exec(file_get_contents(__DIR__.'/../public/api/migrate-inquiry-v4.sql'));
$input=['request_id'=>'12345678-1234-4234-8234-123456789abc','name'=>'QA Visitor','email'=>'qa@example.invalid','country'=>'Singapore','preferred_contact'=>'Email','travelers'=>null,'travel_dates'=>'','privacy_consent'=>true,'consent_version'=>'qa','source_page'=>'/traveler/contact','language'=>'en'];
$r=inquiry_validate($input);$cols=array_keys($r);
$q=$p->prepare('INSERT INTO inquiries(inquiry_id,created_at,consent_at,'.implode(',',$cols).') VALUES (?,UTC_TIMESTAMP(),UTC_TIMESTAMP(),'.implode(',',array_fill(0,count($cols),'?')).')');
$q->execute(array_merge(['qa-v4'],array_values($r)));
$row=$p->query("SELECT travelers,travel_dates,country FROM inquiries WHERE inquiry_id='qa-v4'")->fetch(PDO::FETCH_ASSOC);
if($row['travelers']!==null||$row['travel_dates']!==''||$row['country']!=='Singapore')throw new RuntimeException('Optional fields not stored correctly');
try{$q->execute(array_merge(['qa-duplicate'],array_values($r)));throw new RuntimeException('Duplicate accepted');}catch(PDOException $e){if($e->getCode()!=='23000')throw $e;}
echo "PASS: MySQL migration, optional-field persistence, unique request protection (isolated database).\n";
