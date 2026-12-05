// Owner-controlled production refunds and cancellation confirmations.
// Refunds require an owner-authorised, immutable database cancellation job.
import nodemailer from 'npm:nodemailer@10.6.3';
const SITE='https://tatrycupcio.uk',UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
const fail=(message:string):never=>{throw Error(message)};
type Options={env:(name:string)=>string|undefined;fetch?:typeof fetch;transport?:()=>any};
export function makeFinanceHandler(options:Options){
 const env=options.env,request=options.fetch||fetch,base=(env('SUPABASE_URL')||'').replace(/\/$/,''),service=env('SUPABASE_SERVICE_ROLE_KEY')||'',anon=env('SUPABASE_ANON_KEY')||'';let transport:any=null;
 async function limited(input:Request|Response,max:number){const reader=input.body?.getReader();if(!reader)return new Uint8Array();const chunks:Uint8Array[]=[];let size=0;while(true){const r=await reader.read();if(r.done)break;size+=r.value.length;if(size>max){await reader.cancel();fail('invalid_request')}chunks.push(r.value)}const all=new Uint8Array(size);let at=0;for(const c of chunks){all.set(c,at);at+=c.length}return all;}
 async function json(url:string,init:RequestInit={},error='operation_failed'){const r=await request(url,{...init,signal:AbortSignal.timeout(20000)});const bytes=await limited(r,256*1024);let data:any;try{data=JSON.parse(new TextDecoder().decode(bytes)||'null')}catch{fail(error)}if(!r.ok)fail(error);return data;}
 async function rpc(name:string,args:any,token?:string){return json(base+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:token?anon:service,Authorization:'Bearer '+(token||service),'Content-Type':'application/json'},body:JSON.stringify(args)});}
 async function owner(req:Request){const token=req.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];if(!token||token.length>8192||token===service||token===anon)fail('sign_in_required');const user=await json(base+'/auth/v1/user',{headers:{apikey:anon,Authorization:'Bearer '+token}},'sign_in_required');if(!UUID.test(user?.id||'')||!user.email_confirmed_at)fail('sign_in_required');if(await rpc('cfa_is_owner',{},token)!==true)fail('owner_required');return token;}
 function mailTransport(){if(transport)return transport;if(options.transport)return transport=options.transport();const host=env('CFA_SMTP_HOST')?.trim(),port=Number(env('CFA_SMTP_PORT')),user=env('CFA_SMTP_USER')?.trim(),pass=env('CFA_SMTP_PASSWORD')?.replace(/\s/g,''),from=env('CFA_MAIL_FROM')?.trim();if(!host||![465,587].includes(port)||!user||!pass||!from||!/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(from))fail('smtp_configuration');return transport=nodemailer.createTransport({host,port,secure:port===465,requireTLS:port===587,auth:{user,pass},tls:{minVersion:'TLSv1.2'},connectionTimeout:15000,greetingTimeout:15000,socketTimeout:25000});}
 async function deliver(id:string,secret?:string){const claim=await rpc('cfa_cancel_claim_mail',{p_id:id,p_secret:secret||null});if(!claim)return;try{const sent=await mailTransport().sendMail({from:env('CFA_MAIL_FROM'),to:claim.recipient,replyTo:'reservations@tatrycupcio.uk',subject:'Booking cancelled / Rezervácia zrušená',text:claim.body,messageId:'<cfa-cancel-'+claim.id+'@tatrycupcio.uk>',disableFileAccess:true,disableUrlAccess:true});if(!sent.accepted?.length)throw Error();}catch{transport?.close?.();transport=null;await rpc('cfa_cancel_finish_mail',{p_id:id,p_lock:claim.lock_token,p_success:false});return;}await rpc('cfa_cancel_finish_mail',{p_id:id,p_lock:claim.lock_token,p_success:true});}
 async function square(path:string,method='GET',body?:any){const access=env('SQUARE_PRODUCTION_ACCESS_TOKEN')?.trim();if(!access)fail('production_not_configured');return json('https://connect.squareup.com'+path,{method,headers:{Authorization:'Bearer '+access,'Square-Version':'2026-11-18','Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)},'square_unavailable');}
 async function job(id:string){if(!UUID.test(id||''))fail('invalid_request');const u=new URL(base+'/rest/v1/cfa_refund_jobs');u.searchParams.set('id','eq.'+id);u.searchParams.set('select','*');return (await json(u.href,{headers:{apikey:service,Authorization:'Bearer '+service}}))?.[0]||null;}
 async function notice(id:string){const m=await rpc('cfa_refund_notice_claim',{p_id:id});if(!m)return;const amount='GBP '+(Number(m.refund_pence)/100).toFixed(2),done=m.status==='completed';
 const text='Booking / Rezervácia: '+m.booking_number+'\n\n'+(done?'Refund completed by Square / Vrátenie dokončené cez Square: '+amount+'\nYour bank determines when the money appears in your account. / Termín pripísania peňazí určuje vaša banka.':'The refund has not been completed and requires organiser attention. / Vrátenie peňazí nebolo dokončené a vyžaduje kontrolu organizátorom.\nApproved refund / Schválené vrátenie: '+amount)+'\n\nThe booking remains cancelled and the ticket is invalid. / Rezervácia zostáva zrušená a vstupenka neplatí.\nReason / Dôvod: '+m.reason+'\n\nTatry Cup Community Organisation CIO | Charity 1216952 | reservations@tatrycupcio.uk';
 const sent=await mailTransport().sendMail({from:env('CFA_MAIL_FROM'),to:{address:m.recipient,name:''},replyTo:'reservations@tatrycupcio.uk',subject:done?'Refund confirmation / Potvrdenie vrátenia peňazí':'Refund update / Stav vrátenia peňazí',text,messageId:'<cfa-refund-'+m.id+'-'+m.status+'@tatrycupcio.uk>',disableFileAccess:true,disableUrlAccess:true});if(!sent.accepted?.length)fail('mail_failed');await rpc('cfa_refund_notice_finish',{p_id:m.id,p_lock:m.lock});}
 async function refund(id:string){let j=await job(id);if(!j)return;
 if(['queued','pending'].includes(j.status)){
 const p=(await square('/v2/payments/'+encodeURIComponent(j.payment_id))).payment;
 const money=p?.total_money||p?.amount_money;
 if(p?.id!==j.payment_id||p.status!=='COMPLETED'||p.location_id!==j.location_id||j.location_id!==env('SQUARE_PRODUCTION_LOCATION_ID')?.trim()||money?.currency!=='GBP'||Number(money?.amount)!==Number(j.paid_pence))fail('refund_mismatch');
 const marker='CFA cancellation '+j.id;let r:any;
 if(j.square_refund_id)r=(await square('/v2/refunds/'+encodeURIComponent(j.square_refund_id))).refund;
 else{
  // Recover an accepted refund after a lost response before considering another request.
  if(Number(p.refunded_money?.amount||0)>0){for(const rid of (p.refund_ids||[]).slice(0,20)){const candidate=(await square('/v2/refunds/'+encodeURIComponent(rid))).refund;if(candidate?.reason===marker){r=candidate;break;}}
   if(!r){await rpc('cfa_set_refund_result',{p_id:j.id,p_refund:null,p_status:'review',p_payment:j.payment_id,p_location:j.location_id,p_pence:j.refund_pence});try{await notice(id)}catch{}return;}}
  if(!r)r=(await square('/v2/refunds','POST',{idempotency_key:j.id,payment_id:j.payment_id,amount_money:{amount:Number(j.refund_pence),currency:'GBP'},reason:marker})).refund;
 }
 if(!r?.id||r.payment_id!==j.payment_id||r.location_id!==j.location_id||r.amount_money?.currency!=='GBP'||Number(r.amount_money.amount)!==Number(j.refund_pence)||!['PENDING','COMPLETED','FAILED','REJECTED'].includes(r.status))fail('refund_mismatch');
 await rpc('cfa_set_refund_result',{p_id:j.id,p_refund:r.id,p_status:r.status==='COMPLETED'?'completed':r.status==='PENDING'?'pending':'failed',p_payment:r.payment_id,p_location:r.location_id,p_pence:Number(r.amount_money.amount)});
 }
 try{await notice(id)}catch{}
 }
 return async(req:Request)=>{const origin=req.headers.get('origin'),headers:Record<string,string>={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Vary':'Origin','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info'};if(origin===SITE||origin==='https://www.tatrycupcio.uk')headers['Access-Control-Allow-Origin']=origin;const reply=(status:number,data:any)=>new Response(JSON.stringify(data),{status,headers});if(origin&&origin!==SITE&&origin!=='https://www.tatrycupcio.uk')return reply(403,{error:'origin_not_allowed'});if(req.method==='OPTIONS')return new Response(null,{status:204,headers});if(req.method!=='POST')return reply(405,{error:'method_not_allowed'});
 try{if(!base||!service||!anon)fail('server_configuration');let body:any;try{body=JSON.parse(new TextDecoder().decode(await limited(req,8192)))}catch{fail('invalid_request')}
 if(body?.action==='cancellation_mail'){if(!UUID.test(body.id||'')||!UUID.test(body.token||''))fail('invalid_request');await deliver(body.id,body.token);return reply(200,{ok:true});}
 if(body?.action==='refund_worker'){const j=await job(body.id);if(!j||!UUID.test(body.token||'')||j.worker_secret!==body.token)fail('not_found');await refund(j.id);return reply(200,{ok:true});}
 const token=await owner(req);
 if(body?.action==='cancel_booking'){
 if(!/^[1-9][0-9]{0,18}$/.test(String(body.booking_id))||typeof body.reason!=='string'||body.reason.trim().length<1||body.reason.length>1000||typeof body.percent!=='number'||!Number.isFinite(body.percent)||body.percent<0||body.percent>100)fail('invalid_request');
 const pre=await rpc('cfa_refund_preview',{p_booking:String(body.booking_id)},token);if(!pre)fail('not_found');
 if(!pre.already_cancelled&&Number(pre.paid_pence)>0){const p=(await square('/v2/payments/'+encodeURIComponent(pre.payment_id||''))).payment;const money=p?.total_money||p?.amount_money;if(p?.id!==pre.payment_id||p.status!=='COMPLETED'||p.location_id!==pre.location_id||p.location_id!==env('SQUARE_PRODUCTION_LOCATION_ID')?.trim()||money?.currency!=='GBP'||Number(money?.amount)!==Number(pre.paid_pence)||Number(p.refunded_money?.amount||0)>0)fail('refund_mismatch');}
 const c=await rpc('cfa_admin_cancel_booking',{p_booking:String(body.booking_id),p_percent:body.percent,p_reason:body.reason.trim()},token);try{await deliver(c.id)}catch{}try{await refund(c.id)}catch{}const j=await job(c.id);return reply(200,{ok:true,...c,refund_job_status:j?.status||'not_required'});
 }
 if(body?.action==='refund_status'){if(!UUID.test(body.id||''))fail('invalid_request');await refund(body.id);const j=await job(body.id);if(!j)fail('not_found');return reply(200,{ok:true,status:j.status,refund_pence:j.refund_pence});}

 if(body?.action==='cancellation_status'){if(!UUID.test(body.id||''))fail('invalid_request');await deliver(body.id);const u=new URL(base+'/rest/v1/cfa_booking_cancellations');u.searchParams.set('id','eq.'+body.id);u.searchParams.set('select','mail_state,sent_at');const rows=await json(u.href,{headers:{apikey:service,Authorization:'Bearer '+service}});if(!rows?.[0])fail('not_found');return reply(200,{ok:true,...rows[0]});}
 if(body?.action==='check'){
 const access=env('SQUARE_PRODUCTION_ACCESS_TOKEN')?.trim(),loc=env('SQUARE_PRODUCTION_LOCATION_ID')?.trim();
 const present={access_token_present:!!access,location_id_present:!!loc};
 if(!access||!loc)return reply(200,{ok:true,environment:'production',payment_created:false,...present,connection_ready:false,checkout_enabled:false});
 if(!/^[A-Za-z0-9_-]{1,192}$/.test(loc))fail('production_location_invalid');
 const result=await json('https://connect.squareup.com/v2/locations/'+encodeURIComponent(loc),{headers:{Authorization:'Bearer '+access,'Square-Version':'2026-11-18'}},'production_connection_failed');
 const l=result.location;if(!l||l.id!==loc||l.status!=='ACTIVE'||l.currency!=='GBP'||l.country!=='GB')fail('production_location_invalid');
 const cardReady=Array.isArray(l.capabilities)&&l.capabilities.includes('CREDIT_CARD_PROCESSING');
 return reply(200,{ok:true,environment:'production',payment_created:false,...present,connection_ready:true,card_processing_ready:cardReady,checkout_enabled:false,business_name:String(l.business_name||l.name||''),currency:l.currency,country:l.country});
 }
 return reply(400,{error:'invalid_request'});
 }catch(e){const message=e instanceof Error?e.message:'';const code=['square_unavailable','refund_mismatch','production_not_configured','sign_in_required','owner_required','server_configuration','smtp_configuration','invalid_request','not_found','production_connection_failed','production_location_invalid'].includes(message)?message:'operation_failed';return reply(code==='sign_in_required'?401:code==='owner_required'?403:400,{error:code});}
 };
}
if(typeof Deno!=='undefined')Deno.serve(makeFinanceHandler({env:name=>Deno.env.get(name)}));
