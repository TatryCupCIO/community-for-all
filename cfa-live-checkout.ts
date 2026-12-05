import nodemailer from 'npm:nodemailer@10.6.3';
// Production hosted checkout. The database owns amount, inventory and payment state.
const SITE='https://tatrycupcio.uk',API='https://connect.squareup.com',VERSION='2026-11-18';
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i,ID=/^[A-Za-z0-9_-]{1,192}$/;
const fail=(message:string):never=>{throw Error(message)};
type Options={env:(name:string)=>string|undefined;fetch?:typeof fetch;transport?:()=>any};
export function makeLiveCheckoutHandler(options:Options){
 const env=options.env,request=options.fetch||fetch,base=(env('SUPABASE_URL')||'').replace(/\/$/,''),service=env('SUPABASE_SERVICE_ROLE_KEY')||'',anon=env('SUPABASE_ANON_KEY')||'';
 const webhookURL=base+'/functions/v1/cfa-live-checkout?square-webhook=1';
 async function limited(input:Request|Response,max:number){const reader=input.body?.getReader();if(!reader)return new Uint8Array();const chunks:Uint8Array[]=[];let size=0;while(true){const r=await reader.read();if(r.done)break;size+=r.value.length;if(size>max){await reader.cancel();fail('invalid_request')}chunks.push(r.value)}const b=new Uint8Array(size);let at=0;for(const c of chunks){b.set(c,at);at+=c.length}return b;}
 async function json(url:string,init:RequestInit={},code='operation_failed'){const r=await request(url,{...init,signal:AbortSignal.timeout(20000)});let data:any;try{data=JSON.parse(new TextDecoder().decode(await limited(r,2*1024*1024))||'null')}catch{fail(code)}if(!r.ok){const m=String(data?.message||'');fail(SAFE.has(m)?m:code)}return data;}
 async function rpc(name:string,args:any,token?:string){return json(base+'/rest/v1/rpc/'+name,{method:'POST',headers:{apikey:token?anon:service,Authorization:'Bearer '+(token||service),'Content-Type':'application/json'},body:JSON.stringify(args)});}
 async function db(table:string,params:Record<string,string>,body?:any){const u=new URL(base+'/rest/v1/'+table);for(const [k,v]of Object.entries(params))u.searchParams.set(k,v);return json(u.href,{method:body===undefined?'GET':'PATCH',headers:{apikey:service,Authorization:'Bearer '+service,'Content-Type':'application/json',Prefer:'return=representation'},body:body===undefined?undefined:JSON.stringify(body)});}
 async function square(path:string,method='GET',body?:any){const token=env('SQUARE_PRODUCTION_ACCESS_TOKEN')?.trim();if(!token)fail('production_not_configured');return json(API+path,{method,headers:{Authorization:'Bearer '+token,'Square-Version':VERSION,'Content-Type':'application/json'},body:body===undefined?undefined:JSON.stringify(body)},'square_unavailable');}
 async function config(){return (await db('cfa_live_payment_settings',{id:'eq.true',select:'*'}))?.[0]||fail('database_setup_required');}
 async function authenticate(req:Request){const token=req.headers.get('authorization')?.match(/^Bearer\s+(.+)$/i)?.[1];if(!token||token.length>8192||token===service||token===anon)fail('sign_in_required');const user=await json(base+'/auth/v1/user',{headers:{apikey:anon,Authorization:'Bearer '+token}},'sign_in_required');if(!UUID.test(user?.id||'')||!user.email_confirmed_at)fail('sign_in_required');return {user,token};}
 async function order(id:string,donation=false){if(!UUID.test(id||''))fail('invalid_request');return (await db(donation?'cfa_donation_checkouts':'cfa_live_checkouts',{id:'eq.'+id,select:'*'}))?.[0]||fail('not_found');}
 async function own(id:string,token:string){if(!UUID.test(id||''))fail('invalid_request');if(!await rpc('cfa_live_checkout_for_user',{p_id:id},token))fail('not_found');return order(id);}
 async function ensureLink(s:any,donation=false){if(s.square_order_id||!['creating','awaiting_payment'].includes(s.status))return s;const c=await config();if(!c.configured_at)fail('live_checkout_not_ready');const loc=env('SQUARE_PRODUCTION_LOCATION_ID')?.trim();if(loc!==c.location_id||!ID.test(loc||''))fail('production_not_configured');
 const r=await square('/v2/online-checkout/payment-links','POST',{idempotency_key:donation?'d-'+s.id:s.id,order:{location_id:loc,reference_id:s.id,line_items:[{name:String(s.snapshot.event.title).slice(0,200),quantity:'1',base_price_money:{amount:Number(s.expected_pence),currency:'GBP'}}]},checkout_options:{allow_tipping:false,ask_for_shipping_address:false,enable_coupon:false,redirect_url:SITE+(donation?'/?cfa-donation=':'/?cfa-live=')+s.id},pre_populated_data:{buyer_email:s.snapshot.customer.email},payment_note:donation?'CFA donation':'CFA booking '+s.booking_id});
 const link=r.payment_link;if(!ID.test(link?.id||'')||!ID.test(link?.order_id||''))fail('square_unavailable');let url:URL;try{url=new URL(link.url)}catch{fail('square_unavailable')}
 if(url!.protocol!=='https:'||!['square.link','checkout.square.site'].includes(url!.hostname))fail('square_unavailable');
 const rows=await db(donation?'cfa_donation_checkouts':'cfa_live_checkouts',{id:'eq.'+s.id,square_order_id:'is.null',status:'eq.creating'},{square_order_id:link.order_id,square_link_id:link.id,square_location_id:loc,checkout_url:url!.href,status:'awaiting_payment'});
 const saved=rows?.[0]||await order(s.id,donation);if(saved.square_order_id!==link.order_id)fail('payment_mismatch');return saved;
 }
 async function apply(paymentId:string){if(!ID.test(paymentId))fail('invalid_request');const {payment:p}=await square('/v2/payments/'+encodeURIComponent(paymentId));if(!p?.order_id||p.status!=='COMPLETED')return null;
 let donation=false;let s=(await db('cfa_live_checkouts',{square_order_id:'eq.'+p.order_id,select:'*'}))?.[0];if(!s){donation=true;s=(await db('cfa_donation_checkouts',{square_order_id:'eq.'+p.order_id,select:'*'}))?.[0];}if(!s)return null;
 const money=p.total_money||p.amount_money;const amount=Number(money?.amount);if(!Number.isSafeInteger(amount))fail('payment_mismatch');
 const state=await rpc(donation?'cfa_accept_donation_payment':'cfa_accept_live_payment',{p_id:s.id,p_order:p.order_id,p_payment:p.id,p_location:p.location_id,p_pence:amount,p_currency:money?.currency,p_refunded:Number(p.refunded_money?.amount||0)});
 if(donation&&state==='paid'){try{await donationMail(s.id)}catch{}}return {id:s.id,status:state};
 }
 async function sync(s:any,expire=false,donation=false){if(s.status==='paid'||s.status==='review'||s.status==='expired')return s;s=await ensureLink(s,donation);const result=await square('/v2/orders/'+encodeURIComponent(s.square_order_id));const o=result.order;if(o?.id!==s.square_order_id||o?.location_id!==s.square_location_id||o?.reference_id!==s.id)fail('payment_mismatch');
 for(const t of o.tenders||[])if(t.payment_id)await apply(t.payment_id);
 s=await order(s.id,donation);if(!['creating','awaiting_payment'].includes(s.status))return s;
 if(expire&&new Date(s.expires_at).getTime()<=Date.now()){
  if(o.state!=='CANCELED'){const deleted=await square('/v2/online-checkout/payment-links/'+encodeURIComponent(s.square_link_id),'DELETE');if(deleted.cancelled_order_id!==s.square_order_id)return s;}
  const again=(await square('/v2/orders/'+encodeURIComponent(s.square_order_id))).order;
  for(const t of again?.tenders||[])if(t.payment_id)await apply(t.payment_id);
  s=await order(s.id,donation);if(again?.state==='CANCELED'&&['creating','awaiting_payment'].includes(s.status)){if(donation)await db('cfa_donation_checkouts',{id:'eq.'+s.id,status:'in.(creating,awaiting_payment)'},{status:'expired'});else await rpc('cfa_expire_live_checkout',{p_id:s.id,p_order:s.square_order_id});}
 }
 return order(s.id,donation);
 }
 let mailer:any=null;
 async function donationMail(id:string){
 const m=await rpc('cfa_claim_donation_mail',{p_id:id});if(!m)return;
 const host=env('CFA_SMTP_HOST')?.trim(),port=Number(env('CFA_SMTP_PORT')),user=env('CFA_SMTP_USER')?.trim(),pass=env('CFA_SMTP_PASSWORD')?.replace(/\s/g,''),from=env('CFA_MAIL_FROM')?.trim();
 if(!from||!/^[^\s<>@]+@[^\s<>@]+\.[^\s<>@]+$/.test(from))fail('smtp_configuration');
 if(!mailer){if(options.transport)mailer=options.transport();else{if(!host||![465,587].includes(port)||!user||!pass)fail('smtp_configuration');mailer=nodemailer.createTransport({host,port,secure:port===465,requireTLS:port===587,auth:{user,pass},tls:{minVersion:'TLSv1.2'},connectionTimeout:15000,greetingTimeout:15000,socketTimeout:25000});}}
 const en=m.snapshot.language==='en',amount='GBP '+(Number(m.expected_pence)/100).toFixed(2),date=new Intl.DateTimeFormat(en?'en-GB':'sk-SK',{timeZone:'Europe/London',dateStyle:'medium'}).format(new Date(m.paid_at));
 const text=en?'Thank you for supporting our charity. Your donation of '+amount+' has been received.\n\nDonation receipt\nAmount received: '+amount+'\nDate: '+date+'\nReference: '+m.id+'\n\nYour kindness helps us bring people together and create shared experiences. Thank you!':'Ďakujeme, že podporujete našu charitu. Váš dar vo výške '+amount+' sme prijali.\n\nPotvrdenie o prijatí daru\nPrijatá suma: '+amount+'\nDátum: '+date+'\nReferencia: '+m.id+'\n\nVaša podpora nám pomáha spájať ľudí a vytvárať spoločné zážitky. Ďakujeme!';
 const footer='Tatry Cup Community Organisation CIO | Charity 1216952 | app@tatrycupcio.uk';
 const esc=(x:string)=>x.replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]!));
 const result=await mailer.sendMail({from:'Tatry Cup Community Organisation CIO <'+from+'>',to:{address:m.snapshot.customer.email,name:''},replyTo:'app@tatrycupcio.uk',subject:en?'Thank you for your donation':'Ďakujeme za váš dar',text:text+'\n\n'+footer,html:'<div style="font-family:Arial,sans-serif;max-width:600px;color:#164d46;padding:24px"><h2>'+esc(en?'Thank you for your support':'Ďakujeme za vašu podporu')+'</h2><p>'+esc(text).replace(/\n/g,'<br>')+'</p><hr><p>'+footer+'</p></div>',messageId:'<cfa-donation-'+m.id+'@tatrycupcio.uk>'});
 if(!result.accepted?.length)fail('mail_failed');
 await rpc('cfa_finish_donation_mail',{p_id:m.id,p_lease:m.lease});
 }
 async function signature(key:string,raw:string,value:string){if(!key||!/^[A-Za-z0-9+/]{43}=$/.test(value))return false;try{const k=await crypto.subtle.importKey('raw',new TextEncoder().encode(key),{name:'HMAC',hash:'SHA-256'},false,['verify']);return await crypto.subtle.verify('HMAC',k,Uint8Array.from(atob(value),c=>c.charCodeAt(0)),new TextEncoder().encode(webhookURL+raw));}catch{return false;}}
 return async(req:Request)=>{const origin=req.headers.get('origin'),headers:Record<string,string>={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','Vary':'Origin','Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'authorization, apikey, content-type, x-client-info'};if(origin===SITE||origin==='https://www.tatrycupcio.uk')headers['Access-Control-Allow-Origin']=origin;const reply=(status:number,data:any)=>new Response(JSON.stringify(data),{status,headers});if(origin&&origin!==SITE&&origin!=='https://www.tatrycupcio.uk')return reply(403,{error:'origin_not_allowed'});if(req.method==='OPTIONS')return new Response(null,{status:204,headers});if(req.method!=='POST')return reply(405,{error:'method_not_allowed'});const webhook=new URL(req.url).searchParams.get('square-webhook')==='1';
 try{if(!base||!service||!anon)fail('server_configuration');const raw=new TextDecoder().decode(await limited(req,webhook?256*1024:16384));let body:any;try{body=JSON.parse(raw)}catch{fail('invalid_request')}
 if(webhook){const c=await config();if(c.notification_url!==webhookURL||!await signature(c.webhook_key,raw,req.headers.get('x-square-hmacsha256-signature')||''))return reply(403,{error:'signature_invalid'});
 let id:string|undefined;if(['payment.created','payment.updated'].includes(body.type))id=body.data?.object?.payment?.id;if(['refund.created','refund.updated'].includes(body.type))id=body.data?.object?.refund?.payment_id;if(id)await apply(id);return reply(200,{ok:true});}
 if(body?.action==='donation_worker'){const s=await order(body.id,true);if(!UUID.test(body.token||'')||body.token!==s.worker_secret)fail('not_found');const result=await sync(s,true,true);if(result.status==='paid')await donationMail(s.id);return reply(200,{ok:true});}
 if(body?.action==='worker'){const s=await order(body.id);if(!UUID.test(body.token||'')||body.token!==s.worker_secret)fail('not_found');await sync(s,true);return reply(200,{ok:true});}
 const {token,user}=await authenticate(req);
 if(body?.action==='info')return reply(200,{ok:true,...await rpc('cfa_live_payment_info',{},token)});
 if(body?.action==='setup'){
  if(await rpc('cfa_is_owner',{},token)!==true)fail('owner_required');const c=await config(),loc=env('SQUARE_PRODUCTION_LOCATION_ID')?.trim();if(!ID.test(loc||''))fail('production_not_configured');const {location:l}=await square('/v2/locations/'+loc);if(l?.id!==loc||l.status!=='ACTIVE'||l.country!=='GB'||l.currency!=='GBP'||!l.capabilities?.includes('CREDIT_CARD_PROCESSING'))fail('production_not_configured');
  const r=await square('/v2/webhooks/subscriptions','POST',{idempotency_key:c.setup_id,subscription:{name:'CFA live booking payments',enabled:true,event_types:['payment.created','payment.updated','refund.created','refund.updated'],notification_url:webhookURL,api_version:VERSION}});const sub=r.subscription;
  if(!sub?.id||!sub.signature_key||sub.notification_url!==webhookURL)fail('webhook_setup_failed');
  await db('cfa_live_payment_settings',{id:'eq.true'},{location_id:loc,webhook_id:sub.id,webhook_key:sub.signature_key,notification_url:webhookURL,configured_at:null});
  const probe=JSON.stringify({type:'cfa.health',event_id:c.setup_id}),key=await crypto.subtle.importKey('raw',new TextEncoder().encode(sub.signature_key),{name:'HMAC',hash:'SHA-256'},false,['sign']);const signed=new Uint8Array(await crypto.subtle.sign('HMAC',key,new TextEncoder().encode(webhookURL+probe)));const checked=await json(webhookURL,{method:'POST',headers:{'Content-Type':'application/json','x-square-hmacsha256-signature':btoa(String.fromCharCode(...signed))},body:probe},'webhook_gateway_blocked');if(checked?.ok!==true)fail('webhook_gateway_blocked');
  await db('cfa_live_payment_settings',{id:'eq.true'},{configured_at:new Date().toISOString()});return reply(200,{ok:true,ready:true,public_enabled:c.public_enabled,environment:'production',payment_created:false});
 }
 if(body?.action==='donation_begin'){
 if(!UUID.test(body.id||'')||typeof body.amount!=='string'||!/^\d{1,6}(?:\.\d{1,2})?$/.test(body.amount))fail('invalid_donation');
 const parts=body.amount.split('.'),pence=Number(parts[0])*100+Number((parts[1]||'').padEnd(2,'0'));
 if(!Number.isSafeInteger(pence)||pence<100||pence>10000000||typeof body.email!=='string'||typeof body.name!=='string'||typeof body.anonymous!=='boolean'||typeof body.message!=='string')fail('invalid_donation');
 const r=await rpc('cfa_prepare_donation',{p_id:body.id,p_pence:pence,p_email:body.email.trim(),p_name:body.name,p_anonymous:body.anonymous,p_message:body.message,p_language:body.language==='en'?'en':'sk'},token);
 let s=await order(r.id,true);s=await sync(s,true,true);return reply(200,{ok:true,id:s.id,status:s.status,expected_pence:s.expected_pence,...(['creating','awaiting_payment'].includes(s.status)?{url:s.checkout_url}:{})});
 }
 if(body?.action==='donation_status'){
 if(!UUID.test(body.id||'')||!await rpc('cfa_donation_for_user',{p_id:body.id},token))fail('not_found');
 const s=await sync(await order(body.id,true),true,true);if(s.status==='paid'){try{await donationMail(s.id)}catch{}}
 const latest=await order(s.id,true);return reply(200,{ok:true,id:s.id,status:s.status,expected_pence:s.expected_pence,mail_sent:!!latest.mail_sent_at,...(s.status==='awaiting_payment'?{url:s.checkout_url}:{})});
 }
 if(body?.action==='begin'){if(!/^[1-9][0-9]{0,18}$/.test(String(body.booking_id)))fail('invalid_request');const prepared=await rpc('cfa_prepare_live_checkout',{p_booking:String(body.booking_id),p_language:body.language==='en'?'en':'sk'},token);let s=await own(prepared.id,token);if(new Date(s.expires_at).getTime()<=Date.now()){s=await sync(s,true);return reply(200,{ok:true,id:s.id,status:s.status});}s=await ensureLink(s);return reply(200,{ok:true,id:s.id,status:s.status,url:s.checkout_url,expected_pence:s.expected_pence});}
 if(body?.action==='status'){let s=await own(body.id,token);s=await sync(s,true);return reply(200,{ok:true,id:s.id,status:s.status,booking_id:String(s.booking_id),expected_pence:s.expected_pence,...(s.status==='awaiting_payment'?{url:s.checkout_url}:{})});}
 if(body?.action==='list'){const rows=await db('cfa_live_checkouts',{user_id:'eq.'+user.id,select:'id,booking_id,status,expected_pence,created_at',order:'created_at.desc',limit:'20'});return reply(200,{ok:true,orders:rows});}
 return reply(400,{error:'invalid_request'});
 }catch(e){const code=e instanceof Error&&SAFE.has(e.message)?e.message:'operation_failed';return reply(webhook?503:code==='sign_in_required'?401:code==='owner_required'?403:code==='not_found'?404:400,{error:code});}
 };
}
const SAFE=new Set(['invalid_donation','smtp_configuration','mail_failed','invalid_request','operation_failed','sign_in_required','owner_required','server_configuration','production_not_configured','square_unavailable','payment_mismatch','database_setup_required','live_checkout_not_ready','not_found','webhook_setup_failed','webhook_gateway_blocked','cart_unavailable','verified_email_required','event_unavailable','cart_items_invalid','cart_total_invalid','checkout_rate_limit','coupon_already_recorded']);
if(typeof Deno!=='undefined')Deno.serve(makeLiveCheckoutHandler({env:name=>Deno.env.get(name)}));
