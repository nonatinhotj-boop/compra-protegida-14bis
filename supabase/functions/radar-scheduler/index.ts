import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";
const cors={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization, apikey, content-type","Access-Control-Allow-Methods":"POST, OPTIONS"};
function xmlText(v:string){return v.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,"$1").replace(/<[^>]*>/g," ").replace(/&amp;/g,"&").replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&#(\d+);/g,(_,n)=>String.fromCodePoint(Number(n))).replace(/\s+/g," ").trim()}
function tag(s:string,n:string){const m=s.match(new RegExp("<"+n+"(?:\\s[^>]*)?>([\\s\\S]*?)</"+n+">","i"));return m?xmlText(m[1]):""}
async function hash(s:string){const d=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s));return [...new Uint8Array(d)].map(x=>x.toString(16).padStart(2,"0")).join("")}
function severity(s:string){return /risco|incêndio|incendio|explos|choque|intoxica|ferimento|morte|recolhimento imediato/i.test(s)?"high":/recall|recolhimento|defeito|anvisa|inmetro/i.test(s)?"attention":"info"}
Deno.serve(async(req:Request)=>{
 if(req.method==="OPTIONS")return new Response("ok",{headers:cors});
 if(req.method!=="POST")return new Response("Use POST",{status:405,headers:cors});
 try{
  const url=Deno.env.get("SUPABASE_URL")!,service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
  const authHeader=req.headers.get("Authorization")||""; const token=authHeader.startsWith("Bearer ")?authHeader.slice(7):authHeader;
  if(!token)return new Response(JSON.stringify({error:"Não autorizado"}),{status:401,headers:{...cors,"Content-Type":"application/json"}});
  const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
  const {data:valid,error:ve}=await admin.rpc("validate_radar_cron_token",{p_token:token});
  if(ve||valid!==true)return new Response(JSON.stringify({error:"Não autorizado"}),{status:401,headers:{...cors,"Content-Type":"application/json"}});
  const [w,p]=await Promise.all([admin.from("watch_terms").select("user_id"),admin.from("purchases").select("user_id")]);
  if(w.error)throw w.error;if(p.error)throw p.error;
  const ids=[...new Set([...(w.data||[]).map(x=>x.user_id),...(p.data||[]).map(x=>x.user_id)])].sort().slice(0,40);
  const results=[];
  for(const uid of ids){
   const {data:prefs,error:pe}=await admin.from("radar_preferences").select("enabled,interval_hours,next_scan_at").eq("user_id",uid).maybeSingle();
   if(pe)throw pe;if(prefs?.enabled===false)continue;if(prefs?.next_scan_at&&new Date(prefs.next_scan_at).getTime()>Date.now())continue;
   const [wt,pu]=await Promise.all([admin.from("watch_terms").select("term").eq("user_id",uid).limit(30),admin.from("purchases").select("product").eq("user_id",uid).limit(50)]);
   if(wt.error)throw wt.error;if(pu.error)throw pu.error;
   const terms=new Map<string,string>();for(const x of wt.data||[])if(x.term?.trim())terms.set(x.term.trim().toLocaleLowerCase("pt-BR"),x.term.trim());for(const x of pu.data||[])if(x.product?.trim())terms.set(x.product.trim().toLocaleLowerCase("pt-BR"),x.product.trim());
   const selected=[...terms.values()].slice(0,12);if(!selected.length)continue;
   const {data:run,error:re}=await admin.from("radar_scan_runs").insert({user_id:uid,status:"running"}).select("id").single();if(re)throw re;
   let found=0,checked=0,failures=0;const errors:string[]=[];
   for(const term of selected){checked++;try{
    const q=encodeURIComponent('"'+term+'" (recall OR recolhimento OR defeito OR risco OR segurança) (site:gov.br OR site:gov.br/anvisa OR site:gov.br/inmetro)');
    const resp=await fetch("https://news.google.com/rss/search?q="+q+"&hl=pt-BR&gl=BR&ceid=BR:pt-419",{headers:{"User-Agent":"CompraProtegida14bis/1.0"}});
    if(!resp.ok)throw new Error("HTTP "+resp.status);const body=await resp.text();
    for(const m of [...body.matchAll(/<item>([\s\S]*?)<\/item>/gi)].slice(0,8)){
     const b=m[1],title=tag(b,"title"),link=tag(b,"link"),desc=tag(b,"description"),date=tag(b,"pubDate"),source=tag(b,"source")||"Google Notícias · fonte pública";
     if(!title||!link||!/(recall|recolh|defeit|risco|seguran|anvisa|inmetro)/i.test((title+" "+desc).toLocaleLowerCase("pt-BR")))continue;
     const fp=await hash(uid+"|"+link);const {error}=await admin.from("radar_alerts").upsert({user_id:uid,fingerprint:fp,title,summary:desc.slice(0,1400),source_name:source,source_url:link,matched_term:term,severity:severity(title+" "+desc),published_at:date&&!Number.isNaN(Date.parse(date))?new Date(date).toISOString():null,raw_data:{aggregator:"Google News RSS",query:term,scheduled:true}},{onConflict:"user_id,fingerprint",ignoreDuplicates:true});
     if(error)throw error;found++;
    }
   }catch(e){failures++;errors.push(term+": "+(e instanceof Error?e.message:"falha"));}}
   const done=new Date().toISOString(),status=failures===0?"completed":checked>failures?"partial":"failed";
   await admin.from("radar_scan_runs").update({finished_at:done,status,terms_checked:checked,alerts_found:found,error_message:errors.join(" | ").slice(0,1800),source_summary:{source:"Google Notícias RSS",scheduled:true,errors:failures}}).eq("id",run.id);
   await admin.from("radar_preferences").upsert({user_id:uid,enabled:prefs?.enabled??true,interval_hours:prefs?.interval_hours??12,last_scan_at:done,next_scan_at:new Date(Date.now()+(prefs?.interval_hours??12)*3600000).toISOString()},{onConflict:"user_id"});
   results.push({termsChecked:checked,alertsFound:found,failures,status});
  }
  return new Response(JSON.stringify({ok:true,accountsProcessed:results.length,results}),{headers:{...cors,"Content-Type":"application/json"}});
 }catch(e){return new Response(JSON.stringify({error:e instanceof Error?e.message:"Falha no Radar agendado"}),{status:500,headers:{...cors,"Content-Type":"application/json"}})}
});