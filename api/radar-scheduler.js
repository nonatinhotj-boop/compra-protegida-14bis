const { db, ensureSchema, sendJson } = require("../lib/server");
module.exports = async function handler(req,res){
 try{
  if(req.method!=="GET"&&req.method!=="POST")return sendJson(res,405,{error:"Método não permitido."});
  if(!process.env.CRON_SECRET||req.headers.authorization!=="Bearer "+process.env.CRON_SECRET)return sendJson(res,401,{error:"Não autorizado."});
  await ensureSchema();
  const accounts=await db().query("SELECT DISTINCT owner_id FROM app_records WHERE table_name IN ('watch_terms','purchases') LIMIT 40");
  const origin=process.env.VERCEL_URL?"https://"+process.env.VERCEL_URL:"";
  if(!origin)return sendJson(res,500,{error:"URL da implantação não identificada."});
  const results=[];
  for(const row of accounts.rows){
   const prefResult=await db().query("SELECT data FROM app_records WHERE owner_id=$1 AND table_name='radar_preferences' LIMIT 1",[row.owner_id]);
   const pref=prefResult.rows[0]?.data||{};
   if(pref.enabled===false)continue;
   if(pref.next_scan_at&&new Date(pref.next_scan_at).getTime()>Date.now())continue;
   const response=await fetch(origin+"/api/radar-monitor",{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+process.env.CRON_SECRET},body:JSON.stringify({userId:row.owner_id})});
   const payload=await response.json().catch(()=>({error:"Resposta inválida"}));
   results.push({account:row.owner_id,ok:response.ok,...payload});
  }
  return sendJson(res,200,{ok:true,accountsChecked:accounts.rows.length,accountsProcessed:results.length,results});
 }catch(error){console.error("14BIS radar scheduler:",error);return sendJson(res,500,{error:error.message||"Falha no agendamento do Radar."});}
};
