/* Donations: only server-verified paid donations enter the public list. */
(function(){
'use strict';
const tr=(sk,en)=>currentLanguage==='en'?en:sk,$=id=>document.getElementById(id),uuid=id=>/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id||'');
let busy=false,timer,epoch=0,returned=new URL(location.href).searchParams.get('cfa-donation');
const dialog=document.createElement('dialog');dialog.style.cssText='max-width:560px;width:calc(100% - 50px);border:0;border-radius:14px;padding:22px;background:#f0fbf6;color:#164d46';document.body.append(dialog);
const node=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n;};
function button(text,fn){const b=node('button',text);b.type='button';b.className='secondary-btn';b.onclick=fn;b.style.margin='8px';return b;}
function close(){clearTimeout(timer);dialog.close();}dialog.addEventListener('cancel',()=>clearTimeout(timer));
function open(){clearTimeout(timer);dialog.replaceChildren(node('h2',tr('Dar pre charitu','Charity donation')),button(tr('Zavrieť','Close'),close));if(!dialog.open)dialog.showModal();}
function labels(){const anonymous=$('donorAnonymous');if(!anonymous)return;$('donorAnonymousLabel').textContent=tr('Zobraziť ako anonymný darca','Show as an anonymous donor');$('donationPrivacy').textContent=tr('Suma a tento odkaz budú verejné. Pri anonymnom dare sa zobrazí iba „Anonymný darca“. E-mail zostane súkromný. Do verejného odkazu nepíšte svoje osobné údaje.','The amount and this message will be public. Anonymous donations show only “Anonymous donor”. Your email remains private. Do not include personal details in your public message.');$('donorName').disabled=anonymous.checked;$('donorName').required=!anonymous.checked;}
$('donorAnonymous')?.addEventListener('change',labels);
async function api(body){const r=await supabaseClient.functions.invoke('cfa-live-checkout',{body});let d=r.data;if(r.error){try{d=await r.error.context?.json()}catch{}throw Error(d?.error||'operation_failed');}if(!d?.ok)throw Error(d?.error||'operation_failed');return d;}
function failure(e){return e?.message==='sign_in_required'?tr('Najprv sa prihláste do svojho účtu na tatrycupcio.uk.','Please sign in to your account on tatrycupcio.uk first.'):e?.message==='live_checkout_not_ready'?tr('Darovanie ešte čaká na dokončenie nastavenia.','Donation setup still needs completing.'):e?.message==='invalid_donation'?tr('Skontrolujte sumu, e-mail a meno darcu.','Check the amount, email and donor name.'):tr('Stav daru sa nepodarilo overiť. Ak ste už zaplatili, neplaťte znova. Stlačte Overiť stav.','Could not verify the donation. If you already paid, do not pay again. Select Check status.');}
function payLink(url){const u=new URL(url);if(u.protocol!=='https:'||!['square.link','checkout.square.site'].includes(u.hostname))throw Error();const a=node('a',tr('Pokračovať na platbu v Square','Continue to Square payment'));a.href=u.href;a.style.cssText='display:block;padding:16px;background:#087c83;color:white;border-radius:9px;text-align:center;margin:12px 0';return a;}
function deadline(promise){let t;return Promise.race([promise,new Promise((_,reject)=>{t=setTimeout(()=>reject(Error('verification_delayed')),15000);})]).finally(()=>clearTimeout(t));}
async function ownStatus(id){const r=await deadline(supabaseClient.rpc('cfa_donation_state_for_user',{p_id:id}));if(r.error)throw Error('verification_delayed');if(!r.data)throw Error('different_account');const d=r.data;if(!['creating','awaiting_payment','paid','expired','review'].includes(d.status)||!Number.isSafeInteger(Number(d.expected_pence))||Number(d.expected_pence)<100)throw Error('verification_delayed');return d;}
async function status(id){const user=currentUser?.id,gen=epoch;if(!user||!uuid(id))return;open();const text=node('p',tr('Overujem prijatie daru…','Checking your donation…'));text.setAttribute('role','status');dialog.append(text);let attempts=0,running=false,confirmed=false;const check=button(tr('Overiť stav','Check status'),poll);dialog.append(check);
const active=()=>gen===epoch&&currentUser?.id===user&&dialog.open;
function render(r){if(!active())return;dialog.querySelector('a')?.remove();
if(r.status==='paid'){confirmed=true;clearTimeout(timer);check.hidden=true;text.textContent=tr('Ďakujeme! Prijali sme váš dar ','Thank you! We received your donation of ')+'£'+(Number(r.expected_pence)/100).toFixed(2)+'. '+(r.mail_sent?tr('Potvrdenie a poďakovanie sme odoslali e-mailom.','Your receipt and thank-you email have been sent.'):tr('Potvrdenie s poďakovaním pripravujeme na odoslanie.','Your receipt and thank-you email are being prepared.'));Promise.resolve().then(()=>loadPublicDonations()).catch(()=>{});}
else if(r.status==='expired')text.textContent=tr('Táto platobná požiadavka vypršala. Ak ste už zaplatili, neplaťte znova a kontaktujte app@tatrycupcio.uk.','This payment request has expired. If you already paid, do not pay again; contact app@tatrycupcio.uk.');
else if(r.status==='review')text.textContent=tr('Platba vyžaduje kontrolu. Neplaťte znova; napíšte na app@tatrycupcio.uk.','Payment needs review. Do not pay again; contact app@tatrycupcio.uk.');
else{text.textContent=tr('Overujeme prijatie daru. Ak ste už zaplatili, neplaťte znova.','We are checking your donation. If you already paid, do not pay again.');}
}
function retry(){if(active()&&!confirmed&&attempts++<8)timer=setTimeout(poll,3000);}
async function poll(){if(running||confirmed||!active())return;running=true;clearTimeout(timer);check.disabled=true;try{
let local;try{local=await ownStatus(id);}catch(e){if(e.message==='different_account')throw e;}
if(!active())return;
if(local?.status==='paid'){render(local);return;}
let r;try{r=await deadline(api({action:'donation_status',id}));}catch(e){try{r=await ownStatus(id);}catch(f){if(f.message==='different_account')throw f;throw e;}if(r.status!=='paid')throw e;}
if(!active())return;render(r);if(['creating','awaiting_payment'].includes(r.status))retry();
}catch(e){if(!active())return;if(e.message==='different_account'||e.message==='not_found'){text.textContent=tr('Tento dar nie je dostupný v práve prihlásenom účte. Otvorte účet, z ktorého ste prispeli. Ak ste už zaplatili, neplaťte znova.','This donation is not available in the currently signed-in account. Open the account used to donate. If you already paid, do not pay again.');}
else{text.textContent=tr('Overenie prijatia daru sa oneskorilo. Ak ste už zaplatili, neplaťte znova. Skontrolujte potvrdzovací e-mail alebo skúste Overiť stav.','Donation verification is taking longer. If you already paid, do not pay again. Check your confirmation email or select Check status.');retry();}}
finally{running=false;if(active())check.disabled=false;}}
await poll();}
async function begin(){if(busy)return;if(!currentUser){alert(failure(Error('sign_in_required')));return;}labels();const email=$('donorEmail');if(!email.reportValidity())return;const name=$('donorName');if(!name.reportValidity())return;const amount=$('donationAmount');if(!amount.reportValidity()||!/^\d{1,6}(?:\.\d{1,2})?$/.test(amount.value)||Number(amount.value)<1){alert(tr('Zadajte sumu aspoň £1, najviac dve desatinné miesta.','Enter at least £1, with at most two decimal places.'));return;}
const user=currentUser.id,gen=epoch,data={action:'donation_begin',amount:amount.value,email:email.value.trim(),name:$('donorAnonymous').checked?'':name.value.trim(),anonymous:$('donorAnonymous').checked,message:$('donationMessage').value.trim(),language:currentLanguage==='en'?'en':'sk'};
busy=true;open();const text=node('p',tr('Pripravujem dar…','Preparing donation…'));dialog.append(text);
try{const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(user+JSON.stringify(data))))).map(x=>x.toString(16).padStart(2,'0')).join('');const key='cfa-donation-'+hash;let id;try{id=sessionStorage.getItem(key)}catch{}if(!uuid(id)){id=crypto.randomUUID();try{sessionStorage.setItem(key,id)}catch{}}const r=await api({...data,id});if(gen!==epoch||currentUser?.id!==user)return;
if(!['creating','awaiting_payment'].includes(r.status)){await status(r.id);return;}
text.textContent=tr('Dar: £','Donation: £')+(Number(r.expected_pence)/100).toFixed(2)+'. '+tr('Pokračovaním otvoríte Square a potvrdíte skutočnú platbu kartou.','Continue to Square to confirm a real card payment.');dialog.append(payLink(r.url),button(tr('Overiť stav po návrate','Check status after returning'),()=>status(r.id)));
}catch(e){if(gen===epoch)text.textContent=failure(e);}finally{if(gen===epoch)busy=false;}}
async function resume(){if(!currentUser?.id||!uuid(returned))return;const id=returned;returned=null;const u=new URL(location.href);u.searchParams.delete('cfa-donation');history.replaceState(null,'',u);await status(id);}
const lang=window.setLanguage;if(typeof lang==='function')window.setLanguage=function(){const r=lang.apply(this,arguments);labels();if($('donatePage')?.classList.contains('active'))loadPublicDonations();return r;};
let observedUser=currentUser?.id||null;supabaseClient.auth.onAuthStateChange((event,session)=>{const next=session?.user?.id||null;if(next!==observedUser){observedUser=next;epoch++;busy=false;close();}setTimeout(resume,0);});
window.CFADonations={begin,status};labels();setTimeout(resume,0);
})();
