// Ms Lynk — separate Firebase project, no student records in static source.
const config={apiKey:"AIzaSyAQ3Og1z67VVW63bxW-2MC0OUfuaikLAnw",authDomain:"ms-lynk-english.firebaseapp.com",projectId:"ms-lynk-english",storageBucket:"ms-lynk-english.firebasestorage.app",messagingSenderId:"1012306323024",appId:"1:1012306323024:web:c98c222dadddc73e2b1355"};
const ADMIN="mslinkenglish@gmail.com";
const ADMIN_PROVIDERS=new Set(["google.com","password"]);
const isAdminIdentity=(user,token)=>user?.email?.toLowerCase()===ADMIN&&token?.claims?.email===ADMIN&&ADMIN_PROVIDERS.has(token.signInProvider);
const isVerifiedAdmin=(user,token)=>isAdminIdentity(user,token)&&token.claims.email_verified===true;
const returnToAdmin={url:"https://mslynkenglish.github.io/#quan-ly"};
const BASE="https://www.gstatic.com/firebasejs/13.5.1/";
const programs=[...Array.from({length:7},(_,i)=>({id:"lop-"+(i+6),name:"Lớp "+(i+6)})),{id:"ngu-phap",name:"Khóa học ngữ pháp"}];
const programName=id=>programs.find(p=>p.id===id)?.name||"Chương trình";
const root=document.getElementById("accessView");
const html=v=>String(v??"").replace(/[&<>"']/g,s=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[s]));
const btn=(action,label,cls="",data="")=>'<button type="button" class="access-btn '+cls+'" data-action="'+action+'" '+(data?'data-id="'+html(data)+'"':'')+'>'+label+'</button>';
const route=()=>location.hash.slice(1);
const phoneNorm=v=>{let p=String(v).trim().replace(/[\s().-]/g,"");if(p.startsWith("+84"))p="0"+p.slice(3);else if(p.startsWith("84")&&p.length===11)p="0"+p.slice(2);if(!/^0\d{9}$/.test(p))throw Error("Số Zalo phải là số điện thoại Việt Nam 10 chữ số.");return p;};
const codeNorm=v=>{const c=String(v).trim().replace(/[\s-]/g,"");if(!/^\d{9}$/.test(c))throw Error("Vui lòng nhập đúng mã gồm 9 chữ số.");return c;};
const keyFor=async(phone,code)=>Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode("mslynk-v1|"+phone+"|"+code))),b=>b.toString(16).padStart(2,"0")).join("");
function randomCode(){const r=new Uint32Array(1);do crypto.getRandomValues(r);while(r[0]>=3600000000);return String(100000000+(r[0]%900000000));}
const formatDate=t=>t?.toDate?.().toLocaleString("vi-VN",{dateStyle:"short",timeStyle:"short"})||"";
function message(t,error=false){const el=root.querySelector(".access-status");if(el){el.textContent=t;el.classList.toggle("error",error);}}
function errText(e){let c=e?.code||"";if(c.includes("invalid-credential")||c.includes("wrong-password")||c.includes("user-not-found"))return "Chưa đăng nhập được. Kiểm tra mật khẩu, hoặc chọn Đặt/đổi mật khẩu qua email.";if(c.includes("email-already-in-use"))return "Email đã có tài khoản. Hãy dùng Đặt/đổi mật khẩu qua email.";if(c.includes("weak-password")||c.includes("password-does-not-meet-requirements"))return "Mật khẩu chưa đủ mạnh. Hãy dùng ít nhất 12 ký tự, gồm chữ và số.";if(c.includes("popup-blocked")||c.includes("operation-not-supported"))return "Trình duyệt đang chặn đăng nhập Google. Hãy mở trang trong Safari/Chrome thông thường và cho phép cửa sổ đăng nhập.";if(c.includes("popup-closed")||c.includes("cancelled-popup"))return "Cửa sổ đăng nhập đã đóng. Bạn có thể thử lại.";if(c.includes("unauthorized-domain")||c.includes("operation-not-allowed"))return "Phương thức đăng nhập chưa được bật hoặc miền chưa được cấp quyền trong Firebase.";if(c.includes("permission-denied"))return "Hệ thống chưa cấp quyền cho thao tác này. Kiểm tra thông tin hoặc liên hệ quản trị.";if(c.includes("unavailable")||c.includes("network")||c.includes("deadline"))return "Không kết nối được máy chủ. Vui lòng kiểm tra mạng rồi thử lại.";if(c.includes("too-many-requests"))return "Bạn đã thử quá nhiều lần. Vui lòng đợi và thử lại.";return e?.message||"Không thể thực hiện.";}
let appAPI, A,F, adminAuth, studentAuth, db, studentDb, booted=false, adminOK=false, adminChecked=false, studentChecked=false, busy=false, grants=[], groups=[], roster=[], tickets=new Map(), selected="", editId="", fetched=false, loadingAdmin=false, adminEpoch=0, studentEpoch=0, lastRefresh=0, lastAttempt=0;
let initialError="", pendingVerification=false;
function updateAccess(){window.msAccess={role:adminOK?"admin":grants.length?"student":"guest",grants:grants.map(x=>({...x}))};document.body.classList.toggle("ms-admin",adminOK);document.getElementById("studentNav").textContent=grants.length?"Lớp của tôi ("+grants.length+")":"Học sinh / phụ huynh";window.dispatchEvent(new Event("mslynk:auth"));}
function paint(){if(!["quan-ly","lop-cua-toi"].includes(route()))return;
  if(initialError){root.innerHTML='<div class="access-panel"><h1>Chưa kết nối được hệ thống lớp học</h1><p>'+html(initialError)+'</p><a class="access-link" href="">Tải lại trang</a></div>';return;}
  if(!booted){root.innerHTML='<div class="access-panel"><h1>Đang kết nối hệ thống lớp học…</h1></div>';return;}
  if(route()==="quan-ly")paintAdmin();else paintStudent();
}
function studentForm(){return '<div class="access-block"><h2>Thêm lớp hoặc học sinh</h2><p class="access-note">Nhập số Zalo đã đăng ký và mã giáo viên cấp. Nếu có nhiều lớp hoặc nhiều con, có thể thêm lần lượt vào cùng thiết bị.</p><form class="access-form" data-form="activate"><label>Số điện thoại Zalo<input name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="09xxxxxxxx" required maxlength="16"></label><label>Mã truy cập 9 số<input name="code" type="text" inputmode="numeric" autocomplete="one-time-code" placeholder="123456789" maxlength="13" required></label><div class="full"><button class="access-btn" type="submit">Thêm hồ sơ / vào lớp</button></div></form></div>';}
function paintStudent(){let list=grants.map(t=>'<div class="access-profile"><div><strong>'+html(t.studentName)+'</strong><div class="access-meta">'+html(t.groupName)+' · '+html(programName(t.program))+'</div></div><a class="access-link secondary" href="#'+html(t.program)+'">Vào lớp</a></div>').join("");root.innerHTML='<div class="access-panel"><div class="access-top"><div><h1>Lớp của tôi</h1><p class="access-note">Học sinh không cần Gmail.</p></div>'+btn("refreshStudents","Làm mới","secondary")+'</div><div class="access-block"><h2>Các lớp được cấp quyền trên thiết bị này</h2><div class="access-profile-list">'+(list||'<div class="access-empty">'+(studentChecked?"Chưa có hồ sơ được kích hoạt.":"Đang kiểm tra phiên học sinh…")+'</div>')+'</div></div>'+studentForm()+'<span class="access-status" role="status"></span>'+(grants.length?'<hr class="access-divider"><p class="access-note">Thông tin đăng nhập được lưu trên trình duyệt này. Nếu đăng xuất hoặc xóa dữ liệu trình duyệt, cần xin mã mới.</p>'+btn("logoutStudent","Đăng xuất hồ sơ trên thiết bị","secondary"):'')+'</div>';}
function options(list,value){return list.map(g=>'<option value="'+html(g.id)+'"'+(g.id===value?' selected':'')+'>'+html(g.name)+'</option>').join("");}
function paintAdmin(){if(!adminOK){const email=html(ADMIN);root.innerHTML='<div class="access-panel"><h1>Quản lý giáo viên</h1><p>Chỉ dành cho tài khoản quản trị Ms Lynk.</p>'+ (pendingVerification?'<div class="access-block"><h2>Xác nhận địa chỉ email</h2><p>Mở hộp thư '+email+' và xác nhận địa chỉ email trước khi truy cập dữ liệu lớp. Kiểm tra cả thư rác.</p><div class="access-actions">'+btn("verifyRefresh","Tôi đã xác nhận email")+btn("verifySend","Gửi lại thư xác nhận","secondary")+btn("logoutAdmin","Đăng xuất","secondary")+'</div></div>':'<div class="access-block"><h2>Đăng nhập bằng mật khẩu</h2><form class="access-form" data-form="passwordLogin"><label>Email quản trị<input type="email" value="'+email+'" autocomplete="username" readonly></label><label>Mật khẩu riêng của website<input name="password" type="password" autocomplete="current-password" required></label><div class="full"><button class="access-btn" type="submit">Đăng nhập</button></div></form><div class="access-actions" style="margin-top:12px">'+btn("passwordReset","Đặt/đổi mật khẩu qua email","secondary")+'</div><details style="margin-top:16px"><summary style="cursor:pointer;font-weight:800;color:#59762b">Lần đầu thiết lập mật khẩu</summary><form class="access-form" data-form="passwordSetup" style="margin-top:12px"><label>Mật khẩu mới<input name="password" type="password" autocomplete="new-password" minlength="12" required></label><label>Nhập lại mật khẩu<input name="confirm" type="password" autocomplete="new-password" minlength="12" required></label><div class="full"><p class="access-note">Dùng ít nhất 12 ký tự, khác mật khẩu Gmail. Chỉ email quản trị đã xác minh mới được vào hệ thống.</p><button class="access-btn" type="submit">Thiết lập và gửi thư xác nhận</button></div></form></details></div><div class="access-block"><h2>Hoặc đăng nhập bằng Google</h2>'+btn("google","Đăng nhập bằng Google","secondary")+'<p class="access-note">Nếu cửa sổ Google bị treo, hãy đóng nó và dùng mật khẩu riêng ở trên.</p></div>')+'<p class="access-status" role="status" aria-live="polite"></p></div>';return;}
  const students=roster.filter(s=>s.groupId===selected), group=groups.find(g=>g.id===selected), edited=students.find(s=>s.id===editId);
  const records=students.map(s=>{let t=tickets.get(s.currentTicket), expired=t?.expiresAt?.toMillis?.()<Date.now(), status=!s.currentTicket?"Chưa cấp mã":t?.usedBy?"Đã kích hoạt":!t?"Mã không tồn tại":expired?"Mã đã hết hạn":"Chờ kích hoạt";return '<article class="access-student"><div><strong>'+html(s.studentName)+'</strong><div class="access-meta">PH: '+html(s.parentName||"—")+' · Zalo: '+html(s.phone)+'</div><span class="access-tag '+(t?.usedBy?"":!s.currentTicket||expired?"inactive":"warn")+'">'+status+'</span>'+(t&&!t.usedBy&&!expired?'<div class="access-code">'+html(s.code)+'</div><div class="access-meta">Hạn: '+html(formatDate(t.expiresAt))+'</div>':'')+'</div><div class="access-actions">'+btn("edit","Sửa","secondary",s.id)+btn("issue",s.currentTicket?"Cấp mã mới":"Cấp mã","",s.id)+(t&&!t.usedBy&&!expired?btn("copy","Sao chép mã","secondary",s.id):"")+(s.currentTicket?btn("revoke","Thu hồi","secondary",s.id):"")+btn("remove","Xóa khỏi lớp","danger",s.id)+'</div></article>';}).join("");
  root.innerHTML='<div class="access-panel"><div class="access-top"><div><h1>Quản lý giáo viên</h1><p class="access-note">Quản trị viên · Ms Lynk</p></div><div class="access-actions">'+btn("refreshAdmin","Làm mới","secondary")+btn("logoutAdmin","Đăng xuất","secondary")+'</div></div><span class="access-status" role="status"></span>'+(!fetched?'<div class="access-empty">Đang tải nhóm lớp…</div>':'<div class="access-block"><h2>Nhóm lớp</h2><label>Chọn nhóm lớp<select id="groupSelect" class="access-select" aria-label="Chọn nhóm lớp">'+options(groups,selected)+'</select></label><details style="margin-top:14px"><summary style="cursor:pointer;font-weight:800;color:#59762b">+ Tạo nhóm lớp mới</summary><form class="access-form" data-form="group" style="margin-top:12px"><label>Tên nhóm lớp<input name="name" placeholder="Ví dụ: Lớp 6A" required maxlength="80"></label><label>Chương trình<select name="program">'+options(programs,"lop-6")+'</select></label><div class="full"><button class="access-btn" type="submit">Tạo nhóm lớp</button></div></form></details></div>'+(group?'<div class="access-block"><h2>'+html(edited?"Sửa hồ sơ":"Thêm học sinh")+' · '+html(group.name)+'</h2><form class="access-form" data-form="'+(edited?"edit":"add")+'"><label>Họ tên học sinh<input name="studentName" required maxlength="100" value="'+html(edited?.studentName)+'"></label><label>Họ tên phụ huynh<input name="parentName" required maxlength="100" value="'+html(edited?.parentName)+'"></label><label>Số điện thoại Zalo<input name="phone" required type="tel" maxlength="16" value="'+html(edited?.phone)+'"></label><div class="access-actions"><button class="access-btn" type="submit">'+(edited?"Lưu thay đổi":"Thêm học sinh")+'</button>'+(edited?btn("cancelEdit","Hủy","secondary"):"")+'</div></form></div><div class="access-block"><div class="access-top"><h2>Danh sách học sinh · '+html(group.name)+'</h2><span class="access-tag">'+students.length+' học sinh</span></div><div class="access-roster">'+(records||'<div class="access-empty">Chưa có học sinh trong nhóm này.</div>')+'</div></div>':""))+'</div>';}
const col=(d,n)=>F.collection(d,n);
const doc=(d,n,id)=>F.doc(d,n,id);
const getAll=async(d,n)=>(await F.getDocsFromServer(col(d,n))).docs.map(s=>({id:s.id,...s.data()}));
async function refreshAdmin(seed=true){if(!adminOK||loadingAdmin)return;loadingAdmin=true;let epoch=adminEpoch;try{
  let g=await getAll(db,"classGroups");
  if(seed){const missing=programs.filter(p=>!g.some(x=>x.id===p.id));if(missing.length){await F.runTransaction(db,async tx=>{const refs=missing.map(p=>doc(db,"classGroups",p.id)), snapshots=await Promise.all(refs.map(r=>tx.get(r)));snapshots.forEach((snap,i)=>{if(!snap.exists())tx.set(refs[i],{name:missing[i].name,program:missing[i].id,createdAt:F.serverTimestamp()});});});g=await getAll(db,"classGroups");}}
  const [r,ts]=await Promise.all([getAll(db,"enrollments"),getAll(db,"tickets")]);if(epoch!==adminEpoch||!adminOK)return;
  groups=g.sort((a,b)=>programs.findIndex(p=>p.id===a.program)-programs.findIndex(p=>p.id===b.program)||a.name.localeCompare(b.name,"vi"));roster=r.filter(s=>s.active===true).sort((a,b)=>a.studentName.localeCompare(b.studentName,"vi"));tickets=new Map(ts.map(t=>[t.id,t]));if(!groups.some(g=>g.id===selected))selected=groups[0]?.id||"";fetched=true;paint();
 }finally{loadingAdmin=false;}}
async function refreshStudents(force=false){if(!studentAuth?.currentUser?.isAnonymous){grants=[];updateAccess();return;}if(!force&&Date.now()-lastRefresh<15000)return;
  let epoch=++studentEpoch,uid=studentAuth.currentUser.uid;lastRefresh=Date.now();
  try{let gs=await F.getDocsFromServer(F.collection(studentDb,"sessions",uid,"grants"));let out=await Promise.all(gs.docs.map(async s=>{try{let t=await F.getDocFromServer(doc(studentDb,"tickets",s.id));return t.exists()?{key:s.id,...t.data()}:null;}catch(e){if(e.code==="permission-denied")return null;throw e;}}));
    if(epoch===studentEpoch&&uid===studentAuth.currentUser?.uid){grants=out.filter(x=>x&&programs.some(p=>p.id===x.program));updateAccess();}
  }catch(e){if(epoch===studentEpoch){grants=[];updateAccess();lastRefresh=0;}throw e;}}
async function activate(data){const phone=phoneNorm(data.get("phone")),code=codeNorm(data.get("code"));if(Date.now()-lastAttempt<8000)throw Error("Vui lòng chờ 8 giây trước khi thử lại.");let key=await keyFor(phone,code);
  if(!studentAuth.currentUser)await A.signInAnonymously(studentAuth);
  let uid=studentAuth.currentUser?.uid;if(!uid||!studentAuth.currentUser.isAnonymous)throw Error("Không tạo được phiên học sinh.");
  lastAttempt=Date.now();
  try{await F.setDoc(doc(studentDb,"attempts",uid),{key,requestedAt:F.serverTimestamp()});const batch=F.writeBatch(studentDb);batch.update(doc(studentDb,"tickets",key),{usedBy:uid,usedAt:F.serverTimestamp()});batch.set(F.doc(studentDb,"sessions",uid,"grants",key),{createdAt:F.serverTimestamp()});await batch.commit();}
  catch(e){if(e.code==="permission-denied"||e.code==="not-found"){try{await refreshStudents(true);}catch{}if(!grants.some(g=>g.key===key))throw Error("Không kích hoạt được. Kiểm tra số Zalo, mã, mã đã dùng/hết hạn hoặc chờ vài giây rồi thử lại.");}else throw e;}
  await refreshStudents(true);if(!grants.some(g=>g.key===key))throw Error("Chưa xác nhận được quyền truy cập. Hãy bấm Làm mới.");paint();message("Đã kích hoạt hồ sơ. Các lớp khác trên thiết bị vẫn được giữ nguyên.");
}
function requireAdmin(){if(!adminOK||!adminAuth.currentUser)throw Error("Bạn chưa đăng nhập quản trị.");}
async function addGroup(data){requireAdmin();let name=String(data.get("name")||"").trim(),program=String(data.get("program"));if(!name||!programs.some(p=>p.id===program))throw Error("Nhập tên nhóm và chọn chương trình.");if(groups.some(g=>g.name.toLocaleLowerCase("vi")===name.toLocaleLowerCase("vi")&&g.program===program))throw Error("Nhóm lớp này đã tồn tại.");let ref=await F.addDoc(col(db,"classGroups"),{name,program,createdAt:F.serverTimestamp()});selected=ref.id;editId="";await refreshAdmin(false);message("Đã tạo nhóm lớp.");}
function studentFields(data){let studentName=String(data.get("studentName")||"").trim(),parentName=String(data.get("parentName")||"").trim(),phone=phoneNorm(data.get("phone"));if(!studentName||!parentName)throw Error("Nhập đủ tên học sinh và phụ huynh.");return {studentName,parentName,phone};}
async function saveStudent(data,editing){requireAdmin();let fields=studentFields(data),group=groups.find(g=>g.id===selected);if(!group)throw Error("Chọn nhóm lớp.");if(roster.some(s=>s.groupId===selected&&s.id!==editId&&s.phone===fields.phone&&s.studentName.toLocaleLowerCase("vi")===fields.studentName.toLocaleLowerCase("vi")))throw Error("Học sinh này đã có trong nhóm lớp.");
  if(!editing){await F.addDoc(col(db,"enrollments"),{...fields,groupId:group.id,program:group.program,active:true,currentTicket:null,code:"",expiresAt:null,createdAt:F.serverTimestamp()});}
  else{let id=editId;if(!id)throw Error("Chọn hồ sơ.");await F.runTransaction(db,async tx=>{let ref=doc(db,"enrollments",id),snap=await tx.get(ref);if(!snap.exists()||snap.data().groupId!==group.id)throw Error("Hồ sơ không còn trong nhóm.");let s=snap.data(),tref=s.currentTicket?doc(db,"tickets",s.currentTicket):null, ts=tref?await tx.get(tref):null;
    if(s.phone!==fields.phone){if(tref&&ts.exists())tx.delete(tref);tx.update(ref,{...fields,currentTicket:null,code:"",expiresAt:null});}else{tx.update(ref,fields);if(tref&&ts.exists())tx.update(tref,{studentName:fields.studentName});}});}
  editId="";await refreshAdmin(false);message(editing?"Đã lưu hồ sơ. Nếu đổi số Zalo, hãy cấp mã mới.":"Đã thêm học sinh.");
}
async function issueCode(id){requireAdmin();let s=roster.find(x=>x.id===id);if(!s)throw Error("Không tìm thấy hồ sơ.");if(s.currentTicket&&!confirm("Cấp mã mới sẽ thu hồi mã và phiên cũ của học sinh trong nhóm lớp này. Các nhóm lớp khác không thay đổi. Tiếp tục?"))return;
  let result=false;
  for(let i=0;i<5&&!result;i++){let code=randomCode(),key=await keyFor(s.phone,code);
    result=await F.runTransaction(db,async tx=>{let ref=doc(db,"enrollments",id),snap=await tx.get(ref);if(!snap.exists()||!snap.data().active)throw Error("Hồ sơ không còn hoạt động.");let current=snap.data();if(current.phone!==s.phone||current.currentTicket!==s.currentTicket)throw Error("Hồ sơ đã thay đổi. Làm mới trước khi cấp mã.");
      let grp=await tx.get(doc(db,"classGroups",current.groupId)),tref=doc(db,"tickets",key),collision=await tx.get(tref);if(!grp.exists())throw Error("Nhóm lớp không còn tồn tại.");if(collision.exists()||key===current.currentTicket)return false;let old=current.currentTicket?doc(db,"tickets",current.currentTicket):null;
      const expiresAt=F.Timestamp.fromMillis(Date.now()+7*86400000);
      if(old)tx.delete(old);
      tx.set(tref,{enrollmentId:id,groupId:current.groupId,program:grp.data().program,studentName:current.studentName,groupName:grp.data().name,expiresAt,usedBy:null,usedAt:null,createdAt:F.serverTimestamp()});
      tx.update(ref,{currentTicket:key,code,expiresAt});return true;
    });}
  if(!result)throw Error("Chưa tạo được mã duy nhất. Thử lại.");await refreshAdmin(false);message("Đã cấp mã 9 số. Mã dùng một lần, hết hạn sau 7 ngày nếu chưa kích hoạt.");
}
async function revoke(id,remove=false){requireAdmin();let s=roster.find(x=>x.id===id);if(!s)return;
 if(!confirm(remove?"Xóa vĩnh viễn hồ sơ "+s.studentName+" khỏi nhóm lớp này? Mã và quyền của nhóm khác vẫn giữ nguyên.":"Thu hồi mã và quyền của học sinh trong nhóm lớp này?"))return;
 await F.runTransaction(db,async tx=>{let ref=doc(db,"enrollments",id),snap=await tx.get(ref);if(!snap.exists())return;let current=snap.data();if(current.currentTicket)tx.delete(doc(db,"tickets",current.currentTicket));if(remove)tx.delete(ref);else tx.update(ref,{currentTicket:null,code:"",expiresAt:null});});editId="";await refreshAdmin(false);message(remove?"Đã xóa hồ sơ khỏi đúng nhóm lớp.":"Đã thu hồi quyền nhóm lớp này.");}
async function checkTeacher(user,{send=false}={}){
  const token=await user.getIdTokenResult(true);
  if(!isAdminIdentity(user,token)){await A.signOut(adminAuth);throw Error("Tài khoản này không phải quản trị viên Ms Lynk.");}
  if(!isVerifiedAdmin(user,token)){
    pendingVerification=true;paint();
    if(send){await A.sendEmailVerification(user,returnToAdmin);message("Đã gửi thư xác nhận đến email quản trị.");}
    else message("Hãy xác nhận địa chỉ email trước khi truy cập dữ liệu.");
    return false;
  }
  return true;
}
async function passwordLogin(data){
  const password=String(data.get("password")||"");
  const r=await A.signInWithEmailAndPassword(adminAuth,ADMIN,password);
  await checkTeacher(r.user);
}
async function passwordSetup(data){
  const password=String(data.get("password")||"");
  if(password.length<12||!/[a-zA-Z]/.test(password)||!/\d/.test(password))throw Error("Dùng mật khẩu ít nhất 12 ký tự, gồm chữ và số.");
  if(password!==data.get("confirm"))throw Error("Hai mật khẩu chưa khớp.");
  const r=await A.createUserWithEmailAndPassword(adminAuth,ADMIN,password);
  await checkTeacher(r.user,{send:true});
}
async function doAction(action,id){switch(action){
 case "google":{const p=new A.GoogleAuthProvider();p.setCustomParameters({prompt:"select_account",login_hint:ADMIN});const r=await A.signInWithPopup(adminAuth,p);await checkTeacher(r.user);break;}
 case "passwordReset":{await A.sendPasswordResetEmail(adminAuth,ADMIN,returnToAdmin);message("Nếu tài khoản đã được thiết lập, thư đặt mật khẩu sẽ được gửi đến email quản trị. Kiểm tra thư rác; nếu chưa từng thiết lập, chọn Lần đầu thiết lập mật khẩu.");break;}
 case "verifySend":{const user=adminAuth.currentUser;if(!user)throw Error("Hãy đăng nhập lại.");if(await checkTeacher(user))break;await A.sendEmailVerification(user,returnToAdmin);message("Đã gửi lại thư xác nhận.");break;}
 case "verifyRefresh":{const user=adminAuth.currentUser;if(!user)throw Error("Hãy đăng nhập lại.");await user.reload();if(await checkTeacher(user)){await refreshVerifiedAdmin(user);message("Đã xác nhận email và đăng nhập quản trị.");}break;}
 case "logoutAdmin":await A.signOut(adminAuth);break;
 case "logoutStudent":if(confirm("Đăng xuất khỏi tất cả hồ sơ học sinh trên thiết bị này? Lần sau cần mã mới từ giáo viên.")){await A.signOut(studentAuth);grants=[];updateAccess();paint();}break;
 case "refreshAdmin":await refreshAdmin();message("Đã làm mới danh sách.");break;
 case "refreshStudents":await refreshStudents(true);paint();message("Đã làm mới quyền truy cập.");break;
 case "edit":editId=id;paint();root.querySelector('[data-form="edit"] input')?.focus();break;
 case "cancelEdit":editId="";paint();break;
 case "issue":await issueCode(id);break;
 case "revoke":await revoke(id);break;
 case "remove":await revoke(id,true);break;
 case "copy":{requireAdmin();let s=roster.find(r=>r.id===id),t=tickets.get(s?.currentTicket);if(!t||t.usedBy||t.expiresAt.toMillis()<Date.now())throw Error("Mã không còn dùng được.");let txt="Ms Lynk’s English Class\nHọc sinh: "+s.studentName+"\nNhóm lớp: "+t.groupName+"\nSố Zalo: "+s.phone+"\nMã truy cập: "+s.code+"\nHạn dùng: "+formatDate(t.expiresAt)+"\nhttps://mslynkenglish.github.io/#lop-cua-toi";try{await navigator.clipboard.writeText(txt);message("Đã sao chép thông tin gửi phụ huynh.");}catch{message("Trình duyệt không cho sao chép tự động. Mã: "+s.code);}break;}
 }}
async function run(fn){if(busy)return;busy=true;const buttons=()=>root.querySelectorAll("button");buttons().forEach(b=>b.disabled=true);message("Đang xử lý…");try{await fn();}catch(e){message(errText(e),true);}finally{busy=false;buttons().forEach(b=>b.disabled=false);}}
root.addEventListener("submit",e=>{e.preventDefault();const form=e.target;if(!form.dataset.form)return;const data=new FormData(form),type=form.dataset.form;run(()=>type==="activate"?activate(data):type==="passwordLogin"?passwordLogin(data):type==="passwordSetup"?passwordSetup(data):type==="group"?addGroup(data):saveStudent(data,type==="edit"));});
root.addEventListener("click",e=>{const b=e.target.closest("[data-action]");if(b){e.preventDefault();run(()=>doAction(b.dataset.action,b.dataset.id));}});
root.addEventListener("change",e=>{if(e.target.id==="groupSelect"){selected=e.target.value;editId="";paint();}});
for(const type of ["copy","cut","paste","contextmenu","dragstart"]){document.addEventListener(type,e=>{if(adminOK)return;const login=e.target.closest?.('[data-form="activate"] input,[data-form="passwordLogin"] input,[data-form="passwordSetup"] input');if(login&&(type==="paste"||type==="contextmenu"))return;e.preventDefault();},true);}
window.addEventListener("mslynk:route",()=>{paint();if(route()==="quan-ly"&&adminOK&&!fetched)refreshAdmin().catch(e=>message(errText(e),true));if(!adminOK&&studentAuth?.currentUser?.isAnonymous)refreshStudents().then(()=>{if(!busy&&route()==="lop-cua-toi")paint();}).catch(e=>message(errText(e),true));});
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&!busy&&!adminOK)refreshStudents(true).then(()=>{if(route()==="lop-cua-toi")paint();}).catch(e=>message(errText(e),true));});
async function refreshVerifiedAdmin(user){
 const epoch=++adminEpoch;adminOK=false;pendingVerification=false;groups=[];roster=[];tickets.clear();fetched=false;editId="";
 try{if(user){const token=await user.getIdTokenResult();if(epoch!==adminEpoch)return;if(!isAdminIdentity(user,token)){await A.signOut(adminAuth);return;}adminOK=isVerifiedAdmin(user,token);pendingVerification=!adminOK;}}catch{}
 if(epoch!==adminEpoch)return;adminChecked=true;updateAccess();paint();if(adminOK&&route()==="quan-ly")try{await refreshAdmin();message("Đã đăng nhập quản trị.");}catch(e){message(errText(e),true);}
}
async function boot(){try{[appAPI,A,F]=await Promise.all([import(BASE+"firebase-app.js"),import(BASE+"firebase-auth.js"),import(BASE+"firebase-firestore.js")]);const teacherApp=appAPI.initializeApp(config,"mslynk-teacher"),learnerApp=appAPI.initializeApp(config,"mslynk-learner");adminAuth=A.getAuth(teacherApp);adminAuth.languageCode="vi";studentAuth=A.getAuth(learnerApp);db=F.getFirestore(teacherApp);studentDb=F.getFirestore(learnerApp);booted=true;paint();
 A.onAuthStateChanged(adminAuth,user=>refreshVerifiedAdmin(user));
 A.onAuthStateChanged(studentAuth,async user=>{studentChecked=true;if(!user||!user.isAnonymous){studentEpoch++;grants=[];updateAccess();if(route()==="lop-cua-toi"&&!busy)paint();return;}try{await refreshStudents(true);if(route()==="lop-cua-toi"&&!busy)paint();}catch(e){if(route()==="lop-cua-toi")message(errText(e),true);}});
 }catch(e){initialError="Không tải được dịch vụ Firebase. Vui lòng kiểm tra mạng và tải lại.";paint();console.error("Firebase initialization failed",e?.code||e?.name);}}
boot();
