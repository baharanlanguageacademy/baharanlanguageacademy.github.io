const enc = new TextEncoder();
const json = (data, status=200, headers={}) => new Response(JSON.stringify(data), {status, headers:{"content-type":"application/json; charset=utf-8","cache-control":"no-store",...headers}});
const uid = () => crypto.randomUUID();
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
const unb64 = s => Uint8Array.from(atob(s.replace(/-/g,"+").replace(/_/g,"/")), c=>c.charCodeAt(0));
const hash = async v => b64(await crypto.subtle.digest("SHA-256",enc.encode(v)));
async function passwordHash(password,salt){const k=await crypto.subtle.importKey("raw",enc.encode(password),"PBKDF2",false,["deriveBits"]);return b64(await crypto.subtle.deriveBits({name:"PBKDF2",salt:enc.encode(salt),iterations:310000,hash:"SHA-256"},k,256))}
async function sign(payload,secret){const h=b64(enc.encode(JSON.stringify({alg:"HS256",typ:"JWT"}))),p=b64(enc.encode(JSON.stringify(payload))),key=await crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["sign"]),s=await crypto.subtle.sign("HMAC",key,enc.encode(h+"."+p));return h+"."+p+"."+b64(s)}
async function verify(token,secret){try{const [h,p,s]=token.split("."),k=await crypto.subtle.importKey("raw",enc.encode(secret),{name:"HMAC",hash:"SHA-256"},false,["verify"]),ok=await crypto.subtle.verify("HMAC",k,unb64(s),enc.encode(h+"."+p)),v=JSON.parse(new TextDecoder().decode(unb64(p)));return ok&&v.exp>Date.now()/1000?v:null}catch{return null}}
const body=async r=>{try{return await r.json()}catch{return null}};
const clean=(v,n=5000)=>String(v??"").trim().slice(0,n);
const validEmail=v=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v);
function cors(req,env){const o=req.headers.get("Origin")||"",allow=(env.ALLOWED_ORIGIN||"").split(",").map(x=>x.trim());return {"access-control-allow-origin":allow.includes(o)?o:"null","access-control-allow-methods":"GET,POST,PUT,PATCH,DELETE,OPTIONS","access-control-allow-headers":"Content-Type,Authorization","access-control-max-age":"86400","vary":"Origin"}}
async function audit(env,event,severity="info",actor=null,details=null){try{await env.DB.prepare("INSERT INTO audit_logs(id,actor_user_id,event_type,severity,details_json) VALUES(?,?,?,?,?)").bind(uid(),actor,event,severity,details?JSON.stringify(details):null).run()}catch{}}
async function auth(req,env){const a=req.headers.get("Authorization")||"";if(!a.startsWith("Bearer "))return null;const t=await verify(a.slice(7),env.JWT_SECRET);if(!t)return null;const u=await env.DB.prepare("SELECT id,email,display_name,role,status FROM users WHERE id=?").bind(t.sub).first();return u&&u.status==="active"?u:null}
const fail=(msg,status=400)=>({ok:false,error:msg,status});
const admin=u=>["owner","admin"].includes(u?.role);
const developer=u=>["owner","developer"].includes(u?.role);
async function requireUser(req,env,roles){const u=await auth(req,env);if(!u)return {error:fail("برای ادامه وارد حساب شوید",401)};if(roles&&!roles.includes(u.role))return {error:fail("اجازهٔ دسترسی به این بخش را ندارید",403)};return {user:u}}
async function route(req,env){
 const url=new URL(req.url),p=url.pathname.replace(/\/+$/,"")||"/",m=req.method;
 if(p==="/"||p==="/favicon.ico")return p==="/"?Response.redirect("https://baharanlanguageacademy.github.io/",302):new Response(null,{status:204});
 if(p==="/api/health")return json({ok:true,service:"Baharan Academy",database:!!env.DB,ai:!!env.AI,authConfigured:!!env.JWT_SECRET&&!!env.BOOTSTRAP_SECRET,version:"1.0.0"});
 if(!env.DB)return json(fail("اتصال پایگاه داده تنظیم نشده است",503));
 if(p==="/api/public/courses"&&m==="GET"){const rows=await env.DB.prepare("SELECT id,title_fa,title_en,slug,description_fa,description_en,cover_url,price_toman,hide_price,(SELECT COUNT(*) FROM lessons l WHERE l.course_id=c.id AND l.status='published') lesson_count FROM courses c WHERE status='published' ORDER BY updated_at DESC").all();return json({ok:true,courses:rows.results})}
 if(p==="/api/bootstrap/status"&&m==="GET"){const r=await env.DB.prepare("SELECT COUNT(*) n FROM users WHERE role IN('owner','admin')").first();return json({ok:true,initialized:Number(r?.n||0)>0})}
 if(p==="/api/bootstrap"&&m==="POST"){
  let stage="check_runtime_secrets";
  const reference=uid();
  try{
   if(!env.BOOTSTRAP_SECRET||!env.JWT_SECRET)return json(fail("تنظیمات اولیهٔ سرور ناقص است",503));
   stage="parse_request";
   const d=await body(req);
   if(!d)return json(fail("درخواست نامعتبر است؛ صفحه را تازه‌سازی کنید"));
   stage="verify_bootstrap_secret";
   if(d.bootstrapSecret!==env.BOOTSTRAP_SECRET)return json(fail("کلید راه‌اندازی معتبر نیست",403));
   stage="check_existing_users";
   const c=await env.DB.prepare("SELECT COUNT(*) n FROM users").first();
   if(Number(c?.n||0)>0)return json(fail("راه‌اندازی قبلاً انجام شده است",409));
   stage="validate_owner_fields";
   const email=clean(d.email,254).toLowerCase(),name=clean(d.name,80),pw=String(d.password||"");
   if(!validEmail(email)||name.length<2||pw.length<12)return json(fail("ایمیل معتبر، نام و رمز حداقل ۱۲ کاراکتری وارد کنید"));
   stage="hash_owner_password";
   const salt=b64(crypto.getRandomValues(new Uint8Array(16))),id=uid(),ph=await passwordHash(pw,salt);
   stage="insert_owner";
   await env.DB.prepare("INSERT INTO users(id,email,display_name,password_hash,password_salt,role) VALUES(?,?,?,?,?,'owner')").bind(id,email,name,ph,salt).run();
   stage="write_audit_log";
   await audit(env,"bootstrap.owner_created","high",id);
   return json({ok:true},201);
  }catch(e){
   console.error("BAHARAN_BOOTSTRAP_FAILURE",JSON.stringify({reference,stage,message:String(e?.message||"unknown").slice(0,240)}));
   return json({ok:false,error:"خطای داخلی هنگام ساخت مدیر اصلی؛ لطفاً شناسهٔ خطا را برای پشتیبانی نگه دارید.",reference,stage},500);
  }
 }
 if(p==="/api/auth/login"&&m==="POST"){
  const d=await body(req);let email=clean(d?.email,254).toLowerCase();const pw=String(d?.password||"");
  // One-time emergency bootstrap: admin/admin works only while the database has no users.
  if(email==="admin"&&pw==="admin"){
   const count=await env.DB.prepare("SELECT COUNT(*) n FROM users").first();
   if(Number(count?.n||0)===0){
    const salt=b64(crypto.getRandomValues(new Uint8Array(16))),id=uid(),ph=await passwordHash("admin",salt);
    await env.DB.prepare("INSERT INTO users(id,email,display_name,password_hash,password_salt,role) VALUES(?,?,?,?,?,'owner')").bind(id,"admin@baharan.local","مدیر اصلی",ph,salt).run();
    await audit(env,"bootstrap.emergency_owner_created","critical",id);
   }
   email="admin@baharan.local";
  }
  if(!validEmail(email)||!pw)return json(fail("ایمیل و رمز عبور را بررسی کنید"));
  const eh=await hash(email),tries=await env.DB.prepare("SELECT COUNT(*) n FROM login_attempts WHERE email_hash=? AND created_at>=datetime('now','-15 minutes')").bind(eh).first();
  if(Number(tries?.n||0)>=8)return json(fail("تلاش‌های زیاد؛ ۱۵ دقیقه بعد دوباره امتحان کنید",429));
  const u=await env.DB.prepare("SELECT * FROM users WHERE email=?").bind(email).first(),candidate=await passwordHash(pw,u?.password_salt||"baharan-dummy-salt");
  const ok=!!u&&u.status==="active"&&candidate===u.password_hash;
  await env.DB.prepare("INSERT INTO login_attempts(id,email_hash,succeeded) VALUES(?,?,?)").bind(uid(),eh,ok?1:0).run();
  if(!ok){await audit(env,"auth.failed","warning",null,{email_hash:eh});return json(fail("ایمیل یا رمز عبور اشتباه است",401))}
  await env.DB.prepare("UPDATE users SET last_login_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(u.id).run();
  const token=await sign({sub:u.id,exp:Math.floor(Date.now()/1000)+28800},env.JWT_SECRET);await audit(env,"auth.success","info",u.id);
  return json({ok:true,token,user:{id:u.id,email:u.email,name:u.display_name,role:u.role}})
 }
 const protectedRoute=await requireUser(req,env);if(protectedRoute.error)return json(protectedRoute.error,protectedRoute.error.status);const me=protectedRoute.user;
 if(p==="/api/me"&&m==="GET")return json({ok:true,user:me});
 if(p==="/api/auth/change-password"&&m==="POST"){const d=await body(req),old=String(d?.currentPassword||""),next=String(d?.newPassword||"");const row=await env.DB.prepare("SELECT password_hash,password_salt FROM users WHERE id=?").bind(me.id).first();if(await passwordHash(old,row.password_salt)!==row.password_hash)return json(fail("رمز فعلی درست نیست",403));if(next.length<12)return json(fail("رمز جدید باید حداقل ۱۲ کاراکتر باشد"));const salt=b64(crypto.getRandomValues(new Uint8Array(16))),ph=await passwordHash(next,salt);await env.DB.prepare("UPDATE users SET password_hash=?,password_salt=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(ph,salt,me.id).run();await audit(env,"auth.password_changed","warning",me.id);return json({ok:true})}
 if(p==="/api/courses"&&m==="GET"){const rows=await env.DB.prepare("SELECT c.*,(SELECT COUNT(*) FROM lessons l WHERE l.course_id=c.id AND l.status='published') lesson_count FROM courses c "+(me.role==="student"?"WHERE c.status='published' ":"")+"ORDER BY c.updated_at DESC").all();return json({ok:true,courses:rows.results})}
 if(p==="/api/courses"&&m==="POST"){if(!admin(me))return json(fail("دسترسی مدیر لازم است",403));const d=await body(req),title=clean(d?.title_fa,160),slug=clean(d?.slug,180).toLowerCase().replace(/[^a-z0-9-]/g,"-");if(title.length<2||!slug)return json(fail("عنوان و شناسهٔ دوره الزامی است"));const price=d.price_toman===""||d.price_toman==null?null:Number(d.price_toman);if(price!==null&&(!Number.isSafeInteger(price)||price<0))return json(fail("قیمت نامعتبر است"));const id=uid();try{await env.DB.prepare("INSERT INTO courses(id,title_fa,title_en,slug,description_fa,description_en,cover_url,price_toman,hide_price,status) VALUES(?,?,?,?,?,?,?,?,?,?)").bind(id,title,clean(d.title_en,160),slug,clean(d.description_fa,5000),clean(d.description_en,5000),clean(d.cover_url,1000),price,d.hide_price?1:0,["draft","published","archived"].includes(d.status)?d.status:"draft").run()}catch{return json(fail("شناسهٔ دوره تکراری است یا اطلاعات ناقص است",409))}await audit(env,"course.created","info",me.id,{course_id:id});return json({ok:true,id},201)}
 const cm=p.match(/^\/api\/courses\/([\w-]+)$/);
 if(cm&&m==="PUT"){if(!admin(me))return json(fail("دسترسی مدیر لازم است",403));const d=await body(req),price=d.price_toman===""||d.price_toman==null?null:Number(d.price_toman);if(price!==null&&(!Number.isSafeInteger(price)||price<0))return json(fail("قیمت نامعتبر است"));await env.DB.prepare("UPDATE courses SET title_fa=?,title_en=?,slug=?,description_fa=?,description_en=?,cover_url=?,price_toman=?,hide_price=?,status=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(clean(d.title_fa,160),clean(d.title_en,160),clean(d.slug,180),clean(d.description_fa,5000),clean(d.description_en,5000),clean(d.cover_url,1000),price,d.hide_price?1:0,["draft","published","archived"].includes(d.status)?d.status:"draft",cm[1]).run();await audit(env,"course.updated","info",me.id,{course_id:cm[1]});return json({ok:true})}
 if(cm&&m==="DELETE"){if(!admin(me))return json(fail("دسترسی مدیر لازم است",403));await env.DB.prepare("DELETE FROM courses WHERE id=?").bind(cm[1]).run();await audit(env,"course.deleted","warning",me.id,{course_id:cm[1]});return json({ok:true})}
 if(p==="/api/lessons"&&m==="GET"){const courseId=url.searchParams.get("course_id");if(me.role==="student"){const enrolled=await env.DB.prepare("SELECT id FROM enrollments WHERE user_id=? AND course_id=? AND status='active'").bind(me.id,courseId||"").first();if(!enrolled)return json(fail("برای مشاهده جلسات باید در دوره ثبت‌نام کرده باشید",403));}const rows=await env.DB.prepare("SELECT * FROM lessons WHERE course_id=? "+(me.role==="student"?"AND status='published' ":"")+"ORDER BY position,id").bind(courseId||"").all();return json({ok:true,lessons:rows.results})}
 if(p==="/api/lessons"&&m==="POST"){if(!admin(me))return json(fail("دسترسی مدیر لازم است",403));const d=await body(req),title=clean(d?.title_fa,180),video=clean(d?.aparat_video_url,1000);if(!d.course_id||title.length<2)return json(fail("دوره و عنوان ویدیو الزامی است"));if(video&&!/^https?:\/\/(www\.)?aparat\.com\//i.test(video))return json(fail("لطفاً لینک معتبر ویدیو از آپارات وارد کنید"));const id=uid();await env.DB.prepare("INSERT INTO lessons(id,course_id,title_fa,title_en,description,aparat_video_url,position,is_preview,status) VALUES(?,?,?,?,?,?,?,?,?)").bind(id,d.course_id,title,clean(d.title_en,180),clean(d.description,3000),video,Number(d.position)||0,d.is_preview?1:0,d.status==="published"?"published":"draft").run();await audit(env,"lesson.created","info",me.id,{lesson_id:id});return json({ok:true,id},201)}
 const lm=p.match(/^\/api\/lessons\/([\w-]+)$/);
 if(lm&&m==="PUT"){if(!admin(me))return json(fail("دسترسی مدیر لازم است",403));const d=await body(req),video=clean(d?.aparat_video_url,1000);if(video&&!/^https?:\/\/(www\.)?aparat\.com\//i.test(video))return json(fail("لطفاً لینک معتبر ویدیو از آپارات وارد کنید"));await env.DB.prepare("UPDATE lessons SET title_fa=?,title_en=?,description=?,aparat_video_url=?,position=?,is_preview=?,status=? WHERE id=?").bind(clean(d.title_fa,180),clean(d.title_en,180),clean(d.description,3000),video,Number(d.position)||0,d.is_preview?1:0,d.status==="published"?"published":"draft",lm[1]).run();await audit(env,"lesson.updated","info",me.id,{lesson_id:lm[1]});return json({ok:true})}
 if(lm&&m==="DELETE"){if(!admin(me))return json(fail("دسترسی مدیر لازم است",403));await env.DB.prepare("DELETE FROM lessons WHERE id=?").bind(lm[1]).run();await audit(env,"lesson.deleted","warning",me.id,{lesson_id:lm[1]});return json({ok:true})}
 if(p==="/api/enrollments"&&m==="GET"){if(!admin(me))return json(fail("دسترسی مدیر لازم است",403));const rows=await env.DB.prepare("SELECT e.id,e.status,e.created_at,u.display_name,u.email,c.title_fa FROM enrollments e JOIN users u ON u.id=e.user_id JOIN courses c ON c.id=e.course_id ORDER BY e.created_at DESC LIMIT 500").all();return json({ok:true,enrollments:rows.results})}
 if(p==="/api/enrollments"&&m==="POST"){if(!admin(me))return json(fail("دسترسی مدیر لازم است",403));const d=await body(req);if(!d?.user_id||!d?.course_id)return json(fail("کاربر و دوره الزامی هستند"));const id=uid();await env.DB.prepare("INSERT INTO enrollments(id,user_id,course_id,status) VALUES(?,?,?,'active') ON CONFLICT(user_id,course_id) DO UPDATE SET status='active'").bind(id,d.user_id,d.course_id).run();await audit(env,"enrollment.activated","info",me.id,{user_id:d.user_id,course_id:d.course_id});return json({ok:true},201)}
const em=p.match(/^\/api\/enrollments\/([\w-]+)$/);
 if(em&&m==="DELETE"){if(!admin(me))return json(fail("دسترسی مدیر لازم است",403));await env.DB.prepare("UPDATE enrollments SET status='revoked' WHERE id=?").bind(em[1]).run();await audit(env,"enrollment.revoked","warning",me.id,{enrollment_id:em[1]});return json({ok:true})}
 if(p==="/api/my/courses"&&m==="GET"){if(me.role!=="student")return json(fail("این بخش مخصوص زبان‌آموزان است",403));const rows=await env.DB.prepare("SELECT c.id,c.title_fa,c.description_fa,c.cover_url,e.created_at FROM enrollments e JOIN courses c ON c.id=e.course_id WHERE e.user_id=? AND e.status='active' AND c.status='published' ORDER BY e.created_at DESC").bind(me.id).all();return json({ok:true,courses:rows.results})}
 if(p==="/api/users"&&m==="GET"){if(!admin(me))return json(fail("دسترسی مدیر لازم است",403));const rows=await env.DB.prepare("SELECT id,email,display_name,role,status,created_at,last_login_at FROM users ORDER BY created_at DESC LIMIT 300").all();return json({ok:true,users:rows.results})}
 if(p==="/api/users"&&m==="POST"){if(me.role!=="owner")return json(fail("فقط مالک می‌تواند حساب مدیریتی بسازد",403));const d=await body(req),email=clean(d?.email,254).toLowerCase(),name=clean(d?.name,80),pw=String(d?.password||""),role=d?.role;if(!validEmail(email)||name.length<2||pw.length<12||!["admin","developer","student"].includes(role))return json(fail("اطلاعات حساب یا نقش معتبر نیست؛ رمز حداقل ۱۲ کاراکتر باشد"));const salt=b64(crypto.getRandomValues(new Uint8Array(16))),ph=await passwordHash(pw,salt);try{await env.DB.prepare("INSERT INTO users(id,email,display_name,password_hash,password_salt,role) VALUES(?,?,?,?,?,?)").bind(uid(),email,name,ph,salt,role).run()}catch{return json(fail("این ایمیل قبلاً ثبت شده است",409))}await audit(env,"user.created","warning",me.id,{role});return json({ok:true},201)}
 const um=p.match(/^\/api\/users\/([\w-]+)\/status$/);
 if(um&&m==="PATCH"){if(me.role!=="owner")return json(fail("فقط مالک می‌تواند وضعیت حساب‌ها را تغییر دهد",403));const d=await body(req);if(um[1]===me.id)return json(fail("نمی‌توانید حساب خودتان را غیرفعال کنید"));await env.DB.prepare("UPDATE users SET status=?,updated_at=strftime('%Y-%m-%dT%H:%M:%fZ','now') WHERE id=?").bind(d?.status==="suspended"?"suspended":"active",um[1]).run();await audit(env,"user.status_changed","warning",me.id,{target:um[1]});return json({ok:true})}
 if(p==="/api/settings"&&m==="GET"){if(!admin(me))return json(fail("دسترسی مدیر لازم است",403));const rows=await env.DB.prepare("SELECT setting_key,setting_value FROM site_settings").all();return json({ok:true,settings:Object.fromEntries(rows.results.map(x=>[x.setting_key,x.setting_value]))})}
 if(p==="/api/settings"&&m==="PUT"){if(me.role!=="owner")return json(fail("فقط مالک می‌تواند تنظیمات اصلی را تغییر دهد",403));const d=await body(req),allowed=["academy_name","contact_phone","contact_email","theme_default","course_notice"];for(const k of allowed){if(d[k]!==undefined)await env.DB.prepare("INSERT INTO site_settings(setting_key,setting_value,updated_at) VALUES(?,?,strftime('%Y-%m-%dT%H:%M:%fZ','now')) ON CONFLICT(setting_key) DO UPDATE SET setting_value=excluded.setting_value,updated_at=excluded.updated_at").bind(k,clean(d[k],1000)).run()}await audit(env,"settings.updated","info",me.id);return json({ok:true})}
 if(p==="/api/audit"&&m==="GET"){if(!developer(me))return json(fail("دسترسی برنامه‌نویس لازم است",403));const rows=await env.DB.prepare("SELECT event_type,severity,created_at,details_json FROM audit_logs ORDER BY created_at DESC LIMIT 100").all();return json({ok:true,logs:rows.results})}
 if(p==="/api/ai/chat"&&m==="POST"){if(!env.AI)return json(fail("اتصال هوش مصنوعی هنوز در Cloudflare فعال نشده است",503));if(!admin(me)&&!developer(me))return json(fail("دسترسی این ابزار محدود است",403));const d=await body(req),message=clean(d?.message,4000);if(message.length<2)return json(fail("پیام خالی است"));const recentAi=await env.DB.prepare("SELECT COUNT(*) n FROM ai_messages WHERE user_id=? AND role='user' AND created_at>=datetime('now','-1 minute')").bind(me.id).first();if(Number(recentAi?.n||0)>=8)return json(fail("برای جلوگیری از مصرف ناخواسته، یک دقیقه بعد دوباره پیام بدهید",429));const model=env.AI_MODEL||"@cf/meta/llama-3.1-8b-instruct-fast";const result=await env.AI.run(model,{messages:[{role:"system",content:"You are Baharan Language Academy's Persian-first assistant. Help staff with course planning, language education, lesson outlines and academy operations. Be accurate, concise, and never claim an action was completed unless an API did it."},{role:"user",content:message}],max_tokens:700});const reply=result.response||result.result||"پاسخی دریافت نشد.";await env.DB.prepare("INSERT INTO ai_messages(id,user_id,role,content,model) VALUES(?,?,?,?,?)").bind(uid(),me.id,"user",message,model).run();await env.DB.prepare("INSERT INTO ai_messages(id,user_id,role,content,model) VALUES(?,?,?,?,?)").bind(uid(),me.id,"assistant",String(reply),model).run();await audit(env,"ai.request","info",me.id,{model});return json({ok:true,reply})}
 return json(fail("مسیر موردنظر پیدا نشد",404))
}
export default {async fetch(req,env){const h=cors(req,env);if(req.method==="OPTIONS")return new Response(null,{status:204,headers:h});try{const r=await route(req,env);const headers=new Headers(r.headers);for(const [k,v] of Object.entries(h))headers.set(k,v);return new Response(r.body,{status:r.status,headers})}catch(e){const reference=uid();console.error("BAHARAN_UNHANDLED_FAILURE",JSON.stringify({reference,message:String(e?.message||"error").slice(0,240),path:new URL(req.url).pathname,method:req.method}));try{await audit(env,"system.error","critical",null,{reference,message:String(e?.message||"error").slice(0,200)})}catch{}return json({ok:false,error:"خطای داخلی سرویس؛ گزارش خطا ثبت شد.",reference},500,h)}}};
