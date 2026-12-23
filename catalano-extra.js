/* Western Spritz — Catalano extra v2 · richiesta completa + gestione utenti */
(() => {
  const $ = sel => document.querySelector(sel);
  let adminPassword = '';

  function getCatalanoUsername(){
    return window.WSCatalanoSession?.getUsername() || '';
  }

  function isCatalanoAdmin(){
    return window.WSCatalanoSession?.isAdmin() === true;
  }

  function syncAdminButton(){
    const admin = isCatalanoAdmin();
    const btn = $('#btnCatalanoAdmin');
    if (btn) btn.classList.toggle('hidden', !admin);
    const lineBtn = $('#btnLineAdmin');
    if (lineBtn) lineBtn.classList.toggle('hidden', !admin);
  }

  function escapeHtml(value){
    return String(value ?? '')
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#39;');
  }

  function showRequestError(message){
    const err = $('#saggioRequestError');
    if (!err) return;
    err.textContent = message;
    err.classList.remove('hidden');
  }

  function getRequestValues(){
    return {
      name: $('#saggioRequestName')?.value.trim() || '',
      email: $('#saggioRequestEmail')?.value.trim().toLowerCase() || '',
      reason: $('#saggioRequestReason')?.value.trim() || '',
      user: $('#saggioRequestUser')?.value.trim() || '',
      pass: $('#saggioRequestPass')?.value || '',
      pass2: $('#saggioRequestPass2')?.value || ''
    };
  }

  function isRequestFormValid(){
    const form = $('#saggioRequestForm');
    if (!form) return false;
    const { name, email, reason, user, pass, pass2 } = getRequestValues();
    return form.checkValidity()
      && !!name
      && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
      && reason.length >= 1
      && reason.length <= 100
      && user.length >= 3
      && /^[A-Za-z0-9._-]+$/.test(user)
      && pass.length >= 4
      && pass === pass2;
  }

  function syncRequestSubmit(){
    const submitBtn = $('#saggioRequestSubmit');
    const counter = $('#saggioRequestReasonCount');
    const reasonLength = ($('#saggioRequestReason')?.value || '').length;
    if (counter) counter.textContent = `${reasonLength}/100 caratteri`;
    if (submitBtn && submitBtn.dataset.sending !== '1') {
      submitBtn.disabled = !isRequestFormValid();
    }
  }

  const requestForm = $('#saggioRequestForm');
  requestForm?.addEventListener('input', syncRequestSubmit);
  requestForm?.addEventListener('change', syncRequestSubmit);
  requestForm?.addEventListener('reset', () => setTimeout(syncRequestSubmit, 0));
  syncRequestSubmit();

  // Unico gestore per le richieste Catalano: invia tutti i campi obbligatori.
  requestForm?.addEventListener('submit', async e => {
    e.preventDefault();

    const form = e.currentTarget;
    const { name, email, reason, user, pass, pass2 } = getRequestValues();
    const err = $('#saggioRequestError');
    const status = $('#saggioRequestStatus');
    const submitBtn = $('#saggioRequestSubmit');

    err?.classList.add('hidden');
    status?.classList.add('hidden');

    if (!name || !email || !reason || user.length < 3 || pass.length < 4) {
      showRequestError('Compila correttamente tutti i campi. Username minimo 3 caratteri e password minimo 4.');
      syncRequestSubmit();
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      showRequestError('Inserisci un indirizzo email valido.');
      syncRequestSubmit();
      return;
    }
    if (reason.length > 100) {
      showRequestError('La motivazione può contenere al massimo 100 caratteri.');
      syncRequestSubmit();
      return;
    }
    if (!/^[A-Za-z0-9._-]+$/.test(user)) {
      showRequestError('Lo username può contenere solo lettere, numeri, punto, trattino e underscore.');
      syncRequestSubmit();
      return;
    }
    if (pass !== pass2) {
      showRequestError('Le due password non coincidono.');
      syncRequestSubmit();
      return;
    }
    if (!form.checkValidity()) {
      form.reportValidity();
      syncRequestSubmit();
      return;
    }

    try {
      if (submitBtn) {
        submitBtn.dataset.sending = '1';
        submitBtn.disabled = true;
        submitBtn.dataset.oldText = submitBtn.textContent;
        submitBtn.textContent = 'Invio…';
      }
      if (status) {
        status.textContent = 'Invio della richiesta in corso…';
        status.classList.remove('hidden');
      }

      const res = await fetch('/api/catalano-request', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name, email, reason, username: user, password: pass })
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) throw new Error(data?.error || 'Invio non riuscito');
      const deliveryWarning=String(data.warning||"");

      form?.reset();
      status?.classList.add('hidden');
      $('#saggioRequestModal')?.classList.add('hidden');
      $('#catalanoRequestAckModal')?.classList.remove('hidden');
      const acknowledgement=$('#catalanoRequestDeliveryStatus');
      if(acknowledgement){
        acknowledgement.textContent=deliveryWarning
          ||"Richiesta registrata. La notifica è stata accettata dal servizio email; il recapito finale non è garantito.";
        acknowledgement.hidden=false;
      }
      setTimeout(() => $('#catalanoRequestAckOk')?.focus(), 30);
    } catch (ex) {
      console.error('Errore richiesta accesso Catalano', ex);
      status?.classList.add('hidden');
      showRequestError(ex?.message || 'Non è stato possibile inviare la richiesta. Riprova tra poco.');
    } finally {
      if (submitBtn) {
        submitBtn.textContent = submitBtn.dataset.oldText || 'Invia richiesta';
        delete submitBtn.dataset.oldText;
        delete submitBtn.dataset.sending;
      }
      syncRequestSubmit();
    }
  }, true);

  function closeAdmin(){
    $('#catalanoAdminModal')?.classList.add('hidden');
    const pass = $('#catalanoAdminPass');
    if (pass) pass.value = '';
    adminPassword = '';
  }

  function openAdmin(){
    if (!isCatalanoAdmin()) return;
    const err = $('#catalanoAdminError');
    const list = $('#catalanoAdminList');
    err?.classList.add('hidden');
    if (list) {
      list.classList.add('hidden');
      list.innerHTML = '';
    }
    const pending=$('#catalanoAdminPending');
    if(pending){pending.classList.add('hidden');pending.replaceChildren();}
    $('#catalanoAdminModal')?.classList.remove('hidden');
    setTimeout(() => $('#catalanoAdminPass')?.focus(), 30);
  }

  async function adminRequest(action, username = ''){
    const password = adminPassword || ($('#catalanoAdminPass')?.value || '');
    const res = await fetch('/api/catalano-users', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action,
        adminUser: getCatalanoUsername(),
        adminPassword: password,
        deviceId: window.WSCatalanoSession?.getDeviceId(),
        username
      })
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.ok) throw new Error(data?.error || 'Operazione non riuscita');
    return data;
  }

  function renderPending(pending,listingError,mailSenderTesting=false){
    const target=$('#catalanoAdminPending');
    if(!target)return;
    const items=Array.isArray(pending)?pending:[];
    const heading=document.createElement('h3');
    heading.textContent='📨 Richieste Catalano in attesa ('+items.length+')';
    target.replaceChildren(heading);
    const note=document.createElement('p');
    note.className='catalano-security-note';
    note.textContent='Qui trovi le richieste registrate, anche quando la notifica email non è partita. Le richieste restano disponibili fino alla loro scadenza.';
    target.append(note);
    if(mailSenderTesting){
      const warning=document.createElement('p');
      warning.className='saggio-error';
      warning.style.display='block';
      warning.textContent='⚠️ Email in modalità di prova: il mittente Resend non è configurato con un dominio verificato. Le notifiche potrebbero essere rifiutate. Le richieste restano comunque accessibili qui.';
      target.append(warning);
    }
    if(listingError){
      const error=document.createElement('p');error.className='saggio-error';
      error.textContent=String(listingError);target.append(error);
    }else if(!items.length){
      const empty=document.createElement('p');empty.className='catalano-admin-empty';
      empty.textContent='Nessuna richiesta in attesa.';target.append(empty);
    }
    for(const entry of items){
      const card=document.createElement('div');card.className='catalano-admin-user';
      const info=document.createElement('div');info.className='catalano-admin-user-info';
      const title=document.createElement('b');
      title.textContent=String(entry.name||entry.username||'Richiesta');
      const user=document.createElement('span');user.textContent='@'+String(entry.username||'');
      const email=document.createElement('small');email.textContent=String(entry.email||'Email non disponibile');
      const reason=document.createElement('small');reason.textContent='Motivazione: '+String(entry.reason||'—');
      const date=document.createElement('small');
      const timestamp=Date.parse(String(entry.requestedAt||''));
      date.textContent='Ricevuta: '+(Number.isFinite(timestamp)?new Date(timestamp).toLocaleString('it-IT'):'—');
      const status=document.createElement('small');
      const statusValue=String(entry.emailStatus||'');
      status.textContent=statusValue==='accepted'
        ?'✉️ Email accettata da Resend (recapito non confermato)'
        :statusValue.startsWith('failed')||statusValue==='not_configured'
          ?'⚠️ Notifica email non riuscita: richiesta comunque salvata'
          :'ℹ️ Stato invio email non disponibile';
      info.append(title,user,email,reason,date,status);
      card.append(info);
      if(/^\/api\/catalano-approval\?id=[^ ]+&sig=[^ ]+$/.test(String(entry.approvalUrl||''))){
        const button=document.createElement('a');
        button.href=entry.approvalUrl;
        button.target='_blank';button.rel='noopener noreferrer';
        button.className='btn btn-primary';button.textContent='Gestisci richiesta';
        card.append(button);
      }
      target.append(card);
    }
    target.classList.remove('hidden');
  }
  function renderUsers(users){
    const list = $('#catalanoAdminList');
    if (!list) return;
    const rows = Array.isArray(users) ? users : [];
    if (!rows.length) {
      list.innerHTML = '<div class="catalano-admin-empty">Nessun utente approvato.';
    } else {
      list.innerHTML = '<p class="catalano-security-note">Un accesso persistente per account: un secondo dispositivo non può entrare se il primo è ancora collegato. L’amministratore può liberare la sessione; il proprio account è escluso dal limite.</p>' +
      rows.map(u => {
        const approved = u.approvedAt ? new Date(u.approvedAt).toLocaleString('it-IT') : 'utente storico';
        const access = u.access || {};
        const isAdmin = access.admin === true;
        const device = isAdmin ? '♾️ Amministratore: accessi multipli' :
          access.sessionActive ? '🟢 Sessione attiva' : '⚪ Nessuna sessione attiva';
        const lastAccess = access.lastLoginAt ? new Date(access.lastLoginAt).toLocaleString('it-IT') : '—';
        const history = Array.isArray(access.accessEvents) ? access.accessEvents : [];
        const entries = history.map(e => {
          const labels = {
            login: '✅ Accesso autorizzato',
            login_replaced: '🔄 Riconnessione dallo stesso dispositivo',
            login_failed: '❌ Password errata',
            device_denied: '⚠️ Tentativo bloccato (vecchia regola)',
            device_released: '🔓 Dispositivo sbloccato (vecchia regola)',
            session_revoked: '⛔ Sessione revocata',
            sessions_revoked: '⛔ Sessioni revocate'
          };
          const date = e.at ? new Date(e.at).toLocaleString('it-IT') : '—';
          return '<div><small>'+escapeHtml(date)+' · '+escapeHtml(labels[e.event] || e.event || 'Evento')+'</small></div>';
        }).join('');
        return '<div class="catalano-admin-user">' +
          '<div class="catalano-admin-user-info">' +
          '<b>'+escapeHtml(u.name || u.user || '')+'</b>' +
          '<span>@'+escapeHtml(u.user || '')+'</span>' +
          '<small>'+escapeHtml(u.email || 'email non disponibile')+'</small>' +
          '<small>Approvato: '+escapeHtml(approved)+'</small>' +
          '<small>'+escapeHtml(device)+'</small>' +
          '<small>Ultimo login: '+escapeHtml(lastAccess)+'</small>' +
          (history.length ? '<details><summary>Accessi recenti ('+history.length+')</summary>'+entries+'</details>' : '') +
          '</div><div class="catalano-admin-user-actions">' +
          (!isAdmin && access.sessionActive ? '<button class="btn ghost" type="button" data-revoke-catalano-user="'+escapeHtml(u.user||'')+'">⛔ Disconnetti</button>' : '') +
          (!isAdmin && u.source!=='legacy' ? '<button class="btn ghost catalano-admin-delete" type="button" data-delete-catalano-user="'+escapeHtml(u.user||'')+'">🗑️ Elimina</button>' : '') +
          '</div></div>';
      }).join('');
    }
    list.classList.remove('hidden');
  }

  $('#btnCatalanoAdmin')?.addEventListener('click', openAdmin);
  $('#catalanoAdminClose')?.addEventListener('click', closeAdmin);

  $('#catalanoAdminAuthForm')?.addEventListener('submit', async e => {
    e.preventDefault();
    const err = $('#catalanoAdminError');
    const btn = $('#catalanoAdminLoad');
    const pass = $('#catalanoAdminPass')?.value || '';
    err?.classList.add('hidden');
    if (!pass) return;

    try {
      if (btn) { btn.disabled = true; btn.textContent = 'Caricamento…'; }
      adminPassword = pass;
      const data = await adminRequest('list');
      renderPending(data.pending,data.pendingError,data.mailSenderTesting);
      renderUsers(data.users);
    } catch (ex) {
      adminPassword = '';
      if (err) {
        err.textContent = ex?.message || 'Accesso amministratore non riuscito.';
        err.classList.remove('hidden');
      }
    } finally {
      if (btn) { btn.disabled = false; btn.textContent = 'Carica utenti'; }
    }
  });

  $('#catalanoAdminList')?.addEventListener('click', async e => {
    const revokeBtn = e.target.closest?.('[data-revoke-catalano-user]');
    const deleteBtn = e.target.closest?.('[data-delete-catalano-user]');
    const btn = revokeBtn || deleteBtn;
    if (!btn) return;
    const username = revokeBtn ? btn.dataset.revokeCatalanoUser : btn.dataset.deleteCatalanoUser;
    if (!username) return;
    const revoke = !!revokeBtn;
    const message = revoke
      ? 'Disconnettere adesso '+username+'? Potrà accedere nuovamente in autonomia da qualsiasi dispositivo, utilizzando le sue credenziali.'
      : 'Eliminare definitivamente l’utente '+username+' e revocare tutte le sessioni?';
    if (!confirm(message)) return;
    const err = $('#catalanoAdminError');
    err?.classList.add('hidden');
    try {
      btn.disabled = true;
      btn.textContent = revoke ? 'Disconnessione…' : 'Elimino…';
      await adminRequest(revoke ? 'revoke' : 'delete', username);
      const refreshed=await adminRequest('list');
      renderPending(refreshed.pending,refreshed.pendingError,refreshed.mailSenderTesting);
      renderUsers(refreshed.users);
    } catch (ex) {
      if (err) {
        err.textContent = ex?.message || 'Operazione non riuscita.';
        err.classList.remove('hidden');
      }
      btn.disabled = false;
      btn.textContent = revoke ? '⛔ Disconnetti' : '🗑️ Elimina';
    }
  });

  const logoutBtn = $('#btnCatalanoLogout');
  if (logoutBtn) {
    new MutationObserver(syncAdminButton).observe(logoutBtn, { attributes: true, attributeFilter: ['class'] });
  }
  window.addEventListener('pageshow', syncAdminButton);
  syncAdminButton();
})();
