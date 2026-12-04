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
android.innerHTML='<svg aria-hidden="true" focusable="false" xmlns="http://www.w3.org/2000/svg" enable-background="new 0 0 24 24" height="24" viewBox="0 0 24 24" width="24"><g><g><path d="M0,0h24v24H0V0z" fill="none"/></g></g><g><g><path d="M17.6,9.48l1.84-3.18c0.16-0.31,0.04-0.69-0.26-0.85c-0.29-0.15-0.65-0.06-0.83,0.22l-1.88,3.24 c-2.86-1.21-6.08-1.21-8.94,0L5.65,5.67c-0.19-0.29-0.58-0.38-0.87-0.2C4.5,5.65,4.41,6.01,4.56,6.3L6.4,9.48 C3.3,11.25,1.28,14.44,1,18h22C22.72,14.44,20.7,11.25,17.6,9.48z M7,15.25c-0.69,0-1.25-0.56-1.25-1.25 c0-0.69,0.56-1.25,1.25-1.25S8.25,13.31,8.25,14C8.25,14.69,7.69,15.25,7,15.25z M17,15.25c-0.69,0-1.25-0.56-1.25-1.25 c0-0.69,0.56-1.25,1.25-1.25s1.25,0.56,1.25,1.25C18.25,14.69,17.69,15.25,17,15.25z"/></g></g></svg>';
android.append(androidLabel);links.append(facebook,android);tools.append(links);
const linkStyle=document.createElement('style');linkStyle.id='cfaHeaderLinksStyle';linkStyle.textContent='#cfaHeaderLinks{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:calc(6px * var(--cfa-nav-scale,1));width:100%;min-width:0}#cfaHeaderLinks>a,#cfaHeaderLinks>button{box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:calc(5px * var(--cfa-nav-scale,1));min-height:44px;max-width:100%;margin:0;padding:calc(7px * var(--cfa-nav-scale,1));border:1px solid #9dbfbd;border-radius:10px;background:#edf8f5;color:#075c63;font:inherit;font-size:calc(12px * var(--cfa-nav-scale,1));font-weight:700;line-height:1.3;text-decoration:none;cursor:pointer;white-space:normal}#cfaHeaderLinks svg{width:20px;height:20px;flex-shrink:0}#cfaHeaderLinks #cfaHeaderAndroid svg{width:calc(24px * var(--cfa-nav-scale,1));height:calc(24px * var(--cfa-nav-scale,1));max-width:48px;max-height:48px;fill:#3ddc84}#cfaHeaderLinks>a{color:#0866ff}#cfaHeaderLinks>a:focus-visible,#cfaHeaderLinks>button:focus-visible{outline:3px solid #087d87;outline-offset:3px}';document.head.append(linkStyle);
function linkLabels(){const en=typeof currentLanguage!=='undefined'&&currentLanguage==='en';facebook.setAttribute('aria-label',en?'Community for All on Facebook (opens externally)':'Community for All na Facebooku (otvorí sa externe)');androidLabel.textContent=en?'Download for Android':'Stiahnuť pre Android';android.title=en?'Coming soon on Google Play':'Čoskoro na Google Play';}
android.addEventListener('click',()=>{const en=typeof currentLanguage!=='undefined'&&currentLanguage==='en';window.alert(en?'We are preparing the app. It will be available on Google Play soon.':'Aplikáciu pripravujeme. Čoskoro bude dostupná na Google Play.');});
const oldActions=header.querySelector('.actions');if(oldActions&&!oldActions.textContent.trim()&&!oldActions.querySelector('button,a'))oldActions.hidden=true;
function label(){linkLabels();for(const id of ['skLangBtn','enLangBtn']){const b=$(id);if(b){const s=currentLanguage==='en'?b.dataset.flagLabelEn:b.dataset.flagLabelSk;b.title=s;b.setAttribute('aria-label',s);b.setAttribute('aria-pressed',String(currentLanguage===(id==='skLangBtn'?'sk':'en')));}}}
const set=window.setLanguage;if(typeof set==='function')window.setLanguage=function(){const result=set.apply(this,arguments);label();return result;};label();
window.CFAHeaderAccessibility={refresh:label};
})();

/* Android icon: Google Material Design Icons.
Source: https://github.com/google/material-design-icons

                                 Apache License
                           Version 2.0, January 2004
                        http://www.apache.org/licenses/

   TERMS AND CONDITIONS FOR USE, REPRODUCTION, AND DISTRIBUTION

   1. Definitions.

      "License" shall mean the terms and conditions for use, reproduction,
      and distribution as defined by Sections 1 through 9 of this document.

      "Licensor" shall mean the copyright owner or entity authorized by
      the copyright owner that is granting the License.

      "Legal Entity" shall mean the union of the acting entity and all
      other entities that control, are controlled by, or are under common
      control with that entity. For the purposes of this definition,
      "control" means (i) the power, direct or indirect, to cause the
      direction or management of such entity, whether by contract or
      otherwise, or (ii) ownership of fifty percent (50%) or more of the
      outstanding shares, or (iii) beneficial ownership of such entity.

      "You" (or "Your") shall mean an individual or Legal Entity
      exercising permissions granted by this License.

      "Source" form shall mean the preferred form for making modifications,
      including but not limited to software source code, documentation
      source, and configuration files.

      "Object" form shall mean any form resulting from mechanical
      transformation or translation of a Source form, including but
      not limited to compiled object code, generated documentation,
      and conversions to other media types.

      "Work" shall mean the work of authorship, whether in Source or
      Object form, made available under the License, as indicated by a
      copyright notice that is included in or attached to the work
      (an example is provided in the Appendix below).

      "Derivative Works" shall mean any work, whether in Source or Object
      form, that is based on (or derived from) the Work and for which the
      editorial revisions, annotations, elaborations, or other modifications
      represent, as a whole, an original work of authorship. For the purposes
      of this License, Derivative Works shall not include works that remain
      separable from, or merely link (or bind by name) to the interfaces of,
      the Work and Derivative Works thereof.

      "Contribution" shall mean any work of authorship, including
      the original version of the Work and any modifications or additions
      to that Work or Derivative Works thereof, that is intentionally
      submitted to Licensor for inclusion in the Work by the copyright owner
      or by an individual or Legal Entity authorized to submit on behalf of
      the copyright owner. For the purposes of this definition, "submitted"
      means any form of electronic, verbal, or written communication sent
      to the Licensor or its representatives, including but not limited to
      communication on electronic mailing lists, source code control systems,
      and issue tracking systems that are managed by, or on behalf of, the
      Licensor for the purpose of discussing and improving the Work, but
      excluding communication that is conspicuously marked or otherwise
      designated in writing by the copyright owner as "Not a Contribution."

      "Contributor" shall mean Licensor and any individual or Legal Entity
      on behalf of whom a Contribution has been received by Licensor and
      subsequently incorporated within the Work.

   2. Grant of Copyright License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      copyright license to reproduce, prepare Derivative Works of,
      publicly display, publicly perform, sublicense, and distribute the
      Work and such Derivative Works in Source or Object form.

   3. Grant of Patent License. Subject to the terms and conditions of
      this License, each Contributor hereby grants to You a perpetual,
      worldwide, non-exclusive, no-charge, royalty-free, irrevocable
      (except as stated in this section) patent license to make, have made,
      use, offer to sell, sell, import, and otherwise transfer the Work,
      where such license applies only to those patent claims licensable
      by such Contributor that are necessarily infringed by their
      Contribution(s) alone or by combination of their Contribution(s)
      with the Work to which such Contribution(s) was submitted. If You
      institute patent litigation against any entity (including a
      cross-claim or counterclaim in a lawsuit) alleging that the Work
      or a Contribution incorporated within the Work constitutes direct
      or contributory patent infringement, then any patent licenses
      granted to You under this License for that Work shall terminate
      as of the date such litigation is filed.

   4. Redistribution. You may reproduce and distribute copies of the
      Work or Derivative Works thereof in any medium, with or without
      modifications, and in Source or Object form, provided that You
      meet the following conditions:

      (a) You must give any other recipients of the Work or
          Derivative Works a copy of this License; and

      (b) You must cause any modified files to carry prominent notices
          stating that You changed the files; and

      (c) You must retain, in the Source form of any Derivative Works
          that You distribute, all copyright, patent, trademark, and
          attribution notices from the Source form of the Work,
          excluding those notices that do not pertain to any part of
          the Derivative Works; and

      (d) If the Work includes a "NOTICE" text file as part of its
          distribution, then any Derivative Works that You distribute must
          include a readable copy of the attribution notices contained
          within such NOTICE file, excluding those notices that do not
          pertain to any part of the Derivative Works, in at least one
          of the following places: within a NOTICE text file distributed
          as part of the Derivative Works; within the Source form or
          documentation, if provided along with the Derivative Works; or,
          within a display generated by the Derivative Works, if and
          wherever such third-party notices normally appear. The contents
          of the NOTICE file are for informational purposes only and
          do not modify the License. You may add Your own attribution
          notices within Derivative Works that You distribute, alongside
          or as an addendum to the NOTICE text from the Work, provided
          that such additional attribution notices cannot be construed
          as modifying the License.

      You may add Your own copyright statement to Your modifications and
      may provide additional or different license terms and conditions
      for use, reproduction, or distribution of Your modifications, or
      for any such Derivative Works as a whole, provided Your use,
      reproduction, and distribution of the Work otherwise complies with
      the conditions stated in this License.

   5. Submission of Contributions. Unless You explicitly state otherwise,
      any Contribution intentionally submitted for inclusion in the Work
      by You to the Licensor shall be under the terms and conditions of
      this License, without any additional terms or conditions.
      Notwithstanding the above, nothing herein shall supersede or modify
      the terms of any separate license agreement you may have executed
      with Licensor regarding such Contributions.

   6. Trademarks. This License does not grant permission to use the trade
      names, trademarks, service marks, or product names of the Licensor,
      except as required for reasonable and customary use in describing the
      origin of the Work and reproducing the content of the NOTICE file.

   7. Disclaimer of Warranty. Unless required by applicable law or
      agreed to in writing, Licensor provides the Work (and each
      Contributor provides its Contributions) on an "AS IS" BASIS,
      WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or
      implied, including, without limitation, any warranties or conditions
      of TITLE, NON-INFRINGEMENT, MERCHANTABILITY, or FITNESS FOR A
      PARTICULAR PURPOSE. You are solely responsible for determining the
      appropriateness of using or redistributing the Work and assume any
      risks associated with Your exercise of permissions under this License.

   8. Limitation of Liability. In no event and under no legal theory,
      whether in tort (including negligence), contract, or otherwise,
      unless required by applicable law (such as deliberate and grossly
      negligent acts) or agreed to in writing, shall any Contributor be
      liable to You for damages, including any direct, indirect, special,
      incidental, or consequential damages of any character arising as a
      result of this License or out of the use or inability to use the
      Work (including but not limited to damages for loss of goodwill,
      work stoppage, computer failure or malfunction, or any and all
      other commercial damages or losses), even if such Contributor
      has been advised of the possibility of such damages.

   9. Accepting Warranty or Additional Liability. While redistributing
      the Work or Derivative Works thereof, You may choose to offer,
      and charge a fee for, acceptance of support, warranty, indemnity,
      or other liability obligations and/or rights consistent with this
      License. However, in accepting such obligations, You may act only
      on Your own behalf and on Your sole responsibility, not on behalf
      of any other Contributor, and only if You agree to indemnify,
      defend, and hold each Contributor harmless for any liability
      incurred by, or claims asserted against, such Contributor by reason
      of your accepting any such warranty or additional liability.

   END OF TERMS AND CONDITIONS

   APPENDIX: How to apply the Apache License to your work.

      To apply the Apache License to your work, attach the following
      boilerplate notice, with the fields enclosed by brackets "[]"
      replaced with your own identifying information. (Don't include
      the brackets!)  The text should be enclosed in the appropriate
      comment syntax for the file format. We also recommend that a
      file or class name and description of purpose be included on the
      same "printed page" as the copyright notice for easier
      identification within third-party archives.

   Copyright [yyyy] [name of copyright owner]

   Licensed under the Apache License, Version 2.0 (the "License");
   you may not use this file except in compliance with the License.
   You may obtain a copy of the License at

       http://www.apache.org/licenses/LICENSE-2.0

   Unless required by applicable law or agreed to in writing, software
   distributed under the License is distributed on an "AS IS" BASIS,
   WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
   See the License for the specific language governing permissions and
   limitations under the License.
*/

/* Payment-return handoff is a user action, never a transfer of browser authentication. */
(function(){
'use strict';
if(document.getElementById('cfaPaymentAppReturn')||!/Android/i.test(navigator.userAgent)||window.AndroidFirebase)return;
const u=new URL(location.href),keys=['cfa-donation','cfa-live'].filter(k=>u.searchParams.has(k));
if(keys.length!==1)return;const key=keys[0],values=u.searchParams.getAll(key),id=values[0];
if(values.length!==1||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id||''))return;
const panel=document.createElement('section'),p=document.createElement('p'),link=document.createElement('a');panel.id='cfaPaymentAppReturn';panel.className='card';panel.style.cssText='margin:12px;padding:14px;border:1px solid #087c83;border-radius:12px;background:#f0fbf6;color:#164d46';
link.href='intent://tatrycupcio.uk/?'+key+'='+encodeURIComponent(id)+'#Intent;scheme=https;package=uk.tatrycupcio.communityforall;end';link.style.cssText='display:inline-flex;align-items:center;min-height:44px;padding:8px 14px;background:#087c83;color:white;border-radius:8px;font-weight:700;text-decoration:none';
function labels(){const en=typeof currentLanguage!=='undefined'&&currentLanguage==='en';p.textContent=en?'If you paid from the Android app, return to it to check the payment using your app account. Do not pay again.':'Ak ste platili z Android aplikácie, vráťte sa do nej a overte platbu pod svojím účtom. Neplaťte znova.';link.textContent=en?'Open the app':'Otvoriť aplikáciu';}
panel.append(p,link);const header=document.getElementById('cfaApprovedHeader');if(header)header.after(panel);else document.body.prepend(panel);const old=window.setLanguage;if(typeof old==='function')window.setLanguage=function(){const result=old.apply(this,arguments);labels();return result;};labels();
})();
