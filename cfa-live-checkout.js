/* Hosted production checkout. Never treats the redirect as proof of payment. */
(()=>{'use strict';if(window.CFALiveCheckout)return;
const tr=(sk,en)=>currentLanguage==='en'?en:sk,node=(tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;return n;};
let user=null,owner=false,ready=false,allowed=false,epoch=0,busy=false,returned=new URL(location.href).searchParams.get('cfa-live'),timer=null,statusRun=0;
const panel=node('details');panel.hidden=true;panel.style.cssText='margin-top:20px;padding-top:16px;border-top:1px solid #a1cbbd';document.querySelector('#accountPage .card')?.append(panel);
const dialog=node('dialog');dialog.style.cssText='width:min(90vw,540px);max-height:85dvh;overflow:auto;border:1px solid #9ccabd;border-radius:14px;padding:22px;background:#f0fbf6;color:#164d46';dialog.setAttribute('aria-label',tr('Platba kartou','Card payment'));document.body.append(dialog);
const valid=(id,gen)=>user===id&&currentUser?.id===id&&epoch===gen;
function button(label,fn){const b=node('button',label);b.type='button';b.className='secondary-btn';b.style.cssText='min-height:44px;padding:12px;margin:8px 8px 0 0';b.onclick=fn;return b;}
async function api(body){const r=await supabaseClient.functions.invoke('cfa-live-checkout',{body});let data=r.data;if(r.error){try{data=await r.error.context?.json()}catch{}throw Error(data?.error||'operation_failed');}if(!data?.ok)throw Error(data?.error||'operation_failed');return data;}
function errorText(e){const map={event_unavailable:['Podujatie nemá otvorené rezervácie alebo nie je zverejnené.','Bookings are closed or the event is not published.'],cart_unavailable:['Košík už nie je dostupný. Obnovte rezerváciu.','The cart is no longer available. Refresh your booking.'],cart_items_invalid:['Overte dostupnosť, osoby a dátumy rezervácie.','Check availability, guests and booking dates.'],cart_total_invalid:['Suma košíka sa zmenila. Obnovte ho.','The cart total changed. Refresh the cart.'],live_checkout_not_ready:['Ostré platby ešte nie sú pripravené pre tento účet.','Live payments are not ready for this account.'],webhook_gateway_blocked:['Serverové potvrdenie platby sa nepodarilo overiť. Nastavenie treba dokončiť.','Could not verify server-side payment confirmation. Setup needs completing.'],production_not_configured:['Overte ostré nastavenia Square.','Check the production Square settings.']};return map[e?.message]?tr(...map[e.message]):tr('Platobný stav sa nepodarilo overiť. Neplaťte znova; skúste Overiť stav.','Could not verify the payment status. Do not pay again; try Check status.');}
function close(){statusRun++;clearTimeout(timer);dialog.close();}dialog.addEventListener('cancel',()=>{statusRun++;clearTimeout(timer);});
function open(){statusRun++;clearTimeout(timer);dialog.replaceChildren(button(tr('Zavrieť','Close'),close),node('h2',tr('Platba kartou','Card payment')));if(!dialog.open)dialog.showModal();}
function bounded(promise,ms=10000){let timeout;return Promise.race([promise,new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('status_timeout')),ms);})]).finally(()=>clearTimeout(timeout));}
async function savedState(id){
 try{const r=await bounded(supabaseClient.rpc('cfa_live_checkout_for_user',{p_id:id}),6000);const d=r.data;
 if(!r.error&&d?.id===id&&['creating','awaiting_payment','paid','expired','review'].includes(d.status))return d;
 }catch{}return null;
}
function refreshExtras(){
 for(const task of [()=>refreshCartBadge(),()=>window.CFALoyaltyTreasure?.refresh(),()=>window.CFARewards?.refresh()])Promise.resolve().then(task).catch(()=>{});
}
async function status(id){
 const uid=user,gen=epoch;if(!uid||!UUID(id))return;
 open();const run=statusRun,live=()=>valid(uid,gen)&&dialog.open&&run===statusRun;
 const message=node('p',tr('Overujeme potvrdenie platby…','Checking your payment confirmation…'));message.setAttribute('role','status');dialog.append(message);
 let tries=0,running=false,finished=false;
 const check=button(tr('Overiť stav','Check status'),poll);dialog.append(check);
 const bookings=button(tr('Moje rezervácie','My bookings'),()=>{close();showBookings();});dialog.append(bookings);
 function later(){if(!live()||finished)return;if(tries++<8)timer=setTimeout(poll,3000);}
 async function poll(){
 if(running||finished||!live())return;running=true;clearTimeout(timer);check.disabled=true;
 try{
  // The private database ledger can already be paid even if the Edge request failed.
  let r=await savedState(id);if(!live())return;
  if(!r||!['paid','expired','review'].includes(r.status)){
   try{r=await bounded(api({action:'status',id}));}
   catch{const latest=await savedState(id);if(latest&&['paid','expired','review'].includes(latest.status))r=latest;else throw Error('confirmation_pending');}
  }
  if(!live())return;
  dialog.querySelector('[data-cfa-resume]')?.remove();
  if(r.status==='paid'){
   finished=true;clearTimeout(timer);message.textContent=tr('Platba prebehla úspešne. Rezervácia je potvrdená. Vstupenku nájdete v Moje rezervácie a potvrdenie vám posielame e-mailom.','Payment successful. Your booking is confirmed. Find your ticket in My bookings; your confirmation is being sent by email.');check.remove();refreshExtras();
  }else if(r.status==='expired'){
   finished=true;message.textContent=tr('Táto platba nebola dokončená a rezervácia bola uvoľnená.','This payment was not completed and the reservation was released.');check.remove();
  }else if(r.status==='review'){
   finished=true;message.textContent=tr('Platbu kontroluje správca. Neplaťte znova; kontaktujte app@tatrycupcio.uk.','Your payment is being reviewed. Do not pay again; contact app@tatrycupcio.uk.');check.remove();
  }else if(['creating','awaiting_payment'].includes(r.status)){
   message.textContent=tr('Čakáme na potvrdenie platby. Stav overujeme automaticky. Ak ste už zaplatili, platbu neopakujte.','Waiting for payment confirmation. We are checking automatically. If you have paid, do not pay again.');
   if(r.url){const url=new URL(r.url);if(url.protocol==='https:'&&['square.link','checkout.square.site'].includes(url.hostname)){const link=node('a',tr('Pokračovať v tejto platbe','Continue this payment'));link.href=url.href;link.dataset.cfaResume='';link.style.cssText='display:block;padding:14px;margin-top:12px;background:#087c83;color:white;border-radius:9px;text-align:center';dialog.append(link);}}
   later();
  }else throw Error('confirmation_pending');
 }catch{
  if(live()){
   message.textContent=tries<8?tr('Potvrdenie platby sa ešte načítava. Stav overujeme automaticky.','Your payment confirmation is loading. We are checking automatically.'):tr('Potvrdenie sa zatiaľ nepodarilo načítať. Skontrolujte Moje rezervácie alebo potvrdenie v e-maile. Ak ste už zaplatili, platbu neopakujte.','The confirmation is not available yet. Check My bookings or your confirmation email. If you have paid, do not pay again.');later();
  }
 }finally{running=false;if(live()&&!finished)check.disabled=false;}
 }
 await poll();
}
const UUID=id=>/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id||'');
async function begin(){if(busy||!user||!ready||!allowed||window.CFABookingSandbox?.testMode||!activeCart?.id||Number(activeCart.total_amount)<=0)return;busy=true;const uid=user,gen=epoch,booking=activeCart.id;open();const message=node('p',tr('Pripravujem bezpečnú platbu kartou…','Preparing secure card payment…'));dialog.append(message);
 try{const r=await api({action:'begin',booking_id:String(booking),language:currentLanguage==='en'?'en':'sk'});if(!valid(uid,gen))return;if(r.status==='paid'||r.status==='review'||r.status==='expired'){busy=false;await status(r.id);return;}
 const url=new URL(r.url);if(url.protocol!=='https:'||!['square.link','checkout.square.site'].includes(url.hostname))throw Error();
 message.textContent=tr('Na úhradu: £','Amount due: £')+(Number(r.expected_pence)/100).toFixed(2)+'. '+tr('Pokračovaním sa otvorí Square, kde zadáte kartu a potvrdíte skutočnú platbu.','Continue to Square to enter your card and confirm a real payment.');
 const link=node('a',tr('Pokračovať na platbu v Square','Continue to Square payment'));link.href=url.href;link.style.cssText='display:block;padding:16px;margin-top:14px;border-radius:10px;background:#087c83;color:white;text-align:center';dialog.append(link,button(tr('Overiť stav po návrate','Check status after returning'),()=>status(r.id)));
 }catch(e){if(valid(uid,gen))message.textContent=errorText(e);}finally{if(valid(uid,gen))busy=false;}}
function decorateCart(){const b=document.querySelector('#cartPageContent .checkout-btn');if(!b||!activeCart?.id||Number(activeCart.total_amount)<=0||window.CFABookingSandbox?.testMode)return;const key=[activeCart.id,activeCart.total_amount,user,ready,allowed].join(':');if(b.dataset.cfaLive===key)return;b.dataset.cfaLive=key;b.disabled=!(user&&ready&&allowed);b.textContent=b.disabled?tr('Platby kartou pripravujeme','Card payments are being prepared'):tr('Zaplatiť kartou £','Pay by card £')+Number(activeCart.total_amount).toFixed(2);b.onclick=b.disabled?null:begin;}
async function orders(host){if(!user||!allowed)return;const uid=user,gen=epoch;host.querySelector('#cfaLiveOrderList')?.remove();try{const r=await api({action:'list'});if(!valid(uid,gen)||!host.isConnected)return;const box=node('details');box.id='cfaLiveOrderList';box.append(node('summary',tr('Moje platby kartou','My card payments')));const list=node('div');list.style.cssText='max-height:45vh;overflow-y:auto;overscroll-behavior:contain';box.append(list);for(const o of r.orders||[]){const row=node('div');row.append(node('p',tr('Rezervácia ','Booking ')+o.booking_id+' · £'+(Number(o.expected_pence)/100).toFixed(2)),button(tr('Overiť stav platby','Check payment status'),()=>status(o.id)));list.append(row);}if(r.orders?.length)host.append(box);}catch{}}
function render(){panel.replaceChildren();panel.hidden=!user||!allowed;if(panel.hidden)return;panel.append(node('summary',tr('Nastavenie ostrých platieb kartou','Live card payment settings')),node('p',tr('Ostré platby sú zatiaľ dostupné iba účtom povoleným na overovanie. Bežným návštevníkom sa ešte nezapnú.','Live payments are currently available only to authorised verification accounts. They are not yet enabled for general visitors.')));const message=node('p',ready?tr('Platobný server je pripravený.','Payment server is ready.'):tr('Treba dokončiť prípravu platobného servera.','Payment server setup needs completing.'));message.setAttribute('role','status');panel.append(message);
 if(owner)panel.append(button(tr('Pripraviť ostré platby kartou','Prepare live card payments'),async()=>{if(busy)return;busy=true;message.textContent=tr('Pripravujem potvrdenia zo Square…','Preparing Square payment confirmations…');const uid=user,gen=epoch;try{await api({action:'setup'});if(valid(uid,gen)){busy=false;await refresh();}}catch(e){if(valid(uid,gen))message.textContent=errorText(e);}finally{if(valid(uid,gen))busy=false;}}));panel.append(button(tr('Obnoviť stav platieb','Refresh payment status'),refresh));orders(panel);}
async function refresh(){
 const id=currentUser?.id||null,changed=id!==user;
 if(changed){epoch++;user=null;owner=false;ready=false;allowed=false;panel.hidden=true;close();busy=false;}
 const gen=epoch;
 if(!id){decorateCart();return;}
 try{const [i,o]=await Promise.all([supabaseClient.rpc('cfa_live_payment_info'),supabaseClient.rpc('cfa_is_owner')]);if(gen!==epoch||id!==currentUser?.id)return;
 user=id;owner=!o.error&&o.data===true;ready=!i.error&&i.data?.ready===true;allowed=!i.error&&i.data?.allowed===true;render();decorateCart();
 if(returned&&UUID(returned)&&allowed){const value=returned;returned=null;const url=new URL(location.href);url.searchParams.delete('cfa-live');history.replaceState(null,'',url);await status(value);}
 }catch{decorateCart();}
}
const observer=new MutationObserver(decorateCart);const cart=document.getElementById('cartPageContent');if(cart)observer.observe(cart,{childList:true,subtree:true});
const previous=window.showBookings;if(typeof previous==='function')window.showBookings=async function(){const r=await previous.apply(this,arguments);const host=document.getElementById('bookingsContent');if(host)orders(host);return r;};
const account=window.showAccount;if(typeof account==='function')window.showAccount=function(){const r=account.apply(this,arguments);setTimeout(refresh,0);return r;};
supabaseClient.auth.onAuthStateChange((event,session)=>{
 const next=session?.user?.id||currentUser?.id||null;
 if(event==='SIGNED_OUT'||next!==user){epoch++;user=null;ready=false;allowed=false;panel.hidden=true;panel.replaceChildren();close();decorateCart();}
 setTimeout(refresh,0);
});
const lang=window.setLanguage;if(typeof lang==='function')window.setLanguage=function(){const r=lang.apply(this,arguments);document.querySelectorAll('[data-cfa-live]').forEach(n=>delete n.dataset.cfaLive);if(!busy)render();decorateCart();return r;};
window.CFALiveCheckout={decorateCart,refresh,status};refresh();
})();
