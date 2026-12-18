const syncConfig = {url: 'https://jckjljgwcnazljzgacpk.supabase.co', publishableKey: 'sb_publishable_6bTwLBrBh6xomvmDHkunfg_SiRa9VbY'};

function createLifeplanSync() {
  const accountKey = storageKey + ':sync-account';
  const baseKey = storageKey + ':sync-base';
  const backupKey = storageKey + ':sync-conflict-backup';
  let client, session, conflict, timer, channel, channelUser;
  let busy = false;
  let pending = false;
  let realtimeConnected = false;
  let lastCheck = 0;
  let message = '';
  const configured = Boolean(syncConfig.url && syncConfig.publishableKey);

  function panel() {
    if (!configured) return '';
    return '<div class="panel data-panel"><h2>Synchronisierung</h2>'
      + '<p>Änderungen werden automatisch mit deinen anderen Geräten abgeglichen. Du kannst offline weiterarbeiten.</p>'
      + '<form data-sync-login method="post"><label>E-Mail <input type="email" name="email" autocomplete="username" required></label>'
      + '<label>Passwort <input type="password" name="password" autocomplete="current-password" required></label>'
      + '<button type="submit">Anmelden und synchronisieren</button></form>'
      + '<button type="button" data-sync="now" hidden>Jetzt abgleichen</button> '
      + '<button type="button" data-sync="logout" hidden>Abmelden</button>'
      + '<p data-sync-status role="status"></p><div data-sync-conflict hidden>'
      + '<button type="button" data-sync="cloud">Cloud-Stand übernehmen</button> '
      + '<button type="button" data-sync="local">Gerätestand übernehmen</button></div>'
      + '<button type="button" data-sync="backup" hidden>Gesicherten Stand herunterladen</button></div>';
  }

  function show(next = message) {
    message = next;
    const label = app.querySelector('[data-sync-status]');
    if (!label) return;
    label.textContent = message;
    const form = app.querySelector('[data-sync-login]');
    form.hidden = Boolean(session);
    form.querySelector('button').disabled = busy;
    for (const action of ['now', 'logout', 'cloud', 'local']) {
      const button = app.querySelector('[data-sync="' + action + '"]');
      button.hidden = !session || (action === 'cloud' && !conflict?.cloud);
      button.disabled = busy;
      if (action === 'local') button.textContent = conflict?.cloud ? 'Gerätestand übernehmen' : 'Gerätestand hochladen';
    }
    app.querySelector('[data-sync-conflict]').hidden = !session || !conflict;
    app.querySelector('[data-sync="backup"]').hidden = !localStorage.getItem(backupKey);
  }

  async function digest(plan) {
    const bytes = new TextEncoder().encode(JSON.stringify(plan));
    const hash = await crypto.subtle.digest('SHA-256', bytes);
    return Array.from(new Uint8Array(hash), byte => byte.toString(16).padStart(2, '0')).join('');
  }

  async function connect() {
    if (client) return client;
    if (!window.supabase) {
      await new Promise((resolve, reject) => {
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.120.1/dist/umd/supabase.js';
        script.integrity = 'sha384-FwcSWLQVADltHPNUvAcFYVAWQOxfo21+ooyn1d4/w2k41CctUzs4Fn9o3nO11RE7';
        script.crossOrigin = 'anonymous';
        script.onload = resolve;
        script.onerror = () => { script.remove(); reject(new Error('SDK unavailable')); };
        document.head.append(script);
      });
    }
    client = window.supabase.createClient(syncConfig.url, syncConfig.publishableKey, {
      auth: {storageKey: storageKey + ':sync-session', detectSessionInUrl: false}
    });
    client.auth.onAuthStateChange((_event, next) => {
      if (next?.user.id !== session?.user.id) conflict = null;
      session = next;
      queue(0);
      if (!session) show('Melde dich für den Geräteabgleich an.');
    });
    const result = await client.auth.getSession();
    if (result.error) throw result.error;
    session = result.data.session;
    return client;
  }

  function queue(delay = 700) {
    if (!configured) return;
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (busy) pending = true;
      else void reconcile();
    }, delay);
  }

  function finish() {
    busy = false;
    if (pending) {
      pending = false;
      queue(0);
    }
    show();
  }

  function watchChanges(user) {
    if (channelUser === user) return;
    if (channel) {
      const previous = channel;
      channel = undefined;
      void client.removeChannel(previous).catch(() => {});
    }
    channelUser = undefined;
    realtimeConnected = false;
    if (!user) return;

    const change = {schema: 'public', table: 'lifeplan_state', filter: 'user_id=eq.' + user};
    try {
      const subscription = client.channel('lifeplan-' + user)
        .on('postgres_changes', {...change, event: 'INSERT'}, () => queue(0))
        .on('postgres_changes', {...change, event: 'UPDATE'}, () => queue(0));
      channel = subscription;
      channelUser = user;
      subscription.subscribe(result => {
        if (channel !== subscription) return;
        realtimeConnected = result === 'SUBSCRIBED';
        if (realtimeConnected) queue(0);
        if (result === 'CLOSED') {
          channel = undefined;
          channelUser = undefined;
        }
      });
    } catch {
      channel = undefined;
      channelUser = undefined;
    }
  }

  function remember(user, revision, hash) {
    localStorage.setItem(baseKey, JSON.stringify({user, revision, hash}));
    localStorage.setItem(accountKey, user);
  }

  function editing() {
    return Boolean(app.querySelector('input:not([type="checkbox"]):not([type="radio"]):focus, textarea:focus, select:focus, [contenteditable]:focus')
      || document.querySelector('dialog[open], .task-ghost'));
  }

  async function reconcile(choice = null) {
    if (busy || !configured || document.hidden) return;
    if (!navigator.onLine) { show('Offline. Änderungen bleiben auf diesem Gerät gespeichert.'); return; }
    busy = true;
    try {
      show();
      await connect();
      const user = session?.user.id;
      watchChanges(user);
      if (!user) { show('Melde dich für den Geräteabgleich an.'); return; }
      lastCheck = Date.now();
      const raw = localStorage.getItem(storageKey);
      const local = validate(raw === null ? state : JSON.parse(raw));
      const localHash = await digest(local);
      const base = JSON.parse(localStorage.getItem(baseKey) || 'null');
      const result = await client.from('lifeplan_state').select('revision, plan').eq('user_id', user).maybeSingle();
      if (result.error) throw result.error;
      const cloud = result.data;
      if (cloud) cloud.plan = validate(cloud.plan);
      const cloudHash = cloud ? await digest(cloud.plan) : null;
      if (session?.user.id !== user || localStorage.getItem(storageKey) !== raw) { queue(); return; }

      if (choice && (!conflict || conflict.user !== user || conflict.revision !== cloud?.revision
        || conflict.localHash !== localHash)) {
        choice = null;
      }
      conflict = null;

      if (cloudHash === localHash) {
        remember(user, cloud.revision, localHash);
        show('Synchronisiert.');
        return;
      }

      const sameAccount = base?.user === user;
      const previousAccount = localStorage.getItem(accountKey);
      const acceptCloud = cloud && (choice === 'cloud'
        || (sameAccount && base.hash === localHash && cloud.revision > base.revision)
        || (!previousAccount && raw === null));
      if (acceptCloud) {
        if (editing()) { queue(1500); return; }
        if (choice === 'cloud') localStorage.setItem(backupKey, JSON.stringify(local));
        if (!save(cloud.plan, false)) return;
        remember(user, cloud.revision, cloudHash);
        render();
        show('Synchronisiert.');
        return;
      }

      const canPublish = choice === 'local'
        || (sameAccount && cloud?.revision === base.revision && cloudHash === base.hash);
      if (!canPublish) {
        conflict = {user, revision: cloud?.revision, localHash, cloud};
        show(cloud
          ? 'Gerät und Cloud haben unterschiedliche Stände. Wähle den Stand für beide Geräte. Der andere Stand wird auf diesem Gerät gesichert.'
          : 'Für dieses Konto gibt es keinen Cloud-Stand. Bestätige, wenn du den Stand dieses Geräts hochladen möchtest.');
        return;
      }

      if (choice === 'local' && cloud) localStorage.setItem(backupKey, JSON.stringify(cloud.plan));
      const revision = (cloud?.revision || 0) + 1;
      const table = client.from('lifeplan_state');
      const write = cloud
        ? await table.update({revision, plan: local}).eq('user_id', user).eq('revision', cloud.revision).select('revision').maybeSingle()
        : await table.insert({user_id: user, revision, plan: local}).select('revision').single();
      if (write.error && write.error.code !== '23505') throw write.error;
      if (!write.data) { show('Der Cloud-Stand hat sich geändert. Erneuter Abgleich läuft.'); queue(200); return; }
      remember(user, revision, localHash);
      if (localStorage.getItem(storageKey) !== raw) {
        show('Weitere Änderungen warten auf den Abgleich.');
        queue();
      } else show('Synchronisiert.');
    } catch {
      show('Abgleich gerade nicht möglich. Dein Gerätestand bleibt gespeichert.');
    } finally {
      finish();
    }
  }

  function downloadConflictBackup() {
    const data = localStorage.getItem(backupKey);
    if (!data) return;
    const url = URL.createObjectURL(new Blob([data], {type: 'application/json'}));
    const link = document.createElement('a');
    link.href = url;
    link.download = 'My-Coach-Synchronisierung-Backup.json';
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  if (configured) {
    app.addEventListener('submit', async event => {
      const form = event.target.closest('[data-sync-login]');
      if (!form) return;
      event.preventDefault();
      if (busy) return;
      const values = new FormData(form);
      form.elements.password.value = '';
      busy = true;
      show('Anmeldung läuft.');
      try {
        await connect();
        const result = await client.auth.signInWithPassword({
          email: values.get('email').trim(), password: values.get('password')
        });
        if (result.error) throw result.error;
        session = result.data.session;
        queue(0);
      } catch {
        show('Anmeldung fehlgeschlagen. Prüfe E-Mail, Passwort und Verbindung.');
      } finally {
        finish();
      }
    });
    app.addEventListener('click', async event => {
      const button = event.target.closest('[data-sync]');
      if (!button || busy) return;
      const action = button.dataset.sync;
      if (action === 'backup') downloadConflictBackup();
      if (action === 'now') await reconcile();
      if (action === 'cloud' || action === 'local') await reconcile(action);
      if (action !== 'logout') return;
      busy = true;
      show();
      try {
        const result = await client.auth.signOut({scope: 'local'});
        if (result.error) throw result.error;
        session = null;
        conflict = null;
        watchChanges();
        show('Abgemeldet. Dein Gerätestand bleibt verfügbar.');
      } catch {
        show('Abmeldung gerade nicht möglich.');
      } finally {
        finish();
      }
    });
    window.addEventListener('online', () => queue(0));
    window.addEventListener('offline', () => show('Offline. Änderungen bleiben auf diesem Gerät gespeichert.'));
    document.addEventListener('visibilitychange', () => { if (!document.hidden) queue(0); });
    window.addEventListener('pageshow', () => queue(0));
    window.addEventListener('storage', event => {
      if (event.key !== storageKey || event.newValue === null) return;
      try {
        state = validate(JSON.parse(event.newValue));
        if (!editing()) render();
        queue();
      } catch {
        show('Der geänderte Gerätestand konnte nicht geladen werden.');
      }
    });
    setInterval(() => {
      const interval = realtimeConnected ? 60000 : 15000;
      if ((session || !client) && Date.now() - lastCheck >= interval) void reconcile();
    }, 15000);
    queue(0);
  }
  return {panel, show, queue};
}
