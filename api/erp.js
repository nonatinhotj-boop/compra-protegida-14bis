'use strict';
const { db, ensureSchema, getUser, sendJson, readBody, assertSameOrigin } = require("../lib/server");
const RESOURCES = {
 customers:{table:"erp_customers",fields:["branch_id","person_type","legal_name","trade_name","cpf","cnpj","email","phone","postal_code","address","notes","status"],required:["legal_name"]},
 suppliers:{table:"erp_suppliers",fields:["branch_id","legal_name","trade_name","cpf","cnpj","email","phone","address","notes","status"],required:["legal_name"]},
 products:{table:"erp_products",fields:["branch_id","sku","gtin","description","brand","category","product_type","unit","ncm","cest","origin","tax_data","dimensions","cost","sale_price","min_stock","max_stock","status","extra"],required:["description"]},
 stock_locations:{table:"erp_stock_locations",actor:null,updated:false,order:"code",fields:["branch_id","code","name","status"],required:["code","name"]},
 stock_movements:{table:"erp_stock_movements",fields:["branch_id","product_id","location_id","movement_type","quantity","unit_cost","reference_type","reference_id","notes"],required:["product_id","movement_type","quantity"]},
 sales:{table:"erp_sales",fields:["branch_id","customer_id","status","subtotal","discount","total","sold_at"],required:["status"]},
 sale_items:{table:"erp_sale_items",actor:null,updated:false,branch:false,fields:["sale_id","product_id","description","quantity","unit_price","discount","total"],required:["sale_id","product_id","description","quantity","unit_price","total"]},
 cash_sessions:{table:"erp_cash_sessions",actor:"opened_by",updated:false,order:"opened_at DESC",fields:["branch_id","opening_amount","status"],required:["branch_id"]},
 cash_movements:{table:"erp_cash_movements",updated:false,fields:["branch_id","cash_session_id","sale_id","movement_type","payment_method","amount","notes"],required:["branch_id","cash_session_id","movement_type","payment_method","amount"]},
 financial_accounts:{table:"erp_financial_accounts",actor:null,updated:false,order:"name",fields:["branch_id","name","account_type","opening_balance","status"],required:["name","account_type"]},
 financial_entries:{table:"erp_financial_entries",fields:["branch_id","account_id","entry_type","description","amount","status","due_date","settled_at","document_ref","notes"],required:["entry_type","description","amount"]}
};
const PERMS={companies:"companies.manage",branches:"branches.manage",permissions:"members.manage",customers:"customers.manage",suppliers:"suppliers.manage",products:"products.manage",stock_locations:"stock.manage",stock_movements:"stock.manage",sales:"sales.manage",sale_items:"sales.manage",cash_sessions:"cash.manage",cash_movements:"cash.manage",financial_accounts:"finance.manage",financial_entries:"finance.manage"};
const ALL_PERMS=Object.values(PERMS);
const REFERENCES = {
 stock_movements:{product_id:"erp_products"},
 sales:{customer_id:"erp_customers"},
 sale_items:{sale_id:"erp_sales",product_id:"erp_products"},
 cash_movements:{cash_session_id:"erp_cash_sessions",sale_id:"erp_sales"},
 financial_entries:{account_id:"erp_financial_accounts"}
};
async function validateReferences(client, companyId, resource, data) {
 const refs=REFERENCES[resource]||{};
 for(const key of Object.keys(refs)) {
  const id=data[key];
  if(id===undefined||id===null||id==="") continue;
  if(!validId(id)) throw Object.assign(new Error("Identificador inválido para "+key),{status:400});
  const result=await client.query("SELECT 1 FROM "+refs[key]+" WHERE company_id=$1 AND id=$2",[companyId,id]);
  if(!result.rowCount) throw Object.assign(new Error("O vínculo "+key+" não pertence à empresa selecionada."),{status:400});
 }
}
const validId=v=>typeof v==="string"&&/^[0-9a-f-]{36}$/i.test(v);
const jsonFields=new Set(["address","tax_data","dimensions","extra"]);
async function getMembership(c,u,co){const r=await c.query("SELECT m.company_id,m.role_id,m.status,r.code role_code FROM app_company_memberships m LEFT JOIN app_roles r ON r.id=m.role_id WHERE m.user_id=$1 AND m.company_id=$2 AND m.status='active'",[u,co]);return r.rows[0]||null;}
async function can(c,m,p){if(!m)return false;if(m.role_code==="owner"||m.role_code==="admin")return true;const r=await c.query("SELECT 1 FROM app_role_permissions WHERE role_id=$1 AND permission_code=$2",[m.role_id,p]);return r.rowCount>0;}
module.exports=async function(req,res){
 let c;
 try{
  await ensureSchema();
  if(!["GET","POST","PATCH","DELETE"].includes(req.method))return sendJson(res,405,{error:"Método não permitido."});
  if(req.method!=="GET"&&!assertSameOrigin(req))return sendJson(res,403,{error:"Origem não autorizada."});
  const user=await getUser(req);if(!user)return sendJson(res,401,{error:"Entre na sua conta para continuar."});
  const b=req.method==="GET"?(req.query||{}):await readBody(req),action=String(b.action||(req.method==="GET"?"list":""));
  c=await db().connect();
  if(action==="companies"){
   if(req.method==="GET"){const r=await c.query("SELECT c.id,c.legal_name,c.trade_name,c.document,c.status,r.code role_code FROM app_companies c JOIN app_company_memberships m ON m.company_id=c.id LEFT JOIN app_roles r ON r.id=m.role_id WHERE m.user_id=$1 AND m.status='active' ORDER BY c.created_at",[user.id]);return sendJson(res,200,{data:r.rows});}
   if(req.method!=="POST")return sendJson(res,405,{error:"Método não permitido."});
   const name=String(b.legal_name||"").trim();if(!name)return sendJson(res,400,{error:"Informe o nome da empresa."});
   await c.query("BEGIN");
   const co=(await c.query("INSERT INTO app_companies(legal_name,trade_name,document,created_by) VALUES($1,$2,$3,$4) RETURNING *",[name,b.trade_name||null,b.document||null,user.id])).rows[0];
   const role=(await c.query("INSERT INTO app_roles(company_id,code,name,is_system) VALUES($1,'owner','Proprietário',true) RETURNING id",[co.id])).rows[0];
   await c.query("INSERT INTO app_company_memberships(company_id,user_id,role_id) VALUES($1,$2,$3)",[co.id,user.id,role.id]);
   for(const p of ALL_PERMS)await c.query("INSERT INTO app_role_permissions(role_id,permission_code) VALUES($1,$2) ON CONFLICT DO NOTHING",[role.id,p]);
   await c.query("COMMIT");return sendJson(res,201,{data:co});
  }
  const company=String(b.company_id||"");if(!validId(company))return sendJson(res,400,{error:"Informe uma empresa válida."});
  const m=await getMembership(c,user.id,company);if(!m)return sendJson(res,403,{error:"Você não possui acesso a esta empresa."});
  if(action==="branches"){
   if(req.method==="GET"){const r=await c.query("SELECT id,company_id,code,name,document,status FROM app_branches WHERE company_id=$1 ORDER BY name",[company]);return sendJson(res,200,{data:r.rows});}
   if(!await can(c,m,"branches.manage"))return sendJson(res,403,{error:"Sem permissão para administrar filiais."});
   if(req.method==="POST"){const code=String(b.code||"").trim(),name=String(b.name||"").trim();if(!code||!name)return sendJson(res,400,{error:"Código e nome são obrigatórios."});const r=await c.query("INSERT INTO app_branches(company_id,code,name,document) VALUES($1,$2,$3,$4) RETURNING *",[company,code,name,b.document||null]);return sendJson(res,201,{data:r.rows[0]});}
   if(req.method==="PATCH"&&validId(b.id)){const r=await c.query("UPDATE app_branches SET code=COALESCE($3,code),name=COALESCE($4,name),document=COALESCE($5,document),status=COALESCE($6,status),updated_at=now() WHERE company_id=$1 AND id=$2 RETURNING *",[company,b.id,b.code||null,b.name||null,b.document||null,b.status||null]);return sendJson(res,r.rowCount?200:404,{data:r.rows[0]||null});}
   return sendJson(res,405,{error:"Operação não permitida."});
  }
  if(action==="permissions"&&req.method==="GET"){if(!await can(c,m,"members.manage"))return sendJson(res,403,{error:"Somente administradores podem consultar usuários e permissões."});const r=await c.query("SELECT m.user_id,m.status,ro.code role_code,COALESCE(array_agg(p.permission_code) FILTER(WHERE p.permission_code IS NOT NULL),'{}') permissions FROM app_company_memberships m LEFT JOIN app_roles ro ON ro.id=m.role_id LEFT JOIN app_role_permissions p ON p.role_id=m.role_id WHERE m.company_id=$1 GROUP BY m.user_id,m.status,ro.code",[company]);return sendJson(res,200,{data:r.rows});}
  const resource=String(b.resource||"");
  if(action==="permissions")return sendJson(res,403,{error:"A edição de permissões exige um administrador da empresa e será habilitada após cadastro seguro de membros."});
  const spec=RESOURCES[resource];if(!spec)return sendJson(res,400,{error:"Módulo não reconhecido."});
  if(req.method!=="GET"&&!await can(c,m,PERMS[resource]))return sendJson(res,403,{error:"Seu perfil não permite esta operação."});
  if(req.method==="GET"){
   const params=[company],where=["company_id=$1"];
   if(b.branch_id&&spec.branch!==false){if(!validId(b.branch_id))return sendJson(res,400,{error:"Filial inválida."});params.push(b.branch_id);where.push("branch_id=$"+params.length);}
   if(b.id){if(!validId(b.id))return sendJson(res,400,{error:"Identificador inválido."});params.push(b.id);where.push("id=$"+params.length);}
   const r=await c.query("SELECT * FROM "+spec.table+" WHERE "+where.join(" AND ")+" ORDER BY "+(spec.order||"created_at DESC")+" LIMIT 500",params);return sendJson(res,200,{data:r.rows});
  }
  if(req.method==="POST"){
   const d=b.data||{};for(const k of spec.required)if(d[k]===undefined||d[k]===null||d[k]==="")return sendJson(res,400,{error:"Campo obrigatório: "+k});
   if(d.branch_id&&!validId(d.branch_id))return sendJson(res,400,{error:"Filial inválida."});
   await validateReferences(c,company,resource,d);
   const keys=spec.fields.filter(k=>d[k]!==undefined),actor=spec.actor===undefined?"created_by":spec.actor,cols=["company_id",...(actor?[actor]:[]),...keys],vals=[company,...(actor?[user.id]:[]),...keys.map(k=>jsonFields.has(k)?JSON.stringify(d[k]):d[k])];
   const marks=vals.map((_,i)=>"$"+(i+1));for(let i=0;i<keys.length;i++)if(jsonFields.has(keys[i]))marks[i+2]+="::jsonb";
   const r=await c.query("INSERT INTO "+spec.table+"("+cols.join(",")+") VALUES("+marks.join(",")+") RETURNING *",vals);return sendJson(res,201,{data:r.rows[0]});
  }
  if(req.method==="PATCH"&&["stock_movements","cash_movements"].includes(resource))return sendJson(res,409,{error:"Movimentações de estoque e caixa são históricas e não podem ser editadas. Registre um ajuste, estorno ou lançamento corretivo."});
  if(req.method==="PATCH"){
   if(!validId(b.id))return sendJson(res,400,{error:"Identificador inválido."});
   const d=b.data||{};await validateReferences(c,company,resource,d);const keys=spec.fields.filter(k=>d[k]!==undefined);if(!keys.length)return sendJson(res,400,{error:"Nenhum campo válido para atualizar."});
   const vals=[company,b.id],sets=keys.map(k=>{vals.push(jsonFields.has(k)?JSON.stringify(d[k]):d[k]);return k+"=$"+vals.length+(jsonFields.has(k)?"::jsonb":"");});
   const r=await c.query("UPDATE "+spec.table+" SET "+sets.join(",")+(spec.updated===false?"":",updated_at=now()")+" WHERE company_id=$1 AND id=$2 RETURNING *",vals);return sendJson(res,r.rowCount?200:404,{data:r.rows[0]||null});
  }
  if(req.method==="DELETE"){
   if(!validId(b.id))return sendJson(res,400,{error:"Identificador inválido."});
   if(["sales","sale_items","stock_movements","cash_sessions","cash_movements","financial_entries"].includes(resource))return sendJson(res,409,{error:"Registro histórico/financeiro não pode ser apagado; use cancelamento, fechamento ou estorno."});
   const timestamp=spec.updated===false?"":",updated_at=now()";
   const r=await c.query("UPDATE "+spec.table+" SET status='inactive'"+timestamp+" WHERE company_id=$1 AND id=$2 RETURNING id,status",[company,b.id]);return sendJson(res,r.rowCount?200:404,{data:r.rows[0]||null,message:"Registro inativado; histórico preservado."});
  }
  return sendJson(res,400,{error:"Operação não suportada."});
 }catch(e){if(c){try{await c.query("ROLLBACK")}catch{}}console.error("14BIS ERP API",e);if(e.code==="23505")return sendJson(res,409,{error:"Registro duplicado nesta empresa."});if(e.code==="23503")return sendJson(res,400,{error:"Vínculo não pertence à empresa/filial selecionada."});return sendJson(res,500,{error:"Falha na operação no banco Neon."});}
 finally{if(c)c.release();}
};