// ============================================================================
// Supabase Edge Function: 免费云端 CORS 转发代理（未来部署到 GitHub Pages 时可选启用）
// 部署命令：supabase functions deploy ai-proxy --no-verify-jwt
// ============================================================================
Deno.serve(async (req) => {
  const corsHeaders = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, POST, PUT, DELETE, OPTIONS',
    'Access-Control-Allow-Headers': '*',
  };

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  const target = req.headers.get('x-proxy-target');
  if (!target || !/^https?:\/\//i.test(target)) {
    return new Response(JSON.stringify({ error: 'Invalid x-proxy-target' }), {
      status: 400,
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
    });
  }

  const headers = new Headers();
  const auth = req.headers.get('authorization');
  if (auth) headers.set('authorization', auth);
  const ct = req.headers.get('content-type');
  if (ct) headers.set('content-type', ct);

  const upstream = await fetch(target, {
    method: req.method,
    headers,
    body: req.method === 'GET' || req.method === 'HEAD' ? undefined : await req.arrayBuffer(),
  });

  const outHeaders = new Headers(corsHeaders);
  const upCt = upstream.headers.get('content-type');
  if (upCt) outHeaders.set('content-type', upCt);

  return new Response(await upstream.arrayBuffer(), {
    status: upstream.status,
    headers: outHeaders,
  });
});
