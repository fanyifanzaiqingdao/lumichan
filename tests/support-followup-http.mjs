// Run only against the isolated /tmp/lumi-followup-web API on port 8088.
import assert from 'node:assert/strict'
const base='http://127.0.0.1:8088/api/'
let cookie='',csrf='',token='',id=''
async function api(file,body,kind='staff',status=200){
 const r=await fetch(base+file,{method:body?'POST':'GET',headers:{...(body?{'Content-Type':'application/json'}:{}),...(kind==='staff'?{Cookie:cookie,'X-CSRF-Token':csrf}:{Authorization:'Bearer '+token})},body:body?JSON.stringify(body):undefined})
 if(kind==='staff' && r.headers.get('set-cookie'))cookie=r.headers.get('set-cookie').split(';')[0]
 const d=await r.json();assert.equal(r.status,status,JSON.stringify(d));return d
}
await api('admin-auth.php',{action:'login',password:'local-followup-test'})
csrf=(await api('support-auth.php')).staff.csrf
const start=await api('support.php',{action:'start',consent:true,consent_version:'support-2026-10-22',language:'en'},'visitor',201)
id=start.conversation.id;token=start.token
try{
 await api('support.php',{action:'contact',id,email:'visitor@example.com'},'visitor')
 await api('admin-support.php',{action:'claim',id})
 await api('admin-support.php',{action:'close',id})
 await api('admin-support.php',{action:'reply',id,text:'must not send',request_id:'closed-request-00001'},'staff',400)
 const reopen=await api('admin-support.php',{action:'reopen',id});assert.equal(reopen.conversation.state,'human')
 const payload={action:'reply',id,text:'Welcome back',request_id:'followup-request-00001'}
 const a=await api('admin-support.php',payload);await api('admin-support.php',payload)
 const visitor=await api('support.php?id='+id,null,'visitor')
 assert.equal(visitor.conversation.messages.filter(m=>m.body==='Welcome back').length,1)
 assert.equal(visitor.conversation.state,'human');assert.equal(visitor.conversation.automation.can_call_ai,false)
 const mid=visitor.conversation.messages.find(m=>m.body==='Welcome back').id
 assert.equal(a.conversation.email_notification_status,'pending')
 await api('support.php',{action:'seen',id,message_id:mid},'visitor')
 assert.equal((await api('admin-support.php?id='+id)).conversation.email_notification_status,'read')
 await api('admin-support.php',{action:'reopen',id},'visitor',401)
 console.log('PASS HTTP closed reply blocked; reopen; same visitor token; AI paused; reply idempotency; read suppresses reminder; unauthorized reopen denied')
}finally{await api('admin-support.php',{action:'delete',id})}
