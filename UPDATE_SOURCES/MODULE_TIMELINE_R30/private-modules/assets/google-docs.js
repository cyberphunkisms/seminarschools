const configPath = '/modules/assets/google-docs-config.json';
const accessScope = 'https://www.googleapis.com/auth/drive.file';
const identityScript = 'https://accounts.google.com/gsi/client';
const uploadUrl = 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id';
const googleDocsMime = 'application/vnd.google-apps.document';
const clientIdPattern = /^[0-9]+-[a-zA-Z0-9_-]+\.apps\.googleusercontent\.com$/;

let identityLibrary;

function loadIdentityLibrary() {
  if (globalThis.google?.accounts?.oauth2) return Promise.resolve(globalThis.google.accounts.oauth2);
  if (identityLibrary) return identityLibrary;
  identityLibrary = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = identityScript;
    script.async = true;
    script.addEventListener('load', () => {
      const oauth = globalThis.google?.accounts?.oauth2;
      if (oauth) resolve(oauth);
      else {
        script.remove();
        reject(new Error('Google sign-in is unavailable.'));
      }
    }, { once: true });
    script.addEventListener('error', () => {
      script.remove();
      reject(new Error('Google sign-in is unavailable.'));
    }, { once: true });
    document.head.append(script);
  });
  identityLibrary.catch(() => { identityLibrary = undefined; });
  return identityLibrary;
}

// Called synchronously from the consent button's user gesture.
export function requestFileAccess(oauth, clientId) {
  return new Promise((resolve, reject) => {
    const tokenClient = oauth.initTokenClient({
      client_id: clientId,
      scope: accessScope,
      include_granted_scopes: false,
      callback: (response) => {
        if (response.error || !response.access_token || !oauth.hasGrantedAllScopes(response, accessScope)) {
          reject(new Error('Google Drive permission was not granted. Your notes are still here.'));
          return;
        }
        resolve(response.access_token);
      },
      error_callback: () => reject(new Error('Google sign-in stopped. Your notes are still here.')),
    });
    tokenClient.requestAccessToken({ prompt: 'select_account consent' });
  });
}

export async function createGoogleDoc({ title, html }, token, request = fetch) {
  // One request creates a native Doc containing the notes. No blank document is needed first.
  const boundary = `seminar_schools_${crypto.randomUUID().replaceAll('-', '')}`;
  const body = [
    `--${boundary}`, 'Content-Type: application/json; charset=UTF-8', '',
    JSON.stringify({ name: `${title} - notes`, mimeType: googleDocsMime }),
    `--${boundary}`, 'Content-Type: text/html; charset=UTF-8', '', html,
    `--${boundary}--`, '',
  ].join('\r\n');
  const response = await request(uploadUrl, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': `multipart/related; boundary=${boundary}` },
    body,
    credentials: 'omit',
    redirect: 'error',
  });
  if (!response.ok) throw new Error('Google Docs could not confirm the save. Check your Drive or copy your notes here.');
  const { id } = await response.json();
  if (typeof id !== 'string' || !/^[A-Za-z0-9_-]+$/.test(id)) {
    throw new Error('Google Docs did not return a usable link. Check your Drive before trying again.');
  }
  return `https://docs.google.com/document/d/${id}/edit`;
}

export async function addGoogleDocsExport({ copyButton, fields, status, makeNotes, makeArticle }) {
  if (!copyButton || typeof HTMLDialogElement !== 'function' || !window.isSecureContext) return;
  let settings;
  try {
    const response = await fetch(configPath, { credentials: 'same-origin', cache: 'no-store' });
    if (!response.ok || !response.headers.get('content-type')?.includes('application/json')) return;
    settings = await response.json();
  } catch {
    return;
  }
  if (!clientIdPattern.test(settings?.clientId ?? '') || settings.origin !== location.origin) return;

  const newButton = (label) => Object.assign(document.createElement('button'), {
    type: 'button', className: 'button', textContent: label,
  });
  const save = newButton('Save notes to Google Docs');
  const proceed = newButton('Continue with Google');
  const cancel = newButton('Cancel');
  const dialog = document.createElement('dialog');
  const title = Object.assign(document.createElement('h2'), {
    id: 'google-docs-export-title', textContent: 'Save notes to Google Docs',
  });
  const notice = Object.assign(document.createElement('p'), {
    textContent: 'Continue to choose a Google account. If you grant permission, this lesson’s notes and links will be saved in a new document in that account.',
  });
  const dialogStatus = document.createElement('p');
  dialogStatus.setAttribute('role', 'status');
  const actions = document.createElement('div');
  actions.className = 'section-actions';
  actions.append(proceed, cancel);
  dialog.setAttribute('aria-labelledby', title.id);
  dialog.append(title, notice, actions, dialogStatus);
  document.body.append(dialog);
  copyButton.insertAdjacentElement('afterend', save);

  const openDoc = Object.assign(document.createElement('a'), {
    textContent: 'Open the Google Doc', target: '_blank', rel: 'noopener noreferrer', hidden: true,
  });
  status.insertAdjacentElement('afterend', openDoc);

  let oauth;
  let busy = false;
  let writing = false;
  let attempt = 0;
  const hasNotes = (notes) => notes.sections.some((section) => section.items.some(({ answer }) => answer?.trim()));
  const updateSave = () => { save.disabled = busy || !hasNotes(makeNotes()); };
  for (const field of fields) field.addEventListener('input', updateSave);
  // Match the existing export control when Ran restores earlier notes asynchronously.
  const copyState = new MutationObserver(updateSave);
  copyState.observe(copyButton, { attributeFilter: ['disabled'] });
  updateSave();

  cancel.addEventListener('click', () => dialog.close());
  dialog.addEventListener('cancel', (event) => { if (writing) event.preventDefault(); });
  dialog.addEventListener('close', () => {
    if (writing) return;
    attempt++;
    busy = false;
    updateSave();
  });
  save.addEventListener('click', () => {
    if (busy || dialog.open) return;
    oauth ??= globalThis.google?.accounts?.oauth2;
    proceed.disabled = false;
    proceed.textContent = oauth ? 'Choose a Google account' : 'Continue with Google';
    dialogStatus.textContent = '';
    dialog.showModal();
  });
  proceed.addEventListener('click', async () => {
    const notes = makeNotes();
    if (busy || !dialog.open || !hasNotes(notes)) return;
    if (!oauth) {
      proceed.disabled = true;
      dialogStatus.textContent = 'Preparing Google sign-in…';
      try {
        oauth = await loadIdentityLibrary();
        if (dialog.open) {
          proceed.textContent = 'Choose a Google account';
          dialogStatus.textContent = 'Google sign-in is ready.';
        }
      } catch {
        if (dialog.open) dialogStatus.textContent = 'Google sign-in could not load. You can copy or download your notes.';
      } finally {
        proceed.disabled = false;
      }
      return;
    }
    const currentAttempt = ++attempt;
    busy = true;
    proceed.disabled = true;
    updateSave();
    dialogStatus.textContent = 'Waiting for Google permission…';
    try {
      const token = await requestFileAccess(oauth, settings.clientId);
      if (!dialog.open || currentAttempt !== attempt) return;
      writing = true;
      cancel.disabled = true;
      dialogStatus.textContent = 'Creating your Google Doc…';
      const article = makeArticle(notes);
      const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"></head><body>${article.outerHTML}</body></html>`;
      openDoc.href = await createGoogleDoc({ title: notes.title, html }, token);
      openDoc.hidden = false;
      status.textContent = 'Your Google Doc is ready.';
      dialog.close();
      openDoc.focus({ preventScroll: true });
    } catch (error) {
      if (dialog.open && currentAttempt === attempt) dialogStatus.textContent = error instanceof Error && /^Google (Drive permission|sign-in|Docs )/.test(error.message)
        ? error.message
        : 'The save result is uncertain. Check your Drive before trying again, or use the copy option.';
    } finally {
      if (currentAttempt === attempt) {
        busy = false;
        writing = false;
        proceed.disabled = false;
        cancel.disabled = false;
        updateSave();
      }
    }
  });
}
