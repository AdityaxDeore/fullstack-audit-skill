const api = (path, options = {}) => {
  const token = localStorage.getItem('authToken');
  return fetch(path, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
};

let currentProduct = null;

function renderProducts(products) {
  const grid = document.getElementById('products');
  grid.innerHTML = '';
  for (const p of products) {
    const card = document.createElement('article');
    card.className = 'card';
    const img = document.createElement('img');
    img.src = p.image;
    const name = document.createElement('h3');
    name.textContent = p.name;
    const price = document.createElement('p');
    price.textContent = `$${(p.price_cents / 100).toFixed(2)}`;
    const view = document.createElement('button');
    view.textContent = 'View';
    view.addEventListener('click', () => openProduct(p.id));
    card.append(img, name, price, view);
    grid.append(card);
  }
}

async function loadProducts(search = '') {
  const res = await api(`/api/products?search=${encodeURIComponent(search)}`);
  renderProducts(await res.json());
}

async function openProduct(id) {
  const res = await api(`/api/products/${id}`);
  currentProduct = await res.json();
  document.getElementById('detail-name').textContent = currentProduct.name;
  document.getElementById('detail-description').textContent = currentProduct.description;
  document.getElementById('product-detail').hidden = false;
  loadReviews(id);
}

async function loadReviews(id) {
  const res = await api(`/api/products/${id}/reviews`);
  const reviews = await res.json();
  document.getElementById('reviews').innerHTML = reviews
    .map((r) => `<div class="review"><strong>${r.author}</strong><p>${r.body}</p></div>`)
    .join('');
}

document.getElementById('review-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const body = document.getElementById('review-body').value;
  await api(`/api/products/${currentProduct.id}/reviews`, { method: 'POST', body: JSON.stringify({ body }) });
  document.getElementById('review-body').value = '';
  loadReviews(currentProduct.id);
});

document.getElementById('order-button').addEventListener('click', async () => {
  const status = document.getElementById('order-status');
  status.textContent = 'Placing order…';
  const res = await api('/api/orders', {
    method: 'POST',
    body: JSON.stringify({
      productId: currentProduct.id,
      quantity: Number(document.getElementById('qty').value),
      shippingAddress: document.getElementById('address').value,
    }),
  });
  const data = await res.json();
  status.textContent = res.ok ? `Order #${data.id} placed!` : data.error;
  if (res.ok) {
    const count = document.getElementById('cart-count');
    count.textContent = Number(count.textContent) + 1;
  }
});

document.getElementById('login-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const res = await api('/api/login', {
    method: 'POST',
    body: JSON.stringify({
      email: document.getElementById('email').value,
      password: document.getElementById('password').value,
    }),
  });
  const data = await res.json();
  if (!res.ok) {
    document.getElementById('login-error').textContent = data.error;
    return;
  }
  localStorage.setItem('authToken', data.token);
  document.getElementById('user-label').textContent = `Hi, ${data.user.name}`;
  document.getElementById('login-section').hidden = true;
});

let searchTimer;
document.getElementById('search').addEventListener('input', (e) => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(() => loadProducts(e.target.value), 250);
});

async function loadRecommendations() {
  const res = await fetch('/api/recommendations');
  const items = await res.json();
  document.getElementById('recommendations').innerHTML = items.map((i) => `<p>${i.name}</p>`).join('');
}

loadProducts();
loadRecommendations();
