// ============================================================
// COMMUNITY FOR ALL
// PRIVATE-CHAT.JS – CLEAN VERSION
// Private conversations, members, photos and realtime
// ============================================================


// ============================================================
// STATE
// ============================================================

let privateChatOpen = false;
let privateChatOpenSequence = 0;
let privateChatConversationId = null;
let privateChatSelectedUser = null;

let privateChatMessagesChannel = null;
let privateChatReadsChannel = null;
let privateChatEventsChannel = null;
let privateInboxChannel = null;
let privateInboxUserId = null;
let pendingPrivateChatPhoto = null;
let pendingPrivateChatPreviewUrl = null;

let privateMemberCandidates = [];


// ============================================================
// CREATE PRIVATE CHAT PAGE
// ============================================================

function createPrivateChatPage() {
  if (
    document.getElementById(
      'privateChatPage'
    )
  ) {
    return;
  }

  const page =
    document.createElement(
      'div'
    );

  page.id =
    'privateChatPage';

  page.className =
    'page';

  page.style.display =
    'none';

  page.innerHTML = `
    <div style="
  display:flex;
  align-items:center;
  gap:12px;
  margin-bottom:14px;
  position:sticky;
  top:0;
  z-index:10;
">
      <button
        type="button"
        id="privateChatBackBtn"
        style="
          border:0;
          background:transparent;
          color:#ff7417;
          font-size:28px;
          cursor:pointer;
          padding:4px;
        "
      >←</button>

      <div
        id="privateChatAvatar"
        style="
          width:46px;
          height:46px;
          min-width:46px;
          border-radius:50%;
          overflow:hidden;
          display:flex;
          align-items:center;
          justify-content:center;
          background:#334155;
          font-size:24px;
        "
      >👤</div>

      <div
        style="
          min-width:0;
          flex:1;
        "
      >
        <div
          id="privateChatTitle"
          style="
            font-weight:800;
            font-size:17px;
            overflow:hidden;
            text-overflow:ellipsis;
            white-space:nowrap;
          "
        ></div>

        <div
          id="privateChatStatus"
          style="
            font-size:12px;
            margin-top:2px;
          "
        ></div>
      </div>

      <button
        type="button"
        id="privateChatMembersBtn"
        style="
          border:0;
          background:transparent;
          font-size:25px;
          cursor:pointer;
          padding:5px;
        "
      >👥</button>
    </div>

    <div
  id="privateChatMessages"
  style="
    min-height:0;
    flex:1;
    overflow-y:auto;
    padding:8px 2px 90px;
    -webkit-overflow-scrolling:touch;
  "
></div>

    <div
      id="privateChatPendingPhoto"
      style="
        display:none;
        position:relative;
        width:max-content;
        max-width:120px;
        margin:4px 0 8px;
      "
    >
      <img
        id="privateChatPendingPhotoImage"
        alt=""
        style="
          display:block;
          max-width:120px;
          max-height:100px;
          border-radius:10px;
        "
      >

      <button
        type="button"
        id="privateChatPendingPhotoRemove"
        style="
          position:absolute;
          right:-7px;
          top:-7px;
          width:25px;
          height:25px;
          border:0;
          border-radius:50%;
          background:#ff7417;
          color:white;
          font-size:18px;
          line-height:23px;
          padding:0;
          cursor:pointer;
        "
      >×</button>
    </div>

    <div
  style="
    position:fixed;
    left:0;
    right:0;
    bottom:0;
    z-index:1000;
    display:flex;
    align-items:center;
    gap:8px;
    padding:10px;
    padding-bottom:max(10px, env(safe-area-inset-bottom));
    background:#081b2c;
  "
>
      <input
        id="privateChatPhotoInput"
        type="file"
        accept="image/jpeg,image/png,image/webp"
        hidden
      >

      <button
        type="button"
        id="privateChatPhotoBtn"
        style="
          border:0;
          background:transparent;
          font-size:25px;
          cursor:pointer;
          padding:5px;
        "
      >📷</button>

      <input
        id="privateChatMessageInput"
        type="text"
        autocomplete="off"
        style="
          flex:1;
          min-width:0;
          padding:12px;
          border-radius:12px;
        "
      >

      <button
        type="button"
        id="privateChatSendBtn"
        style="
          border:0;
          border-radius:50%;
          width:43px;
          height:43px;
          background:#ff7417;
          color:white;
          font-size:22px;
          cursor:pointer;
        "
      >➤</button>
    </div>
  `;

  document.body.appendChild(
    page
  );

  const backButton =
    document.getElementById(
      'privateChatBackBtn'
    );

  const sendButton =
    document.getElementById(
      'privateChatSendBtn'
    );

  const messageInput =
    document.getElementById(
      'privateChatMessageInput'
    );

  const photoButton =
    document.getElementById(
      'privateChatPhotoBtn'
    );

  const photoInput =
    document.getElementById(
      'privateChatPhotoInput'
    );

  const photoRemove =
    document.getElementById(
      'privateChatPendingPhotoRemove'
    );

  const membersButton =
    document.getElementById(
      'privateChatMembersBtn'
    );


  if (backButton) {
    backButton.addEventListener(
      'click',
      closePrivateChat
    );
  }


  if (sendButton) {
    sendButton.addEventListener(
      'click',
      sendPrivateChatContent
    );
  }


  if (messageInput) {
    messageInput.addEventListener(
      'keydown',
      event => {
        if (
          event.key === 'Enter' &&
          !event.shiftKey
        ) {
          event.preventDefault();

          sendPrivateChatContent();
        }
      }
    );
  }


  if (
    photoButton &&
    photoInput
  ) {
    photoButton.addEventListener(
      'click',
      () => {
        photoInput.click();
      }
    );
  }


  if (photoInput) {
    photoInput.addEventListener(
      'change',
      event => {
        const file =
          event.target.files?.[0];

        if (file) {
          showPrivateChatPendingPhoto(
            file
          );
        }
      }
    );
  }


  if (photoRemove) {
    photoRemove.addEventListener(
      'click',
      clearPrivateChatPendingPhoto
    );
  }


  if (membersButton) {
    membersButton.addEventListener(
      'click',
      openPrivateChatMembers
    );

    initialisePrivateMembersLongPress(
      membersButton
    );
  }

  setPrivateChatLanguage();
}


// ============================================================
// OPEN PRIVATE CHAT
// ============================================================

async function openPrivateChatWithUser(
  user
) {
  if (
    !currentUser ||
    !user?.user_id
  ) {
    return;
  }

  const openingUser = currentUser.id;
  const opening = ++privateChatOpenSequence;
  const active = () => currentUser?.id === openingUser && opening === privateChatOpenSequence;
  CFAChatHistory.invalidate('private');
  createPrivateChatPage();

  const {
    data,
    error
  } =
    await supabaseClient.rpc(
      'create_private_conversation',
      {
        p_other_user_id:
          user.user_id
      }
    );

  if (!active()) return;

  if (
    error ||
    !data
  ) {
    alert(
      T(
        'Súkromný chat sa nepodarilo otvoriť.',
        'The private chat could not be opened.'
      )
    );

    return;
  }

  privateChatConversationId =
    Number(data);

  privateChatSelectedUser =
    user;

  privateChatOpen =
  true;
if(!window.CFAChatDock?.managed) history.pushState(
  {
    privateChat: true,
    conversationId: privateChatConversationId
  },
  '',
  location.href
);
void supabaseClient
  .from('user_profiles')
  .update({
    presence_status: 'online',
    last_active_at: new Date().toISOString()
  })
  .eq('user_id', openingUser).then(() => {}, () => {});

  if (
    typeof hidePages ===
    'function'
  ) {
    hidePages();
  }

  const usersPage =
    document.getElementById(
      'privateUsersPage'
    );

  if (usersPage) {
    usersPage.style.display =
      'none';
  }

  const page =
    document.getElementById(
      'privateChatPage'
    );

    if (page) {
    page.style.display =
      'flex';

    page.style.flexDirection =
      'column';

    page.style.height =
      '100dvh';

    page.style.overflow =
      'hidden';
  }

  setPrivateChatHeader(
    user
  );

  setPrivateChatLanguage();

  // Subscribe before the history request so messages arriving during loading are kept.
  subscribePrivateChat();
  subscribePrivateChatReads();
  subscribePrivateConversationEvents();
  const loaded = await loadPrivateChatMessages();
  if (!active() || !privateChatOpen || !loaded) return;
  void markPrivateChatRead().catch(() => {});
  void refreshPrivateMessageNotifications().catch(() => {});
}


window.openPrivateChatWithUser =
  openPrivateChatWithUser;


// ============================================================
// OPEN EXISTING PRIVATE CONVERSATION
// ============================================================

async function openPrivateChatConversation(
  conversationId,
  user
) {
  if (
    !currentUser ||
    !conversationId ||
    !user?.user_id
  ) {
    return;
  }

  const openingUser = currentUser.id;
  const opening = ++privateChatOpenSequence;
  const active = () => currentUser?.id === openingUser && opening === privateChatOpenSequence;
  CFAChatHistory.invalidate('private');
  createPrivateChatPage();

  privateChatConversationId =
    Number(conversationId);

  privateChatSelectedUser =
    user;

  privateChatOpen =
    true;
if(!window.CFAChatDock?.managed) history.pushState(
  {
    privateChat: true,
    conversationId: privateChatConversationId
  },
  '',
  location.href
);
  void supabaseClient
    .from('user_profiles')
    .update({
      presence_status: 'online',
      last_active_at:
        new Date().toISOString()
    })
    .eq(
      'user_id',
      openingUser
    ).then(() => {}, () => {});

  if (
    typeof hidePages ===
    'function'
  ) {
    hidePages();
  }

  const usersPage =
    document.getElementById(
      'privateUsersPage'
    );

  if (usersPage) {
    usersPage.style.display =
      'none';
  }

  const page =
    document.getElementById(
      'privateChatPage'
    );

    if (page) {
    page.style.display =
      'flex';

    page.style.flexDirection =
      'column';

    page.style.height =
      '100dvh';

    page.style.overflow =
      'hidden';
  }

  setPrivateChatHeader(
    user
  );

  setPrivateChatLanguage();

  // Subscribe before the history request so messages arriving during loading are kept.
  subscribePrivateChat();
  subscribePrivateChatReads();
  subscribePrivateConversationEvents();
  const loaded = await loadPrivateChatMessages();
  if (!active() || !privateChatOpen || !loaded) return;
  void markPrivateChatRead().catch(() => {});
  void refreshPrivateMessageNotifications().catch(() => {});
}


window.openPrivateChatConversation =
  openPrivateChatConversation;


// ============================================================
// HEADER
// ============================================================
function setPrivateChatHeader(
  user
) {
  const title =
    document.getElementById(
      'privateChatTitle'
    );

  const avatar =
    document.getElementById(
      'privateChatAvatar'
    );

  if (title) {
    title.textContent =
      user?.display_name ||
      T(
        'Používateľ',
        'User'
      );
  }

  if (avatar) {
    avatar.innerHTML =
      '';

    if (user?.avatar_url) {
      const image =
        document.createElement(
          'img'
        );

      image.src =
        user.avatar_url;

      image.alt =
        '';

      image.style.cssText =
        'width:100%;' +
        'height:100%;' +
        'object-fit:cover;';

      avatar.appendChild(
        image
      );

    } else {
      avatar.textContent =
        '👤';
    }
  }

  updatePrivateChatStatus();
}


// ============================================================
// PRIVATE CHAT – USER STATUS
// ============================================================

function updatePrivateChatStatus() {
  const status =
    document.getElementById(
      'privateChatStatus'
    );

  if (
    !status ||
    !privateChatSelectedUser
  ) {
    return;
  }

  const presence =
    privateChatSelectedUser.presence_status ||
    'offline';

  if (presence === 'online') {
    status.textContent = 'Online';
    status.style.color = '#22c55e';
    return;
  }

  if (presence === 'logged_in') {
    status.textContent =
      currentLanguage === 'en'
        ? 'Logged in'
        : 'Prihlásený';

    status.style.color = '#f59e0b';
    return;
  }

  status.textContent = 'Offline';
  status.style.color = '#ef4444';
}

let privateChatPresenceChannel = null;

function startPrivateChatPresenceRealtime() {

  if (privateChatPresenceChannel) {
    supabaseClient.removeChannel(
      privateChatPresenceChannel
    );
  }

  privateChatPresenceChannel =
    supabaseClient
      .channel('private-chat-presence')
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'user_profiles'
        },
        payload => {

          if (
            !privateChatSelectedUser ||
            payload.new.user_id !==
              privateChatSelectedUser.user_id
          ) {
            return;
          }

          privateChatSelectedUser.presence_status =
            payload.new.presence_status;

          privateChatSelectedUser.last_active_at =
            payload.new.last_active_at;

          updatePrivateChatStatus();
        }
      )
      .subscribe();
}

// ============================================================
// LOAD MESSAGES
// ============================================================

async function loadPrivateChatMessages() {
  return CFAChatHistory.load('private');
}


// ============================================================
// RENDER MESSAGE
// ============================================================

async function renderPrivateChatMessage(
  message,
  options = {}
) {
  const box =
    document.getElementById(
      'privateChatMessages'
    );

  if (
    !box ||
    !message?.id ||
    !privateChatOpen ||
    !currentUser ||
    String(message.conversation_id) !== String(privateChatConversationId)
  ) {
    return;
  }

  if (
    document.getElementById(
      'private-message-' +
      message.id
    )
  ) {
    return;
  }

  const mine =
    message.sender_id ===
    currentUser?.id;

  const item =
    document.createElement(
      'div'
    );

  item.id =
    'private-message-' +
    message.id;

  box.appendChild(item);

  item.dataset.createdAt =
    message.created_at || '';

  item.dataset.mine =
    mine
      ? 'true'
      : 'false';

  item.style.cssText = `
    position:relative;
    max-width:82%;
    margin:8px 0;
    padding:10px 12px;
    border-radius:14px;
    background:${mine ? '#ff7417' : '#172033'};
    color:white;
    margin-left:${mine ? 'auto' : '0'};
    margin-right:${mine ? '0' : 'auto'};
    overflow-wrap:anywhere;
  `;

const senderHeader =
  document.createElement('div');

senderHeader.style.cssText = `
  display:flex;
  align-items:center;
  gap:7px;
  margin-bottom:4px;
  justify-content:${mine ? 'flex-end' : 'flex-start'};
`;

const senderAvatar =
  document.createElement('div');

senderAvatar.style.cssText = `
  width:28px;
  height:28px;
  min-width:28px;
  border-radius:50%;
  overflow:hidden;
  display:flex;
  align-items:center;
  justify-content:center;
  background:#334155;
  font-size:16px;
`;

if (message.sender_avatar_url) {
  const avatarImage =
    document.createElement('img');

  avatarImage.src =
    message.sender_avatar_url;

  avatarImage.alt = '';

  avatarImage.style.cssText = `
    width:100%;
    height:100%;
    object-fit:cover;
  `;

  avatarImage.onerror = () => {
    senderAvatar.textContent = '👤';
  };

  senderAvatar.appendChild(avatarImage);
} else {
  senderAvatar.textContent = '👤';
}

const senderName =
  document.createElement('div');

senderName.className =
  'private-message-sender';

senderName.textContent =
  message.sender_name ||
  T('Používateľ', 'User');

senderName.style.cssText = `
  font-size:11px;
  font-weight:700;
  opacity:.85;
`;

senderHeader.appendChild(senderAvatar);
senderHeader.appendChild(senderName);

item.appendChild(senderHeader);
  if (message.message_text) {
    const text =
      document.createElement(
        'div'
      );

    text.className =
      'private-message-text';

    text.textContent =
      message.message_text;

    item.appendChild(
      text
    );
  }


  if (message.image_url) {
    const holder =
      document.createElement(
        'div'
      );

    holder.className =
      'private-photo-holder';

    holder.style.marginTop =
      message.message_text
        ? '8px'
        : '0';

    item.appendChild(
      holder
    );

    void loadPrivateChatPhoto(
      message.image_url,
      holder
    ).catch(() => {});
  }


  const meta =
    document.createElement(
      'div'
    );

  meta.className =
    'private-message-time';

  meta.style.cssText = `
    margin-top:5px;
    font-size:10px;
    opacity:.8;
    text-align:right;
  `;

  meta.textContent =
    formatCommunityChatDate(
      message.created_at
    );

  item.appendChild(
    meta
  );


  if (mine) {
    const receipt =
      document.createElement(
        'div'
      );

    receipt.className =
      'private-read-receipt';

    receipt.style.cssText = `
      margin-top:2px;
      font-size:10px;
      text-align:right;
      opacity:.9;
    `;

    receipt.textContent =
      message.read_at
        ? T(
            'Prečítané',
            'Read'
          )
        : T(
            'Odoslané',
            'Sent'
          );

    item.appendChild(
      receipt
    );


    const deleteButton =
      document.createElement(
        'button'
      );

    deleteButton.type =
      'button';

    deleteButton.className =
      'private-delete-btn';

    deleteButton.textContent =
      '🗑️';

    deleteButton.style.cssText = `
      border:0;
      background:transparent;
      cursor:pointer;
      font-size:15px;
      padding:3px;
      margin-top:3px;
    `;

    deleteButton.title =
      T(
        'Vymazať',
        'Delete'
      );

    deleteButton.addEventListener(
      'click',
      event => {
        event.stopPropagation();

        deleteOwnPrivateChatMessage(
          message
        );
      }
    );

    item.appendChild(
      deleteButton
    );
  }


    window.CFASafety?.decorateMessage(item,{kind:'private',id:message.id,author:message.sender_id,name:message.sender_name,system:message.cfa_system_receipt});
    window.CFAChatUX?.decorate('private',item,message);
    if (mine && !options.skipReceipt) {
    void updatePrivateChatReadReceipt(
      message
    ).catch(() => {});
    }
}


// ============================================================
// SEND TEXT
// Conversation based – one final implementation
// ============================================================

async function sendPrivateChatText(
  text
) {
  const cfaReply = window.CFAChatUX?.capture('private');
  if(window.CFASafety&&!await window.CFASafety.ensure('private'))return false;
  const sendingConversation=privateChatConversationId;
  const sendingUser=currentUser;

  if (
    !currentUser ||
    !privateChatConversationId ||
    !text
  ) {
    return false;
  }

  const {
    data: sentMessage, error
  } =
    await supabaseClient
      .from(
        'private_messages'
      )
      .insert({
      ...(cfaReply ? {reply_to_id:cfaReply.id} : {}),
        conversation_id:
          privateChatConversationId,

        sender_id:
          currentUser.id,

        receiver_id:
          null,

        message_text:
          text,

        image_url:
          null
      }).select('*').single();

  if (error) {
    alert(
      T(
        'Správu sa nepodarilo odoslať.',
        'The message could not be sent.'
      )
    );

    return false;
  }

  if(sentMessage && sendingUser?.id===currentUser?.id && privateChatOpen && sendingConversation===privateChatConversationId){
    sentMessage.sender_name=getUsername(sendingUser)||T('Ja','Me');
    sentMessage.sender_avatar_url=sendingUser.user_metadata?.avatar_url||null;
    await renderPrivateChatMessage(sentMessage);
    scrollPrivateChatToBottom();
  }
  window.CFAQuickChat?.refresh();
  window.CFAChatUX?.sent('private',cfaReply);
  return true;
}


// ============================================================
// PHOTO PREVIEW
// ============================================================

function showPrivateChatPendingPhoto(
  file
) {
  if (
    !file?.type?.startsWith(
      'image/'
    )
  ) {
    alert(
      T(
        'Môžete odosielať iba fotografie.',
        'You can only send photos.'
      )
    );

    return;
  }

  pendingPrivateChatPhoto =
    file;

  if (
    pendingPrivateChatPreviewUrl
  ) {
    URL.revokeObjectURL(
      pendingPrivateChatPreviewUrl
    );
  }

  pendingPrivateChatPreviewUrl =
    URL.createObjectURL(
      file
    );

  const preview =
    document.getElementById(
      'privateChatPendingPhoto'
    );

  const image =
    document.getElementById(
      'privateChatPendingPhotoImage'
    );

  if (image) {
    image.src =
      pendingPrivateChatPreviewUrl;
  }

  if (preview) {
    preview.style.display =
      'block';
  }
}


function clearPrivateChatPendingPhoto() {
  pendingPrivateChatPhoto =
    null;

  if (
    pendingPrivateChatPreviewUrl
  ) {
    URL.revokeObjectURL(
      pendingPrivateChatPreviewUrl
    );

    pendingPrivateChatPreviewUrl =
      null;
  }

  const preview =
    document.getElementById(
      'privateChatPendingPhoto'
    );

  if (preview) {
    preview.style.display =
      'none';
  }

  const image =
    document.getElementById(
      'privateChatPendingPhotoImage'
    );

  if (image) {
    image.removeAttribute(
      'src'
    );
  }

  const input =
    document.getElementById(
      'privateChatPhotoInput'
    );

  if (input) {
    input.value =
      '';
  }
}


// ============================================================
// COMPRESS PHOTO
// ============================================================

async function compressPrivateChatPhoto(
  file
) {
  const objectUrl =
    URL.createObjectURL(
      file
    );

  try {
    const image =
      await new Promise(
        (
          resolve,
          reject
        ) => {
          const img =
            new Image();

          img.onload =
            () =>
              resolve(img);

          img.onerror =
            () =>
              reject(
                new Error(
                  'IMAGE_LOAD_FAILED'
                )
              );

          img.src =
            objectUrl;
        }
      );

    const maxSide =
      1600;

    let width =
      image.naturalWidth ||
      image.width;

    let height =
      image.naturalHeight ||
      image.height;

    if (
      !width ||
      !height
    ) {
      throw new Error(
        'INVALID_IMAGE_SIZE'
      );
    }

    if (
      width > maxSide ||
      height > maxSide
    ) {
      const scale =
        maxSide /
        Math.max(
          width,
          height
        );

      width =
        Math.round(
          width * scale
        );

      height =
        Math.round(
          height * scale
        );
    }

    const canvas =
      document.createElement(
        'canvas'
      );

    canvas.width =
      width;

    canvas.height =
      height;

    const context =
      canvas.getContext(
        '2d'
      );

    if (!context) {
      throw new Error(
        'CANVAS_NOT_AVAILABLE'
      );
    }

    context.drawImage(
      image,
      0,
      0,
      width,
      height
    );

    let quality =
      0.85;

    let blob =
      await new Promise(
        resolve => {
          canvas.toBlob(
            resolve,
            'image/jpeg',
            quality
          );
        }
      );

    while (
      blob &&
      blob.size >
        500 * 1024 &&
      quality > 0.50
    ) {
      quality -=
        0.05;

      blob =
        await new Promise(
          resolve => {
            canvas.toBlob(
              resolve,
              'image/jpeg',
              quality
            );
          }
        );
    }

    if (!blob) {
      throw new Error(
        'PHOTO_COMPRESSION_FAILED'
      );
    }

    return blob;

  } finally {
    URL.revokeObjectURL(
      objectUrl
    );
  }
}
// ============================================================
// SEND PHOTO
// ============================================================

async function sendPrivateChatPhoto(
  file
) {
  const cfaReply = window.CFAChatUX?.capture('private');
  if(window.CFASafety&&!await window.CFASafety.ensure('private'))return false;
  const sendingConversation=privateChatConversationId;
  const sendingUser=currentUser;

  if (
    !currentUser ||
    !privateChatConversationId ||
    !file
  ) {
    return false;
  }

  let photo;

  try {
    photo =
      await compressPrivateChatPhoto(
        file
      );

  } catch (error) {
    alert(
      T(
        'Fotografiu sa nepodarilo spracovať.',
        'The photo could not be processed.'
      )
    );

    return false;
  }

  if(currentUser?.id!==sendingUser?.id || privateChatConversationId!==sendingConversation)return false;

  if (!photo) {
    return false;
  }

  const path =
    sendingUser.id +
    '/' +
    privateChatConversationId +
    '/' +
    Date.now() +
    '-' +
    Math.random()
      .toString(36)
      .slice(2) +
    '.jpg';

  const {
    error: uploadError
  } =
    await supabaseClient.storage
      .from(
        'private-chat-media'
      )
      .upload(
        path,
        photo,
        {
          contentType:
            'image/jpeg',

          upsert:
            false
        }
      );

  if (uploadError) {
    alert(
      T(
        'Fotografiu sa nepodarilo nahrať.',
        'The photo could not be uploaded.'
      )
    );

    return false;
  }

  const {
    data: sentMessage, error: messageError
  } =
    await supabaseClient
      .from(
        'private_messages'
      )
      .insert({
      ...(cfaReply ? {reply_to_id:cfaReply.id} : {}),
        conversation_id:
          sendingConversation,

        sender_id:
          sendingUser.id,

        receiver_id:
          null,

        message_text:
          null,

        image_url:
          path
      }).select('*').single();

  if (messageError) {
    await supabaseClient.storage
      .from(
        'private-chat-media'
      )
      .remove([
        path
      ]);

    alert(
      T(
        'Fotografiu sa nepodarilo odoslať.',
        'The photo could not be sent.'
      )
    );

    return false;
  }

  if(sentMessage && sendingUser?.id===currentUser?.id && privateChatOpen && sendingConversation===privateChatConversationId){
    sentMessage.sender_name=getUsername(sendingUser)||T('Ja','Me');
    sentMessage.sender_avatar_url=sendingUser.user_metadata?.avatar_url||null;
    await renderPrivateChatMessage(sentMessage);
    scrollPrivateChatToBottom();
  }
  window.CFAChatUX?.sent('private',cfaReply);
  return true;
}


// ============================================================
// LOAD PRIVATE PHOTO
// ============================================================

async function loadPrivateChatPhoto(
  path,
  container
) {
  if (
    !path ||
    !container
  ) {
    return;
  }

  const {
    data,
    error
  } =
    await supabaseClient.storage
      .from(
        'private-chat-media'
      )
      .createSignedUrl(
        path,
        3600
      );

  if (
    error ||
    !data?.signedUrl
  ) {
    return;
  }

  const image =
    document.createElement(
      'img'
    );

  image.src =
    data.signedUrl;

  image.alt =
    T(
      'Fotografia v súkromnom chate',
      'Private chat photo'
    );

  image.loading =
    'lazy';

  image.style.cssText = `
    display:block;
    max-width:100%;
    max-height:360px;
    border-radius:10px;
    cursor:pointer;
  `;

  image.addEventListener(
    'click',
    () => {
      if (
        typeof openCommunityChatPhoto ===
        'function'
      ) {
        openCommunityChatPhoto(
          data.signedUrl
        );
      }
    }
  );

  container.appendChild(
    image
  );
}


// ============================================================
// SEND TEXT + PHOTO
// ============================================================

async function sendPrivateChatContent() {
  const input =
    document.getElementById(
      'privateChatMessageInput'
    );

  const button =
    document.getElementById(
      'privateChatSendBtn'
    );

  const text =
    input?.value.trim() ||
    '';

  const photo =
    pendingPrivateChatPhoto;

  if (
    !text &&
    !photo
  ) {
    return;
  }

  if (button) {
    button.disabled =
      true;
  }

  try {
    if (text) {
      const sent =
        await sendPrivateChatText(
          text
        );

      if (
  sent &&
  input
) {
  input.value =
    '';
      }
    }
    if (photo) {
      const sent =
        await sendPrivateChatPhoto(
          photo
        );

      if (sent) {
        clearPrivateChatPendingPhoto();
      }
    }

  } finally {
    if (button) {
      button.disabled =
        false;
    }
  }
}


// ============================================================
// MARK MESSAGES AS READ
// ============================================================

async function markPrivateChatRead() {
  const user = currentUser?.id, conversation = privateChatConversationId, opening = privateChatOpenSequence;
  const active = () => currentUser?.id === user && privateChatOpen && conversation === privateChatConversationId && opening === privateChatOpenSequence;
  if (!user || !conversation || !active()) return;
  for (let start = 0;; start += 500) {
    const {data, error} = await supabaseClient.from('private_messages').select('id')
      .eq('conversation_id', conversation).neq('sender_id', user).order('id').range(start, start + 499);
    if (error || !active() || !data?.length) return;
    const readAt = new Date().toISOString();
    const result = await supabaseClient.from('private_message_reads').upsert(
      data.map(message => ({message_id: message.id, user_id: user, read_at: readAt})),
      {onConflict: 'message_id,user_id'}
    );
    if (result.error || !active() || data.length < 500) return;
  }
}


// ============================================================
// DELETE OWN MESSAGE / PHOTO
// ============================================================

async function deleteOwnPrivateChatMessage(
  message
) {
  if (
    !currentUser ||
    message?.sender_id !==
      currentUser.id
  ) {
    return;
  }

  const question =
    message.image_url
      ? T(
          'Naozaj chcete vymazať túto fotografiu?',
          'Do you really want to delete this photo?'
        )
      : T(
          'Naozaj chcete vymazať túto správu?',
          'Do you really want to delete this message?'
        );

  if (
    !confirm(question)
  ) {
    return;
  }

  if (message.image_url) {
    const {
      error: storageError
    } =
      await supabaseClient.storage
        .from(
          'private-chat-media'
        )
        .remove([
          message.image_url
        ]);

    if (storageError) {
      alert(
        T(
          'Fotografiu sa nepodarilo vymazať.',
          'The photo could not be deleted.'
        )
      );

      return;
    }
  }

  const {
    error
  } =
    await supabaseClient
      .from(
        'private_messages'
      )
      .delete()
      .eq(
        'id',
        message.id
      )
      .eq(
        'sender_id',
        currentUser.id
      );

  if (error) {
    alert(
      T(
        'Správu sa nepodarilo vymazať.',
        'The message could not be deleted.'
      )
    );

    return;
  }

  document
    .getElementById(
      'private-message-' +
      message.id
    )
    ?.remove();
}


// ============================================================
// UPDATE READ RECEIPT
// ============================================================

async function updatePrivateChatReadReceipt(message) {
  if (
    !message ||
    !currentUser ||
    message.sender_id !== currentUser.id
  ) {
    return;
  }

  const user = currentUser.id, conversation = privateChatConversationId, opening = privateChatOpenSequence;
  const active = () => currentUser?.id === user && privateChatOpen && conversation === privateChatConversationId && opening === privateChatOpenSequence;

  const { data: reads, error } =
    await supabaseClient
      .from('private_message_reads')
      .select('user_id,read_at')
      .eq('message_id', message.id)
      .neq('user_id', currentUser.id);

  if (!active()) return;

  if (error) {
    console.error(
      'Private message read receipt:',
      error
    );
    return;
  }

  const item =
    document.getElementById(
      'private-message-' + message.id
    );

  if (!item) return;

  const receipt =
    item.querySelector(
      '.private-read-receipt'
    );

  if (!receipt) return;

  if (!reads || reads.length === 0) {
    receipt.textContent =
      T(
        'Odoslané',
        'Sent'
      );
    return;
  }

  const userIds =
    reads.map(
      read => read.user_id
    );

  const { data: users, error: usersError } =
    await supabaseClient
      .from('user_profiles')
      .select('user_id,display_name')
      .in('user_id', userIds);

  if (!active()) return;

  if (
    usersError ||
    !users ||
    users.length === 0
  ) {
    receipt.textContent =
      T(
        'Prečítané',
        'Read'
      );
    return;
  }

  const names =
    users.map(
      user =>
        user.display_name ||
        T(
          'Používateľ',
          'User'
        )
    );

  receipt.textContent =
    T(
      'Prečítali: ',
      'Read by: '
    ) +
    names.join(', ');
}

// ============================================================
// REALTIME PRIVATE MESSAGES
// ============================================================

function subscribePrivateChat() {
  if (
    !privateChatConversationId
  ) {
    return;
  }

  if (
    privateChatMessagesChannel
  ) {
    supabaseClient.removeChannel(
      privateChatMessagesChannel
    );

    privateChatMessagesChannel =
      null;
  }

  const conversationId =
    privateChatConversationId;

  const user = currentUser?.id, opening = privateChatOpenSequence;
  const active = () => !!user && currentUser?.id === user && privateChatOpen && opening === privateChatOpenSequence && conversationId === privateChatConversationId;

  privateChatMessagesChannel =
    supabaseClient
      .channel(
        'private-chat-' +
        conversationId
      )
      .on(
        'postgres_changes',
        {
          event:
            '*',

          schema:
            'public',

          table:
            'private_messages',

          filter:
            'conversation_id=eq.' +
            conversationId
        },

        async payload => {
          if (!active()) {
            return;
          }

          if (
  payload.eventType ===
  'INSERT'
) {
  const message = payload.new;

  const { data: senderProfile } =
    await supabaseClient
      .from('user_profiles')
.select('display_name,avatar_url')
      .eq('user_id', message.sender_id)
      .maybeSingle();

  if (!active()) return;

  message.sender_name =
    senderProfile?.display_name ||
    T(
      'Používateľ',
      'User'
    );
message.sender_avatar_url =
  senderProfile?.avatar_url || null;
  await renderPrivateChatMessage(
  message
);

if (!active()) return;
requestAnimationFrame(() => {
  if (!active()) return;
  const box =
    document.getElementById(
      'privateChatMessages'
    );

  const lastMessage =
    box?.lastElementChild;

  if (lastMessage) {
    lastMessage.scrollIntoView({
      behavior: 'smooth',
      block: 'end'
    });
  }

  scrollPrivateChatToBottom();
});

            if (
  payload.new.sender_id !==
  currentUser?.id
) {
  await markPrivateChatRead();

  await refreshPrivateMessageNotifications();

  if (
    chatNotificationsEnabled &&
    typeof playCommunityChatSound ===
      'function'
  ) {
    playCommunityChatSound();
  }
}
          }
          if (
            payload.eventType ===
            'UPDATE'
          ) {
            updatePrivateChatReadReceipt(
              payload.new
            );
          }

          if (
            payload.eventType ===
            'DELETE'
          ) {
            const messageId =
              payload.old?.id;

            if (messageId) {
              document
                .getElementById(
                  'private-message-' +
                  messageId
                )
                ?.remove();
            }
          }
        }
      )
      .subscribe();
}

// ============================================================
// REALTIME PRIVATE MESSAGE READS
// ============================================================

function subscribePrivateChatReads() {
  if (
    !currentUser ||
    !privateChatConversationId
  ) {
    return;
  }

  if (privateChatReadsChannel) {
    supabaseClient.removeChannel(
      privateChatReadsChannel
    );

    privateChatReadsChannel =
      null;
  }

  const conversationId =
    privateChatConversationId;

  const readerUser = currentUser.id, opening = privateChatOpenSequence;
  const active = () => currentUser?.id === readerUser && privateChatOpen && opening === privateChatOpenSequence && conversationId === privateChatConversationId;

  privateChatReadsChannel =
    supabaseClient
      .channel(
        'private-reads-' +
        conversationId +
        '-' +
        currentUser.id
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'private_message_reads'
        },
        async payload => {
          if (
            !active() || conversationId !==
              privateChatConversationId ||
            !payload.new?.message_id ||
            payload.new.user_id ===
              currentUser?.id
          ) {
            return;
          }

          const {
            data: message,
            error
          } =
            await supabaseClient
              .from('private_messages')
              .select(
                'id,sender_id,conversation_id'
              )
              .eq(
                'id',
                payload.new.message_id
              )
              .eq(
                'conversation_id',
                conversationId
              )
              .maybeSingle();

          if (
            !active() || error ||
            !message ||
            message.sender_id !==
              currentUser?.id
          ) {
            return;
          }

          await updatePrivateChatReadReceipt(
            message
          );
        }
      )
      .subscribe();
}
// ============================================================
// SYSTEM EVENTS
// ============================================================

async function loadPrivateConversationEvents() {
  if (
    !privateChatConversationId
  ) {
    return;
  }

  const user = currentUser?.id, conversation = privateChatConversationId, opening = privateChatOpenSequence;
  const active = () => currentUser?.id === user && privateChatOpen && conversation === privateChatConversationId && opening === privateChatOpenSequence;
  const {
    data,
    error
  } =
    await supabaseClient
      .from(
        'private_conversation_events'
      )
      .select('*')
      .eq(
        'conversation_id',
        conversation
      )
      .order(
        'created_at',
        {
          ascending: true
        }
      );

  if (error || !active()) {
    return;
  }

  for (
    const event
    of data || []
  ) {
    if (!active()) return;
    await renderPrivateConversationEvent(
      event
    );
  }
}


// ============================================================
// RENDER SYSTEM EVENT
// ============================================================

async function renderPrivateConversationEvent(
  event
) {
  const user = currentUser?.id, conversation = privateChatConversationId, opening = privateChatOpenSequence;
  const active = () => !!user && currentUser?.id === user && privateChatOpen && conversation === privateChatConversationId && opening === privateChatOpenSequence && String(event?.conversation_id) === String(conversation);
  if (!active()) return;
  if (
    !event?.id ||
    event.event_type !==
      'members_removed'
  ) {
    return;
  }

  if (
    document.getElementById(
      'private-event-' +
      event.id
    )
  ) {
    return;
  }

  const ids =
    Array.isArray(
      event.affected_user_ids
    )
      ? event.affected_user_ids
      : [];

  let names =
    [];

  if (ids.length) {
    const {
      data
    } =
      await supabaseClient
        .from(
          'user_profiles'
        )
        .select(
          'user_id,display_name'
        )
        .in(
          'user_id',
          ids
        );

    names =
      (data || []).map(
        user =>
          user.display_name ||
          T(
            'Používateľ',
            'User'
          )
      );
  }

  if(!active() || document.getElementById('private-event-'+event.id))return;

  const box =
    document.getElementById(
      'privateChatMessages'
    );

  if (!box) {
    return;
  }

  const item =
    document.createElement(
      'div'
    );

  item.id =
    'private-event-' +
    event.id;

  item.style.cssText = `
    margin:14px auto;
    padding:10px 12px;
    max-width:92%;
    text-align:center;
    border-radius:12px;
    background:#334155;
    color:white;
    font-size:13px;
    white-space:pre-line;
  `;

  item.dataset.cfaRemovedNames=JSON.stringify(names);
  item.className='cfa-member-farewell';
  item.style.background='#e2f4ed';item.style.color='#164c48';
  item.textContent=names.map(name=>T(name+', papá zatiaľ 😘😊👋 Pokračujeme súkromne, napíšeme si neskôr.',name+', bye for now 😘😊👋 We’ll carry on privately and catch up later.')).join('\n');

  box.appendChild(
    item
  );
}


// ============================================================
// REALTIME SYSTEM EVENTS
// ============================================================

function subscribePrivateConversationEvents() {
  if (
    !privateChatConversationId
  ) {
    return;
  }

  if (
    privateChatEventsChannel
  ) {
    supabaseClient.removeChannel(
      privateChatEventsChannel
    );

    privateChatEventsChannel =
      null;
  }

  const conversationId =
    privateChatConversationId;

  privateChatEventsChannel =
    supabaseClient
      .channel(
        'private-events-' +
        conversationId
      )
      .on(
        'postgres_changes',
        {
          event:
            'INSERT',

          schema:
            'public',

          table:
            'private_conversation_events',

          filter:
            'conversation_id=eq.' +
            conversationId
        },

        async payload => {
          if (
            conversationId !==
            privateChatConversationId
          ) {
            return;
          }

          await renderPrivateConversationEvent(
            payload.new
          );

          scrollPrivateChatToBottom();
        }
      )
      .subscribe();
}


// ============================================================
// CREATE ADD MEMBERS PANEL
// ============================================================

function createPrivateMembersPanel() {
  if (
    document.getElementById(
      'privateMembersPanel'
    )
  ) {
    return;
  }

  const panel =
    document.createElement(
      'div'
    );

  panel.id =
    'privateMembersPanel';

  panel.style.cssText = `
    display:none;
    position:fixed;
    inset:0;
    z-index:9999;
    background:rgba(0,0,0,.72);
    padding:20px;
    overflow:auto;
  `;

  panel.innerHTML = `
    <div style="
      max-width:520px;
      margin:40px auto;
      background:#172033;
      color:white;
      border-radius:16px;
      padding:18px;
    ">

      <div style="
        display:flex;
        justify-content:space-between;
        align-items:center;
        gap:12px;
        margin-bottom:15px;
      ">
        <h3
          id="privateMembersTitle"
          style="margin:0;"
        ></h3>

        <button
          type="button"
          id="privateMembersClose"
          style="
            border:0;
            background:transparent;
            color:white;
            font-size:26px;
            cursor:pointer;
          "
        >×</button>
      </div>

      <input
        id="privateMembersSearch"
        type="search"
        autocomplete="off"
        style="
          width:100%;
          margin-bottom:14px;
          padding:11px;
          border-radius:10px;
        "
      >

      <div
        id="privateMembersList"
      ></div>

      <button
        type="button"
        id="privateMembersAddBtn"
        class="submit-btn"
        style="
          width:100%;
          margin-top:15px;
        "
      ></button>

    </div>
  `;

  document.body.appendChild(
    panel
  );

  document
    .getElementById(
      'privateMembersClose'
    )
    ?.addEventListener(
      'click',
      closePrivateMembersPanel
    );

  document
    .getElementById(
      'privateMembersSearch'
    )
    ?.addEventListener(
      'input',
      renderPrivateMembersCandidates
    );

  document
    .getElementById(
      'privateMembersAddBtn'
    )
    ?.addEventListener(
      'click',
      addSelectedPrivateMembers
    );
}


// ============================================================
// OPEN ADD MEMBERS
// ============================================================

async function openPrivateChatMembers() {
  if (
    !currentUser ||
    !privateChatConversationId
  ) {
    return;
  }

  createPrivateMembersPanel();

  setPrivateMembersLanguage();

  const panel =
    document.getElementById(
      'privateMembersPanel'
    );

  if (panel) {
    panel.style.display =
      'block';
  }

  const search =
    document.getElementById(
      'privateMembersSearch'
    );

  if (search) {
    search.value =
      '';
  }

  await loadPrivateMembersCandidates();
}


// ============================================================
// CLOSE ADD MEMBERS
// ============================================================

function closePrivateMembersPanel() {
  const panel =
    document.getElementById(
      'privateMembersPanel'
    );

  if (panel) {
    panel.style.display =
      'none';
  }
}


// ============================================================
// LOAD USERS AVAILABLE TO ADD
// ============================================================

async function loadPrivateMembersCandidates() {
  const list =
    document.getElementById(
      'privateMembersList'
    );

  if (!list) {
    return;
  }

  list.innerHTML =
    '<div class="loading">' +
    T(
      'Načítavam používateľov...',
      'Loading users...'
    ) +
    '</div>';

  const {
    data: memberships,
    error: membershipError
  } =
    await supabaseClient
      .from(
        'private_conversation_memberships'
      )
      .select(
        'user_id'
      )
      .eq(
        'conversation_id',
        privateChatConversationId
      )
      .is(
        'left_at',
        null
      );

  if (membershipError) {
    list.textContent =
      T(
        'Používateľov sa nepodarilo načítať.',
        'Users could not be loaded.'
      );

    return;
  }

  const activeIds =
    new Set(
      (memberships || []).map(
        member =>
          member.user_id
      )
    );

  const {
    data: users,
    error
  } =
    await supabaseClient
      .from(
        'user_profiles'
      )
      .select(
        'user_id,display_name,avatar_url'
      )
      .neq(
        'user_id',
        currentUser.id
      )
      .order(
        'display_name',
        {
          ascending: true
        }
      );

  if (error) {
    list.textContent =
      T(
        'Používateľov sa nepodarilo načítať.',
        'Users could not be loaded.'
      );

    return;
  }

  privateMemberCandidates =
    (users || []).filter(
      user =>
        !activeIds.has(
          user.user_id
        )
    );

  renderPrivateMembersCandidates();
}
// ============================================================
// RENDER USERS AVAILABLE TO ADD
// ============================================================

function renderPrivateMembersCandidates() {
  const list =
    document.getElementById(
      'privateMembersList'
    );

  if (!list) {
    return;
  }

  const query =
    (
      document.getElementById(
        'privateMembersSearch'
      )?.value || ''
    )
      .trim()
      .toLowerCase();

  const users =
    privateMemberCandidates.filter(
      user =>
        (
          user.display_name ||
          ''
        )
          .toLowerCase()
          .includes(
            query
          )
    );

  list.innerHTML =
    '';

  if (!users.length) {
    list.textContent =
      T(
        'Žiadni ďalší používatelia.',
        'No other users.'
      );

    return;
  }

  for (
    const user
    of users
  ) {
    const label =
      document.createElement(
        'label'
      );

    label.style.cssText = `
      display:flex;
      align-items:center;
      gap:12px;
      padding:10px;
      margin:7px 0;
      border:1px solid #334155;
      border-radius:12px;
      cursor:pointer;
    `;


    const checkbox =
      document.createElement(
        'input'
      );

    checkbox.type =
      'checkbox';

    checkbox.value =
      user.user_id;

    checkbox.className =
      'private-member-add-checkbox';


    const avatar =
      document.createElement(
        'div'
      );

    avatar.style.cssText = `
      width:42px;
      height:42px;
      min-width:42px;
      border-radius:50%;
      overflow:hidden;
      display:flex;
      align-items:center;
      justify-content:center;
      background:#334155;
      font-size:22px;
    `;


    if (user.avatar_url) {
      const image =
        document.createElement(
          'img'
        );

      image.src =
        user.avatar_url;

      image.alt =
        '';

      image.style.cssText =
        'width:100%;' +
        'height:100%;' +
        'object-fit:cover;';

      avatar.appendChild(
        image
      );

    } else {
      avatar.textContent =
        '👤';
    }


    const name =
      document.createElement(
        'div'
      );

    name.textContent =
      user.display_name ||
      T(
        'Používateľ',
        'User'
      );

    name.style.fontWeight =
      '700';


    label.append(
      checkbox,
      avatar,
      name
    );

    list.appendChild(
      label
    );
  }
}


// ============================================================
// ADD SELECTED MEMBERS
// ============================================================

async function addSelectedPrivateMembers() {
  if (
    !currentUser ||
    !privateChatConversationId
  ) {
    return;
  }

  const selected = [
    ...document.querySelectorAll(
      '.private-member-add-checkbox:checked'
    )
  ].map(
    checkbox =>
      checkbox.value
  );

  if (!selected.length) {
    alert(
      T(
        'Vyberte aspoň jedného používateľa.',
        'Select at least one user.'
      )
    );

    return;
  }

  const button =
    document.getElementById(
      'privateMembersAddBtn'
    );

  if (button) {
    button.disabled =
      true;
  }

  try {
    for (
      const userId
      of selected
    ) {
      const {
        error
      } =
        await supabaseClient.rpc(
          'add_private_conversation_member',
          {
            p_conversation_id:
              privateChatConversationId,

            p_user_id:
              userId
          }
        );

      if (error) {
        alert(
          T(
            'Niektorého používateľa sa nepodarilo pridať.',
            'One of the users could not be added.'
          )
        );

        return;
      }
    }

    closePrivateMembersPanel();

    alert(
      T(
        'Používatelia boli pridaní do diskusie. 😊',
        'Users were added to the conversation. 😊'
      )
    );

  } finally {
    if (button) {
      button.disabled =
        false;
    }
  }
}


// ============================================================
// ADD MEMBERS LANGUAGE
// ============================================================

function setPrivateMembersLanguage() {
  const title =
    document.getElementById(
      'privateMembersTitle'
    );

  const search =
    document.getElementById(
      'privateMembersSearch'
    );

  const addButton =
    document.getElementById(
      'privateMembersAddBtn'
    );

  if (title) {
    title.textContent =
      T(
        'Pridať do diskusie',
        'Add to conversation'
      );
  }

  if (search) {
    search.placeholder =
      T(
        'Vyhľadať používateľa...',
        'Search users...'
      );
  }

  if (addButton) {
    addButton.textContent =
      T(
        'Pridať vybraných',
        'Add selected'
      );
  }
}


// ============================================================
// CREATE REMOVE MEMBERS PANEL
// ============================================================

function createPrivateRemoveMembersPanel() {
  if (
    document.getElementById(
      'privateRemoveMembersPanel'
    )
  ) {
    return;
  }

  const panel =
    document.createElement(
      'div'
    );

  panel.id =
    'privateRemoveMembersPanel';

  panel.style.cssText = `
    display:none;
    position:fixed;
    inset:0;
    z-index:10000;
    background:rgba(0,0,0,.72);
    padding:20px;
    overflow:auto;
  `;

  panel.innerHTML = `
    <div style="
      max-width:520px;
      margin:40px auto;
      background:#172033;
      color:white;
      border-radius:16px;
      padding:18px;
    ">

      <div style="
        display:flex;
        justify-content:space-between;
        align-items:center;
        gap:12px;
        margin-bottom:15px;
      ">
        <h3
          id="privateRemoveMembersTitle"
          style="margin:0;"
        ></h3>

        <button
          type="button"
          id="privateRemoveMembersClose"
          style="
            border:0;
            background:transparent;
            color:white;
            font-size:26px;
            cursor:pointer;
          "
        >×</button>
      </div>

      <div
        id="privateRemoveMembersList"
      ></div>

      <button
        type="button"
        id="privateRemoveMembersBtn"
        class="submit-btn"
        style="
          width:100%;
          margin-top:15px;
        "
      ></button>

    </div>
  `;

  document.body.appendChild(
    panel
  );

  document
    .getElementById(
      'privateRemoveMembersClose'
    )
    ?.addEventListener(
      'click',
      closePrivateRemoveMembersPanel
    );

  document
    .getElementById(
      'privateRemoveMembersBtn'
    )
    ?.addEventListener(
      'click',
      removeSelectedPrivateMembers
    );
}


// ============================================================
// OPEN REMOVE MEMBERS PANEL
// ============================================================

async function openPrivateRemoveMembersPanel() {
  if (
    !currentUser ||
    !privateChatConversationId
  ) {
    return;
  }

  createPrivateRemoveMembersPanel();

  setPrivateRemoveMembersLanguage();

  const panel =
    document.getElementById(
      'privateRemoveMembersPanel'
    );

  if (panel) {
    panel.style.display =
      'block';
  }

  await loadPrivateMembersForRemoval();
}


// ============================================================
// CLOSE REMOVE MEMBERS PANEL
// ============================================================

function closePrivateRemoveMembersPanel() {
  const panel =
    document.getElementById(
      'privateRemoveMembersPanel'
    );

  if (panel) {
    panel.style.display =
      'none';
  }
}


// ============================================================
// LOAD MEMBERS AVAILABLE TO REMOVE
// ============================================================

async function loadPrivateMembersForRemoval() {
  const list =
    document.getElementById(
      'privateRemoveMembersList'
    );

  if (
    !list ||
    !currentUser ||
    !privateChatConversationId
  ) {
    return;
  }

  list.innerHTML =
    '<div class="loading">' +
    T(
      'Načítavam členov...',
      'Loading members...'
    ) +
    '</div>';

  const {
    data: memberships,
    error
  } =
    await supabaseClient
      .from(
        'private_conversation_memberships'
      )
      .select(
        'user_id'
      )
      .eq(
        'conversation_id',
        privateChatConversationId
      )
      .is(
        'left_at',
        null
      )
      .neq(
        'user_id',
        currentUser.id
      );

  if (error) {
    list.textContent =
      T(
        'Členov sa nepodarilo načítať.',
        'Members could not be loaded.'
      );

    return;
  }

  const ids =
    (memberships || []).map(
      member =>
        member.user_id
    );

  if (!ids.length) {
    list.textContent =
      T(
        'V diskusii nie je nikto ďalší.',
        'There is nobody else in this conversation.'
      );

    return;
  }

  const {
    data: users,
    error: usersError
  } =
    await supabaseClient
      .from(
        'user_profiles'
      )
      .select(
        'user_id,display_name,avatar_url'
      )
      .in(
        'user_id',
        ids
      )
      .order(
        'display_name',
        {
          ascending: true
        }
      );

  if (usersError) {
    list.textContent =
      T(
        'Členov sa nepodarilo načítať.',
        'Members could not be loaded.'
      );

    return;
  }

  list.innerHTML =
    '';

  for (
    const user
    of users || []
  ) {
    const label =
      document.createElement(
        'label'
      );

    label.style.cssText = `
      display:flex;
      align-items:center;
      gap:12px;
      padding:10px;
      margin:7px 0;
      border:1px solid #334155;
      border-radius:12px;
      cursor:pointer;
    `;


    const checkbox =
      document.createElement(
        'input'
      );

    checkbox.type =
      'checkbox';

    checkbox.value =
      user.user_id;

    checkbox.className =
      'private-member-remove-checkbox';


    const avatar =
      document.createElement(
        'div'
      );

    avatar.style.cssText = `
      width:42px;
      height:42px;
      min-width:42px;
      border-radius:50%;
      overflow:hidden;
      display:flex;
      align-items:center;
      justify-content:center;
      background:#334155;
      font-size:22px;
    `;


    if (user.avatar_url) {
      const image =
        document.createElement(
          'img'
        );

      image.src =
        user.avatar_url;

      image.alt =
        '';

      image.style.cssText =
        'width:100%;' +
        'height:100%;' +
        'object-fit:cover;';

      avatar.appendChild(
        image
      );

    } else {
      avatar.textContent =
        '👤';
    }


    const name =
      document.createElement(
        'div'
      );

    name.textContent =
      user.display_name ||
      T(
        'Používateľ',
        'User'
      );

    name.style.fontWeight =
      '700';


    label.append(
      checkbox,
      avatar,
      name
    );

    list.appendChild(
      label
    );
  }
}


// ============================================================
// REMOVE SELECTED MEMBERS
// ============================================================

async function removeSelectedPrivateMembers() {
  if (
    !currentUser ||
    !privateChatConversationId
  ) {
    return;
  }

  const selected = [
    ...document.querySelectorAll(
      '.private-member-remove-checkbox:checked'
    )
  ].map(
    checkbox =>
      checkbox.value
  );

  if (!selected.length) {
    alert(
      T(
        'Vyberte aspoň jedného používateľa.',
        'Select at least one user.'
      )
    );

    return;
  }

  const confirmed =
    confirm(
      T(
        'Ukončiť ich účasť v tejto diskusii?',
        'End their participation in this conversation?'
      )
    );

  if (!confirmed) {
    return;
  }

  const button =
    document.getElementById(
      'privateRemoveMembersBtn'
    );

  if (button) {
    button.disabled =
      true;
  }

  try {
    const {
      error
    } =
      await supabaseClient.rpc(
        'remove_private_conversation_members',
        {
          p_conversation_id:
            privateChatConversationId,

          p_user_ids:
            selected
        }
      );

    if (error) {
      alert(
        T(
          'Používateľov sa nepodarilo odobrať.',
          'The users could not be removed.'
        )
      );

      return;
    }

    closePrivateRemoveMembersPanel();

  } finally {
    if (button) {
      button.disabled =
        false;
    }
  }
}


// ============================================================
// REMOVE MEMBERS LANGUAGE
// ============================================================

function setPrivateRemoveMembersLanguage() {
  const title =
    document.getElementById(
      'privateRemoveMembersTitle'
    );

  const button =
    document.getElementById(
      'privateRemoveMembersBtn'
    );

  if (title) {
    title.textContent =
      T(
        'Ukončiť účasť v diskusii',
        'End participation'
      );
  }

  if (button) {
    button.textContent =
      T(
        'Odobrať vybraných',
        'Remove selected'
      );
  }
}


// ============================================================
// LONG PRESS MEMBERS BUTTON
// Tap = add users
// Long press = remove users
// ============================================================

function initialisePrivateMembersLongPress(
  button
) {
  if (
    !button ||
    button.dataset.privateHoldReady ===
      'true'
  ) {
    return;
  }

  button.dataset.privateHoldReady =
    'true';

  let holdTimer =
    null;

  let longPress =
    false;


  button.addEventListener(
    'touchstart',
    () => {
      longPress =
        false;

      holdTimer =
        setTimeout(
          () => {
            longPress =
              true;

            openPrivateRemoveMembersPanel();
          },
          650
        );
    },
    {
      passive: true
    }
  );


  button.addEventListener(
    'touchend',
    event => {
      clearTimeout(
        holdTimer
      );

      if (longPress) {
        event.preventDefault();
        event.stopImmediatePropagation();
      }
    }
  );


  button.addEventListener(
    'touchcancel',
    () => {
      clearTimeout(
        holdTimer
      );
    }
  );


  button.addEventListener(
    'contextmenu',
    event => {
      event.preventDefault();

      openPrivateRemoveMembersPanel();
    }
  );
}


// ============================================================
// CLOSE PRIVATE CHAT
// ============================================================

async function closePrivateChat() {
  if (
    privateChatOpen &&
    history.state?.privateChat
  ) {
    history.back();
    return;
  }

  privateChatOpen = false;
  privateChatOpenSequence++;
  CFAChatHistory.invalidate('private');
  const closing = privateChatOpenSequence;

    if (currentUser) {
    await supabaseClient
      .from('user_profiles')
      .update({
        presence_status: 'logged_in',
        last_active_at: new Date().toISOString()
      })
      .eq('user_id', currentUser.id);
  }

  if (closing !== privateChatOpenSequence) return;
  clearPrivateChatPendingPhoto();

  closePrivateMembersPanel();
  closePrivateRemoveMembersPanel();

  const page =
    document.getElementById(
      'privateChatPage'
    );

  if (page) {
    page.style.display =
      'none';
  }


  if (
    privateChatMessagesChannel
  ) {
    supabaseClient.removeChannel(
      privateChatMessagesChannel
    );

    privateChatMessagesChannel =
      null;
  }
  if (
    privateChatReadsChannel
  ) {
    supabaseClient.removeChannel(
      privateChatReadsChannel
    );

    privateChatReadsChannel =
      null;
  }

  if (
    privateChatEventsChannel
  ) {
    supabaseClient.removeChannel(
      privateChatEventsChannel
    );

    privateChatEventsChannel =
      null;
  }


  privateChatConversationId =
    null;

  privateChatSelectedUser =
    null;


  if (
    typeof window.openPrivateUsers ===
    'function'
  ) {
    window.openPrivateUsers();
  }
}


// ============================================================
// LANGUAGE
// ============================================================

function setPrivateChatLanguage() {
  const input =
    document.getElementById(
      'privateChatMessageInput'
    );

  if (input) {
    input.placeholder =
      T(
        'Napíšte správu...',
        'Write a message...'
      );
  }


  const members =
    document.getElementById(
      'privateChatMembersBtn'
    );

  if (members) {
    members.title =
      T(
        'Pridať používateľov',
        'Add users'
      );
  }


  const deleteButtons =
    document.querySelectorAll(
      '#privateChatMessages .private-delete-btn'
    );

  deleteButtons.forEach(
    button => {
      button.title =
        T(
          'Vymazať',
          'Delete'
        );
    }
  );


  const messages =
    document.querySelectorAll(
      '#privateChatMessages [id^="private-message-"]'
    );

  messages.forEach(
    item => {
      const receipt =
        item.querySelector(
          '.private-read-receipt'
        );

      if (!receipt) {
        return;
      }

      const text =
        receipt.textContent;

      const wasRead =
        text === 'Prečítané' ||
        text === 'Read';

      receipt.textContent =
        wasRead
          ? T(
              'Prečítané',
              'Read'
            )
          : T(
              'Odoslané',
              'Sent'
            );
    }
  );


  setPrivateMembersLanguage();
  setPrivateRemoveMembersLanguage();

  updatePrivateChatStatus();
}


// ============================================================
// SCROLL TO BOTTOM
// ============================================================

function scrollPrivateChatToBottom() {
  const box =
    document.getElementById(
      'privateChatMessages'
    );

  if (!box) return;

  const scrollToBottom = () => {
    const lastMessage =
      box.lastElementChild;

    if (lastMessage) {
      lastMessage.scrollIntoView({
        behavior: 'auto',
        block: 'end'
      });
    }

    box.scrollTop =
      box.scrollHeight;
  };

  requestAnimationFrame(() => {
    requestAnimationFrame(
      scrollToBottom
    );
  });

  setTimeout(
    scrollToBottom,
    100
  );

  setTimeout(
    scrollToBottom,
    300
  );

  setTimeout(
    scrollToBottom,
    600
  );
}

let privateNotificationsGeneration = 0;
let privateNotificationsRequest = null;
function refreshPrivateMessageNotifications() {
  const user = currentUser?.id, version = privateNotificationsGeneration;
  if (!user) return Promise.resolve();
  if (privateNotificationsRequest?.user === user && privateNotificationsRequest.version === version) return privateNotificationsRequest.promise;
  const request = {user,version,promise:null};
  request.promise = loadPrivateMessageNotifications(user,version).catch(() => {}).finally(() => {
    if (privateNotificationsRequest === request) privateNotificationsRequest = null;
  });
  privateNotificationsRequest = request;
  return request.promise;
}
async function loadPrivateMessageNotifications(noticeUser,noticeVersion) {
  const active = () => currentUser?.id === noticeUser && noticeVersion === privateNotificationsGeneration;
  window.CFAQuickChat?.refresh();
  if (!currentUser) return;

  const badge =
    document.getElementById(
      'notificationBadge'
    );

  const list =
    document.getElementById(
      'notificationList'
    );

  if (!badge || !list) return;

  const {
    data: memberships,
    error: membershipError
  } =
    await supabaseClient
      .from(
        'private_conversation_memberships'
      )
      .select('conversation_id')
      .eq(
        'user_id',
        noticeUser
      )
      .is(
        'left_at',
        null
      );

  if (!active()) return;
  if (
    membershipError ||
    !memberships
  ) {
    console.error(
      'Private notification memberships:',
      membershipError
    );
    return;
  }

  const conversationIds =
    memberships.map(
      item => item.conversation_id
    );

  if (conversationIds.length === 0) {
    badge.textContent = '0';
    badge.style.display = 'none';
    list.innerHTML = '';
    window.dispatchEvent(new CustomEvent('cfa-chat-unread',{detail:{kind:'private',count:0,userId:noticeUser}}));
    return;
  }

  const {
    data: messages,
    error: messageError
  } =
    await supabaseClient
      .from('private_messages')
      .select(
        'id,conversation_id,sender_id,message_text,created_at'
      )
      .in(
        'conversation_id',
        conversationIds
      )
      .neq(
        'sender_id',
        noticeUser
      )
      .order(
        'created_at',
        { ascending: false }
      );

  if (!active()) return;
  if (
    messageError ||
    !messages
  ) {
    console.error(
      'Private notifications:',
      messageError
    );
    return;
  }

  const messageIds =
    messages.map(
      message => message.id
    );

  let readIds = new Set();

  if (messageIds.length > 0) {
    const {
      data: reads,
      error: readsError
    } =
      await supabaseClient
        .from('private_message_reads')
        .select('message_id')
        .eq(
          'user_id',
          noticeUser
        )
        .in(
          'message_id',
          messageIds
        );

    if (!active()) return;
    if (!readsError && reads) {
      readIds = new Set(
        reads.map(
          item => String(item.message_id)
        )
      );
    }
  }

  const unread =
    messages.filter(
      message =>
        !readIds.has(String(message.id))
    );

  const grouped = new Map();
  for (const message of unread) {
  const key = String(message.conversation_id) + ':' + message.sender_id;

  if (!grouped.has(key)) {
    grouped.set(
      key,
      {
        senderId: message.sender_id,
        count: 0,
        latest: message.created_at,
        conversationId: message.conversation_id,
        latestMessageId: message.id
      }
    );
  }

  const item =
    grouped.get(key);

  item.count++;

  if (
    message.created_at >
    item.latest
  ) {
    item.latest =
      message.created_at;
    item.latestMessageId = message.id;

    item.conversationId =
      message.conversation_id;
  }
}

const senders = new Map(), senderIds = [...new Set([...grouped.values()].map(item=>item.senderId))];
for (let start=0;start<senderIds.length;start+=100) {
  const {data,error} = await supabaseClient.from('user_profiles')
    .select('user_id,display_name,avatar_url,presence_status,last_active_at').in('user_id',senderIds.slice(start,start+100));
  if (!active()) return;
  if (error) return;
  for (const sender of data || []) senders.set(sender.user_id,sender);
}
if (!active()) return;
const fragment = document.createDocumentFragment();
for (const item of grouped.values()) {
  const sender = senders.get(item.senderId);

  if (!sender) {
    continue;
  }

  const row =
    document.createElement(
      'button'
    );

  row.type = 'button';

  row.style.cssText = `
    display:block;
    width:100%;
    padding:10px;
    margin:0 0 6px 0;
    text-align:left;
    border:0;
    border-radius:8px;
    cursor:pointer;
  `;

  const name =
    sender.display_name ||
    T(
      'Používateľ',
      'User'
    );

  row.textContent =
    '💬 ' +
    name +
    ' (' +
    item.count +
    ')';

  row.onclick =
    async () => {
      if (!active()) return;
      const panel =
        document.getElementById(
          'notificationPanel'
        );

      if (panel) {
        panel.style.display =
          'none';
      }

      if (window.CFANotificationRouter) {
        await window.CFANotificationRouter.open({
          type: 'private', conversation_id: item.conversationId,
          sender_id: item.senderId, message_id: item.latestMessageId
        });
      } else {
        await window.openPrivateChatConversation(item.conversationId, sender);
      }

      await refreshPrivateMessageNotifications();
    };

  fragment.appendChild(row);
}

if (!active()) return;
list.replaceChildren(fragment);
badge.textContent =
  String(unread.length);

badge.style.display =
  unread.length > 0
    ? 'inline-block'
    : 'none';
window.dispatchEvent(new CustomEvent('cfa-chat-unread',{detail:{kind:'private',userId:noticeUser,count:unread.length,latest:unread[0]?{type:'private',conversation_id:unread[0].conversation_id,sender_id:unread[0].sender_id,message_id:unread[0].id}:null}}));
}

window.toggleNotificationsPanel =
  async function () {
    const panel =
      document.getElementById(
        'notificationPanel'
      );

    if (!panel) return;

    await refreshPrivateMessageNotifications();

    panel.style.display =
      panel.style.display === 'none' ||
      !panel.style.display
        ? 'block'
        : 'none';
  };


function startPrivateInboxRealtime() {
  const subscriptionUser = currentUser?.id;
  if (!subscriptionUser) return;
  if (privateInboxChannel && privateInboxUserId === subscriptionUser) return;
  if (privateInboxChannel) supabaseClient.removeChannel(privateInboxChannel);
  privateInboxUserId = subscriptionUser;
  const active = () => currentUser?.id === subscriptionUser && privateInboxUserId === subscriptionUser;

  void refreshPrivateMessageNotifications().catch(() => {});

  privateInboxChannel =
    supabaseClient
      .channel(
        'private-inbox-' +
          subscriptionUser
      )
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'private_messages'
        },
        async payload => {
          const message =
            payload.new;

          if (
            !active() || !message ||
            message.sender_id ===
              currentUser?.id
          ) {
            return;
          }

          const { data: membership } =
            await supabaseClient
              .from(
                'private_conversation_memberships'
              )
              .select('conversation_id')
              .eq(
                'conversation_id',
                message.conversation_id
              )
              .eq(
                'user_id',
                subscriptionUser
              )
              .is(
                'left_at',
                null
              )
              .maybeSingle();

          if (!active() || !membership) {
            return;
          }

          await refreshPrivateMessageNotifications();
          if (!active()) return;
          window.CFAQuickChat?.incoming(message);

          if (
            chatNotificationsEnabled &&
            typeof playCommunityChatSound ===
              'function'
          ) {
            playCommunityChatSound();
          }
        }
      )
      .subscribe();
}


// ============================================================
// INITIALISE PRIVATE CHAT
// ============================================================

function initialisePrivateChat() {
  createPrivateChatPage();

  createPrivateMembersPanel();

  createPrivateRemoveMembersPanel();


  if (currentUser) {
  startPrivateChatPresenceRealtime();
  startPrivateInboxRealtime();
}
  setPrivateChatLanguage();
}


if (
  document.readyState ===
  'loading'
) {
  document.addEventListener(
    'DOMContentLoaded',
    initialisePrivateChat,
    {
      once: true
    }
  );

} else {
  initialisePrivateChat();
}
window.addEventListener(
  'popstate',
  () => {
    if (privateChatOpen) {
      closePrivateChat();
    }
  }
);
// ============================================================
// NOTIFICATION DEEP LINK
// Opens the exact private conversation
// ============================================================

window.openPrivateNotification =
  async function (
    conversationId,
    senderId
  ) {
    if (
      !currentUser ||
      !conversationId ||
      !senderId
    ) {
      return;
    }

    const {
      data: sender,
      error
    } =
      await supabaseClient
        .from('user_profiles')
        .select(
          'user_id,display_name,avatar_url,presence_status,last_active_at'
        )
        .eq(
          'user_id',
          senderId
        )
        .maybeSingle();

    if (
      error ||
      !sender
    ) {
      return;
    }

    const panel =
      document.getElementById(
        'notificationPanel'
      );

    if (panel) {
      panel.style.display =
        'none';
    }

    await openPrivateChatConversation(
      Number(conversationId),
      sender
    );

    await refreshPrivateMessageNotifications();
  };
// ============================================================
// END COMMUNITY FOR ALL – PRIVATE-CHAT.JS
// ============================================================

// Release per-account realtime resources when authentication changes.
supabaseClient.auth.onAuthStateChange((event) => {
  if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') { privateNotificationsGeneration++; privateNotificationsRequest = null; }
  if (event === 'SIGNED_OUT') {
    document.getElementById('notificationList')?.replaceChildren();
    const badge=document.getElementById('notificationBadge');if(badge){badge.textContent='0';badge.style.display='none';}
    privateInboxUserId = null;
    for (const channel of [privateInboxChannel, privateChatMessagesChannel, privateChatReadsChannel, privateChatEventsChannel, privateChatPresenceChannel]) {
      if (channel) supabaseClient.removeChannel(channel);
    }
    privateInboxChannel = privateChatMessagesChannel = privateChatReadsChannel = privateChatEventsChannel = privateChatPresenceChannel = null;
    clearPrivateChatPendingPhoto();
    return;
  }
  if (event === 'SIGNED_IN' || event === 'INITIAL_SESSION') setTimeout(() => {
    if (!currentUser) return;
    if (!privateChatPresenceChannel) startPrivateChatPresenceRealtime();
    startPrivateInboxRealtime();
  }, 0);
});
