/* Bounded chat history. Requests always use the signed-in client and existing RLS. */
const CFAChatHistory = (() => {
  const pageSize = 50;
  const states = new Map();
  const userId = () => currentUser?.id || null;
  const scope = kind => kind === 'private' ? String(privateChatConversationId || '') : 'community';
  const isOpen = kind => kind === 'private' ? privateChatOpen : communityChatOpen;
  const boxFor = kind => document.getElementById(kind === 'private' ? 'privateChatMessages' : 'chatMessages');
  const valid = state => states.get(state.kind) === state && state.user === userId() && state.scope === scope(state.kind) && isOpen(state.kind) && boxFor(state.kind) === state.box;
  function invalidate(kind) {
    const state = states.get(kind);
    state?.box?.removeAttribute('data-cfa-history-prepending');
    states.delete(kind);
  }
  async function profiles(ids) {
    const unique = [...new Set(ids.filter(Boolean))];
    const result = new Map();
    for (let start = 0; start < unique.length; start += 100) {
      const {data, error} = await supabaseClient.from('user_profiles')
        .select('user_id,display_name,avatar_url').in('user_id', unique.slice(start, start + 100));
      if (!error) for (const p of data || []) result.set(p.user_id, p);
    }
    return result;
  }
  function historyButton(state, failed = false) {
    if (!valid(state)) return;
    let button = state.box.querySelector('.cfa-chat-history-more');
    if (!state.more && !failed) { button?.remove(); return; }
    if (!button) {
      button = document.createElement('button');
      button.type = 'button'; button.className = 'cfa-chat-history-more';
      button.style.cssText = 'display:block;margin:8px auto;padding:10px 16px;min-height:44px;border:1px solid #91c6ba;border-radius:10px;background:#e2f4ed;color:#164c48;font:inherit;cursor:pointer;';
      button.onclick = () => load(state.kind, true);
      state.box.prepend(button);
    }
    button.disabled = state.busy;
    button.textContent = state.busy ? T('Načítavam…', 'Loading…') : failed
      ? T('Skúsiť načítať správy znova', 'Retry loading messages')
      : T('Načítať staršie správy', 'Load older messages');
  }
  async function receipts(state, messages) {
    const own = messages.filter(m => m.sender_id === state.user).map(m => m.id);
    if (!own.length || !valid(state)) return;
    const rows = [];
    for (let start = 0;; start += 1000) {
      const {data, error} = await supabaseClient.from('private_message_reads')
        .select('message_id,user_id,read_at').in('message_id', own).neq('user_id', state.user)
        .order('message_id').order('user_id').range(start, start + 999);
      if (error || !valid(state)) return;
      rows.push(...(data || []));
      if ((data || []).length < 1000) break;
    }
    const readers = await profiles(rows.map(r => r.user_id));
    if (!valid(state)) return;
    for (const id of own) {
      const receipt = document.getElementById('private-message-' + id)?.querySelector('.private-read-receipt');
      if (!receipt) continue;
      const seen = [...new Set(rows.filter(r => String(r.message_id) === String(id)).map(r => r.user_id))];
      receipt.textContent = seen.length ? T('Prečítali: ', 'Read by: ') + seen.map(id => readers.get(id)?.display_name || T('Používateľ', 'User')).join(', ') : T('Odoslané', 'Sent');
    }
  }
  async function load(kind, older = false) {
    const box = boxFor(kind), user = userId();
    if (!box || !user || !isOpen(kind) || !scope(kind)) return false;
    let state = states.get(kind);
    if (older) {
      if (!state || !valid(state) || state.busy) return false;
    } else {
      invalidate(kind);
      state = {kind, box, user, scope: scope(kind), cursor: null, more: true, busy: false, initialized: false};
      states.set(kind, state);
      delete box.dataset.cfaHistoryBrowsing;
      box.innerHTML = '<div class="loading"></div>';
      box.firstChild.textContent = T('Načítavam správy...', 'Loading messages...');
    }
    if (!box.dataset.cfaHistoryScrollBound) {
      box.dataset.cfaHistoryScrollBound = 'true';
      box.addEventListener('scroll', () => { if (!box.dataset.cfaHistoryPrepending && box.scrollHeight - box.scrollTop - box.clientHeight < 60) delete box.dataset.cfaHistoryBrowsing; }, {passive: true});
    }
    state.busy = true; historyButton(state);
    const initial = !state.initialized;
    const anchor = older ? [...box.children].find(n => n.dataset.createdAt) : null;
    const top = anchor?.getBoundingClientRect().top;
    const scroll = box.scrollTop;
    if (older) { box.dataset.cfaHistoryPrepending = 'true'; box.dataset.cfaHistoryBrowsing = 'true'; }
    try {
      let query = supabaseClient.from(kind === 'private' ? 'private_messages' : 'chat_messages').select('*');
      if (kind === 'private') query = query.eq('conversation_id', state.scope);
      else query = query.gte('created_at', new Date(Date.now() - 30 * 86400000).toISOString());
      if (state.cursor) {
        const {created_at: time, id} = state.cursor;
        // Both values originate in typed database columns; reject malformed filter syntax.
        if (!/^\d{4}-\d\d-\d\dT[0-9:.+Z-]+$/.test(time) || !/^\d+$/.test(String(id))) throw Error('invalid_history_cursor');
        query = query.or('created_at.lt.' + time + ',and(created_at.eq.' + time + ',id.lt.' + id + ')');
      }
      const {data, error} = await query.order('created_at', {ascending: false}).order('id', {ascending: false}).limit(pageSize + 1);
      if (!valid(state)) return false;
      if (error) throw error;
      const rows = (data || []).slice(0, pageSize);
      const people = await profiles(rows.map(m => kind === 'private' ? m.sender_id : m.user_id));
      if (!valid(state)) return false;
      if (initial) box.querySelectorAll('.loading').forEach(node => node.remove());
      await window.CFAChatUX?.hydrate(kind,rows);
      if (!valid(state)) return false;
      const existing = initial ? [] : [...box.children];
      const added = [];
      // Render text immediately; signed photo URLs and read receipts load separately.
      for (const message of [...rows].reverse()) {
        if (!valid(state)) return false;
        const id = (kind === 'private' ? 'private-message-' : 'chat-message-') + message.id;
        const existed = document.getElementById(id);
        const profile = people.get(kind === 'private' ? message.sender_id : message.user_id);
        message.sender_avatar_url = profile?.avatar_url || null;
        if (kind === 'private') {
          message.sender_name = profile?.display_name || T('Používateľ', 'User');
          await renderPrivateChatMessage(message, {skipReceipt: true});
        } else renderCommunityChatMessage(message);
        const node = document.getElementById(id);
        if (!existed && node) added.push(node);
      }
      if (!valid(state)) return false;
      if (older) {
        const fragment = document.createDocumentFragment();
        added.forEach(node => fragment.append(node));
        const first = existing.find(n => n.isConnected && !n.classList.contains('cfa-chat-history-more'));
        box.insertBefore(fragment, first || null);
      }
      if (initial) {
        const nodes = [...box.children].filter(n => n.dataset.createdAt);
        nodes.sort((a, b) => (Date.parse(a.dataset.createdAt) - Date.parse(b.dataset.createdAt)) || (BigInt(a.id.split('-').pop()) < BigInt(b.id.split('-').pop()) ? -1 : 1));
        nodes.forEach(node => box.append(node));
      }
      state.initialized = true;
      state.more = (data || []).length > pageSize;
      if (rows.length) state.cursor = rows[rows.length - 1];
      state.busy = false; historyButton(state);
      if (older) {
        if (anchor?.isConnected) box.scrollTop = scroll + anchor.getBoundingClientRect().top - top;
        else box.scrollTop = scroll;
      } else if (kind === 'private') scrollPrivateChatToBottom();
      else scrollCommunityChatToBottom();
      if (kind === 'private') {
        void receipts(state, rows).catch(() => {});
        if (initial) void loadPrivateConversationEvents().catch(() => {});
      } else if (older) {
        void markAllCommunityChatMessagesRead().catch(() => {});
        void refreshCommunityChatReadReceipts().catch(() => {});
      }
      return true;
    } catch (error) {
      if (!valid(state)) return false;
      if (initial) {
        box.replaceChildren();
        const note = document.createElement('div'); note.className = 'loading';
        note.textContent = T('Správy sa nepodarilo načítať.', 'Messages could not be loaded.'); box.append(note);
      }
      state.busy = false; historyButton(state, true);
      return false;
    } finally {
      if (valid(state)) {
        state.busy = false;
        // Let mutation observers see the prepend flag before allowing automatic scrolling.
        queueMicrotask(() => { if (valid(state)) box.removeAttribute('data-cfa-history-prepending'); });
      }
    }
  }
  supabaseClient.auth.onAuthStateChange(event => {
    if (event === 'SIGNED_OUT' || [...states.values()].some(s => s.user !== userId())) {
      communityChatOpenSequence++; communityChatOpen = false;
      if (typeof privateChatOpenSequence !== 'undefined') { privateChatOpenSequence++; privateChatOpen = false; }
      for (const kind of ['private', 'community']) { const box = boxFor(kind); invalidate(kind); box?.replaceChildren(); }
    }
  });
  async function ensureMessage(kind, id) {
    const state = states.get(kind);
    if (!state || !valid(state) || !/^\d+$/.test(String(id))) return false;
    const prefix = kind === 'private' ? 'private-message-' : 'chat-message-';
    if (document.getElementById(prefix + id)) return true;
    // Avoid scanning history for an inaccessible/deleted or expired notification target.
    const {data, error} = await supabaseClient.from(kind === 'private' ? 'private_messages' : 'chat_messages')
      .select(kind === 'private' ? 'id,conversation_id,created_at' : 'id,created_at').eq('id', id).maybeSingle();
    if (!valid(state) || error || !data || (kind === 'private' && String(data.conversation_id) !== state.scope)) return false;
    if (kind === 'community' && Date.parse(data.created_at) < Date.now() - 30 * 86400000) return false;
    while (valid(state) && state.more && !state.busy) {
      if (!await load(kind, true)) return false;
      if (document.getElementById(prefix + id)) return true;
    }
    return false;
  }
  return {load, invalidate, ensureMessage};
})();


// COMMUNITY FOR ALL — CHAT.JS
// Part 1 of 2

let communityChatChannel = null;
let communityChatReadsChannel = null;
let communityChatOpen = false;
let communityChatOpenSequence = 0;
let chatNotificationsEnabled = true;
let pendingCommunityChatPhoto = null;
let pendingCommunityChatPreviewUrl = null;

async function openCommunityChat() {
  if (!currentUser) {
    showLogin();
    showMessage('loginMessage',
      T('Pre vstup do chatu sa musíte prihlásiť.',
        'Please sign in to access the chat.'), 'info');
    return;
  }

  const user = currentUser.id;
  const opening = ++communityChatOpenSequence;
  const active = () => currentUser?.id === user && opening === communityChatOpenSequence && communityChatOpen;

  if (!communityChatOpen && !window.CFAChatDock?.managed) {
    history.pushState({ communityChat: true }, '', location.href);
  }
  communityChatOpen = true;

  void supabaseClient.from('user_profiles').update({
    presence_status: 'online',
    last_active_at: new Date().toISOString()
  }).eq('user_id', user).then(() => {}, () => {});

  const container = document.querySelector('.container');
  const chatPage = document.getElementById('chatPage');
  const dot = document.getElementById('communityChatUnreadDot');

  if (container) container.style.display = 'none';
  if (chatPage) chatPage.style.display = 'flex';
  if (dot) dot.style.display = 'none';

  setChatLanguage();
  void ensureChatSettings().catch(() => {});
  const loaded = await loadCommunityChat();
  if (!active() || !loaded) return;
  void markAllCommunityChatMessagesRead().catch(() => {});
  void markCommunityChatSeen().catch(() => {});

  subscribeCommunityChat();
  subscribeCommunityChatReads();

  void refreshCommunityChatUnreadDot().catch(() => {});
  void refreshCommunityChatReadReceipts().catch(() => {});
}

function closeCommunityChat() {
  if (communityChatOpen && history.state?.communityChat) {
    history.back();
    return;
  }
  closeCommunityChatView();
}

async function closeCommunityChatView() {
  communityChatOpen = false;
  communityChatOpenSequence++;
  CFAChatHistory.invalidate('community');
  const closing = communityChatOpenSequence;

  if (currentUser) {
    await supabaseClient.from('user_profiles').update({
      presence_status: 'logged_in',
      last_active_at: new Date().toISOString()
    }).eq('user_id', currentUser.id);
  }

  if (closing !== communityChatOpenSequence) return;
  clearPendingCommunityChatPhoto();

  const chatPage = document.getElementById('chatPage');
  const container = document.querySelector('.container');

  if (chatPage) chatPage.style.display = 'none';
  if (container) container.style.display = '';
  showHome();
}

window.addEventListener('popstate', () => {
  if (communityChatOpen) closeCommunityChatView();
});

async function ensureChatSettings() {
  if (!currentUser) return;

  const { data, error } = await supabaseClient
    .from('chat_user_settings')
    .select('*')
    .eq('user_id', currentUser.id)
    .maybeSingle();

  if (error) return;

  if (!data) {
    const { error: insertError } = await supabaseClient
      .from('chat_user_settings')
      .insert({
        user_id: currentUser.id,
        notifications_enabled: true
      });
    if (!insertError) chatNotificationsEnabled = true;
  } else {
    chatNotificationsEnabled =
      data.notifications_enabled !== false;
  }

  updateChatNotificationToggle();
}

async function toggleChatNotifications() {
  if (!currentUser) return;
  const nextValue = !chatNotificationsEnabled;

  const { error } = await supabaseClient
    .from('chat_user_settings')
    .update({
      notifications_enabled: nextValue,
      updated_at: new Date().toISOString()
    })
    .eq('user_id', currentUser.id);

  if (error) return;
  chatNotificationsEnabled = nextValue;
  updateChatNotificationToggle();
}

function updateChatNotificationToggle() {
  const button = document.getElementById('chatNotificationToggle');
  if (button) {
    button.classList.toggle('on', chatNotificationsEnabled);
  }
}

function setChatLanguage() {
  const label = document.getElementById('chatNotificationLabel');
  const input = document.getElementById('chatMessageInput');
  const photo = document.querySelector('#chatPage .chat-photo-btn');

  if (label) label.textContent = T('Upozornenia', 'Notifications');
  if (input) input.placeholder =
    T('Napíšte správu...', 'Write a message...');
  if (photo) photo.title =
    T('Pridať fotografiu', 'Add photo');

  document.querySelectorAll('#chatMessages .chat-delete-btn')
    .forEach(button => {
      button.title = T('Vymazať', 'Delete');
    });

  refreshCommunityChatDisplayedLanguage();
}

function refreshCommunityChatDisplayedLanguage() {
  document.querySelectorAll('#chatMessages .chat-message')
    .forEach(item => {
      const rawDate = item.dataset.createdAt;
      const time = item.querySelector('.chat-message-time');

      if (rawDate && time) {
        time.textContent = formatCommunityChatDate(rawDate);
      }

      const name = item.querySelector('.chat-message-name');
      if (name && item.dataset.own === 'true') {
        name.textContent = T('Ja', 'Me');
      }
    });

  refreshCommunityChatReadReceipts();
}

function formatCommunityChatDate(value) {
  const date = new Date(value);
  const skDays = ['NE', 'PO', 'UT', 'ST', 'ŠT', 'PI', 'SO'];
  const enDays = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

  const day = currentLanguage === 'sk'
    ? skDays[date.getDay()]
    : enDays[date.getDay()];

  const hours = String(date.getHours()).padStart(2, '0');
  const minutes = String(date.getMinutes()).padStart(2, '0');

  if (currentLanguage === 'sk') {
    return day + ' • ' + date.getDate() + '.' +
      (date.getMonth() + 1) + '.' + date.getFullYear() +
      ' • ' + hours + ':' + minutes;
  }

  return day + ' • ' +
    String(date.getDate()).padStart(2, '0') + '/' +
    String(date.getMonth() + 1).padStart(2, '0') + '/' +
    date.getFullYear() + ' • ' + hours + ':' + minutes;
}

async function loadCommunityChat() {
  return CFAChatHistory.load('community');
}

function renderCommunityChatMessage(message) {
  if (!message?.id) return;
  if (document.getElementById('chat-message-' + message.id)) return;

  const box = document.getElementById('chatMessages');
  if (!box) return;

  const ownMessage = message.user_id === currentUser?.id;
  const item = document.createElement('div');

  item.id = 'chat-message-' + message.id;
  item.className = 'chat-message' + (ownMessage ? ' mine' : '');
  item.dataset.createdAt = message.created_at || '';
  item.dataset.own = ownMessage ? 'true' : 'false';

  const senderHeader = document.createElement('div');
  senderHeader.style.cssText =
    'display:flex;align-items:center;gap:7px;';

  const senderAvatar = document.createElement('div');
  senderAvatar.style.cssText =
    'width:28px;height:28px;min-width:28px;' +
    'border-radius:50%;overflow:hidden;display:flex;' +
    'align-items:center;justify-content:center;' +
    'background:#334155;font-size:16px;';

  if (message.sender_avatar_url) {
    const avatarImage = document.createElement('img');
    avatarImage.src = message.sender_avatar_url;
    avatarImage.alt = '';
    avatarImage.style.cssText =
      'width:100%;height:100%;object-fit:cover;';
    avatarImage.onerror = () => {
      senderAvatar.textContent = '👤';
    };
    senderAvatar.appendChild(avatarImage);
  } else {
    senderAvatar.textContent = '👤';
  }

  const name = document.createElement('div');
  name.className = 'chat-message-name';
  name.textContent = ownMessage
    ? T('Ja', 'Me')
    : (message.user_name || T('Používateľ', 'User'));

  senderHeader.appendChild(senderAvatar);
  senderHeader.appendChild(name);
  item.appendChild(senderHeader);

  if (message.message) {
    const text = document.createElement('div');
    text.className = 'chat-message-text';
    text.textContent = message.message;
    item.appendChild(text);
  }

  if (message.media_type === 'image' && message.media_url) {
    const photoHolder = document.createElement('div');
    photoHolder.className = 'chat-photo-holder';
    item.appendChild(photoHolder);
    loadCommunityChatPhoto(message, photoHolder);
  }

  const time = document.createElement('div');
  time.className = 'chat-message-time';
  time.textContent = formatCommunityChatDate(message.created_at);
  item.appendChild(time);

  if (ownMessage) {
    const receipt = document.createElement('div');
    receipt.className = 'chat-read-receipt';
    receipt.style.display = 'none';
    item.appendChild(receipt);

    const deleteButton = document.createElement('button');
    deleteButton.type = 'button';
    deleteButton.className = 'chat-delete-btn';
    deleteButton.textContent = '🗑️';
    deleteButton.title = T('Vymazať', 'Delete');
    deleteButton.addEventListener('click', event => {
      event.stopPropagation();
      deleteOwnCommunityChatMessage(message);
    });
    item.appendChild(deleteButton);
  }

  if (window.CFASafety && !window.CFASafety.decorateMessage(item,{kind:'community',id:message.id,author:message.user_id,name:message.user_name})) return;
  window.CFAChatUX?.decorate('community',item,message);
  box.appendChild(item);
}

function scrollCommunityChatToBottom() {
  const box = document.getElementById('chatMessages');
  if (!box) return;

  const moveToBottom = () => {
    if (!communityChatOpen) return;
    box.scrollTop = box.scrollHeight;
  };

  requestAnimationFrame(() => {
    moveToBottom();
    requestAnimationFrame(moveToBottom);
  });

  box.querySelectorAll('img').forEach(image => {
    if (!image.complete) {
      image.addEventListener('load', moveToBottom, { once: true });
    }
  });
}

async function sendCommunityChatText(text) {
  const cfaReply = window.CFAChatUX?.capture('community');
  if (!currentUser || !text) return false;

  const user=currentUser;
  const { data: sentMessage, error } = await supabaseClient
    .from('chat_messages')
    .insert({
      ...(cfaReply ? {reply_to_id:cfaReply.id} : {}),
      user_id: currentUser.id,
      user_name: getUsername(currentUser) || 'User',
      message: text,
      media_type: null,
      media_url: null
    }).select('*').single();

  if (error) {
    alert(T('Správu sa nepodarilo odoslať.',
      'The message could not be sent.'));
    return false;
  }

  if(currentUser?.id===user.id && communityChatOpen && sentMessage){
    sentMessage.sender_avatar_url=user.user_metadata?.avatar_url||null;
    renderCommunityChatMessage(sentMessage);
    scrollCommunityChatToBottom();
  }
  window.CFAChatUX?.sent('community',cfaReply);
  return true;
}

async function sendCommunityChatMessage() {
  if (!currentUser) return;
  if (window.CFASafety && !await window.CFASafety.ensure('community')) return;

  const input = document.getElementById('chatMessageInput');
  const button = document.getElementById('chatSendBtn');
  const text = input?.value?.trim() || '';
  const photo = pendingCommunityChatPhoto;

  if (!text && !photo) return;
  if (button) button.disabled = true;

  try {
    if (text) {
      const sent = await sendCommunityChatText(text);
      if (!sent) return;
      if (input) input.value = '';
    }

    if (photo) {
      const sent = await sendCommunityChatPhoto(photo);
      if (sent) clearPendingCommunityChatPhoto();
    }
  } finally {
    if (button) button.disabled = false;
  }
}

async function compressCommunityChatPhoto(file) {
  const objectUrl = URL.createObjectURL(file);

  try {
    const image = await new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('IMAGE_LOAD_FAILED'));
      img.src = objectUrl;
    });

    const maxSide = 1600;
    let width = image.naturalWidth || image.width;
    let height = image.naturalHeight || image.height;

    if (!width || !height) {
      throw new Error('INVALID_IMAGE_SIZE');
    }

    if (width > maxSide || height > maxSide) {
      const scale = maxSide / Math.max(width, height);
      width = Math.round(width * scale);
      height = Math.round(height * scale);
    }

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;

    const context = canvas.getContext('2d');
    if (!context) throw new Error('CANVAS_NOT_AVAILABLE');

    context.drawImage(image, 0, 0, width, height);

    let quality = 0.85;
    let blob = await new Promise(resolve => {
      canvas.toBlob(resolve, 'image/jpeg', quality);
    });

    while (blob && blob.size > 500 * 1024 && quality > 0.50) {
      quality -= 0.05;
      blob = await new Promise(resolve => {
        canvas.toBlob(resolve, 'image/jpeg', quality);
      });
    }

    if (!blob) throw new Error('PHOTO_COMPRESSION_FAILED');
    return blob;
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

async function sendCommunityChatPhoto(file) {
  const cfaReply = window.CFAChatUX?.capture('community');
  if (!currentUser || !file) return false;

  if (!file.type || !file.type.startsWith('image/')) {
    alert(T('Môžete odosielať iba fotografie.',
      'You can only send photos.'));
    return false;
  }

  const { data: allowed, error: limitError } =
    await supabaseClient.rpc('can_upload_chat_photo');

  if (limitError || allowed !== true) {
    alert(T(
      'Dosiahli ste limit fotografií: maximálne 20 za 24 hodín a 50 za 30 dní.',
      'You have reached the photo limit: maximum 20 per 24 hours and 50 per 30 days.'
    ));
    return false;
  }

  let photo;
  try {
    photo = await compressCommunityChatPhoto(file);
  } catch (error) {
    alert(T('Fotografiu sa nepodarilo spracovať.',
      'The photo could not be processed.'));
    return false;
  }

  if (!photo) return false;

  const path = currentUser.id + '/' + Date.now() + '-' +
    Math.random().toString(36).slice(2) + '.jpg';

  const { error: uploadError } = await supabaseClient
    .storage.from('chat-media')
    .upload(path, photo, {
      contentType: 'image/jpeg',
      upsert: false
    });

  if (uploadError) {
    alert(T('Fotografiu sa nepodarilo nahrať.',
      'The photo could not be uploaded.'));
    return false;
  }

  const { data: sentMessage, error: messageError } = await supabaseClient
    .from('chat_messages')
    .insert({
      ...(cfaReply ? {reply_to_id:cfaReply.id} : {}),
      user_id: currentUser.id,
      user_name: getUsername(currentUser) || 'User',
      message: null,
      media_type: 'image',
      media_url: path
    }).select('*').single();

  if (messageError) {
    await supabaseClient.storage
      .from('chat-media').remove([path]);
    alert(T('Fotografiu sa nepodarilo odoslať.',
      'The photo could not be sent.'));
    return false;
  }

  if(communityChatOpen && sentMessage && sentMessage.user_id===currentUser?.id){
    sentMessage.sender_avatar_url=currentUser.user_metadata?.avatar_url||null;
    renderCommunityChatMessage(sentMessage);
    scrollCommunityChatToBottom();
  }
  window.CFAChatUX?.sent('community',cfaReply);
  return true;
}

async function loadCommunityChatPhoto(message, container) {
  if (!message?.media_url ||
      message.media_type !== 'image' ||
      !container) return;

  const { data, error } = await supabaseClient.storage
    .from('chat-media')
    .createSignedUrl(message.media_url, 3600);

  if (error || !data?.signedUrl) return;

  const image = document.createElement('img');
  image.src = data.signedUrl;
  image.alt = T('Fotografia v chate', 'Chat photo');
  image.loading = 'lazy';
  image.className = 'chat-photo';

  image.addEventListener('click', () => {
    openCommunityChatPhoto(data.signedUrl);
  });

  container.appendChild(image);
}

function openCommunityChatPhoto(url) {
  if (!url) return;

  let viewer = document.getElementById('chatPhotoViewer');

  if (!viewer) {
    viewer = document.createElement('div');
    viewer.id = 'chatPhotoViewer';
    viewer.innerHTML =
      '<button type="button" id="chatPhotoViewerClose">×</button>' +
      '<img id="chatPhotoViewerImage" alt="">';

    document.body.appendChild(viewer);

    const closeButton =
      document.getElementById('chatPhotoViewerClose');

    if (closeButton) {
      closeButton.addEventListener('click', closeCommunityChatPhoto);
    }

    viewer.addEventListener('click', event => {
      if (event.target === viewer) closeCommunityChatPhoto();
    });
  }

  const image = document.getElementById('chatPhotoViewerImage');
  if (image) image.src = url;
  viewer.style.display = 'flex';
}

function closeCommunityChatPhoto() {
  const viewer = document.getElementById('chatPhotoViewer');
  if (!viewer) return;

  viewer.style.display = 'none';
  const image = document.getElementById('chatPhotoViewerImage');
  if (image) image.removeAttribute('src');
}

function showPendingCommunityChatPhoto(file) {
  if (!file) return;
  pendingCommunityChatPhoto = file;

  if (pendingCommunityChatPreviewUrl) {
    URL.revokeObjectURL(pendingCommunityChatPreviewUrl);
  }

  pendingCommunityChatPreviewUrl = URL.createObjectURL(file);

  let preview = document.getElementById('chatPendingPhoto');

  if (!preview) {
    preview = document.createElement('div');
    preview.id = 'chatPendingPhoto';
    preview.style.cssText =
      'position:relative;max-width:120px;margin:0 0 6px 0;';

    const image = document.createElement('img');
    image.id = 'chatPendingPhotoImage';
    image.style.cssText =
      'display:block;max-width:120px;max-height:100px;' +
      'border-radius:10px;';

    const removeButton = document.createElement('button');
    removeButton.type = 'button';
    removeButton.id = 'chatPendingPhotoRemove';
    removeButton.textContent = '×';
    removeButton.style.cssText =
      'position:absolute;right:-7px;top:-7px;width:25px;' +
      'height:25px;border:0;border-radius:50%;' +
      'background:#ff7417;color:white;font-size:18px;' +
      'line-height:23px;padding:0;';

    removeButton.addEventListener(
      'click', clearPendingCommunityChatPhoto
    );

    preview.appendChild(image);
    preview.appendChild(removeButton);

    const compose = document.querySelector('#chatPage .chat-compose');
    const input = document.getElementById('chatMessageInput');

    if (compose && input) {
      const slot=compose.querySelector('.cfa-chat-preview-slot');
      if(slot)slot.append(preview);else compose.insertBefore(preview,input);
    }
  }

  const previewImage =
    document.getElementById('chatPendingPhotoImage');

  if (previewImage) {
    previewImage.src = pendingCommunityChatPreviewUrl;
  }

  preview.style.display = 'block';
}

function clearPendingCommunityChatPhoto() {
  pendingCommunityChatPhoto = null;

  if (pendingCommunityChatPreviewUrl) {
    URL.revokeObjectURL(pendingCommunityChatPreviewUrl);
    pendingCommunityChatPreviewUrl = null;
  }

  const preview = document.getElementById('chatPendingPhoto');
  if (preview) preview.style.display = 'none';

  const photoInput = document.getElementById('chatPhotoInput');
  if (photoInput) photoInput.value = '';
}

function initialiseCommunityChatPhotoInput() {
  const photoInput = document.getElementById('chatPhotoInput');
  const photoButton =
    document.querySelector('#chatPage .chat-photo-btn');

  if (photoInput && photoInput.dataset.chatReady !== 'true') {
    photoInput.dataset.chatReady = 'true';
    photoInput.addEventListener('change', event => {
      const file = event.target.files?.[0];
      if (file) showPendingCommunityChatPhoto(file);
    });
  }

  if (photoButton && photoButton.dataset.chatReady !== 'true') {
    photoButton.dataset.chatReady = 'true';
    photoButton.addEventListener('click', event => {
      event.preventDefault();
      if (photoInput) photoInput.click();
    });
  }
}

// COMMUNITY FOR ALL — CHAT.JS
// Part 2 of 2

async function deleteOwnCommunityChatMessage(message) {
  if (!currentUser || !message ||
      message.user_id !== currentUser.id) return;

  const question = message.media_type === 'image'
    ? T('Naozaj chcete vymazať túto fotografiu?',
        'Do you really want to delete this photo?')
    : T('Naozaj chcete vymazať túto správu?',
        'Do you really want to delete this message?');

  if (!confirm(question)) return;

  if (message.media_type === 'image' && message.media_url) {
    const { error: storageError } = await supabaseClient
      .storage.from('chat-media')
      .remove([message.media_url]);

    if (storageError) {
      alert(T('Fotografiu sa nepodarilo vymazať.',
        'The photo could not be deleted.'));
      return;
    }
  }

  const { error } = await supabaseClient
    .from('chat_messages')
    .delete()
    .eq('id', message.id)
    .eq('user_id', currentUser.id);

  if (error) {
    alert(T('Správu sa nepodarilo vymazať.',
      'The message could not be deleted.'));
    return;
  }

  const item = document.getElementById(
    'chat-message-' + message.id
  );
  if (item) item.remove();
}

function addCommunityChatRetentionInfo() {
  const compose = document.querySelector('#chatPage .chat-compose');

  if (!compose || document.getElementById('chatRetentionInfo')) {
    return;
  }

  const info = document.createElement('button');
  info.id = 'chatRetentionInfo';
  info.type = 'button';
  info.className = 'chat-retention-info';
  info.textContent = 'ⓘ';
  info.title = T('Informácie', 'Information');

  info.addEventListener('click', () => {
    alert(T(
      'Správy a fotografie v chate sa automaticky vymažú po 30 dňoch.',
      'Chat messages and photos are automatically deleted after 30 days.'
    ));
  });

  compose.appendChild(info);
}

async function markCommunityChatSeen() {
  if (!currentUser) return;

  await supabaseClient.from('chat_user_settings')
    .update({
      last_seen_at: new Date().toISOString(),
      updated_at: new Date().toISOString()
    })
    .eq('user_id', currentUser.id);
}

async function refreshCommunityChatUnreadDot() {
  const unreadOwner=currentUser?.id;
  const dot = document.getElementById('communityChatUnreadDot');
  if (!dot) return;

  if (!currentUser) {
    dot.style.display = 'none';
    return;
  }

  const { data: settings, error: settingsError } =
    await supabaseClient
      .from('chat_user_settings')
      .select('last_seen_at')
      .eq('user_id', currentUser.id)
      .maybeSingle();

  if (settingsError) return;

  const lastSeen = settings?.last_seen_at ||
    '1970-01-01T00:00:00.000Z';

  const { count, error } = await supabaseClient
    .from('chat_messages')
    .select('id', { count: 'exact', head: true })
    .neq('user_id', currentUser.id)
    .gt('created_at', lastSeen);

  if (error) return;
  if(currentUser?.id!==unreadOwner)return;
  dot.style.display = count > 0 ? 'block' : 'none';
  window.dispatchEvent(new CustomEvent('cfa-chat-unread',{detail:{kind:'community',userId:unreadOwner,count}}));
}

async function markAllCommunityChatMessagesRead() {
  const user = currentUser?.id, opening = communityChatOpenSequence;
  const active = () => currentUser?.id === user && communityChatOpen && opening === communityChatOpenSequence;
  if (!user || !active()) return;
  const since = new Date(Date.now() - 30 * 86400000).toISOString();
  const name = getUsername(currentUser) || 'User';
  for (let start = 0;; start += 500) {
    const {data, error} = await supabaseClient.from('chat_messages').select('id,user_id')
      .neq('user_id', user).gte('created_at', since).order('id').range(start, start + 499);
    if (error || !active() || !data?.length) return;
    const readAt = new Date().toISOString();
    const result = await supabaseClient.from('chat_message_reads').upsert(
      data.map(message => ({message_id: message.id, user_id: user, user_name: name, read_at: readAt})),
      {onConflict: 'message_id,user_id'}
    );
    if (result.error || !active() || data.length < 500) return;
  }
}

async function refreshCommunityChatReadReceipts() {
  if (!currentUser || !communityChatOpen) return;

  const ownItems = [
    ...document.querySelectorAll(
      '#chatMessages .chat-message.mine'
    )
  ];

  if (!ownItems.length) return;

  const messageIds = ownItems
    .map(item => Number(
      item.id.replace('chat-message-', '')
    ))
    .filter(Boolean);

  if (!messageIds.length) return;

  const { data, error } = await supabaseClient
    .from('chat_message_reads')
    .select('message_id,user_name')
    .in('message_id', messageIds);

  if (error) return;

  const reads = {};

  for (const row of data || []) {
    if (!reads[row.message_id]) {
      reads[row.message_id] = [];
    }

    if (
      row.user_name &&
      !reads[row.message_id].includes(row.user_name)
    ) {
      reads[row.message_id].push(row.user_name);
    }
  }

  for (const item of ownItems) {
    const messageId = Number(
      item.id.replace('chat-message-', '')
    );

    const names = reads[messageId] || [];
    let receipt = item.querySelector('.chat-read-receipt');

    if (!receipt) {
      receipt = document.createElement('div');
      receipt.className = 'chat-read-receipt';
      item.appendChild(receipt);
    }

    if (!names.length) {
      receipt.textContent = '';
      receipt.style.display = 'none';
      receipt.onclick = null;
      continue;
    }

    receipt.style.display = 'block';
    receipt.style.cursor = 'pointer';
    receipt.textContent =
      '👁️ ' + T('Videné: ', 'Seen: ') + names.length;

    receipt.onclick = event => {
      event.stopPropagation();
      alert(
        T('Videli:\n', 'Seen by:\n') +
        names.join('\n')
      );
    };
  }
}

function subscribeCommunityChat() {
  if (communityChatChannel) return;

  communityChatChannel = supabaseClient
    .channel('community-chat-live')
    .on(
      'postgres_changes',
      {
        event: 'INSERT',
        schema: 'public',
        table: 'chat_messages'
      },
      async payload => {
        const user = currentUser?.id;
        if (!user) return;
        const message = payload.new;

        const { data: senderProfile } = await supabaseClient
          .from('user_profiles')
          .select('avatar_url')
          .eq('user_id', message.user_id)
          .maybeSingle();

        if (currentUser?.id !== user) return;
        message.sender_avatar_url =
          senderProfile?.avatar_url || null;

        renderCommunityChatMessage(message);
        if(!communityChatOpen){void refreshCommunityChatUnreadDot();void window.CFAChatDock?.incoming('community',message);}

        if (communityChatOpen) {
          scrollCommunityChatToBottom();

          if (
            currentUser &&
            message.user_id !== currentUser.id
          ) {
            await markAllCommunityChatMessagesRead();
          }

          await markCommunityChatSeen();

          const dot = document.getElementById(
            'communityChatUnreadDot'
          );
          if (dot) dot.style.display = 'none';

          await refreshCommunityChatReadReceipts();

        } else if (
          currentUser &&
          message.user_id !== currentUser.id
        ) {
          const dot = document.getElementById(
            'communityChatUnreadDot'
          );
          if (dot) dot.style.display = 'block';

          if (chatNotificationsEnabled) {
            playCommunityChatSound();
          }
        }
      }
    )
    .on(
      'postgres_changes',
      {
        event: 'DELETE',
        schema: 'public',
        table: 'chat_messages'
      },
      payload => {
        const id = payload.old?.id;
        if (!id) return;

        const item = document.getElementById(
          'chat-message-' + id
        );
        if (item) item.remove();
        window.CFAChatUX?.invalidate('community',id);
      }
    )
    .subscribe();
}

function subscribeCommunityChatReads() {
  if (communityChatReadsChannel) return;

  communityChatReadsChannel = supabaseClient
    .channel('community-chat-reads-live')
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'chat_message_reads'
      },
      () => {
        if (communityChatOpen) {
          refreshCommunityChatReadReceipts();
        }
      }
    )
    .subscribe();
}

function playCommunityChatSound() {
  try {
    const AudioContextClass =
      window.AudioContext || window.webkitAudioContext;

    if (!AudioContextClass) return;

    const context = new AudioContextClass();
    const oscillator = context.createOscillator();
    const gain = context.createGain();

    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.frequency.value = 880;

    gain.gain.setValueAtTime(0.08, context.currentTime);
    gain.gain.exponentialRampToValueAtTime(
      0.001, context.currentTime + 0.35
    );

    oscillator.start();
    oscillator.stop(context.currentTime + 0.35);

    oscillator.addEventListener('ended', () => {
      context.close().catch(() => {});
    });
  } catch (error) {
    // Sound is optional.
  }
}

async function startCommunityChatForLoggedUser() {
  if (!currentUser) return;

  await ensureChatSettings();
  subscribeCommunityChat();
  subscribeCommunityChatReads();
  await refreshCommunityChatUnreadDot();

  if (communityChatOpen) {
    await markAllCommunityChatMessagesRead();
    await markCommunityChatSeen();
    await refreshCommunityChatReadReceipts();
  }
}

window.addEventListener('focus', () => {
  if (currentUser) {
    startCommunityChatForLoggedUser();
  }
});

document.addEventListener('visibilitychange', () => {
  if (!document.hidden && currentUser) {
    startCommunityChatForLoggedUser();
  }
});

function initialiseCommunityChatKeyboard() {
  const input = document.getElementById('chatMessageInput');

  if (
    !input ||
    input.dataset.chatKeyboardReady === 'true'
  ) {
    return;
  }

  input.dataset.chatKeyboardReady = 'true';

  input.addEventListener('keydown', event => {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      sendCommunityChatMessage();
    }
  });
}

function updateCommunityChatRetentionLanguage() {
  const info = document.getElementById('chatRetentionInfo');
  if (!info) return;
  info.title = T('Informácie', 'Information');
}

function initialiseCommunityChat() {
  initialiseCommunityChatPhotoInput();
  initialiseCommunityChatKeyboard();
  addCommunityChatRetentionInfo();
  updateCommunityChatRetentionLanguage();
  setChatLanguage();
}

function startCommunityChatWhenReady() {
  initialiseCommunityChat();

  if (currentUser) {
    startCommunityChatForLoggedUser();
  }
}

if (document.readyState === 'loading') {
  document.addEventListener(
    'DOMContentLoaded',
    startCommunityChatWhenReady,
    { once: true }
  );
} else {
  startCommunityChatWhenReady();
}

// END COMMUNITY FOR ALL — CHAT.JS

// Release community subscriptions on sign-out; normal sign-in startup recreates them.
supabaseClient.auth.onAuthStateChange(event => {
  if (event === 'SIGNED_OUT') {
    clearPendingCommunityChatPhoto();
    closeCommunityChatPhoto();
    for (const channel of [communityChatChannel,communityChatReadsChannel]) {
      if (channel) supabaseClient.removeChannel(channel);
    }
    communityChatChannel = communityChatReadsChannel = null;
  } else if (event === 'SIGNED_IN' || event === 'INITIAL_SESSION') {
    setTimeout(() => { if (currentUser) void startCommunityChatForLoggedUser().catch(() => {}); },0);
  }
});
