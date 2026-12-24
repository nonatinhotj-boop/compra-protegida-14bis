const crypto = require("node:crypto");
const { db, ensureSchema, getUser, sendJson, readBody, assertSameOrigin } = require("../lib/server");
module.exports = async function handler(req,res){
 try{
  await ensureSchema();
  if(req.method==="POST"&&!assertSameOrigin(req))return sendJson(res,403,{error:"Origem da solicitação não autorizada."});
  const user=await getUser(req);
  if(!user)return sendJson(res,401,{error:"Sua sessão expirou. Entre novamente."});
  const action=String(req.query.action||"");
  if(req.method==="POST"&&action==="upload"){
   const body=await readBody(req);
   const bucket=String(body.bucket||"").slice(0,80),path=String(body.path||"").slice(0,500),type=String(body.contentType||"").toLowerCase().split(";")[0].trim();
   const allowedTypes=new Set(["application/pdf","image/jpeg","image/png","image/webp"]);
   if(!allowedTypes.has(type))return sendJson(res,415,{error:"Tipo de arquivo não permitido. Envie PDF, JPG, PNG ou WEBP."});
   if(!bucket||!path||!path.startsWith(user.id+"/"))return sendJson(res,400,{error:"Caminho de arquivo inválido."});
   const data=Buffer.from(String(body.base64||""),"base64");
   if(!data.length||data.length>3*1024*1024)return sendJson(res,400,{error:"Arquivo vazio ou maior que 3 MB."});
   await db().query("INSERT INTO app_files(owner_id,bucket,path,content_type,file_data) VALUES($1,$2,$3,$4,$5) ON CONFLICT(owner_id,bucket,path) DO UPDATE SET content_type=EXCLUDED.content_type,file_data=EXCLUDED.file_data",[user.id,bucket,path,type,data]);
   return sendJson(res,200,{path});
  }
  if(req.method==="GET"&&action==="download"){
   const bucket=String(req.query.bucket||""),path=String(req.query.path||"");
   if(!path.startsWith(user.id+"/"))return sendJson(res,403,{error:"Acesso negado."});
   const result=await db().query("SELECT content_type,file_data FROM app_files WHERE owner_id=$1 AND bucket=$2 AND path=$3",[user.id,bucket,path]);
   if(!result.rows[0])return sendJson(res,404,{error:"Arquivo não encontrado."});
   res.statusCode=200;res.setHeader("Content-Type",result.rows[0].content_type);res.setHeader("Content-Disposition","inline; filename=\"comprovante\"");res.setHeader("X-Content-Type-Options","nosniff");res.setHeader("Cache-Control","private, no-store");res.end(result.rows[0].file_data);return;
  }
  return sendJson(res,400,{error:"Ação de arquivo desconhecida."});
 }catch(err){console.error("14BIS storage:",err);return sendJson(res,500,{error:err.message||"Falha ao acessar arquivo."});}
};
