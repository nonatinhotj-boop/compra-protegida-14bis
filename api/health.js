const { db, ensureSchema, sendJson } = require("../lib/server");
module.exports = async function handler(req,res){
 if(req.method!=="GET")return sendJson(res,405,{ok:false,error:"Método não permitido."});
 try{await ensureSchema();const result=await db().query("SELECT current_database() AS database, now() AS checked_at");return sendJson(res,200,{ok:true,database:"Neon PostgreSQL",checkedAt:result.rows[0].checked_at});}
 catch(error){console.error("14BIS health:",error);return sendJson(res,503,{ok:false,error:"Banco Neon indisponível ou DATABASE_URL não configurada."});}
};
