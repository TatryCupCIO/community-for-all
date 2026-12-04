/* Private production donation history. Records come only from the authenticated own-history RPC. */
(function(){
'use strict';
if(window.CFADonationHistory)return;
const $=id=>document.getElementById(id),tr=(sk,en)=>currentLanguage==='en'?en:sk;
const page=$('donatePage'),account=document.querySelector('#accountPage .card');if(!page)return;
const make=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n;};
const details=make('details'),summary=make('summary'),notice=make('p'),list=make('div'),controls=make('div'),refresh=make('button'),more=make('button'),entry=make('button');
details.id='cfaMyDonations';details.className='card';details.hidden=true;summary.style.cssText='cursor:pointer;font-weight:700;min-height:44px;display:flex;align-items:center';list.style.cssText='max-height:45vh;overflow-y:auto;overscroll-behavior:contain;overflow-wrap:anywhere';list.tabIndex=0;
notice.setAttribute('role','status');notice.setAttribute('aria-live','polite');
controls.style.cssText='display:flex;flex-wrap:wrap;gap:8px;margin-top:10px';for(const b of [refresh,more,entry]){b.type='button';b.className='secondary-btn';b.style.cssText='min-height:44px;white-space:normal';}
more.hidden=true;controls.append(refresh,more);details.append(summary,notice,list,controls);
page.querySelector('.donate-hero')?.after(details);if(!details.parentNode)page.append(details);
entry.id='cfaMyDonationsAccount';entry.hidden=true;account?.append(entry);
let owner=null,generation=0,offset=0,loading=false,loaded=false;const ids=new Set();
function labels(){summary.textContent=tr('Moje dary','My donations');entry.textContent=summary.textContent;refresh.textContent=tr('Obnoviť moje dary','Refresh my donations');more.textContent=tr('Načítať ďalšie','Load more');list.setAttribute('aria-label',tr('História mojich darov','My donation history'));}
function clear(){generation++;owner=null;offset=0;loading=false;loaded=false;ids.clear();list.replaceChildren();notice.textContent='';more.hidden=true;refresh.disabled=false;more.disabled=false;list.removeAttribute('aria-busy');}
function sync(){const user=currentUser?.id||null;if(user!==owner){clear();owner=user;}details.hidden=!user;entry.hidden=!user;if(user&&details.open&&!loaded&&!loading)load(false);}
function state(s){return ({paid:tr('Dar prijatý','Donation received'),creating:tr('Platba ešte nie je potvrdená','Payment not yet confirmed'),awaiting_payment:tr('Platba ešte nie je potvrdená','Payment not yet confirmed'),expired:tr('Platobná požiadavka vypršala','Payment request expired'),review:tr('Vyžaduje kontrolu – neplaťte znova','Needs review – do not pay again')})[s]||tr('Stav na overenie','Check status');}
function row(r){const card=make('article');card.style.cssText='padding:12px 0;border-bottom:1px solid #b9d5d0';const date=new Date(r.paid_at||r.created_at);card.append(make('strong','£'+(Number(r.expected_pence)/100).toFixed(2)+' · '+state(r.status)),make('p',Number.isNaN(date.getTime())?'':date.toLocaleString(currentLanguage==='en'?'en-GB':'sk-SK',{timeZone:'Europe/London',dateStyle:'medium',timeStyle:'short'})));
card.append(make('p',tr('Referencia: ','Reference: ')+r.id));if(r.status==='paid')card.append(make('p',r.mail_sent?tr('Potvrdenie bolo odoslané e-mailom.','Confirmation has been emailed.'):tr('Potvrdenie pripravujeme na odoslanie.','Confirmation is being prepared.')));
const check=make('button',tr('Overiť stav daru','Check donation status'));check.type='button';check.className='secondary-btn';check.style.minHeight='44px';const user=owner,gen=generation;check.onclick=()=>{if(user!==owner||gen!==generation||currentUser?.id!==user)return;window.CFADonations?.status(r.id);};card.append(check);return card;}
async function load(append){if(loading||!owner||currentUser?.id!==owner)return;if(!append){generation++;offset=0;ids.clear();list.replaceChildren();more.hidden=true;loaded=false;}const user=owner,gen=generation,start=offset;loading=true;refresh.disabled=true;more.disabled=true;list.setAttribute('aria-busy','true');notice.textContent=tr('Načítavam moje dary…','Loading my donations…');let timeout;
try{const result=await Promise.race([supabaseClient.rpc('cfa_my_donations',{p_offset:start}),new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('timeout')),15000);})]);if(gen!==generation||owner!==user||currentUser?.id!==user)return;if(result.error||!Array.isArray(result.data))throw Error('load_failed');const rows=result.data.slice(0,20);for(const r of rows){if(!/^[a-f0-9-]{36}$/i.test(r.id)||!Number.isSafeInteger(Number(r.expected_pence))||Number(r.expected_pence)<100)throw Error('invalid_record');if(!ids.has(r.id)){list.append(row(r));ids.add(r.id);}}offset=start+rows.length;loaded=true;more.hidden=result.data.length<=20;notice.textContent=ids.size?tr('Zobrazené od najnovších. Tento prehľad vidíte iba vy.','Newest first. Only you can see this history.'):tr('Na tomto účte zatiaľ nemáte žiadne dary.','There are no donations on this account yet.');}
catch(_){if(gen===generation&&owner===user&&currentUser?.id===user)notice.textContent=tr('Históriu sa nepodarilo načítať. Skúste Obnoviť moje dary.','Could not load history. Select Refresh my donations.');}
finally{clearTimeout(timeout);if(gen===generation&&owner===user){loading=false;refresh.disabled=false;more.disabled=false;list.removeAttribute('aria-busy');}}}
details.addEventListener('toggle',()=>{if(details.open){sync();if(!loaded&&!loading)load(false);}});refresh.onclick=()=>load(false);more.onclick=()=>load(true);
entry.onclick=async()=>{if(!currentUser)return;if(typeof window.showDonate==='function')await window.showDonate();sync();details.open=true;details.scrollIntoView?.({block:'center',behavior:'smooth'});};
const show=window.showDonate;if(typeof show==='function')window.showDonate=function(){const result=show.apply(this,arguments);sync();return result;};
const language=window.setLanguage;if(typeof language==='function')window.setLanguage=function(){const result=language.apply(this,arguments);labels();clear();sync();return result;};
supabaseClient.auth.onAuthStateChange((event,session)=>{const next=session?.user?.id||null;if(next!==owner){clear();details.hidden=true;entry.hidden=true;}setTimeout(sync,0);});
window.CFADonationHistory={refresh:()=>{sync();return load(false);}};labels();sync();
})();
