/* Adaptador de compatibilidade do 14BIS: API própria + Neon PostgreSQL. */
(function(){
  const listeners=new Set();
  const sessionOf=user=>user?{user,access_token:"httpOnly-cookie",token_type:"bearer"}:null;
  async function request(url,body){
    const response=await fetch(url,{method:body?"POST":"GET",credentials:"include",headers:body?{"Content-Type":"application/json"}:{},body:body?JSON.stringify(body):undefined});
    let payload={};try{payload=await response.json()}catch{}
    if(!response.ok)throw new Error(payload.error?.message||payload.error||"Falha na comunicação com o servidor.");
    return payload;
  }
  function notify(event,user){const session=sessionOf(user);for(const fn of listeners){try{fn(event,session)}catch(e){console.error(e)}}}
  class Query{
    constructor(table){this.table=table;this.action="select";this.columns=["*"];this.filters=[];this.orders=[];this.limitValue=null;this.offset=0;this.returning=false;this.singleMode=null;this.rows=null;}
    select(columns="*"){this.columns=String(columns).split(",").map(x=>x.trim());if(this.action!=="select")this.returning=true;return this;}
    eq(column,value){this.filters.push({column,op:"eq",value});return this;}
    neq(column,value){this.filters.push({column,op:"neq",value});return this;}
    is(column,value){this.filters.push({column,op:"is",value});return this;}
    in(column,values){this.filters.push({column,op:"in",value:values});return this;}
    order(column,options={}){this.orders.push({column,ascending:options.ascending!==false});return this;}
    limit(value){this.limitValue=Number(value);return this;}
    range(from,to){this.offset=Math.max(0,Number(from)||0);this.limitValue=Math.max(0,Number(to)-this.offset+1);return this;}
    maybeSingle(){this.singleMode="one";return this;}
    single(){this.singleMode="one";return this;}
    insert(rows){this.action="insert";this.rows=rows;return this;}
    upsert(rows){this.action="upsert";this.rows=rows;return this;}
    update(rows){this.action="update";this.rows=rows;return this;}
    delete(){this.action="delete";return this;}
    then(resolve,reject){return this.execute().then(resolve,reject);}
    async execute(){
      try{
        const result=await request("/api/db",{table:this.table,action:this.action,columns:this.columns,filters:this.filters,orders:this.orders,limit:this.limitValue,offset:this.offset,rows:this.rows,returning:this.returning,single:this.singleMode});
        return {data:result.data??null,error:result.error?new Error(result.error.message||"Erro na consulta."):null};
      }catch(error){return {data:null,error};}
    }
  }
  function createClient(){
    return {
      from(table){return new Query(table);},
      auth:{
        async getSession(){try{const r=await request("/api/auth?action=session");notify("INITIAL_SESSION",r.user);return {data:{session:sessionOf(r.user)},error:null}}catch(error){return {data:{session:null},error}}},
        onAuthStateChange(callback){listeners.add(callback);return {data:{subscription:{unsubscribe(){listeners.delete(callback)}}}}},
        async signInWithPassword({email,password}){try{const r=await request("/api/auth?action=login",{email,password});notify("SIGNED_IN",r.user);return {data:{user:r.user,session:sessionOf(r.user)},error:null}}catch(error){return {data:{user:null,session:null},error}}},
        async signUp({email,password,options={}}){try{const r=await request("/api/auth?action=signup",{email,password,fullName:options.data?.full_name||""});notify("SIGNED_IN",r.user);return {data:{user:r.user,session:sessionOf(r.user)},error:null}}catch(error){return {data:{user:null,session:null},error}}},
        async signOut(){try{await request("/api/auth?action=logout",{});notify("SIGNED_OUT",null);return {error:null}}catch(error){return {error}}},
        async updateUser(fields={}){try{const r=await request("/api/auth?action=update",{fields});notify("USER_UPDATED",r.user);return {data:{user:r.user},error:null}}catch(error){return {data:{user:null},error}}},
        async resetPasswordForEmail(email){try{await request("/api/auth?action=recover",{email});return {error:null}}catch(error){return {error}}}
      },
      functions:{
        async invoke(name,options={}){if(name!=="radar-monitor")return {data:null,error:new Error("Integração não reconhecida.")};try{return {data:await request("/api/radar-monitor",options.body||{}),error:null}}catch(error){return {data:null,error}}}
      },
      storage:{
        from(bucket){return {
          async upload(path,file,options={}){try{if(file.size>3*1024*1024)throw new Error("O arquivo deve ter no máximo 3 MB.");const bytes=new Uint8Array(await file.arrayBuffer());let binary="";for(let i=0;i<bytes.length;i++)binary+=String.fromCharCode(bytes[i]);const r=await request("/api/storage?action=upload",{bucket,path,contentType:options.contentType||file.type||"application/octet-stream",base64:btoa(binary)});return {data:{path:r.path},error:null}}catch(error){return {data:null,error}}},
          async createSignedUrl(path){const url="/api/storage?action=download&bucket="+encodeURIComponent(bucket)+"&path="+encodeURIComponent(path);return {data:{signedUrl:url},error:null}}
        }}
      }
    };
  }
  window.neon14bis={createClient};
})();
