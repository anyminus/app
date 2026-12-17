// Access by random capability. Only its digest reaches Postgres.
const origins = new Set(['https://anyminus.github.io','https://anyminus-podhvati.outerstarfish16.chatgpt.site']);
async function hex(value:string) {
  const d=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(value));
  return Array.from(new Uint8Array(d), x=>x.toString(16).padStart(2,'0')).join('');
}
Deno.serve(async req=>{
  const origin=req.headers.get('origin')||'';
  if(!origins.has(origin))return new Response(null,{status:403});
  const headers={'Access-Control-Allow-Origin':origin,'Vary':'Origin',
    'Access-Control-Allow-Methods':'POST, OPTIONS','Access-Control-Allow-Headers':'content-type',
    'Cache-Control':'no-store','Content-Type':'application/json','X-Content-Type-Options':'nosniff'};
  const reply=(status:number,value:unknown=null)=>new Response(JSON.stringify(value),{status,headers});
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers});
  if(req.method!=='POST')return reply(405);
  const size=Number(req.headers.get('content-length'));
  if(!size||size>177000)return reply(413);
  let body;
  try {body=await req.json()}catch{return reply(400)}
  if(typeof body?.token!=='string'||!/^[a-f0-9]{48}$/.test(body.token))return reply(400);
  const data=body.data??null;
  if(data!==null&&(typeof data!=='string'||data.length<100||data.length>176000||!/^[a-zA-Z0-9+/]+={0,2}$/.test(data)))return reply(400);
  const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')||'';
  if(!key)return reply(503);
  const ip=req.headers.get('cf-connecting-ip')||req.headers.get('x-forwarded-for')?.split(',')[0]||'unknown';
  const r=await fetch(Deno.env.get('SUPABASE_URL')+'/rest/v1/rpc/podhvati_relay_v1',{
    method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},
    body:JSON.stringify({k:await hex(body.token),b:await hex(key+':podhvati:'+ip),data})
  });
  if(!r.ok)return reply(503);
  const value=await r.json();
  if(!value)return reply(404);
  if(value==='full')return reply(429);
  return reply(200,{value});
});
