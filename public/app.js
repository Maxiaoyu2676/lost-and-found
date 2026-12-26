const SUPABASE_URL = 'https://servbyfmluiwfxflfuvo.supabase.co';
const SUPABASE_ANON_KEY = 'sb_publishable_4aYJiFrNGP7zoALuU2nkZw_6yXcoxuE';
const listEl = document.querySelector('#item-list');
const formDialog = document.querySelector('#form-dialog');
const detailDialog = document.querySelector('#detail-dialog');
const form = document.querySelector('#item-form');
let currentFilter = '全部';
let items = [];

async function fetchSupabase(query, options = {}) {
  const headers = {
    apikey: SUPABASE_ANON_KEY,
    Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
    ...(options.headers || {})
  };
  const res = await fetch(`${SUPABASE_URL}/rest/v1/lost_items?${query}`, { ...options, headers });
  if (!res.ok) throw new Error('数据库请求失败');
  return res.json();
}

async function loadItems() {
  items = await fetchSupabase('select=*&order=created_at.desc');
  render();
}

function render() {
  const filtered = currentFilter === '全部' ? items : items.filter(item => item.info_type === currentFilter);
  if (!filtered.length) {
    listEl.innerHTML = '<div class="empty">暂时没有相关信息，点击右上角发布第一条。</div>';
    return;
  }
  listEl.innerHTML = filtered.map(item => `
    <article class="item-card" data-id="${item.id}">
      <div class="meta">
        <span class="badge">${item.info_type}</span>
        <span class="badge">${item.item_type}</span>
        <span>${item.status}</span>
      </div>
      <h3>${escapeHtml(item.item_name)}</h3>
      <div class="meta"><span>地点：${escapeHtml(item.location)}</span></div>
      <p>${escapeHtml(item.description.slice(0, 50))}${item.description.length > 50 ? '…' : ''}</p>
      <button class="primary detail-btn">查看详情</button>
    </article>
  `).join('');
}

function escapeHtml(text) {
  return String(text ?? '').replace(/[&<>"']/g, s => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[s]));
}

document.querySelector('#open-form').addEventListener('click', () => formDialog.showModal());
document.querySelector('#close-form').addEventListener('click', () => formDialog.close());

document.querySelectorAll('.filter').forEach(btn => {
  btn.addEventListener('click', () => {
    currentFilter = btn.dataset.type;
    document.querySelectorAll('.filter').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    render();
  });
});

form.addEventListener('submit', async event => {
  event.preventDefault();
  try {
    const body = Object.fromEntries(new FormData(form));
    const data = await fetchSupabase('', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Prefer: 'return=representation' },
      body: JSON.stringify(body)
    });
    form.reset();
    formDialog.close();
    loadItems();
  } catch (err) {
    alert(err.message || '提交失败');
  }
});

listEl.addEventListener('click', async event => {
  const card = event.target.closest('.item-card');
  if (!card || !event.target.classList.contains('detail-btn')) return;
  const item = await fetchSupabase(`select=*&id=eq.${card.dataset.id}&limit=1`).then(rows => rows[0]);
  if (!item) {
    alert('未找到该信息');
    return;
  }
  document.querySelector('#detail-content').innerHTML = `
    <h2>${escapeHtml(item.item_name)}</h2>
    <div class="detail-row"><strong>信息类型</strong>${escapeHtml(item.info_type)}</div>
    <div class="detail-row"><strong>物品类型</strong>${escapeHtml(item.item_type)}</div>
    <div class="detail-row"><strong>地点</strong>${escapeHtml(item.location)}</div>
    <div class="detail-row"><strong>物品描述</strong>${escapeHtml(item.description)}</div>
    <div class="detail-row"><strong>联系方式</strong>${escapeHtml(item.contact)}</div>
    <div class="detail-row"><strong>当前状态</strong>${escapeHtml(item.status)}</div>
    <div class="dialog-actions"><button onclick="detailDialog.close()">关闭</button></div>
  `;
  detailDialog.showModal();
});

loadItems();
