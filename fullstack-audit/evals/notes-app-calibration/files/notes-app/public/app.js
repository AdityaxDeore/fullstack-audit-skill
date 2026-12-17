let token = null;

async function api(path, options = {}) {
  const res = await fetch(path, {
    ...options,
    headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
  if (res.status === 204) return null;
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

function renderNotes(notes) {
  const list = document.getElementById('notes');
  list.innerHTML = '';
  if (!notes.length) {
    list.innerHTML = '<li class="empty">No notes yet. Write your first one above.</li>';
    return;
  }
  for (const n of notes) {
    const li = document.createElement('li');
    const h = document.createElement('h2');
    h.textContent = n.title;
    const p = document.createElement('p');
    p.textContent = n.body;
    const del = document.createElement('button');
    del.textContent = `Delete "${n.title}"`;
    del.addEventListener('click', async () => {
      try {
        await api(`/api/notes/${n.id}`, { method: 'DELETE' });
        loadNotes();
      } catch (e) {
        alert(e.message);
      }
    });
    li.append(h, p, del);
    list.append(li);
  }
}

async function loadNotes() {
  try {
    renderNotes(await api('/api/notes'));
  } catch (e) {
    document.getElementById('notes').innerHTML = '<li class="error">Could not load notes. Please refresh.</li>';
  }
}

function confetti() {
  const c = document.getElementById('confetti').getContext('2d');
  c.clearRect(0, 0, 300, 80);
  for (let i = 0; i < 40; i++) {
    c.fillStyle = `hsl(${Math.floor(Math.random() * 360)}, 80%, 60%)`;
    c.fillRect(Math.random() * 300, Math.random() * 80, 4, 4);
  }
}

document.getElementById('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const data = await api('/api/login', {
      method: 'POST',
      body: JSON.stringify({ email: document.getElementById('email').value, password: document.getElementById('password').value }),
    });
    token = data.token;
    document.getElementById('login-form').hidden = true;
    document.getElementById('note-form').hidden = false;
    loadNotes();
  } catch (err) {
    document.getElementById('login-error').textContent = err.message;
  }
});

document.getElementById('note-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const button = document.getElementById('save-button');
  button.disabled = true;
  try {
    await api('/api/notes', {
      method: 'POST',
      body: JSON.stringify({ title: document.getElementById('title').value, body: document.getElementById('body').value }),
    });
    e.target.reset();
    confetti();
    loadNotes();
  } catch (err) {
    alert(err.message);
  } finally {
    button.disabled = false;
  }
});
