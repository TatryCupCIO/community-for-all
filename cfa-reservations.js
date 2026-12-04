/* Customer booking history. Cancellation is owner-only. */
(()=>{'use strict';if(window.CFAReservationManagement)return;
const tr=(sk,en)=>currentLanguage==='en'?en:sk,node=(tag,text)=>{const n=document.createElement(tag);if(text!=null)n.textContent=text;return n;};let epoch=0,account=currentUser?.id;
const money=n=>'£'+Number(n||0).toFixed(2),refundState=s=>({pending:tr('Spracúva sa','Processing'),completed:tr('Dokončené cez Square','Completed by Square'),failed:tr('Vyžaduje kontrolu organizátorom','Organiser review required'),not_required:tr('Bez vrátenia peňazí','No refund')})[s]||s;
async function attach(card,b){const uid=currentUser?.id,gen=epoch;if(!uid||card.dataset.cfaReservationAttached||!['confirmed','completed','cancelled'].includes(b.status))return;card.dataset.cfaReservationAttached='';
try{const {data:d,error}=await supabaseClient.rpc('cfa_my_reservation',{p_booking:String(b.id)});if(error||!d||uid!==currentUser?.id||gen!==epoch||!card.isConnected)return;
const box=node('section');box.className='cfa-reservation-summary';box.style.cssText='margin-top:12px;padding:14px;border-radius:10px;border:2px solid '+(d.cancelled?'#b91c1c':'#087c83');
const heading=node('strong',d.cancelled?tr('ZRUŠENÁ REZERVÁCIA / CANCELLED','CANCELLED BOOKING / ZRUŠENÁ'):tr('Potvrdená a zaplatená rezervácia','Confirmed and paid booking'));if(d.cancelled)heading.style.color='#b91c1c';box.append(heading,node('p',tr('Skutočne uhradené: ','Amount paid: ')+money(d.amount_paid)));
if(d.reason)box.append(node('p',tr('Dôvod zrušenia: ','Cancellation reason: ')+d.reason));if(d.refund_status)box.append(node('p',tr('Vrátenie: ','Refund: ')+money(Number(d.refund_pence||0)/100)+' · '+refundState(d.refund_status)));
if(!d.cancelled){const link=node('a',tr('Požiadať organizátora o storno','Request cancellation from the organiser'));link.className='secondary-btn';link.style.cssText='display:inline-block;padding:12px;margin:6px 0';
const subject=tr('Žiadosť o storno rezervácie ','Booking cancellation request ')+d.booking_number,body=tr('Dobrý deň,\n\nžiadam o posúdenie storna rezervácie ','Hello,\n\nplease review my cancellation request for booking ')+d.booking_number+' ('+tr('uhradené ','paid ')+money(d.amount_paid)+').\n\n'+tr('Dôvod žiadosti: ','Reason for request: ')+'\n\n'+tr('Rozumiem, že rezerváciu môže zrušiť iba organizátor a odoslanie tohto e-mailu ju automaticky neruší.','I understand that only the organiser can cancel the booking and sending this email does not automatically cancel it.');
link.href='mailto:reservations@tatrycupcio.uk?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);box.append(link,node('p',tr('Rezerváciu môže zrušiť iba organizátor podľa storno podmienok. Odoslanie žiadosti rezerváciu neruší.','Only the organiser can cancel a booking under the cancellation terms. Sending a request does not cancel the booking.')));}
card.append(box);if(d.has_document)window.CFALiveDocuments?.attach(card,b.id);
}catch{delete card.dataset.cfaReservationAttached;}}
supabaseClient.auth.onAuthStateChange((event,session)=>{const next=session?.user?.id||currentUser?.id;if(event==='SIGNED_OUT'||next!==account)epoch++;account=event==='SIGNED_OUT'?null:next;});
window.CFAReservationManagement={attach};document.querySelectorAll('[data-cfa-booking-id]').forEach(card=>{if(card.cfaBookingRecord)attach(card,card.cfaBookingRecord);});
})();
