const express = require('express');
const path = require('path');
const fs = require('fs');
const { createClient } = require('@supabase/supabase-js');

const envPath = path.join(__dirname, '..', '.env');
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, 'utf8').split('\n')) {
    const match = line.match(/^([^=#]+)=(.*)$/);
    if (match) process.env[match[1].trim()] = match[2].trim();
  }
}

const app = express();
const port = process.env.PORT || 3000;

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;
const supabase = supabaseUrl && supabaseAnonKey
  ? createClient(supabaseUrl, supabaseAnonKey)
  : null;

app.use(express.json());
app.use(express.static(path.join(__dirname, '..', 'public')));

const fallbackItems = [];

async function listItems() {
  if (!supabase) return fallbackItems;
  const { data, error } = await supabase
    .from('lost_items')
    .select('*')
    .order('created_at', { ascending: false });
  if (error) throw error;
  return data;
}

async function getItem(id) {
  if (!supabase) return fallbackItems.find(item => String(item.id) === String(id));
  const { data, error } = await supabase
    .from('lost_items')
    .select('*')
    .eq('id', id)
    .maybeSingle();
  if (error) throw error;
  return data;
}

async function createItem(body) {
  const payload = {
    item_name: body.item_name,
    info_type: body.info_type,
    item_type: body.item_type,
    location: body.location,
    description: body.description,
    contact: body.contact,
    status: body.status || '处理中'
  };
  if (!supabase) {
    const item = { id: Date.now(), created_at: new Date().toISOString(), ...payload };
    fallbackItems.unshift(item);
    return item;
  }
  const { data, error } = await supabase
    .from('lost_items')
    .insert(payload)
    .select()
    .single();
  if (error) throw error;
  return data;
}

app.get('/api/items', async (req, res) => {
  try {
    const items = await listItems();
    res.json(items);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.get('/api/items/:id', async (req, res) => {
  try {
    const item = await getItem(req.params.id);
  if (!item) return res.status(404).json({ error: '未找到该信息' });
  res.json(item);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.post('/api/items', async (req, res) => {
  try {
    const required = ['item_name', 'info_type', 'item_type', 'location', 'description', 'contact'];
    for (const field of required) {
      if (!req.body[field] || !String(req.body[field]).trim()) {
        return res.status(400).json({ error: '请填写完整必填信息' });
      }
    }
    const item = await createItem(req.body);
    res.status(201).json(item);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

app.listen(port, () => {
  console.log(`校园失物招领平台已运行：http://localhost:${port}`);
});
