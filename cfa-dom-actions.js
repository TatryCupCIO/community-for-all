/* Existing button actions, bound without executable HTML attributes. */
(() => {
  'use strict';
  const actions = [
    function (event) { return showDonate(); },
    function (event) { return showCartPage(); },
    function (event) { return openUserArea(); },
    function (event) { return openCommunityChat(); },
    function (event) { return toggleNotificationsPanel(); },
    function (event) { return setLanguage('sk'); },
    function (event) { return setLanguage('en'); },
    function (event) { return showEvents(); },
    function (event) { return showBookings(); },
    function (event) { return showFatra(); },
    function (event) { return showFace(); },
    function (event) { return showAbout(); },
    function (event) { return showContact(); },
    function (event) { return showHome(); },
    function (event) { return chooseDonationAmount(5,this); },
    function (event) { return chooseDonationAmount(10,this); },
    function (event) { return chooseDonationAmount(20,this); },
    function (event) { return chooseDonationAmount(50,this); },
    function (event) { return window.CFADonations?.begin(); },
    function (event) { return showForgotPassword(); },
    function (event) { return showRegister(); },
    function (event) { return document.getElementById('profileAvatarInput').click(); },
    function (event) { return saveUsername(); },
    function (event) { return logoutUser(); },
    function (event) { return showLogin(); },
    function (event) { return closeCommunityChat(); },
    function (event) { return toggleChatNotifications(); },
    function (event) { return sendCommunityChatMessage(); },
  ];
  for (const node of document.querySelectorAll('[data-cfa-static-action]')) {
    const index = Number(node.dataset.cfaStaticAction);
    if (Number.isInteger(index) && index >= 0 && index < actions.length) node.onclick = actions[index];
  }
})();
