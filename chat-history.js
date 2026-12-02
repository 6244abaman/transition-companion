// Conversations stay inside the existing language-specific state and its erase path.
const ChatHistory = (() => {
  const fields = ['messages', 'activeTopic', 'phase', 'practiceStep', 'practice', 'ack', 'shift', 'updatedAt', 'title'];
  const blank = () => ({messages: [], activeTopic: null, phase: 'opening', practiceStep: 0,
    practice: false, ack: false, shift: false, updatedAt: null, title: ''});
  function current(state) {
    return Object.fromEntries(fields.map(key => [key, state[key] ?? blank()[key]]));
  }
  function chats(state) {
    return [current(state), ...(state.savedChats || [])];
  }
  function select(state, index) {
    const archived = [...(state.savedChats || [])];
    const picked = index === -1 ? blank() : archived.splice(index, 1)[0];
    if (!picked) throw Error('Unknown conversation');
    const next = {...blank(), ...picked};   // a field the old record lacks (e.g. its name) never leaks in from the current chat
    if (state.messages.length) archived.unshift(current(state));
    return {...state, ...next, savedChats: archived, started: true};
  }
  function transcript(chat) {
    return chat.messages.map(({role,text}) => {
      if (!['user','assistant','system'].includes(role) || typeof text !== 'string') throw Error('Invalid message');
      return {role,text};
    });
  }
  function backup(state) {
    return {format:'companion-chat-text-v1', chats:chats(state).filter(c => c.messages.length).map(transcript)};
  }
  function restore(state, file) {
    if (file?.format !== 'companion-chat-text-v1' || !Array.isArray(file.chats)) throw Error('Invalid backup');
    const seen = new Set(chats(state).map(c => JSON.stringify(transcript(c))));
    const additions = [];
    for (const messages of file.chats) {
      if (!Array.isArray(messages) || !messages.length) throw Error('Invalid conversation');
      const clean = transcript({messages});
      const key = JSON.stringify(clean);
      if (!seen.has(key)) additions.push({...blank(), phase:'open', messages:clean});
      seen.add(key);
    }
    return {...state, savedChats:[...(state.savedChats || []), ...additions]};
  }
  // Delete one conversation. index 0 is the current chat; i > 0 is savedChats[i - 1].
  function remove(state, index) {
    if (index === 0) return {...state, ...blank()};
    const archived = [...(state.savedChats || [])];
    if (!archived[index - 1]) throw Error('Unknown conversation');
    archived.splice(index - 1, 1);
    return {...state, savedChats: archived};
  }
  // Give one conversation a name of the person's choosing (brief P3-18). index as in chats().
  function rename(state, index, title) {
    const t = String(title || '').replace(/\s+/g, ' ').trim().slice(0, 60);
    if (index === 0) return {...state, title: t};
    const archived = [...(state.savedChats || [])];
    if (!archived[index - 1]) throw Error('Unknown conversation');
    archived[index - 1] = {...archived[index - 1], title: t};
    return {...state, savedChats: archived};
  }
  // Indexes (as in chats()) of conversations whose text contains every word of the query.
  function search(state, query) {
    const words = String(query || '').toLowerCase().split(/\s+/).filter(Boolean);
    return chats(state).map((chat, i) => ({chat, i})).filter(({chat}) => {
      if (!chat.messages.length) return false;
      const text = (String(chat.title || '') + ' ' + chat.messages.map(m => String(m.text || '')).join(' ')).toLowerCase();
      return words.every(w => text.includes(w));
    }).map(({i}) => i);
  }
  // cut at a word boundary and mark it, so a preview never ends mid-word (brief P3-18)
  function clip(text, n) {
    const t = String(text || '').replace(/\s+/g, ' ').trim();
    if (t.length <= n) return t;
    const cut = t.slice(0, n), sp = cut.lastIndexOf(' ');
    return (sp > n * 0.6 ? cut.slice(0, sp) : cut).replace(/[\s,.;:—–-]+$/, '') + '…';
  }
  function summary(chat) {
    const users = chat.messages.filter(m => m.role === 'user').length;
    // the same text the conversation shows (the opening line is rendered in the current language)
    const last = [...chat.messages].reverse().find(m => m.role === 'assistant' && String(m.text || '').trim());
    const shown = last ? (typeof messageText === 'function' ? messageText(last) : last.text) : '';
    return {users, last: shown ? clip(shown, 90) : ''};
  }
  return {chats, select, backup, restore, remove, rename, search, summary, clip};
})();
if (typeof module !== 'undefined') module.exports = ChatHistory;

if (typeof document !== 'undefined') {
  const panel = document.getElementById('chatHistory');
  const body = panel.querySelector('div');
  const desktop = window.matchMedia('(min-width:1100px)');
  const label = (en,he) => S.lang === 'he' ? he : en;
  function add(tag, text) {
    const node = document.createElement(tag);
    node.textContent = text;
    body.append(node);
    return node;
  }
  function button(text, fn) {
    const node = add('button',text);
    node.type = 'button';
    node.className = 'chip';
    node.onclick = fn;
    return node;
  }
  function commit(next) {
    if (sendingUserMessage || document.getElementById('thinking')) {
      alert(label('Please wait for the reply.', 'נא להמתין לסיום התשובה.'));
      return false;
    }
    if (!writeChatState(next)) return false;
    S = next;
    return true;
  }
  function resume(next) {
    if (!commit(next)) return;
    stopSpeaking();
    panel.open = false;
    enterChat();
    if (!S.messages.length) openConversation();
    paintTopicPanel();
    draw();
    const inp = document.getElementById('input'); if (inp) inp.focus({preventScroll:true});
    scrollDown();
  }
  let query = '';
  function draw() {
    panel.querySelector('summary').textContent = label('Previous conversations','שיחות קודמות');
    body.replaceChildren();
    button(label('Close chats ✕','סגירת שיחות ✕'), () => {
      panel.open = false;
      panel.querySelector('summary').focus({preventScroll: true});
    }).classList.add('close-chats');
    button(label('+ New chat','+ שיחה חדשה'), () => resume(ChatHistory.select(S,-1))).classList.add('new-chat');
    const find = add('input','');
    find.type = 'search';
    find.className = 'chat-search';
    find.placeholder = label('Search conversations…','חיפוש בשיחות…');
    find.setAttribute('aria-label',label('Search conversations','חיפוש בשיחות'));
    find.value = query;
    const list = add('nav','');
    list.className = 'chat-list';
    list.setAttribute('aria-label',label('Saved conversations','שיחות שמורות'));
    const records = ChatHistory.chats(S);
    const paintList = () => {
      query = find.value;
      const matches = new Set(ChatHistory.search(S, query));
      list.replaceChildren();
      records.forEach((chat,i) => {
        if (!chat.messages.length || !matches.has(i)) return;
        const first = chat.messages.find(m => m.role === 'user') || chat.messages[0];
        const date = chat.updatedAt ? new Date(chat.updatedAt).toLocaleDateString(S.lang) : '';
        const info = ChatHistory.summary(chat);
        const title = [i === 0 ? label('Current','נוכחית') : '', date, chat.title ? chat.title : ChatHistory.clip(first.text, 72)].filter(Boolean).join(', ');
        const row = document.createElement('div');
        row.className = 'chat-row';
        const item = document.createElement('button');
        item.type = 'button'; item.className = 'chip chat-item';
        item.textContent = title;
        if (info.last) { const small = document.createElement('small'); small.textContent = (info.users === 1 ? label('1 message · ', 'הודעה אחת · ') : label(info.users + ' messages · ', info.users + ' הודעות · ')) + info.last; item.append(document.createElement('br'), small); }
        item.onclick = () => resume(i ? ChatHistory.select(S,i-1) : {...S,started:true});
        item.setAttribute('aria-current',String(i === 0));
        const del = document.createElement('button');
        del.type = 'button'; del.className = 'chip chat-delete';
        del.textContent = label('Delete','מחיקה');
        del.setAttribute('aria-label', label('Delete this conversation: ','מחיקת השיחה: ') + ChatHistory.clip(first.text, 40));
        del.onclick = () => {
          if (!confirm(label('Delete this conversation from this device? This cannot be undone.','למחוק את השיחה הזאת מהמכשיר? אי אפשר לבטל.'))) return;
          if (commit(ChatHistory.remove(S,i))) { if (i === 0) { renderThread(); paintTopicPanel(); } draw(); }
        };
        const ren = document.createElement('button');
        ren.type = 'button'; ren.className = 'chip chat-rename';
        ren.textContent = label('Rename','שינוי שם');
        ren.setAttribute('aria-label', label('Rename this conversation','שינוי השם של השיחה'));
        ren.onclick = () => {
          const box = document.createElement('form'); box.className = 'chat-rename-form';
          const inp = document.createElement('input'); inp.type = 'text'; inp.maxLength = 60; inp.value = chat.title || '';
          inp.placeholder = label('A short name for this chat','שם קצר לשיחה'); inp.setAttribute('aria-label', label('Conversation name','שם השיחה'));
          const ok = document.createElement('button'); ok.type = 'submit'; ok.className = 'chip'; ok.textContent = label('Save','שמירה');
          const no = document.createElement('button'); no.type = 'button'; no.className = 'chip'; no.textContent = label('Cancel','ביטול');
          no.onclick = () => draw();
          box.onsubmit = e => { e.preventDefault(); if (commit(ChatHistory.rename(S, i, inp.value))) draw(); };
          box.append(inp, ok, no); row.replaceChildren(box); inp.focus();
        };
        row.append(item, ren, del);
        list.append(row);
      });
      if (!list.children.length && query) { const p = document.createElement('p'); p.textContent = label('No conversations match.','לא נמצאו שיחות מתאימות.'); list.append(p); }
    };
    find.oninput = paintList;
    paintList();
    if (!records.some(c => c.messages.length)) add('p',label('No saved chats yet. Chats you have will appear here.','עדיין אין שיחות שמורות. שיחות שיתקיימו יופיעו כאן.'));
    const tools = add('details','');
    tools.className = 'chat-tools';
    const summary = document.createElement('summary');
    summary.textContent = label('Chat backups and privacy','גיבוי שיחות ופרטיות');
    tools.append(summary);
    const toolsStart = body.children.length;
    const other = KEY === 'gtc_H_state';
    add('p',label('Chats are kept only in this browser, in this app. Clearing the site data can erase them. The backup file contains the conversation text as written, so keep it private. Restoring adds chats that are missing.',
      'השיחות נשמרות רק בדפדפן הזה, באפליקציה הזו. מחיקת נתוני האתר עלולה למחוק אותן. קובץ הגיבוי כולל את טקסט השיחות כפי שנכתב — כדאי לשמור עליו בפרטיות. שחזור מוסיף שיחות שחסרות.'));
    button(label('Download chat backup','הורדת גיבוי שיחות'), () => {
      const url = URL.createObjectURL(new Blob([JSON.stringify(ChatHistory.backup(S))],{type:'application/json'}));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'momentum-chats-' + (other ? 'he' : 'en') + '.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    });
    const prompt = add('label',label('Restore chat backup','שחזור מגיבוי שיחות'));
    const file = document.createElement('input');
    file.type = 'file';
    file.accept = '.json,.journey,application/json';
    prompt.append(file);
    Array.from(body.children).slice(toolsStart).forEach(node => tools.append(node));
    file.onchange = async () => {
      try {
        const selected = file.files[0];
        if (!selected) return;
        if (selected.size > 16*1024*1024) throw Error();
        const text = await selected.text();
        let data = null; try { data = JSON.parse(text); } catch (_) {}
        // one door for every backup file (brief P1-15): a full encrypted backup or a My Journey file goes to the right place
        const showHint = (msg, go) => { const p = add('p', msg); p.setAttribute('role','status'); if (go) { const b = document.createElement('button'); b.type = 'button'; b.className = 'linkish'; b.textContent = label('Open it', 'לפתוח'); b.onclick = go; p.append(' ', b); } };
        if (data && data.format === 'tc-vault-file-v1') {
          showHint(label('This is the full encrypted backup. Restore it in Settings → Encrypted backup → "I already have a backup".', 'זה קובץ הגיבוי המוצפן המלא. משחזרים אותו ב"הגדרות" ← "גיבוי מוצפן" ← "יש לי כבר גיבוי".'), () => { try { window.MomentumPlus && window.MomentumPlus.showPage('backup'); } catch (_) {} });
          file.value = ''; return;
        }
        if (/\.journey$/i.test(selected.name) || (data && (data.journeyBackup || data.iterations || data.salt) && !data.chats)) {
          showHint(label('This is a My Journey backup. Restore it inside My Journey (Import).', 'זה גיבוי של "המסע שלי". משחזרים אותו בתוך "המסע שלי" (ייבוא).'), () => { location.href = './my-journey.html#settings'; });
          file.value = ''; return;
        }
        if (!data) throw Error();
        if (commit(ChatHistory.restore(S,data))) {
          draw();
          add('p',label('Restore complete. Choose a conversation above.','השחזור הסתיים. ניתן לבחור שיחה למעלה.')).setAttribute('role','status');
        }
      } catch {
        alert(label('Could not read this chat backup.','לא ניתן לקרוא גיבוי שיחות זה.'));
      }
      file.value = '';
    };
  }
  panel.ontoggle = () => {
    if (panel.open) draw();
  };
  desktop.addEventListener('change', () => { panel.open = false; });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && panel.open) {
      panel.open = false;
      panel.querySelector('summary').focus({preventScroll: true});
    }
  });
  document.addEventListener('companion:chat-updated', draw);
  new MutationObserver(draw).observe(document.documentElement,{attributes:true,attributeFilter:['lang']});
  draw();
  if (location.hash === '#chatHistory') panel.open = true;
}
