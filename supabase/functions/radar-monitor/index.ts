import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function xmlText(value: string) {
  return value.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&").replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/\s+/g, " ").trim();
}
function tag(item: string, name: string) {
  const match = item.match(new RegExp("<" + name + "(?:\\s[^>]*)?>([\\s\\S]*?)</" + name + ">","i"));
  return match ? xmlText(match[1]) : "";
}
async function fingerprint(input: string) {
  const bytes = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest("SHA-256", bytes);
  return [...new Uint8Array(digest)].map(x => x.toString(16).padStart(2,"0")).join("");
}
function severity(text: string) {
  return /risco|incêndio|incendio|explos|choque|intoxica|ferimento|morte|recolhimento imediato/i.test(text)
    ? "high" : /recall|recolhimento|defeito|anvisa|inmetro/i.test(text) ? "attention" : "info";
}
Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return new Response(JSON.stringify({error:"Use POST"}), {status:405,headers:{...cors,"Content-Type":"application/json"}});
  try {
    const url = Deno.env.get("SUPABASE_URL")!;
    const anon = Deno.env.get("SUPABASE_ANON_KEY")!;
    const service = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    const authHeader = req.headers.get("Authorization") || "";
    const token = authHeader.replace(/^Bearer\s+/i,"");
    if (!token) return new Response(JSON.stringify({error:"Sessão necessária"}), {status:401,headers:{...cors,"Content-Type":"application/json"}});
    const authClient = createClient(url, anon, {global:{headers:{Authorization:"Bearer "+token}}});
    const {data:authData,error:authError}=await authClient.auth.getUser();
    if(authError || !authData.user) return new Response(JSON.stringify({error:"Sessão inválida"}), {status:401,headers:{...cors,"Content-Type":"application/json"}});
    const userId=authData.user.id;
    const admin=createClient(url,service,{auth:{persistSession:false,autoRefreshToken:false}});
    const startedAt=new Date().toISOString();
    const {data:run,error:runError}=await admin.from("radar_scan_runs").insert({user_id:userId,status:"running"}).select("id").single();
    if(runError) throw runError;
    const [watchResult,purchaseResult]=await Promise.all([
      admin.from("watch_terms").select("term").eq("user_id",userId).limit(30),
      admin.from("purchases").select("product,raw_data").eq("user_id",userId).limit(50)
    ]);
    if(watchResult.error) throw watchResult.error;
    if(purchaseResult.error) throw purchaseResult.error;
    const terms=new Map<string,string>();
    for(const row of watchResult.data||[]) if(row.term?.trim()) terms.set(row.term.trim().toLocaleLowerCase("pt-BR"),row.term.trim());
    for(const row of purchaseResult.data||[]) if(row.product?.trim()) terms.set(row.product.trim().toLocaleLowerCase("pt-BR"),row.product.trim());
    const selected=[...terms.values()].slice(0,12);
    let found=0, checked=0, failures=0;
    const errors:string[]=[];
    for(const term of selected) {
      checked++;
      try {
        const query=encodeURIComponent('"'+term+'" (recall OR recolhimento OR defeito OR risco OR segurança) (site:gov.br OR site:gov.br/anvisa OR site:gov.br/inmetro)');
        const feedUrl="https://news.google.com/rss/search?q="+query+"&hl=pt-BR&gl=BR&ceid=BR:pt-419";
        const response=await fetch(feedUrl,{headers:{"User-Agent":"CompraProtegida14bis/1.0 (public recall monitoring)"}});
        if(!response.ok) throw new Error("Fonte agregadora respondeu HTTP "+response.status);
        const body=await response.text();
        const items=[...body.matchAll(/<item>([\s\S]*?)<\/item>/gi)].slice(0,8);
        for(const match of items) {
          const block=match[1];
          const title=tag(block,"title");
          const link=tag(block,"link");
          const description=tag(block,"description");
          const pubDate=tag(block,"pubDate");
          const source=tag(block,"source")||"Google Notícias · resultado de fonte pública";
          if(!title || !link) continue;
          const normalized=(title+" "+description).toLocaleLowerCase("pt-BR");
          if(!/(recall|recolh|defeit|risco|seguran|anvisa|inmetro)/i.test(normalized)) continue;
          const id=await fingerprint(userId+"|"+link);
          const {error}=await admin.from("radar_alerts").upsert({
            user_id:userId,fingerprint:id,title,summary:description.slice(0,1400),
            source_name:source,source_url:link,matched_term:term,
            severity:severity(title+" "+description),
            published_at:pubDate && !Number.isNaN(Date.parse(pubDate)) ? new Date(pubDate).toISOString():null,
            raw_data:{aggregator:"Google News RSS",query:term}
          },{onConflict:"user_id,fingerprint",ignoreDuplicates:true});
          if(error) throw error;
          found++;
        }
      } catch(error) {
        failures++;
        errors.push(term+": "+(error instanceof Error?error.message:"falha na consulta"));
      }
    }
    const status=failures===0?"completed":checked>failures?"partial":"failed";
    await admin.from("radar_scan_runs").update({
      finished_at:new Date().toISOString(),status,terms_checked:checked,alerts_found:found,
      error_message:errors.join(" | ").slice(0,1800),
      source_summary:{source:"Google Notícias RSS com filtros para domínios públicos",errors:failures}
    }).eq("id",run.id);
    await admin.from("radar_preferences").upsert({
      user_id:userId,last_scan_at:new Date().toISOString(),next_scan_at:new Date(Date.now()+12*60*60*1000).toISOString()
    },{onConflict:"user_id"});
    return new Response(JSON.stringify({ok:true,termsChecked:checked,alertsFound:found,failures,status,source:"Google Notícias RSS — resultados precisam de confirmação na fonte original"}),{headers:{...cors,"Content-Type":"application/json"}});
  } catch(error) {
    return new Response(JSON.stringify({error:error instanceof Error?error.message:"Falha inesperada no Radar"}),{status:500,headers:{...cors,"Content-Type":"application/json"}});
  }
});