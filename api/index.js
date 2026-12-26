export const config = {
  runtime: 'edge'
};

const SUPABASE_URL = process.env.SUPABASE_URL;
const SUPABASE_ANON_KEY = process.env.SUPABASE_ANON_KEY;

async function getSupabase(query) {
  const base = `${SUPABASE_URL}/rest/v1/lost_items?${query}`;
  const res = await fetch(base, {
    headers: {
      apikey: SUPABASE_ANON_KEY,
      Authorization: `Bearer ${SUPABASE_ANON_KEY}`
    }
  });
  const data = await res.json();
  return { res, data };
}

export default async function handler(req) {
  const url = new URL(req.url);
  const pathParts = url.pathname.split('/').filter(Boolean);

  if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    return Response.json({ error: '数据库环境变量未配置' }, { status: 500 });
  }

  try {
    if (req.method === 'GET' && pathParts[1] === 'items' && pathParts.length === 2) {
      const { res, data } = await getSupabase('select=*&order=created_at.desc');
      if (!res.ok) throw new Error(JSON.stringify(data));
      return Response.json(data);
    }

    if (req.method === 'GET' && pathParts[1] === 'items' && pathParts.length === 3) {
      const id = pathParts[2];
      const { res, data } = await getSupabase(`select=*&id=eq.${id}&limit=1`);
      if (!res.ok) throw new Error(JSON.stringify(data));
      const item = data[0];
      if (!item) return Response.json({ error: '未找到该信息' }, { status: 404 });
      return Response.json(item);
    }

    if (req.method === 'POST' && pathParts[1] === 'items' && pathParts.length === 2) {
      const body = await req.json();
      const required = ['item_name', 'info_type', 'item_type', 'location', 'description', 'contact'];
      for (const field of required) {
        if (!body[field] || !String(body[field]).trim()) {
          return Response.json({ error: '请填写完整必填信息' }, { status: 400 });
        }
      }

      const payload = {
        item_name: body.item_name,
        info_type: body.info_type,
        item_type: body.item_type,
        location: body.location,
        description: body.description,
        contact: body.contact,
        status: body.status || '处理中'
      };

      const res = await fetch(`${SUPABASE_URL}/rest/v1/lost_items`, {
        method: 'POST',
        headers: {
          apikey: SUPABASE_ANON_KEY,
          Authorization: `Bearer ${SUPABASE_ANON_KEY}`,
          'Content-Type': 'application/json',
          Prefer: 'return=representation'
        },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) throw new Error(JSON.stringify(data));
      return Response.json(data[0], { status: 201 });
    }

    return Response.json({ error: '接口不存在' }, { status: 404 });
  } catch (err) {
    return Response.json({ error: err.message || '服务器错误' }, { status: 500 });
  }
}
