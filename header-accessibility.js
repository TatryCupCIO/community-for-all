/* Move original controls without replacing their handlers, state or identifiers. */
(function(){'use strict';if(window.CFAHeaderAccessibility)return;
const $=id=>document.getElementById(id),header=$('cfaApprovedHeader'),head=header?.querySelector('.head'),brand=header?.querySelector('.brand'),account=$('userTopBtn');
if(!head||!brand||!account)return;
const make=(id,cls)=>{const n=document.createElement('div');n.id=id;if(cls)n.className=cls;return n;};
const identity=make('cfaHeaderIdentity'),tools=make('cfaHeaderTools'),userRow=make('cfaHeaderUserRow');
head.prepend(identity);identity.append(brand);const support=header.querySelector('.support');if(support)identity.append(support);
head.append(tools);tools.append(userRow);userRow.append(account);
const language=header.querySelector('.language');if(language)userRow.append(language);
for(const [id,flag,sk,en]of [['skLangBtn','🇸🇰','Slovenčina','Slovak'],['enLangBtn','🇬🇧','Angličtina','English']]){const b=$(id);if(b){b.textContent=flag;b.dataset.flagLabelSk=sk;b.dataset.flagLabelEn=en;}}
const notifications=$('globalNotifications');if(notifications)tools.append(notifications);
const cart=header.querySelector('.cart-top-btn');if(cart)tools.append(cart);
const push=$('cfaWebPushSettings');if(push)tools.append(push);
// Public destinations share the header on the website and Android app.
const links=make('cfaHeaderLinks'),facebook=document.createElement('a'),android=document.createElement('button');
const facebookLabel=document.createElement('span'),androidLabel=document.createElement('span');
facebook.id='cfaHeaderFacebook';facebook.href='https://www.facebook.com/share/151KDRMPauy/';facebook.target='_blank';facebook.rel='noopener noreferrer';
facebook.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path fill="currentColor" d="M14 22v-9h3l.5-4H14V6.5c0-1.2.3-2 2-2h2V1.1A26 26 0 0 0 15.1 1C12.2 1 10 2.8 10 6v3H7v4h3v9z"/></svg>';
facebookLabel.textContent='Facebook';facebook.append(facebookLabel);
android.id='cfaHeaderAndroid';android.type='button';
android.innerHTML='<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><rect x="6" y="2" width="12" height="20" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M10 18h4" stroke="currentColor" stroke-width="2"/></svg>';
android.append(androidLabel);links.append(facebook,android);tools.append(links);
const linkStyle=document.createElement('style');linkStyle.id='cfaHeaderLinksStyle';linkStyle.textContent='#cfaHeaderLinks{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:calc(6px * var(--cfa-nav-scale,1));width:100%;min-width:0}#cfaHeaderLinks>a,#cfaHeaderLinks>button{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:calc(5px * var(--cfa-nav-scale,1));min-height:44px;max-width:100%;margin:0;padding:calc(7px * var(--cfa-nav-scale,1));border:1px solid #9dbfbd;border-radius:10px;background:#edf8f5;color:#075c63;font:inherit;font-size:calc(12px * var(--cfa-nav-scale,1));font-weight:700;line-height:1.3;text-decoration:none;cursor:pointer;white-space:normal}#cfaHeaderLinks svg{width:20px;height:20px;flex-shrink:0}#cfaHeaderLinks>a{color:#0866ff}#cfaHeaderLinks>a:focus-visible,#cfaHeaderLinks>button:focus-visible{outline:3px solid #087d87;outline-offset:3px}';document.head.append(linkStyle);
function linkLabels(){const en=typeof currentLanguage!=='undefined'&&currentLanguage==='en';facebook.setAttribute('aria-label',en?'Community for All on Facebook (opens externally)':'Community for All na Facebooku (otvorí sa externe)');androidLabel.textContent=en?'Download for Android':'Stiahnuť pre Android';android.title=en?'Coming soon on Google Play':'Čoskoro na Google Play';}
android.addEventListener('click',()=>{const en=typeof currentLanguage!=='undefined'&&currentLanguage==='en';window.alert(en?'We are preparing the app. It will be available on Google Play soon.':'Aplikáciu pripravujeme. Čoskoro bude dostupná na Google Play.');});
const oldActions=header.querySelector('.actions');if(oldActions&&!oldActions.textContent.trim()&&!oldActions.querySelector('button,a'))oldActions.hidden=true;
function label(){linkLabels();for(const id of ['skLangBtn','enLangBtn']){const b=$(id);if(b){const s=currentLanguage==='en'?b.dataset.flagLabelEn:b.dataset.flagLabelSk;b.title=s;b.setAttribute('aria-label',s);b.setAttribute('aria-pressed',String(currentLanguage===(id==='skLangBtn'?'sk':'en')));}}}
const set=window.setLanguage;if(typeof set==='function')window.setLanguage=function(){const result=set.apply(this,arguments);label();return result;};label();
window.CFAHeaderAccessibility={refresh:label};
})();
