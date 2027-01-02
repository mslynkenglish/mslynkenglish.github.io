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
const passwordField=(id,label,name,autocomplete,setup=false)=>'<div style="min-width:0"><label for="'+id+'">'+label+'</label><div style="position:relative;margin-top:6px"><input id="'+id+'" name="'+name+'" type="password" autocomplete="'+autocomplete+'"'+(setup?' minlength="12"':'')+' required style="padding-right:78px"><button type="button" data-password-toggle="'+id+'" aria-controls="'+id+'" aria-label="Hiện '+label.toLowerCase()+'" aria-pressed="false" style="position:absolute;right:5px;top:50%;transform:translateY(-50%);height:38px;min-width:60px;border:1px solid #c9df9b;border-radius:7px;background:#eff6de;color:#385c13;font:inherit;font-weight:800;cursor:pointer">Hiện</button></div></div>';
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
let worksheets=[], assigned=[], histories=[], groupAccessNames=new Map(), studentWork=new Map(), currentWork=null, assignmentError="", libraryEdit="";
const assignmentCol=(d,g)=>F.collection(d,"classGroups",g,"assignments");
const assignmentDoc=(d,g,a)=>F.doc(d,"classGroups",g,"assignments",a);
const submissionDoc=(d,g,a,e)=>F.doc(d,"classGroups",g,"assignments",a,"submissions",e);
const submissionCol=(d,g,a)=>F.collection(d,"classGroups",g,"assignments",a,"submissions");
const listDocs=async q=>(await F.getDocsFromServer(q)).docs.map(s=>({id:s.id,...s.data()}));
const dueInput=t=>{const d=t?.toDate?.()||new Date(Date.now()+7*86400000);return new Date(d.getTime()-d.getTimezoneOffset()*60000).toISOString().slice(0,16)};
const dueFrom=data=>{let d=Date.parse(String(data.get("due")||""));if(!Number.isFinite(d)||d<=Date.now())throw Error("Hạn nộp phải sau thời điểm hiện tại.");return F.Timestamp.fromMillis(d);};
const sortedWork=a=>a.sort((x,y)=>(x.source||"").localeCompare(y.source||"","vi",{numeric:true})||(x.unit||"").localeCompare(y.unit||"","vi",{numeric:true})||x.title.localeCompare(y.title,"vi",{numeric:true}));
const workState=a=>!a.active?"Đã thu hồi":a.dueAt?.toMillis?.()<=Date.now()?"Hết hạn":"Đang giao";
async function loadAssigned(){
  const g=selected, epoch=adminEpoch;
  if(!g||!adminOK)return;
  try{const a=await listDocs(assignmentCol(db,g));if(epoch===adminEpoch&&selected===g){assigned=sortedWork(a);assignmentError="";}}
  catch(e){if(epoch===adminEpoch&&selected===g){assigned=[];assignmentError=errText(e);}}
}
async function loadLibrary(){
 try{worksheets=sortedWork((await getAll(db,"worksheetLibrary")).filter(w=>!w.deleted&&!w.archived));await loadAssigned();}
 catch(e){worksheets=[];assigned=[];assignmentError=errText(e);}
}
function assignmentPanel(group){
 const available=worksheets.filter(w=>w.program===group.program);
 const activeRows=available.map(w=>{const already=assigned.some(a=>a.id===w.id);return '<label class="work-choice" data-work-row data-search="'+html([w.title,w.source,w.unit].join(" ").toLocaleLowerCase("vi"))+'"><input type="checkbox" name="work" value="'+html(w.id)+'"'+(already?' disabled':'')+'><span><strong>'+html(w.title)+'</strong><small>'+html(w.source||"Bài bổ trợ")+' · '+html(w.unit||"Không theo Unit")+(already?' · Đã có trong nhóm':'')+'</small></span></label>';}).join("");
 const existing=assigned.map(a=>'<article class="work-item"><div><strong>'+html(a.title)+'</strong><div class="access-meta">'+html(a.source)+' · '+html(a.unit)+' · '+html(formatDate(a.dueAt))+'</div><span class="access-tag">'+workState(a)+'</span></div><details><summary>Hạn nộp / trạng thái</summary><form class="access-form" data-form="updateAssignment" data-id="'+html(a.id)+'"><label>Hạn nộp<input type="datetime-local" name="due" value="'+dueInput(a.dueAt)+'" required></label><div class="access-actions"><button class="access-btn" type="submit">'+(a.active?'Lưu hạn nộp':'Mở lại bài')+'</button>'+(a.active?btn("recallAssignment","Thu hồi","danger",a.id):"")+'</div></form></details>'+btn("viewResults","Xem bài đã nộp","secondary",a.id)+'</article>').join("");
 const editor=worksheets.find(w=>w.id===libraryEdit);
 return '<section class="access-block" id="assignmentPanel"><div class="access-top"><h2>Giao bài · '+html(group.name)+'</h2><span class="access-tag">'+assigned.length+' bài</span></div>'+(assignmentError?'<p class="work-error">'+html(assignmentError)+'</p>':'')+
 '<details'+(editor?' open':'')+'><summary>'+(editor?'Sửa bài trong thư viện':'+ Tạo bài tập trong thư viện')+'</summary><p class="access-note">Tạo bài trả lời viết để giao ngay. Worksheet đã nhập xuất hiện trong danh sách bên dưới.</p><form class="access-form" data-form="saveWorksheet"><label>Tên bài tập<input name="title" maxlength="120" required value="'+html(editor?.title)+'"></label><label>Giáo trình / chủ đề<input name="source" maxlength="100" placeholder="Ví dụ: Global Success" value="'+html(editor?.source)+'"></label><label>Unit<input name="unit" maxlength="80" placeholder="Ví dụ: Unit 1" value="'+html(editor?.unit)+'"></label><label class="full">Nội dung đề bài<textarea name="prompt" rows="5" required maxlength="20000">'+html(editor?.prompt)+'</textarea></label><div class="access-actions full"><button class="access-btn" type="submit">'+(editor?'Lưu bài tập':'Thêm vào thư viện')+'</button>'+(editor?btn("cancelWorksheet","Hủy","secondary"):"")+'</div></form></details>'+
 '<form class="work-assign-form" data-form="assign"><label>Tìm theo tên bài, giáo trình hoặc Unit<input id="workSearch" placeholder="Tìm bài tập…" type="search"></label><div class="access-actions"><button type="button" class="access-btn secondary" data-select-work="all">Chọn tất cả đang hiển thị</button><button type="button" class="access-btn secondary" data-select-work="none">Bỏ chọn</button></div><div class="work-choices">'+(activeRows||'<p class="access-empty">Chưa có bài tập của chương trình này. Cô có thể tạo bài ở trên.</p>')+'</div><label>Hạn nộp<input name="due" type="datetime-local" value="'+dueInput()+'" required></label><button class="access-btn" type="submit"'+(!available.some(w=>!assigned.some(a=>a.id===w.id))?' disabled':'')+'>Giao bài đã chọn</button></form>'+
 (available.length?'<details><summary>Quản lý thư viện bài tập</summary><div class="work-list">'+available.filter(w=>w.kind!=='interactive').map(w=>'<div class="work-item"><strong>'+html(w.title)+'</strong><div class="access-meta">'+html(w.source)+' · '+html(w.unit)+'</div>'+btn("editWorksheet","Sửa nội dung","secondary",w.id)+'</div>').join("")+'</div></details>':'')+
 '<h3>Bài đã giao</h3><div class="work-list">'+(existing||'<div class="access-empty">Chưa giao bài cho nhóm lớp.</div>')+'</div><div id="assignmentResults"></div></section>';
}
async function renameGroup(data){
 requireAdmin();const g=groups.find(g=>g.id===selected),name=String(data.get("name")||"").trim();
 if(!g||!name||name.length>80)throw Error("Nhập tên nhóm hợp lệ.");
 if(groups.some(x=>x.id!==g.id&&x.program===g.program&&x.name.toLocaleLowerCase("vi")===name.toLocaleLowerCase("vi")))throw Error("Tên nhóm này đã tồn tại.");
 await F.updateDoc(doc(db,"classGroups",g.id),{name,updatedAt:F.serverTimestamp()});await refreshAdmin(false);message("Đã đổi tên nhóm; mã truy cập và quyền của học sinh vẫn giữ nguyên.");
}
async function saveWorksheet(data){
 requireAdmin();let group=groups.find(g=>g.id===selected);
 const title=String(data.get("title")||"").trim(),source=String(data.get("source")||"").trim(),unit=String(data.get("unit")||"").trim(),prompt=String(data.get("prompt")||"").trim();
 if(!group||!title||!prompt||title.length>120||source.length>100||unit.length>80||prompt.length>20000)throw Error("Nhập đủ tên bài, nội dung và giới hạn ký tự.");
 const fields={program:group.program,title,source,unit,prompt,kind:"written",updatedAt:F.serverTimestamp()};
 if(libraryEdit){const w=worksheets.find(x=>x.id===libraryEdit&&x.program===group.program);if(!w)throw Error("Bài không thuộc chương trình này.");if(!confirm("Lưu vào thư viện? Các đề đã giao giữ nguyên nội dung tại thời điểm giao."))return;await F.updateDoc(doc(db,"worksheetLibrary",w.id),fields);}
 else await F.addDoc(col(db,"worksheetLibrary"),{...fields,createdAt:F.serverTimestamp()});
 libraryEdit="";await loadLibrary();paint();message("Đã lưu bài vào thư viện.");
}
async function assignWorks(data){
 requireAdmin();const group=groups.find(g=>g.id===selected),ids=[...new Set(data.getAll("work"))],dueAt=dueFrom(data);
 if(!group||!ids.length)throw Error("Tick chọn ít nhất một bài tập.");
 if(ids.length>100)throw Error("Mỗi lần giao tối đa 100 bài.");
 const ws=ids.map(id=>worksheets.find(w=>w.id===id&&w.program===group.program));
 if(ws.some(w=>!w)||ws.some(w=>assigned.some(a=>a.id===w.id)))throw Error("Có bài không hợp lệ hoặc đã giao. Làm mới danh sách.");
 await F.runTransaction(db,async tx=>{const gs=await tx.get(doc(db,"classGroups",group.id));if(!gs.exists()||gs.data().archived)throw Error("Lớp đã lưu trữ.");const refs=ws.map(w=>assignmentDoc(db,group.id,w.id));const snapshots=await Promise.all(refs.map(r=>tx.get(r)));if(snapshots.some(s=>s.exists()))throw Error("Có bài đã giao ở thiết bị khác. Làm mới danh sách.");ws.forEach((w,i)=>tx.set(refs[i],{worksheetId:w.id,title:w.title,source:w.source,unit:w.unit,prompt:w.prompt,kind:"written",integrityVersion:1,active:true,dueAt,createdAt:F.serverTimestamp(),updatedAt:F.serverTimestamp()}));});
 await loadAssigned();paint();message("Đã giao "+ids.length+" bài cho "+group.name+".");
}
async function updateAssigned(id,data){
 requireAdmin();let a=assigned.find(x=>x.id===id);if(!a)throw Error("Không tìm thấy bài.");
 await F.updateDoc(assignmentDoc(db,selected,id),{active:true,dueAt:dueFrom(data),updatedAt:F.serverTimestamp()});await loadAssigned();paint();message("Đã cập nhật hạn nộp và mở bài.");
}
async function recallAssigned(id){
 requireAdmin();if(!assigned.some(a=>a.id===id)||!confirm("Thu hồi bài? Học sinh không thể nộp tiếp; bài đã nộp vẫn được giữ."))return;
 await F.updateDoc(assignmentDoc(db,selected,id),{active:false,updatedAt:F.serverTimestamp()});await loadAssigned();paint();message("Đã thu hồi bài.");
}
async function showResults(id){
 requireAdmin();const groupId=selected,a=assigned.find(x=>x.id===id);if(!a)return;
 const results=await listDocs(submissionCol(db,groupId,id));if(selected!==groupId)return;
 const el=root.querySelector("#assignmentResults");if(!el)return;
 const students=histories.filter(s=>s.groupId===groupId),submitted=new Map(results.map(r=>[r.id,r]));
 const resultRows=students.filter(s=>s.active||submitted.has(s.id)).map(s=>{const r=submitted.get(s.id);return '<article class="work-item"><strong>'+html(s.studentName)+(s.active?'':' (đã rời lớp)')+'</strong><div class="access-meta">'+(r?'Đã nộp · '+html(formatDate(r.submittedAt)):'Chưa nộp')+'</div>'+(r?'<div class="work-prompt">'+html(r.answer)+'</div>':'')+'</article>';}).join("");
 el.innerHTML='<h3>Kết quả · '+html(a.title)+'</h3><p>'+results.length+' bài đã nộp · Giáo viên đọc và nhận xét bài viết.</p>'+(resultRows||'<div class="access-empty">Chưa có học sinh.</div>');el.scrollIntoView({block:"nearest"});
}
async function syncStudentWork(ts,uid,epoch){
 const nextNames=new Map(),nextWork=new Map();
 // Rebuild the access index only from valid, current tickets. One group may have multiple children.
 for(const t of ts){
  if(epoch!==studentEpoch||uid!==studentAuth.currentUser?.uid)return;
  const e=F.doc(studentDb,"sessions",uid,"enrollmentAccess",t.enrollmentId),g=F.doc(studentDb,"sessions",uid,"groupAccess",t.groupId);
  try{
   const es=await F.getDocFromServer(e);if(!es.exists()||es.data().key!==t.key)await F.setDoc(e,{key:t.key});
   if(!nextNames.has(t.groupId)){
    const gs=await F.getDocFromServer(g);if(!gs.exists()||gs.data().key!==t.key)await F.setDoc(g,{key:t.key});
    const grp=await F.getDocFromServer(doc(studentDb,"classGroups",t.groupId));if(!grp.exists())continue;
    nextNames.set(t.groupId,grp.data().name);
    nextWork.set(t.groupId,sortedWork(await listDocs(F.query(assignmentCol(studentDb,t.groupId),F.where("active","==",true)))));
   }
  }catch(e){console.warn("Assignment sync",e.code||e.name);}
 }
 if(epoch===studentEpoch&&uid===studentAuth.currentUser?.uid){groupAccessNames=nextNames;studentWork=nextWork;for(const t of ts)t.groupName=nextNames.get(t.groupId)||t.groupName;if(currentWork){const t=ts.find(t=>t.key===currentWork.key);if(!t)currentWork=null;else{const latest=(nextWork.get(t.groupId)||[]).find(a=>a.id===currentWork.a.id);currentWork.a=latest||{...currentWork.a,active:false};}}}
}
function studentAssignmentList(t){
 const as=studentWork.get(t.groupId)||[];
 return '<div class="work-student-list"><h3>Bài được giao</h3>'+(as.length?as.map(a=>'<div class="work-item"><div><strong>'+html(a.title)+'</strong><div class="access-meta">'+html(a.unit)+' · Hạn: '+html(formatDate(a.dueAt))+'</div></div>'+btn("openWork",a.dueAt?.toMillis?.()<=Date.now()?"Xem trạng thái":"Làm bài","secondary",t.key+"|"+a.id)+'</div>').join(""):'<p class="access-note">Chưa có bài được giao.</p>')+'</div>';
}
function studentWorkPanel(){
 if(!currentWork)return "";
 const {a,key,result,draft}=currentWork,t=grants.find(t=>t.key===key);
 if(!t)return "";
 const closed=!a.active||a.dueAt?.toMillis?.()<=Date.now();
 return '<section class="access-block" id="studentWorkPanel"><div class="access-top"><h2>'+html(a.title)+'</h2>'+btn("closeWork","Đóng bài","secondary")+'</div><p class="access-meta">'+html(t.studentName)+' · '+html(t.groupName)+' · Hạn: '+html(formatDate(a.dueAt))+'</p><div class="work-prompt">'+html(a.prompt)+'</div>'+
 (result?'<p class="access-tag">Đã nộp · '+html(formatDate(result.submittedAt))+'</p><div class="work-prompt">'+html(result.answer)+'</div>':closed?'<p class="work-error">Đã hết hạn hoặc bài đã thu hồi. Không thể nộp thêm.</p>':'<form class="access-form" data-form="submitWork"><label class="full">Câu trả lời<textarea name="answer" rows="7" maxlength="20000" required>'+html(draft)+'</textarea></label><div class="full"><button class="access-btn" type="submit">Nộp bài cho giáo viên</button></div></form>')+'</section>';
}
async function openWork(id){
 const [key,aid]=String(id).split("|"),t=grants.find(g=>g.key===key);
 if(!t||!aid)throw Error("Không tìm thấy bài.");
 if(currentWork?.draft&&!currentWork.result&&!confirm("Đóng câu trả lời chưa nộp?"))return;
 const a=await F.getDocFromServer(assignmentDoc(studentDb,t.groupId,aid));if(!a.exists())throw Error("Bài không còn được giao.");
 const r=await F.getDocFromServer(submissionDoc(studentDb,t.groupId,aid,t.enrollmentId));
 currentWork={key,a:{id:a.id,...a.data()},result:r.exists()?r.data():null,draft:""};paint();root.querySelector("#studentWorkPanel")?.scrollIntoView({block:"start"});
}
async function submitWork(data){
 const w=currentWork,t=grants.find(t=>t.key===w?.key),answer=String(data.get("answer")||"").trim();
 if(!t||!w||w.result||!answer||answer.length>20000)throw Error("Chưa có câu trả lời hợp lệ.");
 if(!confirm("Nộp bài? Sau khi nộp sẽ không sửa được."))return;
 const ref=submissionDoc(studentDb,t.groupId,w.a.id,t.enrollmentId);
 await F.setDoc(ref,{answer,submittedAt:F.serverTimestamp()});
 const r=await F.getDocFromServer(ref);w.result=r.data();w.draft="";paint();message("Đã nộp bài cho giáo viên.");
}

const staffView=()=>adminOK&&route()!=="lop-cua-toi";
function updateAccess(){window.msAccess={role:staffView()?"admin":grants.length?"student":"guest",grants:grants.map(x=>({...x}))};document.body.classList.toggle("ms-admin",staffView());document.getElementById("studentNav").textContent=grants.length?"Lớp của tôi ("+grants.length+")":"Học sinh / phụ huynh";window.dispatchEvent(new Event("mslynk:auth"));}
function paint(){if(!["quan-ly","lop-cua-toi"].includes(route()))return;
  if(initialError){root.innerHTML='<div class="access-panel"><h1>Chưa kết nối được hệ thống lớp học</h1><p>'+html(initialError)+'</p><a class="access-link" href="">Tải lại trang</a></div>';return;}
  if(!booted){root.innerHTML='<div class="access-panel"><h1>Đang kết nối hệ thống lớp học…</h1></div>';return;}
  if(route()==="quan-ly")paintAdmin();else paintStudent();
}
function studentForm(){return '<div class="access-block" id="studentAddSection"><h2>Thêm lớp hoặc học sinh</h2><p class="access-note">Nhập số Zalo đã đăng ký và mã giáo viên cấp. Mã chung mở các lớp đã liên kết; mã riêng vẫn dùng được. Nếu có nhiều con, thêm từng hồ sơ bằng mã riêng. Không cần đăng xuất hồ sơ đang học.</p><form class="access-form" data-form="activate"><label>Số điện thoại Zalo<input name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="09xxxxxxxx" required maxlength="16"></label><label>Mã truy cập 9 số<input name="code" type="text" inputmode="numeric" autocomplete="one-time-code" placeholder="123456789" maxlength="13" required></label><div class="full"><button class="access-btn" type="submit">Thêm hồ sơ / vào lớp</button></div></form></div>';}
let selectedStudentEnrollment='',studentAddFirst=false;
function rememberedStudentEnrollment(){try{return sessionStorage.getItem('mslynk-selected-enrollment')||''}catch(_){return ''}}
function rememberStudentEnrollment(id){selectedStudentEnrollment=id;try{sessionStorage.setItem('mslynk-selected-enrollment',id)}catch(_){}}
function activeStudentProfile(){const requested=new URLSearchParams(location.search).get('class');return grants.find(t=>t.key===currentWork?.key)||grants.find(t=>t.enrollmentId===selectedStudentEnrollment)||grants.find(t=>t.groupId===requested)||grants.find(t=>t.enrollmentId===rememberedStudentEnrollment())||grants[0]||null}
function studentProfileLocked(){return !!currentWork&&(['running','starting','loading'].includes(currentWork.status)||!!currentWork.draft&&!currentWork.result)}
function chooseStudentProfile(id,library=false){
 const t=grants.find(g=>g.enrollmentId===id);if(!t)throw Error('Hồ sơ chưa được cấp quyền hoặc đã bị thu hồi.');
 if(studentProfileLocked()){message('Hãy hoàn tất hoặc đóng bài đang làm trước khi chuyển hồ sơ.',true);return;}
 if(currentWork&&currentWork.key!==t.key)currentWork=null;
 rememberStudentEnrollment(t.enrollmentId);
 studentAddFirst=false;
 mgStudySelection.set(t.program,t.enrollmentId);
 if(library){location.hash=t.program;return;}
 paint();root.querySelector('#selectedStudentWork')?.scrollIntoView({block:'nearest'});
}
function openStudentAdd(){
 if(studentProfileLocked()){message('Hãy hoàn tất hoặc đóng bài đang làm trước khi thêm hồ sơ.',true);return;}
 studentAddFirst=true;
 if(route()!=='lop-cua-toi'){location.hash='lop-cua-toi';return;}
 paint();root.querySelector('#studentAddSection')?.scrollIntoView({block:'start'});
}
function paintStudent(){
 const picked=activeStudentProfile();if(picked)rememberStudentEnrollment(picked.enrollmentId);
 const list=[...grants].sort((a,b)=>a.studentName.localeCompare(b.studentName,'vi')||a.groupName.localeCompare(b.groupName,'vi',{numeric:true})).map(t=>{const selected=t.enrollmentId===picked?.enrollmentId;return '<div class="access-profile student-choice-row'+(selected?' is-current':'')+'"><div class="student-choice-info"><span class="student-choice-avatar" aria-hidden="true">HS</span><div><strong>'+html(t.studentName)+'</strong><div class="access-meta">'+html(t.groupName)+' · '+html(programName(t.program))+'</div></div></div>'+btn('chooseStudentProfile',selected?'Đang học · Mở lớp':'Vào lớp này',selected?'secondary':'',t.enrollmentId)+'</div>'}).join('');
 const active=picked?'<section class="access-block" id="selectedStudentWork"><div class="access-top"><div><h2>'+html(picked.studentName)+'</h2><p class="access-note">'+html(picked.groupName)+' · '+html(programName(picked.program))+'</p></div>'+btn('openStudentLibrary','Thư viện tự học','secondary',picked.enrollmentId)+'</div>'+studentAssignmentList(picked)+'</section>':'';
 const showAddFirst=studentAddFirst||!grants.length;
 const addForm=studentForm()+'<span class="access-status" role="status"></span>';
 root.innerHTML='<div class="access-panel"><div class="access-top"><div><h1>'+(showAddFirst?'Đăng nhập học sinh / phụ huynh':'Chọn học sinh / lớp học')+'</h1><p class="access-note">Chọn hồ sơ của từng con. Không cần đăng xuất khi chuyển học sinh.</p></div><div class="access-actions">'+btn('openStudentAdd','＋ Thêm lớp / học sinh')+btn('refreshStudents','Làm mới','secondary')+'</div></div>'+(showAddFirst?addForm:'')+'<div class="access-block"><h2>Các lớp được cấp quyền trên thiết bị này</h2><div class="access-profile-list">'+(list||'<div class="access-empty">'+(studentChecked?'Chưa có hồ sơ được kích hoạt.':'Đang kiểm tra phiên học sinh…')+'</div>')+'</div></div>'+active+studentWorkPanel()+(showAddFirst?'':addForm)+(grants.length?'<hr class="access-divider"><p class="access-note">Chỉ đăng xuất nếu muốn xóa phiên của tất cả hồ sơ trên thiết bị. Khi đăng nhập lại cần mã mới.</p>'+btn('logoutStudent','Đăng xuất tất cả hồ sơ','secondary'):'')+'</div>';
}
function options(list,value){return list.map(g=>'<option value="'+html(g.id)+'"'+(g.id===value?' selected':'')+'>'+html(g.name)+'</option>').join("");}
function paintAdmin(){if(!adminOK){const email=html(ADMIN);root.innerHTML='<div class="access-panel"><h1>Quản lý giáo viên</h1><p>Chỉ dành cho tài khoản quản trị Ms Lynk.</p>'+ (pendingVerification?'<div class="access-block"><h2>Xác nhận địa chỉ email</h2><p>Mở hộp thư '+email+' và xác nhận địa chỉ email trước khi truy cập dữ liệu lớp. Kiểm tra cả thư rác.</p><div class="access-actions">'+btn("verifyRefresh","Tôi đã xác nhận email")+btn("verifySend","Gửi lại thư xác nhận","secondary")+btn("logoutAdmin","Đăng xuất","secondary")+'</div></div>':'<div class="access-block"><h2>Đăng nhập bằng mật khẩu</h2><form class="access-form" data-form="passwordLogin"><label>Email quản trị<input type="email" value="'+email+'" autocomplete="username" readonly></label>'+passwordField("loginPassword","Mật khẩu riêng của website","password","current-password")+'<div class="full"><button class="access-btn" type="submit">Đăng nhập</button></div></form><div class="access-actions" style="margin-top:12px">'+btn("passwordReset","Đặt/đổi mật khẩu qua email","secondary")+'</div><details style="margin-top:16px"><summary style="cursor:pointer;font-weight:800;color:#59762b">Lần đầu thiết lập mật khẩu</summary><form class="access-form" data-form="passwordSetup" style="margin-top:12px">'+passwordField("newPassword","Mật khẩu mới","password","new-password",true)+passwordField("confirmPassword","Nhập lại mật khẩu","confirm","new-password",true)+'<div class="full" id="passwordMatch" role="status" aria-live="polite" hidden style="font-size:.9rem;font-weight:800"></div><div class="full"><p class="access-note">Dùng ít nhất 12 ký tự, khác mật khẩu Gmail. Chỉ email quản trị đã xác minh mới được vào hệ thống.</p><button class="access-btn" type="submit">Thiết lập và gửi thư xác nhận</button></div></form></details></div><div class="access-block"><h2>Hoặc đăng nhập bằng Google</h2>'+btn("google","Đăng nhập bằng Google","secondary")+'<p class="access-note">Nếu cửa sổ Google bị treo, hãy đóng nó và dùng mật khẩu riêng ở trên.</p></div>')+'<p class="access-status" role="status" aria-live="polite"></p></div>';return;}
  const students=roster.filter(s=>s.groupId===selected), group=groups.find(g=>g.id===selected), edited=students.find(s=>s.id===editId);
  const records=students.map(s=>{let t=tickets.get(s.currentTicket), expired=t?.expiresAt?.toMillis?.()<Date.now(), status=!s.currentTicket?"Chưa cấp mã":t?.usedBy?"Đã kích hoạt":!t?"Mã không tồn tại":expired?"Mã đã hết hạn":"Chờ kích hoạt";return '<article class="access-student"><div><strong>'+html(s.studentName)+'</strong><div class="access-meta">PH: '+html(s.parentName||"—")+' · Zalo: '+html(s.phone)+'</div><span class="access-tag '+(t?.usedBy?"":!s.currentTicket||expired?"inactive":"warn")+'">'+status+'</span>'+(t&&!t.usedBy&&!expired?'<div class="access-code">'+html(s.code)+'</div><div class="access-meta">Hạn: '+html(formatDate(t.expiresAt))+'</div>':'')+'</div><div class="access-actions">'+btn("edit","Sửa","secondary",s.id)+btn("issue",s.currentTicket?"Cấp mã mới":"Cấp mã","",s.id)+(t&&!t.usedBy&&!expired?btn("copy","Sao chép mã","secondary",s.id):"")+(s.currentTicket?btn("revoke","Thu hồi","secondary",s.id):"")+btn("remove","Xóa khỏi lớp","danger",s.id)+'</div></article>';}).join("");
  root.innerHTML='<div class="access-panel"><div class="access-top"><div><h1>Quản lý giáo viên</h1><p class="access-note">Quản trị viên · Ms Lynk</p></div><div class="access-actions">'+btn("refreshAdmin","Làm mới","secondary")+btn("logoutAdmin","Đăng xuất","secondary")+'</div></div><span class="access-status" role="status"></span>'+(!fetched?'<div class="access-empty">Đang tải nhóm lớp…</div>':'<div class="access-block"><h2>Nhóm lớp</h2><label>Chọn nhóm lớp<select id="groupSelect" class="access-select" aria-label="Chọn nhóm lớp">'+options(groups,selected)+'</select></label>'+(group?'<details><summary>Đổi tên nhóm lớp</summary><form class="access-form" data-form="renameGroup"><label>Tên mới<input name="name" maxlength="80" required value="'+html(group.name)+'"></label><div><button class="access-btn" type="submit">Lưu tên nhóm</button></div></form></details>':'')+'<details style="margin-top:14px"><summary style="cursor:pointer;font-weight:800;color:#59762b">+ Tạo nhóm lớp mới</summary><form class="access-form" data-form="group" style="margin-top:12px"><label>Tên nhóm lớp<input name="name" placeholder="Ví dụ: Lớp 6A" required maxlength="80"></label><label>Chương trình<select name="program">'+options(programs,"lop-6")+'</select></label><div class="full"><button class="access-btn" type="submit">Tạo nhóm lớp</button></div></form></details></div>'+(group?'<div class="access-block"><h2>'+html(edited?"Sửa hồ sơ":"Thêm học sinh")+' · '+html(group.name)+'</h2><form class="access-form" data-form="'+(edited?"edit":"add")+'"><label>Họ tên học sinh<input name="studentName" required maxlength="100" value="'+html(edited?.studentName)+'"></label><label>Họ tên phụ huynh<input name="parentName" required maxlength="100" value="'+html(edited?.parentName)+'"></label><label>Số điện thoại Zalo<input name="phone" required type="tel" maxlength="16" value="'+html(edited?.phone)+'"></label><div class="access-actions"><button class="access-btn" type="submit">'+(edited?"Lưu thay đổi":"Thêm học sinh")+'</button>'+(edited?btn("cancelEdit","Hủy","secondary"):"")+'</div></form></div><div class="access-block"><div class="access-top"><h2>Danh sách học sinh · '+html(group.name)+'</h2><span class="access-tag">'+students.length+' học sinh</span></div><div class="access-roster">'+(records||'<div class="access-empty">Chưa có học sinh trong nhóm này.</div>')+'</div></div>'+assignmentPanel(group):""))+'</div>';}
const col=(d,n)=>F.collection(d,n);
const doc=(d,n,id)=>F.doc(d,n,id);
const getAll=async(d,n)=>(await F.getDocsFromServer(col(d,n))).docs.map(s=>({id:s.id,...s.data()}));
async function refreshAdmin(seed=true){if(!adminOK||loadingAdmin)return;loadingAdmin=true;let epoch=adminEpoch;try{
  let g=await getAll(db,"classGroups");
  if(seed){const missing=programs.filter(p=>!g.some(x=>x.id===p.id));if(missing.length){await F.runTransaction(db,async tx=>{const refs=missing.map(p=>doc(db,"classGroups",p.id)), snapshots=await Promise.all(refs.map(r=>tx.get(r)));snapshots.forEach((snap,i)=>{if(!snap.exists())tx.set(refs[i],{name:missing[i].name,program:missing[i].id,createdAt:F.serverTimestamp()});});});g=await getAll(db,"classGroups");}}
  const [r,ts]=await Promise.all([getAll(db,"enrollments"),getAll(db,"tickets")]);if(epoch!==adminEpoch||!adminOK)return;
  groups=g.sort((a,b)=>programs.findIndex(p=>p.id===a.program)-programs.findIndex(p=>p.id===b.program)||a.name.localeCompare(b.name,"vi"));histories=r;roster=r.filter(s=>s.active===true).sort((a,b)=>a.studentName.localeCompare(b.studentName,"vi"));tickets=new Map(ts.map(t=>[t.id,t]));if(!groups.some(g=>g.id===selected&&!g.archived))selected=groups.find(g=>!g.archived)?.id||"";await loadLibrary();if(epoch!==adminEpoch||!adminOK)return;fetched=true;paint();void bnMsCenter?.refresh();
 }finally{loadingAdmin=false;}}
async function refreshStudents(force=false){if(!studentAuth?.currentUser?.isAnonymous){grants=[];updateAccess();return;}if(!force&&Date.now()-lastRefresh<15000)return;
  let epoch=++studentEpoch,uid=studentAuth.currentUser.uid;lastRefresh=Date.now();
  try{let gs=await F.getDocsFromServer(F.collection(studentDb,"sessions",uid,"grants"));let out=await Promise.all(gs.docs.map(async s=>{try{let t=await F.getDocFromServer(doc(studentDb,"tickets",s.id));return t.exists()?{key:s.id,...t.data()}:null;}catch(e){if(e.code==="permission-denied")return null;throw e;}}));
    if(epoch===studentEpoch&&uid===studentAuth.currentUser?.uid){const valid=out.filter(x=>x&&programs.some(p=>p.id===x.program));await syncStudentWork(valid,uid,epoch);if(epoch!==studentEpoch||uid!==studentAuth.currentUser?.uid)return;grants=valid;updateAccess();}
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
async function saveStudent(data,editing){requireAdmin();let fields=studentFields(data),group=groups.find(g=>g.id===selected);if(!group)throw Error("Chọn nhóm lớp.");if(group.archived)throw Error("Lớp đã lưu trữ.");if(histories.some(s=>s.groupId===selected&&mgVisible(s)&&s.id!==editId&&s.phone===fields.phone&&mgKey(s.studentName)===mgKey(fields.studentName)))throw Error("Học sinh này đã có trong nhóm lớp.");
  if(!editing){const ref=F.doc(col(db,"enrollments"));await F.runTransaction(db,async tx=>{const g=await tx.get(doc(db,"classGroups",group.id));if(!g.exists()||g.data().archived)throw Error("Lớp đã lưu trữ.");tx.set(ref,{parentEmail:'',...fields,groupId:group.id,program:group.program,active:true,currentTicket:null,code:"",expiresAt:null,createdAt:F.serverTimestamp()});tx.update(doc(db,"classGroups",group.id),{rosterRevision:F.increment(1)});});}
  else{let id=editId;if(!id)throw Error("Chọn hồ sơ.");await F.runTransaction(db,async tx=>{let ref=doc(db,"enrollments",id),snap=await tx.get(ref),gs=await tx.get(doc(db,"classGroups",group.id));if(!gs.exists()||gs.data().archived||!snap.exists()||!mgVisible(snap.data())||snap.data().groupId!==group.id)throw Error("Hồ sơ không còn trong nhóm.");let s=snap.data(),tref=s.currentTicket?doc(db,"tickets",s.currentTicket):null, ts=tref?await tx.get(tref):null;
    if(s.phone!==fields.phone){if(tref&&ts.exists())tx.delete(tref);tx.update(ref,{...fields,currentTicket:null,sharedKey:null,code:"",expiresAt:null});}else{tx.update(ref,fields);if(tref&&ts.exists())tx.update(tref,{studentName:fields.studentName});}});}
  editId="";await refreshAdmin(false);message(editing?"Đã lưu hồ sơ. Nếu đổi số Zalo, hãy cấp mã mới.":"Đã thêm học sinh.");
}
async function issueCode(id){requireAdmin();let s=roster.find(x=>x.id===id);if(!s)throw Error("Không tìm thấy hồ sơ.");if(s.currentTicket&&!confirm("Cấp mã mới sẽ thu hồi mã và phiên cũ của học sinh trong nhóm lớp này. Các nhóm lớp khác không thay đổi. Tiếp tục?"))return;
  let result=false;
  for(let i=0;i<5&&!result;i++){let code=randomCode(),key=await keyFor(s.phone,code);
    result=await F.runTransaction(db,async tx=>{let ref=doc(db,"enrollments",id),snap=await tx.get(ref);if(!snap.exists()||!snap.data().active)throw Error("Hồ sơ không còn hoạt động.");let current=snap.data();if(current.phone!==s.phone||current.currentTicket!==s.currentTicket)throw Error("Hồ sơ đã thay đổi. Làm mới trước khi cấp mã.");
      let grp=await tx.get(doc(db,"classGroups",current.groupId)),tref=doc(db,"tickets",key),collision=await tx.get(tref),aliasCollision=mgV2?await tx.get(doc(db,"sharedInvites",key)):null;if(!grp.exists()||grp.data().archived)throw Error("Nhóm lớp không còn hoạt động.");if(collision.exists()||aliasCollision?.exists()||key===current.currentTicket)return false;let old=current.currentTicket?doc(db,"tickets",current.currentTicket):null;
      const expiresAt=F.Timestamp.fromMillis(Date.now()+7*86400000);
      if(old)tx.delete(old);
      tx.set(tref,{enrollmentId:id,groupId:current.groupId,program:grp.data().program,studentName:current.studentName,groupName:grp.data().name,expiresAt,usedBy:null,usedAt:null,createdAt:F.serverTimestamp()});
      tx.update(ref,{currentTicket:key,sharedKey:null,code,expiresAt});return true;
    });}
  if(!result)throw Error("Chưa tạo được mã duy nhất. Thử lại.");await refreshAdmin(false);message("Đã cấp mã 9 số. Mã dùng một lần, hết hạn sau 7 ngày nếu chưa kích hoạt.");
}
async function revoke(id,remove=false){requireAdmin();let s=roster.find(x=>x.id===id);if(!s)return;
 if(!confirm(remove?"Xóa hồ sơ "+s.studentName+" khỏi nhóm lớp này? Mã truy cập bị thu hồi; lịch sử bài nộp và quyền của nhóm khác vẫn giữ nguyên.":"Thu hồi mã và quyền của học sinh trong nhóm lớp này?"))return;
 await F.runTransaction(db,async tx=>{let ref=doc(db,"enrollments",id),snap=await tx.get(ref);if(!snap.exists())return;let current=snap.data();if(current.currentTicket)tx.delete(doc(db,"tickets",current.currentTicket));if(remove)tx.update(ref,{active:false,currentTicket:null,code:"",expiresAt:null,removedAt:F.serverTimestamp()});else tx.update(ref,{currentTicket:null,sharedKey:null,code:"",expiresAt:null});});editId="";await refreshAdmin(false);message(remove?"Đã xóa hồ sơ khỏi đúng nhóm lớp.":"Đã thu hồi quyền nhóm lớp này.");}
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
 case "chooseStudentProfile":return chooseStudentProfile(id);
 case "openStudentAdd":return openStudentAdd();
 case "openStudentLibrary":return chooseStudentProfile(id,true);
 case "google":{const p=new A.GoogleAuthProvider();p.setCustomParameters({prompt:"select_account",login_hint:ADMIN});const r=await A.signInWithPopup(adminAuth,p);await checkTeacher(r.user);break;}
 case "passwordReset":{await A.sendPasswordResetEmail(adminAuth,ADMIN,returnToAdmin);message("Nếu tài khoản đã được thiết lập, thư đặt mật khẩu sẽ được gửi đến email quản trị. Kiểm tra thư rác; nếu chưa từng thiết lập, chọn Lần đầu thiết lập mật khẩu.");break;}
 case "verifySend":{const user=adminAuth.currentUser;if(!user)throw Error("Hãy đăng nhập lại.");if(await checkTeacher(user))break;await A.sendEmailVerification(user,returnToAdmin);message("Đã gửi lại thư xác nhận.");break;}
 case "verifyRefresh":{const user=adminAuth.currentUser;if(!user)throw Error("Hãy đăng nhập lại.");await user.reload();if(await checkTeacher(user)){await refreshVerifiedAdmin(user);message("Đã xác nhận email và đăng nhập quản trị.");}break;}
 case "logoutAdmin":await A.signOut(adminAuth);break;
 case "logoutStudent":if(confirm("Đăng xuất khỏi tất cả hồ sơ học sinh trên thiết bị này? Lần sau cần mã mới từ giáo viên.")){await A.signOut(studentAuth);grants=[];updateAccess();paint();}break;
 case "refreshAdmin":importedCache.clear();await refreshAdmin();message("Đã làm mới danh sách.");break;
 case "refreshStudents":await refreshStudents(true);paint();message("Đã làm mới quyền truy cập.");break;
 case "editWorksheet":libraryEdit=id;paint();root.querySelector('#assignmentPanel [data-form="saveWorksheet"] input')?.focus();break;
 case "cancelWorksheet":libraryEdit="";paint();break;
 case "recallAssignment":await recallAssigned(id);break;
 case "viewResults":await showResults(id);break;
 case "openWork":await openWork(id);break;
 case "closeWork":if(!currentWork?.draft||currentWork.result||confirm("Đóng bài và bỏ câu trả lời chưa nộp?")){currentWork=null;paint();}break;
 case "edit":editId=id;paint();root.querySelector('[data-form="edit"] input')?.focus();break;
 case "cancelEdit":editId="";paint();break;
 case "issue":await issueCode(id);break;
 case "revoke":await revoke(id);break;
 case "remove":await revoke(id,true);break;
 case "copy":{requireAdmin();const s=roster.find(r=>r.id===id),t=tickets.get(s?.currentTicket);if(!s||!t||t.usedBy||t.expiresAt.toMillis()<=Date.now())throw Error("Mã không còn dùng được.");await mgCopy(mgInviteMessage(s.studentName,[groups.find(g=>g.id===s.groupId)?.name||t.groupName||'Lớp học'],s.phone,s.code,t.expiresAt),'thông tin gửi phụ huynh');break;}
 }}
async function run(fn){if(busy)return;busy=true;const buttons=[...root.querySelectorAll("button:not(:disabled)")];buttons.forEach(b=>b.disabled=true);message("Đang xử lý…");try{await fn();}catch(e){message(errText(e),true);}finally{busy=false;buttons.forEach(b=>{if(b.isConnected)b.disabled=false});}}
root.addEventListener("submit",e=>{e.preventDefault();const form=e.target;if(!form.dataset.form)return;const data=new FormData(form),type=form.dataset.form;run(()=>type==="activate"?activate(data):type==="passwordLogin"?passwordLogin(data):type==="passwordSetup"?passwordSetup(data):type==="group"?addGroup(data):type==="renameGroup"?renameGroup(data):type==="saveWorksheet"?saveWorksheet(data):type==="assign"?assignWorks(data):type==="updateAssignment"?updateAssigned(form.dataset.id,data):type==="submitWork"?submitWork(data):saveStudent(data,type==="edit"));});
root.addEventListener("click",e=>{const selectWork=e.target.closest("[data-select-work]");if(selectWork){root.querySelectorAll("[data-work-row]:not([hidden]) input:not(:disabled)").forEach(c=>c.checked=selectWork.dataset.selectWork==="all");return;}const toggle=e.target.closest("[data-password-toggle]");if(toggle){const input=document.getElementById(toggle.dataset.passwordToggle);if(input){const show=input.type==="password";input.type=show?"text":"password";toggle.textContent=show?"Ẩn":"Hiện";toggle.setAttribute("aria-pressed",String(show));toggle.setAttribute("aria-label",(show?"Ẩn ":"Hiện ")+input.labels[0].textContent.toLowerCase());}return;}const b=e.target.closest("[data-action]");if(b){e.preventDefault();run(()=>doAction(b.dataset.action,b.dataset.id));}});
root.addEventListener("input",e=>{if(e.target.id==="workSearch"){const term=e.target.value.trim().toLocaleLowerCase("vi");root.querySelectorAll("[data-work-row]").forEach(row=>{row.hidden=!row.dataset.search.includes(term);});return;}if(e.target.closest('[data-form="submitWork"]')&&currentWork){currentWork.draft=e.target.value;return;}const form=e.target.closest('[data-form="passwordSetup"]');if(!form)return;const a=form.elements.password.value,b=form.elements.confirm.value,hint=form.querySelector("#passwordMatch");hint.hidden=!b;if(b){const match=a===b;hint.textContent=match?"✓ Hai mật khẩu đã khớp.":"Hai mật khẩu chưa khớp. Bấm Hiện để kiểm tra lại.";hint.style.color=match?"#385c13":"#a23122";}});
root.addEventListener("change",e=>{if(e.target.id==="groupSelect"){selected=e.target.value;editId="";libraryEdit="";assigned=[];mgResetFilters();run(async()=>{await loadLibrary();paint();});}});
for(const type of ["copy","cut","paste","contextmenu","dragstart"]){document.addEventListener(type,e=>{if(adminOK)return;const login=e.target.closest?.('[data-form="activate"] input,[data-form="passwordLogin"] input,[data-form="passwordSetup"] input');if(login&&(type==="paste"||type==="contextmenu"))return;e.preventDefault();},true);}
document.addEventListener('click',event=>{const button=event.target.closest('[data-student-add-shortcut]');if(button){event.preventDefault();openStudentAdd();return;}if(event.target.closest('[data-student-switch-shortcut],#studentNav'))studentAddFirst=false;});
window.addEventListener("mslynk:route",()=>{if(route()!=='lop-cua-toi')studentAddFirst=false;if((window.msAccess.role==="admin")!==staffView())updateAccess();paint();if(route()==="quan-ly"&&adminOK&&!fetched)refreshAdmin().catch(e=>message(errText(e),true));if(!adminOK&&studentAuth?.currentUser?.isAnonymous)refreshStudents().then(()=>{if(!busy&&route()==="lop-cua-toi")paint();}).catch(e=>message(errText(e),true));});
document.addEventListener("visibilitychange",()=>{if(!document.hidden&&!busy&&!adminOK)refreshStudents(true).then(()=>{if(route()==="lop-cua-toi")paint();}).catch(e=>message(errText(e),true));});
async function refreshVerifiedAdmin(user){
 const epoch=++adminEpoch;adminOK=false;pendingVerification=false;groups=[];roster=[];histories=[];worksheets=[];assigned=[];libraryEdit="";tickets.clear();fetched=false;editId="";
 try{if(user){const token=await user.getIdTokenResult();if(epoch!==adminEpoch)return;if(!isAdminIdentity(user,token)){await A.signOut(adminAuth);return;}adminOK=isVerifiedAdmin(user,token);pendingVerification=!adminOK;}}catch{}
 if(epoch!==adminEpoch)return;adminChecked=true;updateAccess();paint();if(adminOK&&route()==="quan-ly")try{await refreshAdmin();message("Đã đăng nhập quản trị.");}catch(e){message(errText(e),true);}
}
async function boot(){try{[appAPI,A,F]=await Promise.all([import(BASE+"firebase-app.js"),import(BASE+"firebase-auth.js"),import(BASE+"firebase-firestore.js")]);const teacherApp=appAPI.initializeApp(config,"mslynk-teacher"),learnerApp=appAPI.initializeApp(config,"mslynk-learner");adminAuth=A.getAuth(teacherApp);adminAuth.languageCode="vi";studentAuth=A.getAuth(learnerApp);db=F.getFirestore(teacherApp);studentDb=F.getFirestore(learnerApp);booted=true;paint();
 A.onAuthStateChanged(adminAuth,user=>refreshVerifiedAdmin(user));
 A.onAuthStateChanged(studentAuth,async user=>{studentChecked=true;if(!user||!user.isAnonymous){studentEpoch++;grants=[];updateAccess();if(route()==="lop-cua-toi"&&!busy)paint();return;}try{await refreshStudents(true);if(route()==="lop-cua-toi"&&!busy)paint();}catch(e){if(route()==="lop-cua-toi")message(errText(e),true);}});
 }catch(e){initialError="Không tải được dịch vụ Firebase. Vui lòng kiểm tra mạng và tải lại.";paint();console.error("Firebase initialization failed",e?.code||e?.name);}}

// Private imported curriculum: keep all source chunks in Firebase; never publish the keys.
const NM_ORIGIN='https://ngocminhenglish.github.io/';
const gradeFor=p=>/^lop-[6-9]$/.test(p)?'grade'+p.slice(-1):'';
const gradeNum=p=>Number(gradeFor(p).slice(-1));
const topicNames=['Phát âm','Trọng âm','Thì động từ','Sự phối hợp thì','Sự hòa hợp giữa chủ ngữ và động từ','Động từ khuyết thiếu','Cụm động từ','Thức giả định','Danh động từ và động từ nguyên mẫu','Câu hỏi đuôi','So sánh','Trật tự của tính từ','Mạo từ','Cấu tạo từ','Từ chỉ số lượng','Giới từ','Liên từ','Câu bị động','Câu điều kiện','Câu tường thuật','Đảo ngữ','Mệnh đề quan hệ','Thành ngữ','Cụm từ cố định','Một số cấu trúc thông dụng'];
const versionOf=w=>Number(w.version||1)===2?2:1;
async function parseBundle(rows,n) {
 const groups=new Map(), works=new Map(), globals={},topics=new Map();
 for(const r of rows){const k=r.id.match(/^g9topic-(\d{2})-\d+$/)?r.id.slice(0,10):/^v2-\d+$/.test(r.id)?'v2':'legacy';if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r);}
 for(const [key,rs] of [...groups].sort((a,b)=>(a[0]==='legacy'?-1:a[0]==='v2'?0:1)-(b[0]==='legacy'?-1:b[0]==='v2'?0:1))){let sorted=rs.sort((a,b)=>a.index-b.index);if(sorted.some((r,i)=>r.index!==i))throw Error('Thiếu phần dữ liệu '+key);const data=JSON.parse(sorted.map(r=>r.payload).join(''));if(key.startsWith('g9topic-'))topics.set(Number(data.topic),data);
  if(key==='v2'){
   const fix=w=>({...w,id:String(w.id).startsWith('v2-')?w.id:'v2-'+w.id,version:2});
   data.worksheets=(data.worksheets||[]).map(fix);
   const m='G'+n+'_MANUAL';if(Array.isArray(data.globals?.[m]))data.globals[m]=data.globals[m].map(fix);
  }
  for(const [k,v] of Object.entries(data.globals||{})){if(k.endsWith('_MANUAL')&&Array.isArray(v)&&Array.isArray(globals[k]))globals[k]=[...new Map([...globals[k],...v].map(w=>[w.id,w])).values()];else globals[k]=v;}for(const w of data.worksheets||[])if(w.cat==='grade'+n&&w.id)works.set(w.id,w);}
 const patches=await gvPatches(rows,n);if(patches.length){const key='G'+n+'_MANUAL',result=gvCorrections([...works.values()],globals[key]||[],patches,n);if(result.rejected.length||result.applied.length!==patches.length)throw Error('Bản sửa chưa khớp kho gốc lớp '+n+'. Vui lòng đối chiếu lại.');globals[key]=result.manuals;return {works:result.works,globals,topics};}
 return {works:[...works.values()],globals,topics};
}
const importedCache=new Map();
async function readImported(program,kind,teacher=adminOK){
 const n=gradeNum(program);if(!n)return {works:[],globals:{},topics:new Map()};
 if(!teacher&&(kind!=='learning'||!grants.some(g=>g.program===program)))throw Error('Chưa được cấp quyền học liệu.');
 const d=teacher?db:studentDb,uid=teacher?adminAuth.currentUser?.uid:studentAuth.currentUser?.uid;
 const key=uid+'|'+program+'|'+kind;let existing=importedCache.get(key);if(existing)return existing;
 const promise=listDocs(F.collection(d,'curriculumImports','grade'+n,kind)).then(rows=>parseBundle(rows,n));
 importedCache.set(key,promise);promise.catch(()=>importedCache.delete(key));return promise;
}
function normalizedTask(w,program,manual=false){
 const n=gradeNum(program),v=versionOf(w),st=w.stations;
 if(!w.id||!Array.isArray(st)||!st.some(s=>s.questions?.length))return null;
 const source=w.g9Topic?'25 chuyên đề ngữ pháp':'Global Success '+n+' · Phiên bản '+v;
 const unit=w.g9Topic?'Chuyên đề '+String(w.g9Topic).padStart(2,'0')+' · '+(topicNames[w.g9Topic-1]||''):String(w.unit||('Unit '+(w['g'+n+'Unit']||'')));
 return {id:'nm-'+w.id,program,title:String(w.title||w.unit||w.id).replace(/Luyện tập chưa chấm(?: điểm)?/gi,'Luyện tập · cần giáo viên chấm'),source,unit,kind:'interactive',payload:{...w,manualAll:manual||!!w.manualAll}};
}
function importedTasks(bundle,program){
 const n=gradeNum(program),out=new Map(),add=(w,m)=>{const v=normalizedTask(w,program,m);if(v)out.set(v.id,v)};
 for(const w of bundle.works)add(w,false);
 for(const w of bundle.globals['G'+n+'_MANUAL']||[])add(w,true);
 for(const [_,p] of bundle.topics)for(const w of p.worksheets||[])add(w,false);
 return sortedWork([...out.values()]);
}
// Only allow trusted image/audio URLs or known relative paths. All original media remains on the source web.
function mediaUrl(v,kind){
 if(typeof v!=='string'||!v)return '';
 if(new RegExp('^data:'+kind+'/[a-z0-9.+-]+;base64,','i').test(v))return v;
 try{const u=new URL(v,NM_ORIGIN);return u.protocol==='https:'?u.href:''}catch{return ''}
}
const asText=v=>typeof v==='string'?v:typeof v==='number'?String(v):Array.isArray(v)?v.map(asText).join('\n'):'';
function imgMarkup(v){const src=mediaUrl(typeof v==='string'?v:v?.src||v?.url,'image');return src?'<figure class="nm-picture"><img loading="lazy" alt="Hình minh họa đề bài" src="'+html(src)+'">'+(v?.credit||v?.author?'<figcaption>'+html(v.credit||v.author)+'</figcaption>':'')+'</figure>':''}
const qFmt=v=>html(v).replace(/«([^»]+)»/g,'<u>$1</u>').replace(/\n/g,'<br>');
function mediaMarkup(s){
 const imgs=[...(Array.isArray(s.images)?s.images:s.images?[s.images]:[]),...(s.image?[s.image]:[]),...(s.pic?[s.pic]:[])];
 const audio=mediaUrl(typeof s.audio==='string'?s.audio:s.audio?.src,'audio');
 return (audio?'<div class="nm-media"><strong>🎧 Bài nghe</strong><audio controls controlsList="nodownload" preload="none" src="'+html(audio)+'"></audio></div>':'')+(s.context?'<div class="nm-passage">'+qFmt(asText(s.context))+'</div>':'')+(s.tip?'<p class="access-note">'+html(s.tip)+'</p>':'')+(s.manual&&typeof s.manual==='string'?'<p class="access-note">'+html(s.manual)+'</p>':'')+imgs.map(imgMarkup).join('');
}
function safeTheory(raw){
 if(typeof raw!=='string')return '';
 const p=new DOMParser().parseFromString(raw,'text/html'),allowed=new Set(['P','DIV','SPAN','BR','H1','H2','H3','H4','H5','B','STRONG','I','EM','U','UL','OL','LI','TABLE','THEAD','TBODY','TR','TD','TH','BLOCKQUOTE','HR','SUP','SUB','IMG']);
 function render(n){if(n.nodeType===3)return html(n.textContent);if(n.nodeType!==1)return '';if(['SCRIPT','STYLE','IFRAME','OBJECT','EMBED','FORM','INPUT','BUTTON'].includes(n.tagName))return '';if(n.tagName==='IMG')return imgMarkup(n.getAttribute('src'));const sub=[...n.childNodes].map(render).join('');if(!allowed.has(n.tagName))return sub;const tag=n.tagName.toLowerCase();if(tag==='br'||tag==='hr')return '<'+tag+'>';let attrs='';for(const a of ['colspan','rowspan'])if(/^\d{1,2}$/.test(n.getAttribute(a)||''))attrs+=' '+a+'="'+n.getAttribute(a)+'"';return '<'+tag+attrs+'>'+sub+'</'+tag+'>'}
 return [...p.body.childNodes].map(render).join('');
}
function topicMarkup(blocks){return (blocks||[]).map(b=>Array.isArray(b.table)?'<div class="nm-table"><table><tbody>'+b.table.map(row=>'<tr>'+row.map(c=>'<td>'+html(c)+'</td>').join('')+'</tr>').join('')+'</tbody></table></div>':b.p?'<p>'+(b.runs?.length?b.runs.map(r=>{let t=html(r.t);if(r.b)t='<strong>'+t+'</strong>';if(r.i)t='<em>'+t+'</em>';if(r.u)t='<u>'+t+'</u>';return t}).join(''):html(b.p))+'</p>':'').join('')}
const assetCache=new Map();
async function assetMap(path,varName){
 if(!assetCache.has(path)){const p=fetch((/^grade[6-9]-native\.js$/.test(path)?location.origin+'/':NM_ORIGIN)+path,{credentials:'omit',cache:'force-cache'}).then(r=>{if(!r.ok)throw Error('Media');return r.text()}).then(txt=>{let result={};for(const line of txt.split('\n')){let m=line.match(/^window\.([A-Za-z0-9_]+)\s*=\s*(\{.*\})\s*;\s*$/);if(m)try{result[m[1]]=JSON.parse(m[2]);continue}catch{};m=line.match(/^window\.([A-Za-z0-9_]+)=Object\.assign\(window\.[A-Za-z0-9_]+\|\|\{\},(\{.*\})\);\s*$/);if(m)try{result[m[1]]=JSON.parse(m[2]);continue}catch{};m=line.match(/window\.([A-Za-z0-9_]+)\[(\d+)\]\s*=\s*(\{.*\});\s*$/);if(m)try{(result[m[1]]??={})[m[2]]=JSON.parse(m[3])}catch{}}return result});assetCache.set(path,p);p.catch(()=>assetCache.delete(path));}
 const obj=await assetCache.get(path);return obj[varName]||{};
}
async function flashAsset(word,n,u){
 const key=String(word).toLowerCase();let own={},base={},native={};
 try{let idx=await assetMap('assets-public.js','G'+n+'_ASSET_INDEX');if(idx[u]){let m=await assetMap(idx[u],'G'+n+'_ASSETS');own=m[u]?.[key]||m[key]||{}}}catch{}
 try{let idx=await assetMap('assets-public.js','AS_FLASH_INDEX'),path=idx[word]||idx[key];if(path){let m=await assetMap(path,'AS_FLASH_ASSETS');base=m[word]||m[key]||{}}}catch{}
 for(let g=6;g<=9;g++)try{let m=await assetMap('grade'+g+'-native.js','G'+g+'_NATIVE');if(m[key]?.src)native[g]=m[key]}catch{}
 const old=base.audio||native[6],fallback=native[n]||native[9]||native[8]||native[7]||native[6];
 return {pic:n<=7?own.pic||base.pic:own.pic,audio:(n===6?old:n===7?own.audio||native[7]||old:native[n]||native[8]||native[7]||native[6]||own.audio||old)||fallback};
}
let catalogEpoch=0;
function catalogRoot(){return document.querySelector('#folderView #nm-curriculum')}
async function renderImportedCatalog(){
 const program=route(),n=gradeNum(program),view=document.getElementById('folderView'),epoch=++catalogEpoch;
 if(!n||!booted||!view||view.hidden||(!adminOK&&!grants.some(g=>g.program===program)))return;
 const placeholder=view.querySelector('.empty');if(!placeholder)return;
 placeholder.outerHTML='<section id="nm-curriculum" class="nm-library"><p role="status">Đang tải học liệu lớp '+n+'…</p></section>';
 const dest=catalogRoot();try{
  const learn=await readImported(program,'learning'),taskBundle=adminOK?await readImported(program,'tasks'):null;
  if(epoch!==catalogEpoch||route()!==program||!dest.isConnected)return;
  const tasks=taskBundle?importedTasks(taskBundle,program):[],titles=learn.globals['G'+n+'_TITLES']||[],theory=learn.globals['G'+n+'_THEORY']||{},wordform=learn.globals['G'+n+'_WORDFORM']||{},flash=learn.works.filter(w=>Array.isArray(w.flash)&&w.flash.length);
  if(!titles.length&&!flash.length&&!tasks.length&&!learn.topics.size){dest.innerHTML='<p class="access-empty">Chưa có dữ liệu lớp '+n+' trong kho riêng.</p>';return}
  let mode='vocab',display=()=>{mgStudyStop();dest.innerHTML=mgStudySelector(program)+'<div class="nm-tabs"><button data-nm-mode="vocab" class="access-btn '+(mode==='vocab'?'':'secondary')+'">Từ vựng · Flashcards</button><button data-nm-mode="grammar" class="access-btn '+(mode==='grammar'?'':'secondary')+'">Ngữ pháp</button><button data-nm-mode="tasks" class="access-btn '+(mode==='tasks'?'':'secondary')+'">Worksheet theo Unit</button>'+(n===9?'<button data-nm-mode="topics" class="access-btn '+(mode==='topics'?'':'secondary')+'">25 chuyên đề ngữ pháp</button>':'')+'</div><div id="nm-content"></div>';dest.querySelectorAll('[data-nm-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.nmMode;display()});const picker=dest.querySelector('#mg-study-profile');if(picker)picker.onchange=()=>{mgStudyStop();mgStudySelection.set(program,picker.value);display()};let body=dest.querySelector('#nm-content');
    const unitOf=w=>Number(w['g'+n+'Unit']||String(w.unit||'').match(/Unit\s*(\d+)/i)?.[1]||0);
    const unitTitle=u=>u===0?'Bổ trợ / Ôn tập':u===13?(titles[u-1]||'Review'):('Unit '+u+(titles[u-1]?' · '+titles[u-1]:''));
    const unitList=[...new Set([...titles.map((_,i)=>i+1),...flash.map(unitOf),...Object.keys(theory).map(Number),...Object.keys(wordform).map(Number)])].filter(x=>Number.isFinite(x)&&x>=0).sort((a,b)=>a-b);
    const launch=(title,markup,meta=null)=>{if(meta&&!mgStudyAllowed(program))return false;mgStudyStop();const previousScroll=window.scrollY,previousOpenUnits=[...body.querySelectorAll('details')].map(d=>[d.querySelector('summary')?.textContent,d.open]);const tracking=meta&&!adminOK;body.innerHTML='<button class="access-btn secondary" id="nm-back">‹ Quay lại danh sách</button><article class="nm-detail"><h2>'+html(title)+'</h2>'+markup+(tracking?'<p class="access-note" id="mg-study-note" role="status"></p>'+(meta.total?'':'<button type="button" class="access-btn secondary" id="mg-study-done">Em đã đọc xong</button>'):'')+'</article>';body.querySelector('#nm-back').onclick=()=>{display();for(const d of dest.querySelectorAll('#nm-content details')){const p=previousOpenUnits.find(x=>x[0]===d.querySelector('summary')?.textContent);if(p)d.open=p[1]}requestAnimationFrame(()=>window.scrollTo(0,previousScroll));};if(tracking){mgStudyStart(program,{...meta,title},body.querySelector('#mg-study-note'));const done=body.querySelector('#mg-study-done');if(done)done.onclick=()=>{mgStudyComplete();done.disabled=true}}return true;};
    if(mode==='vocab'||mode==='grammar'){
     const entries=unitList.map(u=>{const fw=flash.filter(w=>unitOf(w)===u),buttons=mode==='vocab'?fw.map(w=>'<button class="nm-lesson" data-nm-flash="'+html(w.id)+'"><b>'+html(w.title||'Học Flashcards')+'</b><small>'+w.flash.length+' thẻ từ</small></button>').join('')+(wordform[u]?'<button class="nm-lesson" data-nm-wordform="'+u+'">Word Families · Họ từ</button>':''):(theory[u]?'<button class="nm-lesson" data-nm-theory="'+u+'">Lý thuyết và ví dụ</button>':'');return buttons?'<details class="nm-unit"><summary>'+html(unitTitle(u))+'</summary>'+buttons+'</details>':''}).join('');
     body.innerHTML=entries||'<p class="access-empty">Chưa có nội dung ở mục này.</p>';
     body.querySelectorAll('[data-nm-theory]').forEach(b=>b.onclick=()=>launch(unitTitle(+b.dataset.nmTheory),safeTheory(theory[b.dataset.nmTheory]),{kind:'grammar',lesson:'unit-'+b.dataset.nmTheory+'-theory'}));
     body.querySelectorAll('[data-nm-wordform]').forEach(b=>b.onclick=()=>launch(unitTitle(+b.dataset.nmWordform)+' · Word Families',safeTheory(wordform[b.dataset.nmWordform]),{kind:'vocab',lesson:'unit-'+b.dataset.nmWordform+'-wordform'}));
     body.querySelectorAll('[data-nm-flash]').forEach(b=>b.onclick=()=>{const w=flash.find(x=>x.id===b.dataset.nmFlash);if(!w)return;let at=0,flip=false;if(!launch(w.title||w.unit,'<div id="nm-flash"></div>',{kind:'vocab',lesson:w.id,total:w.flash.length}))return;const card=body.querySelector('#nm-flash');const show=()=>{mgStudyView(at);const f=w.flash[at];card.innerHTML='<p class="access-note">Thẻ '+(at+1)+' / '+w.flash.length+'</p><button id="nm-card" class="nm-flash-card"><img class="nm-brand" src="'+html(document.getElementById('heroLogo')?.src||'')+'" alt="Ms Lynk"><span id="nm-art"></span><strong>'+html(flip?f.word:f.vi||f.meaning)+'</strong>'+(flip?'<span>'+html([f.pos,f.ipa].filter(Boolean).join(' · '))+'</span>':'')+'</button><div class="access-actions nm-flash-buttons"><button class="access-btn secondary" id="nm-prev" '+(at===0?'disabled':'')+'>‹ Trước</button><button class="access-btn" id="nm-sound" disabled>🔊 Nghe phát âm</button><button class="access-btn secondary" id="nm-next">'+(at===w.flash.length-1?'Học lại':'Tiếp ›')+'</button></div><p class="access-note" id="nm-credits"></p>';card.querySelector('#nm-card').onclick=()=>{flip=!flip;show()};card.querySelector('#nm-prev').onclick=()=>{at--;flip=false;show()};card.querySelector('#nm-next').onclick=()=>{at=(at+1)%w.flash.length;flip=false;show()};const sound=card.querySelector('#nm-sound'),art=card.querySelector('#nm-art'),credits=card.querySelector('#nm-credits');flashAsset(f.word,n,unitOf(w)).then(a=>{if(!sound.isConnected)return;if(!flip&&a.pic?.src){art.innerHTML=imgMarkup(a.pic);art.querySelector('img')?.addEventListener('error',()=>{art.textContent='Hình ảnh chưa tải được. Có thể thử lại.'})}const src=mediaUrl(a.audio?.src,'audio');if(src){sound.disabled=false;sound.onclick=()=>{const player=new Audio(src);player.play().catch(()=>{credits.textContent='Không phát được audio. Thử lại.'})};credits.textContent=[a.pic?.author,a.pic?.license,a.audio?.author,a.audio?.license].filter(Boolean).join(' · ')}else{credits.innerHTML='Chưa tải được bản thu. <a target="_blank" rel="noopener noreferrer" href="https://dictionary.cambridge.org/dictionary/english/'+encodeURIComponent(String(f.word).toLowerCase().replace(/ /g,'-'))+'">Nghe tại từ điển Cambridge</a>'}})};show()});
    }else if(mode==='topics'){
     const practiceFor=i=>(learn.topics.get(i)?.practice||[]).filter(w=>w.cat==='grade9'&&w.g9Topic===i&&w.section==='topicworksheet'&&Array.isArray(w.stations)&&w.stations.some(st=>st.questions?.length));
     const reviewFor=i=>learn.topics.get(i)?.review||[];
     body.innerHTML=[...learn.topics.entries()].sort((a,b)=>a[0]-b[0]).map(([i,p])=>'<details class="nm-unit"><summary>Chuyên đề '+i+' · '+html(topicNames[i-1])+'</summary><button class="nm-lesson" data-nm-topic="'+i+'">Lý thuyết</button>'+practiceFor(i).map((w,j)=>'<button class="nm-lesson" data-nm-practice="'+i+'|'+j+'"><b>'+html(w.title)+'</b><small>Tự luyện · Kiểm tra đáp án</small></button>').join('')+reviewFor(i).map((r,j)=>'<button class="nm-lesson" data-nm-review="'+i+'|'+j+'"><b>'+html(r.name)+'</b><small>Tự luyện · Đối chiếu đáp án</small></button>').join('')+'</details>').join('')||'<p class="access-empty">Chưa có chuyên đề được nhập.</p>';
     body.querySelectorAll('[data-nm-topic]').forEach(b=>b.onclick=()=>launch(topicNames[+b.dataset.nmTopic-1],topicMarkup(learn.topics.get(+b.dataset.nmTopic)?.theory),{kind:'grammar',lesson:'topic-'+b.dataset.nmTopic}));
     body.querySelectorAll('[data-nm-practice]').forEach(b=>b.onclick=()=>{const [i,j]=b.dataset.nmPractice.split('|').map(Number),w=practiceFor(i)[j];if(!w)return;const show=()=>{launch(w.title,'<p class="access-note">Tự luyện · Không tính vào bài giáo viên giao.</p><div id="nm-preview"></div><button class="access-btn secondary" id="nm-repractice">Làm lại</button>');mountInteractive(body.querySelector('#nm-preview'),w,{preview:true});body.querySelector('#nm-repractice').onclick=show};show()});
     body.querySelectorAll('[data-nm-review]').forEach(b=>b.onclick=()=>{const [i,j]=b.dataset.nmReview.split('|').map(Number),r=reviewFor(i)[j];if(!r)return;const show=()=>{launch(r.name,'<p class="access-note">Bài tự luận hoặc định dạng đặc biệt · Không tự tính điểm.</p>'+topicMarkup(r.questions)+'<form id="nm-review-form"><label>Bài làm của em<textarea required rows="8" placeholder="Ghi đáp án theo thứ tự câu…" style="width:100%"></textarea></label><div class="access-actions"><button class="access-btn" type="submit">Đối chiếu đáp án</button><button class="access-btn secondary" type="button" id="nm-repractice">Làm lại</button></div><div id="nm-reference" hidden></div></form>');const f=body.querySelector('#nm-review-form');f.onsubmit=e=>{e.preventDefault();const ref=f.querySelector('#nm-reference');ref.hidden=false;ref.innerHTML=r.key?.length?'<h3>Đáp án tham khảo</h3>'+topicMarkup(r.key):'<p>Chưa có key tham khảo; cần đối chiếu với giáo viên.</p>';f.querySelector('textarea').readOnly=true;f.querySelector('[type=submit]').disabled=true};f.querySelector('#nm-repractice').onclick=show};show()});
    }else if(!adminOK){body.innerHTML='<p class="access-empty">Worksheet chỉ mở khi giáo viên giao bài. <a href="#lop-cua-toi">Xem bài được giao</a></p>';}
    else{
     let by=new Map();for(const t of tasks.filter(t=>!t.payload.g9Topic)){let k=t.source+'|'+t.unit;if(!by.has(k))by.set(k,[]);by.get(k).push(t)}
     body.innerHTML='<p class="access-note">'+tasks.length+' bài trong kho riêng. Giao bài cho học sinh tại <a href="#quan-ly">Quản lý giáo viên</a>.</p>'+[...by.values()].map(rows=>'<details class="nm-unit"><summary>'+html(rows[0].source+' · '+rows[0].unit)+' <small>('+rows.length+' bài)</small></summary>'+rows.map(t=>'<button class="nm-lesson" data-nm-preview="'+html(t.id)+'">'+html(t.title)+'</button>').join('')+'</details>').join('');
    }
    body.querySelectorAll('[data-nm-preview]').forEach(b=>b.onclick=()=>{const t=tasks.find(x=>x.id===b.dataset.nmPreview);if(!t)return;launch(t.title,'<div id="nm-preview"></div>');mountInteractive(body.querySelector('#nm-preview'),t.payload,{preview:true})});
  };display();
 }catch(e){if(dest.isConnected&&epoch===catalogEpoch)dest.innerHTML='<p class="work-error">Không tải được học liệu: '+html(errText(e))+'</p><button class="access-btn" id="nm-retry">Thử lại</button>';dest.querySelector('#nm-retry')?.addEventListener('click',()=>{dest.outerHTML='<div class="empty"></div>';renderImportedCatalog()})}
}
function nAnswer(v){return String(v??'').normalize('NFKC').trim().replace(/\s+/g,' ').replace(/[’‘]/g,"'").toLowerCase()}
// Mark only the current, supplied question. Old assignments keep their own content and key.
function interactiveAnswers(q,v2){
 const possible=gvCandidates(q);
 // Old v2 keys may include a slash-separated display string and a separate list of valid responses.
 if(v2&&q.type!=='mc'&&!q.gvVerified&&Array.isArray(q.accepted)&&q.accepted.length){
  const alternatives=[...new Set(q.accepted.filter(a=>a!=null&&String(a).trim()))];
  if(alternatives.length)return alternatives;
 }
 return possible;
}
function questionResult(q,v,manual=false,v2=false){
 const values=interactiveAnswers(q,v2);
 if(manual||q.manual||!values.length)return {manual:true,weight:0};
 let correct=false;
 if(v!=null&&String(v).trim()){
  if(q.type==='mc'){
   const choices=Array.isArray(q.o)?q.o:q.options;
   // Honour case and punctuation. Legacy keys with differing case are allowed only when unambiguous.
   correct=values.some(a=>String(a)===String(v)||(!v2&&!q.gvVerified&&Array.isArray(choices)&&
    nAnswer(a)===nAnswer(v)&&choices.filter(o=>nAnswer(o)===nAnswer(v)).length===1&&choices.some(o=>String(o)===String(v))));
  }else if(q.gvVerified)correct=gvTextEqual(q,v);
  else if(v2)correct=values.some(a=>nAnswer(a).replace(/-/g,' ')===nAnswer(v).replace(/-/g,' '));
  else correct=values.some(a=>nAnswer(a)===nAnswer(v));
 }
 return {correct,expected:values.map(String).join(' / '),weight:Number(q.weight)||1};
}
function scoreInteractive(payload,answers){let score=0,total=0,manual=0;payload.stations.forEach((s,i)=>(s.questions||[]).forEach((q,j)=>{let r=questionResult(q,answers?.[i]?.[j],payload.manualAll,versionOf(payload)===2);if(r.manual)manual++;else{total+=r.weight;if(r.correct)score+=r.weight}}));return {score,total,manual}}
function mountInteractive(container,payload,opts={}){
 const stations=payload.stations||[];if(!stations.length){container.textContent='Không có câu hỏi.';return;}
 let state=opts.state||{answers:stations.map(s=>(s.questions||[]).map(()=>'')),checked:stations.map(()=>false),station:0};
 const scoring=scoreInteractive(payload,[]);const review=!!opts.result; if(review){state.answers=opts.result;state.checked=stations.map(()=>true)}
 let at=state.station||0,disableSubmit=false;const v2=versionOf(payload)===2,precheck=!v2||opts.preview||(/^grade[6-9]$/.test(payload.cat)&&payload.section==='unit');
 const redraw=()=>{const st=stations[at],checked=state.checked[at],locked=checked||review||opts.closed;const questions=st.questions||[];
 container.innerHTML=(scoring.manual?'<p class="access-note">'+(scoring.total?'Có '+scoring.manual+' câu cần giáo viên nhận xét. Điểm tự động chỉ tính trên các câu có đáp án đã xác nhận.':'Bài này do giáo viên đánh giá. Em vẫn có thể làm và nộp bài.')+'</p>':'')+'<div class="nm-progress">'+stations.map((s,i)=>'<button class="access-btn '+(i===at?'':'secondary')+'" data-nm-station="'+i+'">'+(state.checked[i]?'✓ ':'')+html(s.name||s.title||'Trạm '+(i+1))+'</button>').join('')+'</div><h3>'+html(st.name||st.title||'Trạm '+(at+1))+'</h3>'+ (st.gvBank?gvBankMarkup(st,state.answers[at],locked,'data-nm-answer',checked&&(precheck||review)):mediaMarkup(st)+questions.map((q,j)=>{const val=state.answers[at]?.[j]??'',r=questionResult(q,val,payload.manualAll,v2),choices=Array.isArray(q.o)?q.o:Array.isArray(q.options)?q.options:null;let field=choices?.length&&q.dropdown&&!choices.some(o=>/«[^»]+»/.test(gvDisplayText(o,payload,st,q)))?'<select aria-label="Chọn đáp án câu '+(j+1)+'" data-nm-answer="'+j+'" '+(locked?'disabled':'')+'><option value="">Chọn đáp án</option>'+choices.map(o=>'<option value="'+html(o)+'" '+(String(o)===val?'selected':'')+'>'+html(String(o).replace(/[«»]/g,''))+'</option>').join('')+'</select>':choices?.length?choices.map((o,k)=>'<label class="nm-option"><input type="radio" name="nm-q-'+j+'" data-nm-answer="'+j+'" value="'+html(o)+'" '+(String(o)===val?'checked ':'')+(locked?'disabled':'')+'><span>' +qFmt(gvDisplayText(o,payload,st,q))+'</span></label>').join(''):(r.manual?'<textarea data-nm-answer="'+j+'" rows="3" maxlength="1000" '+(locked?'disabled':'')+'>'+html(val)+'</textarea>':'<input data-nm-answer="'+j+'" type="text" autocomplete="off" spellcheck="false" maxlength="400" value="'+html(val)+'" placeholder="Nhập đáp án" '+(locked?'disabled':'')+'>');return '<div class="nm-question">'+(q.context&&q.context!==st.context?'<div class="nm-passage">'+qFmt(asText(q.context))+'</div>':'')+'<strong>'+( /^\s*\d+\s*[.)]/.test(q.q||q.question||'')?'':(j+1)+'. ')+qFmt(gvDisplayText(q.q||q.question||'',payload,st,q))+'</strong>'+mediaMarkup(q.context?{...q,context:''}:q)+field+((checked&&(precheck||review))?'<p class="'+(r.manual?'access-note':r.correct?'nm-right':'work-error')+'">'+(r.manual?'Câu này cần giáo viên nhận xét.':(r.correct?'✓ Chính xác':'✗ Chưa đúng')+' · Đáp án: '+qFmt(gvDisplayText(r.expected,payload,st,q)))+'</p>':'')+'</div>'}).join(''))+'<div class="access-actions"><span id="nm-answer-progress" role="status"></span>'+(!locked&&precheck?'<button class="access-btn" id="nm-check">Kiểm tra đáp án</button>':'')+(at<stations.length-1?'<button class="access-btn secondary" id="nm-next-station">Trạm tiếp theo ›</button>':'')+(!opts.preview&&!review&&!opts.closed?'<button class="access-btn" id="nm-submit" disabled>Nộp bài cho giáo viên</button>':'')+'</div>'+(review?'<p class="access-tag">'+(()=>{const r=scoreInteractive(payload,state.answers);return (r.total?r.score+'/'+r.total+' điểm tự chấm':'Đã nộp · chờ giáo viên chấm')+(r.total&&r.manual?' · '+r.manual+' câu chờ chấm':'')})()+'</p>':'');
 const progress=()=>{let count=(state.answers[at]||[]).filter(x=>String(x).trim()).length,check=container.querySelector('#nm-check'),submit=container.querySelector('#nm-submit');container.querySelector('#nm-answer-progress').textContent=checked?'✓ Đã kiểm tra và khóa':count+'/'+questions.length+' câu đã trả lời';if(check)check.disabled=count!==questions.length;if(submit)submit.disabled=disableSubmit||(precheck?!state.checked.every(Boolean):!state.answers.every(row=>row.every(x=>String(x).trim())))};
 container.querySelectorAll('[data-nm-answer]').forEach(e=>{const update=()=>{if(locked)return;state.answers[at][+e.dataset.nmAnswer]=e.value;opts.onChange?.(state);progress()};e.addEventListener(e.type==='radio'||e.tagName==='SELECT'?'change':'input',update)});
 container.querySelectorAll('[data-nm-station]').forEach(b=>b.onclick=()=>{state.station=at=Number(b.dataset.nmStation);redraw()});
 container.querySelector('#nm-next-station')?.addEventListener('click',()=>{state.station=++at;redraw()});
 container.querySelector('#nm-check')?.addEventListener('click',()=>{if(state.checked[at]||(state.answers[at]||[]).some(x=>!String(x).trim()))return;state.checked[at]=true;opts.onChange?.(state);redraw()});
 container.querySelector('#nm-submit')?.addEventListener('click',async()=>{if(disableSubmit||(precheck?!state.checked.every(Boolean):!state.answers.every(row=>row.every(x=>String(x).trim()))))return;disableSubmit=true;progress();try{const ok=await opts.submit(state.answers);if(ok===false){disableSubmit=false;progress()}}catch(e){alert(errText(e));disableSubmit=false;progress()}});
 container.querySelectorAll('img,audio').forEach(el=>el.addEventListener('error',()=>{if(!el.nextElementSibling?.classList.contains('work-error')){const msg=document.createElement('p');msg.className='work-error';msg.textContent=el.tagName==='AUDIO'?'Không tải được bài nghe. Kiểm tra kết nối và thử lại.':'Không tải được ảnh đề bài. Kiểm tra kết nối và thử lại.';el.after(msg)}}));
 progress();
 };redraw();return state;
}
// Integrate the imported worksheet library with the existing teacher and learner flows.
const baseLoadLibrary=loadLibrary,baseAssignWorks=assignWorks,baseOpenWork=openWork,baseStudentPanel=studentWorkPanel,baseShowResults=showResults,basePaint=paint;
loadLibrary=async function(){const g=groups.find(x=>x.id===selected);await baseLoadLibrary();if(!g||!gradeFor(g.program)||!adminOK)return;try{const b=await readImported(g.program,'tasks',true);if(selected===g.id)worksheets=sortedWork([...worksheets,...importedTasks(b,g.program)])}catch(e){assignmentError='Chưa tải được worksheet nhập: '+errText(e)}};
const baseSync=syncStudentWork;
syncStudentWork=async function(ts,uid,epoch){await baseSync(ts,uid,epoch);const seen=new Set();for(const t of ts){if(epoch!==studentEpoch||seen.has(t.program)||!gradeFor(t.program))continue;seen.add(t.program);const ref=F.doc(studentDb,'sessions',uid,'programAccess',t.program);try{const snap=await F.getDocFromServer(ref);if(!snap.exists()||snap.data().key!==t.key)await F.setDoc(ref,{key:t.key})}catch(e){console.warn('Program access',e.code)}}if(!adminOK&&gradeFor(route())){renderImportedCatalog()}};
const chunkText=x=>{const a=Array.from(x),rows=[];for(let i=0;i<a.length;i+=90000)rows.push(a.slice(i,i+90000).join(''));return rows};
assignWorks=async function(data){
 const ids=[...new Set(data.getAll('work'))],ws=ids.map(id=>worksheets.find(w=>w.id===id)),group=groups.find(g=>g.id===selected);
 if(ws.every(w=>w?.kind!=='interactive'))return baseAssignWorks(data);
 requireAdmin();if(!group||!ids.length||ws.some(w=>!w||w.program!==group.program)||ws.some(w=>assigned.some(a=>a.id===w.id)))throw Error('Có bài không hợp lệ hoặc đã giao.');
 if(ids.length>20)throw Error('Mỗi lần giao tối đa 20 bài tương tác.');
 const dueAt=dueFrom(data);let success=0;
 for(const w of ws){const ref=assignmentDoc(db,group.id,w.id),chunks=w.kind==='interactive'?chunkText(JSON.stringify(w.payload)):[];if(chunks.length>40||new TextEncoder().encode(chunks.join('')).length>5000000)throw Error('Bài quá lớn để giao trong một lần.');
 await F.runTransaction(db,async tx=>{const gs=await tx.get(doc(db,'classGroups',group.id));if(!gs.exists()||gs.data().archived)throw Error('Lớp đã lưu trữ.');if((await tx.get(ref)).exists())throw Error('Bài đã được giao.');tx.set(ref,{worksheetId:w.id,title:w.title,source:w.source,unit:w.unit,prompt:w.kind==='interactive'?'Worksheet tương tác':w.prompt||'',kind:w.kind,integrityVersion:1,active:true,dueAt,createdAt:F.serverTimestamp(),updatedAt:F.serverTimestamp()});chunks.forEach((payload,index)=>tx.set(F.doc(db,'classGroups',group.id,'assignments',w.id,'content',String(index).padStart(4,'0')),{index,payload}));});success++}
 await loadAssigned();paint();message('Đã giao '+success+' bài cho '+group.name+'.');
};
async function assignmentPayload(d,group,id){const rows=await listDocs(F.collection(d,'classGroups',group,'assignments',id,'content'));if(!rows.length)throw Error('Chưa có nội dung bài tập');rows.sort((a,b)=>a.index-b.index);if(rows.some((r,i)=>r.index!==i))throw Error('Thiếu phần nội dung bài');return JSON.parse(rows.map(r=>r.payload).join(''))}
// Assignment attempts: independent of the one-time login ticket in /attempts.
// Only a teacher can change a locked or interrupted attempt back to ready.
const progressDoc=(d,g,a,e)=>F.doc(d,'classGroups',g,'assignments',a,'progress',e);
const progressCol=(d,g,a)=>F.collection(d,'classGroups',g,'assignments',a,'progress');
const workClosed=w=>!w.a.active||w.a.dueAt?.toMillis?.()<=Date.now();
const refsFor=(d,g,a,e)=>({p:progressDoc(d,g,a,e),r:submissionDoc(d,g,a,e)});
async function beginAttempt(d,g,a,e){
 const {p,r}=refsFor(d,g,a,e),token=crypto.randomUUID();
 return F.runTransaction(d,async tx=>{
  const [ps,rs]=await Promise.all([tx.get(p),tx.get(r)]);
  if(rs.exists())return {status:'submitted',result:rs.data()};
  const prior=ps.exists()?ps.data():null;
  if(prior?.status==='running'){
   tx.set(p,{status:'locked',token:prior.token,updatedAt:F.serverTimestamp()});return {status:'locked',token:prior.token};
  }
  if(prior&&prior.status!=='ready')return {status:prior.status,token:prior.token};
  tx.set(p,{status:'running',token,updatedAt:F.serverTimestamp()});return {status:'running',token};
 });
}
async function lockAttempt(d,g,a,e,token){
 const p=progressDoc(d,g,a,e);
 return F.runTransaction(d,async tx=>{const snap=await tx.get(p);if(snap.exists()&&snap.data().status==='running'&&snap.data().token===token){tx.set(p,{status:'locked',token,updatedAt:F.serverTimestamp()});return true}return false});
}
async function guardedSubmit(d,g,a,e,token,answer,allowed=()=>true){
 const {p,r}=refsFor(d,g,a,e);
 return F.runTransaction(d,async tx=>{
  const [ps,rs]=await Promise.all([tx.get(p),tx.get(r)]);
  if(rs.exists())return rs.data();
  if(!allowed()||!ps.exists()||ps.data().status!=='running'||ps.data().token!==token)throw Error('Bài đã bị khóa. Vui lòng nhờ giáo viên mở lại.');
  tx.set(r,{answer,submittedAt:F.serverTimestamp()});
  tx.set(p,{status:'submitted',token,updatedAt:F.serverTimestamp()});
  return null;
 }).then(async r=>r||(await F.getDocFromServer(refsFor(d,g,a,e).r)).data());
}
const pendingLocks=new Map();
async function persistLocks(){
 for(const [k,w] of [...pendingLocks]){
  try{await lockAttempt(studentDb,w.groupId,w.a.id,w.enrollmentId,w.token);pendingLocks.delete(k)}
  catch(e){if(e.code==='permission-denied')pendingLocks.delete(k);else console.warn('Progress lock pending',e.code||e.name)}
 }
}
function interruptWork(w,reason){
 if(!w||w.result)return;
 if(w.status==='starting'){w.interrupted=true;return}
 if(w.status!=='running')return;
 w.status='locked';w.lockReason=reason;w.interrupted=true;
 pendingLocks.set(w.token,w);void persistLocks();
 if(currentWork===w&&route()==='lop-cua-toi')paint();
}
async function refreshWorkProgress(w){
 const {p,r}=refsFor(studentDb,w.groupId,w.a.id,w.enrollmentId);
 const result=await F.getDocFromServer(r);if(result.exists()){w.result=result.data();w.status='submitted';return}
 const snap=await F.getDocFromServer(p);
 w.status=snap.exists()?snap.data().status:'ready';w.token=snap.exists()?snap.data().token:'';
 // A previous running attempt was abandoned (reload/new tab). Never silently restart it.
 if(w.status==='running'){w.status='locked';w.lockReason='Phiên làm bài trước chưa kết thúc.';pendingLocks.set(w.token,w);await persistLocks()}
}
openWork=async function(id){
 const [key,aid]=String(id).split('|'),t=grants.find(g=>g.key===key);if(!t||!aid)throw Error('Không tìm thấy bài.');
 if(currentWork?.key===key&&currentWork?.a.id===aid){root.querySelector('#studentWorkPanel')?.scrollIntoView({block:'start'});return}
 if(currentWork?.status==='running'&&!confirm('Rời bài đang làm sẽ khóa bài. Tiếp tục?'))return;
 interruptWork(currentWork,'Đã chuyển sang bài khác.');
 const a=await F.getDocFromServer(assignmentDoc(studentDb,t.groupId,aid));if(!a.exists())throw Error('Bài không còn được giao.');
 const w={key,a:{id:a.id,...a.data()},groupId:t.groupId,enrollmentId:t.enrollmentId,result:null,draft:'',status:'loading'};
 currentWork=w;paint();
 try{await refreshWorkProgress(w);if(w.a.kind==='interactive')w.payload=await assignmentPayload(studentDb,t.groupId,aid)}catch(e){w.status='unavailable';w.error=errText(e)}
 if(currentWork===w){paint();root.querySelector('#studentWorkPanel')?.scrollIntoView({block:'start'})}
};
async function startCurrentWork(){
 const w=currentWork;if(!w||w.result||w.status!=='ready'||workClosed(w)||document.hidden)return;
 if(!confirm('Bắt đầu làm bài? Rời trang, chuyển tab hoặc đóng bài khi chưa nộp sẽ khóa bài và cần giáo viên mở lại.'))return;
 w.status='starting';w.interrupted=false;paint();
 try{const r=await beginAttempt(studentDb,w.groupId,w.a.id,w.enrollmentId);Object.assign(w,r);if(w.status==='running'&&(w.interrupted||document.hidden||route()!=='lop-cua-toi'||currentWork!==w))interruptWork(w,'Đã rời trang trong lúc bắt đầu.')}
 catch(e){w.status='unavailable';w.error=errText(e)}
 if(currentWork===w)paint();
}
async function finishCurrent(w,answer){
 if(w.status!=='running'||w.interrupted||document.hidden||route()!=='lop-cua-toi')throw Error('Bài đã bị khóa.');
 if(!answer||answer.length>20000)throw Error('Câu trả lời không hợp lệ hoặc vượt giới hạn.');
 const result=await guardedSubmit(studentDb,w.groupId,w.a.id,w.enrollmentId,w.token,answer,()=>w.status==='running'&&!w.interrupted&&!document.hidden&&currentWork===w);
 w.result=result;w.status='submitted';w.draft='';pendingLocks.delete(w.token);paint();message('Đã nộp bài cho giáo viên.');
}
submitWork=async function(data){
 const w=currentWork,answer=String(data.get('answer')||'').trim();
 if(!w||w.result||!answer)throw Error('Chưa có câu trả lời hợp lệ.');
 if(confirm('Nộp bài? Sau khi nộp sẽ không sửa được.'))await finishCurrent(w,answer);
};
studentWorkPanel=function(){
 const w=currentWork;if(!w)return '';
 const head='<section class="access-block" id="studentWorkPanel"><div class="access-top"><h2>'+html(w.a.title)+'</h2>'+btn('closeWork','Đóng bài','secondary')+'</div>';
 if(w.result){if(w.a.kind!=='interactive')return baseStudentPanel();return head+'<div id="nm-student-interactive"></div></section>'}
 if(workClosed(w))return head+'<p class="work-error">Bài đã hết hạn hoặc thu hồi.</p></section>';
 if(w.status==='running'){if(w.a.kind!=='interactive')return baseStudentPanel();return head+'<p class="access-note">Đang làm bài · Không chuyển tab hoặc rời trang khi chưa nộp.</p><div id="nm-student-interactive"></div></section>'}
 const status=w.status==='ready'&&(w.a.kind!=='interactive'||w.payload)?'<p>Hãy chuẩn bị trước khi bắt đầu. Nếu rời tab hoặc đóng bài khi chưa nộp, bài sẽ được khóa.</p>'+btn('startWork','Bắt đầu làm bài',''):w.status==='locked'||w.status==='submitted'?'<p class="work-error">Bài đã khóa hoặc phiên trước chưa hoàn thành. Liên hệ giáo viên để mở lại.</p>'+btn('refreshWork','Làm mới trạng thái','secondary'):w.status==='unavailable'?'<p class="work-error">'+html(w.error||'Chưa kết nối được.')+'</p>'+btn('refreshWork','Thử lại','secondary'):'<p role="status">Đang tải nội dung / trạng thái bài…</p>';
 return head+status+'</section>';
};
function mountGuardedStudent(){
 const host=root.querySelector('#nm-student-interactive'),w=currentWork;if(!host||!w?.payload||(!w.result&&w.status!=='running'))return;
 let result=null;if(w.result)try{result=JSON.parse(w.result.answer)}catch{host.textContent='Không đọc được kết quả bài đã nộp.';return}
 w.interactive=mountInteractive(host,w.payload,{state:w.interactive,result,closed:workClosed(w)||w.status!=='running',onChange:state=>{w.interactive=state;w.draft='Có câu trả lời chưa nộp'},submit:async answers=>{if(w.status!=='running'||!confirm('Nộp bài? Sau khi nộp không thể sửa.'))return false;await finishCurrent(w,JSON.stringify(answers));return true}});
}
paint=function(){basePaint();if(route()==='lop-cua-toi')mountGuardedStudent()};
const resultStatus=(p)=>p?.status==='locked'?'Đã khóa':p?.status==='running'?'Đang làm / phiên chưa kết thúc':p?.status==='ready'?'Đã mở lại':'Chưa bắt đầu';
function gvRegradeOrderResult(oldW,newW,p,r){
 if(p.splitMode!=='labelledOrder'||p.station!==0||oldW.stations?.length!==1||newW.stations?.length!==1||oldW.stations[0].questions.length!==1||!Array.isArray(r.detail)||r.detail.length!==1||r.total!==1||r.score!==0)return null;
 const old=oldW.stations[0].questions[0],d=r.detail[0],qs=newW.stations[0].questions;
 if(!old.manual||!d.manual||d.question!==old.q||d.station!==1||typeof d.answer!=='string'||qs.length<2||qs.length>6||qs.some(q=>q.manual||q.gvFormat!=='order'||!q.gvVerified||!q.a))return null;
 const labels=qs.map(q=>q.q.match(/^([A-Z])\./)?.[1]);
 if(labels.some(x=>!x)||new Set(labels).size!==labels.length)return null;
 const input=d.answer.trim(),matches=[...input.matchAll(/(?:^|[\s;])([A-Za-z])\s*[.):]\s*/g)];
 if(matches.length!==labels.length||matches[0].index!==0)return null;
 const answers=new Map();
 for(let i=0;i<matches.length;i++){
  const m=matches[i],label=m[1].toUpperCase(),value=input.slice(m.index+m[0].length,i+1<matches.length?matches[i+1].index:input.length).trim();
  if(!labels.includes(label)||answers.has(label)||!gvTextKey(value,'order'))return null;
  answers.set(label,value);
 }
 const detail=qs.map((q,i)=>({question:q.q,answer:answers.get(labels[i]),expected:(q.accepted||[q.a]).join(' / '),manual:false,correct:gvTextEqual(q,answers.get(labels[i])),station:1}));
 return {score:detail.filter(x=>x.correct).length,total:detail.length,detail};
}
async function gvLynkHistoricalPlan(payload){
 if(!adminOK||payload?.cat!=='grade6'||payload.stations?.length!==1||payload.stations[0].questions?.length!==1||!payload.stations[0].questions[0].manual)return null;
 try{
 const rows=await listDocs(F.collection(db,'curriculumImports','grade6','tasks'));
 const p=(await gvPatches(rows,6)).find(x=>x.reviewed&&x.splitMode==='labelledOrder'&&x.id===String(payload.id||'').replace(/^nm-/,''));
 if(!p)return null;const out=gvCorrections([payload],[],[p],6);
 return out.rejected.length||out.applied.length!==1?null:{old:payload,newWork:out.works[0],patch:p};
 }catch{return null}
}
function gvLynkHistoricalView(payload,answers,plan){
 if(!plan||!Array.isArray(answers)||answers.length!==1||!Array.isArray(answers[0])||answers[0].length!==1||typeof answers[0][0]!=='string')return {payload,answers};
 const r=gvRegradeOrderResult(plan.old,plan.newWork,plan.patch,{total:1,score:0,detail:[{question:plan.old.stations[0].questions[0].q,answer:answers[0][0],manual:true,station:1}]});
 return r?{payload:plan.newWork,answers:[r.detail.map(x=>x.answer)],corrected:true}:{payload,answers};
}
showResults=async function(id){
 requireAdmin();const a=assigned.find(x=>x.id===id),g=selected;if(!a)return;
 const [rs,ps,payload]=await Promise.all([listDocs(submissionCol(db,g,id)),listDocs(progressCol(db,g,id)),a.kind==='interactive'?assignmentPayload(db,g,id):Promise.resolve(null)]);
 const reviewedPlan=payload?await gvLynkHistoricalPlan(payload):null;
 if(selected!==g)return;const el=root.querySelector('#assignmentResults');if(!el)return;
 const map=new Map(rs.map(r=>[r.id,r])),progress=new Map(ps.map(r=>[r.id,r]));
 el.innerHTML='<h3>Kết quả · '+html(a.title)+'</h3><p>'+rs.length+' bài đã nộp · '+ps.filter(p=>p.status==='locked'&&!map.has(p.id)).length+' bài đã khóa</p>'+histories.filter(s=>s.groupId===g&&(s.active||map.has(s.id))).map(s=>{
 const r=map.get(s.id),pr=progress.get(s.id);
 if(!r)return '<div class="work-item"><div><strong>'+html(s.studentName)+'</strong><div class="access-meta">'+html(resultStatus(pr))+(pr?.updatedAt?' · '+html(formatDate(pr.updatedAt)):'')+'</div></div>'+(s.active&&['locked','running'].includes(pr?.status)?btn('unlockWork','Mở lại bài','secondary',id+'|'+s.id):'')+'</div>';
 if(!payload)return '<article class="work-item"><strong>'+html(s.studentName)+'</strong><div class="access-meta">Đã nộp · '+html(formatDate(r.submittedAt))+'</div><div class="work-prompt">'+html(r.answer)+'</div></article>';
 let answers;try{answers=JSON.parse(r.answer)}catch{return '<div class="work-item">'+html(s.studentName)+' · Dữ liệu bài nộp cần kiểm tra</div>'}
 const review=gvLynkHistoricalView(payload,answers,reviewedPlan),viewPayload=review.payload;answers=review.answers;const score=scoreInteractive(viewPayload,answers);
 return '<details class="nm-unit"><summary>'+html(s.studentName)+' · '+(score.total?score.score+'/'+score.total+' điểm tự chấm':'Chờ giáo viên chấm')+(score.total&&score.manual?' · Chờ chấm '+score.manual+' câu':'')+(review.corrected?' · Đã chấm lại theo key':'')+'</summary>'+viewPayload.stations.map((st,i)=>'<h4>'+html(st.name||st.title||'Trạm '+(i+1))+'</h4>'+(st.questions||[]).map((q,j)=>{const x=questionResult(q,answers?.[i]?.[j],viewPayload.manualAll,versionOf(viewPayload)===2);return '<div class="nm-question"><b>'+qFmt(gvDisplayText(q.q||q.question||'',viewPayload,st,q))+'</b><p>Học sinh: '+html(answers?.[i]?.[j])+'</p><p>'+html(x.manual?'Cần giáo viên chấm':(x.correct?'Đúng':'Sai')+' · Đáp án: '+x.expected)+'</p></div>'}).join('')).join('')+'</details>';
 }).join('');el.scrollIntoView({block:'nearest'});
};
async function unlockAttempt(d,g,a,e){
 const {p,r}=refsFor(d,g,a,e);
 await F.runTransaction(d,async tx=>{const [ps,rs]=await Promise.all([tx.get(p),tx.get(r)]);if(rs.exists())throw Error('Bài đã nộp; không thể mở lại.');if(!ps.exists()||!['running','locked'].includes(ps.data().status))throw Error('Bài không ở trạng thái cần mở lại.');tx.set(p,{status:'ready',token:crypto.randomUUID(),updatedAt:F.serverTimestamp()})});
}
const priorAction=doAction;
doAction=async function(action,id){
 if(action==='startWork')return startCurrentWork();
 if(action==='refreshWork'){const w=currentWork;if(!w)return;await persistLocks();await refreshWorkProgress(w);if(!w.payload&&w.a.kind==='interactive')w.payload=await assignmentPayload(studentDb,w.groupId,w.a.id);w.interrupted=false;w.interactive=null;w.draft='';paint();return}
 if(action==='unlockWork'){requireAdmin();const [aid,e]=String(id).split('|'),g=selected;if(!assigned.some(a=>a.id===aid)||!roster.some(s=>s.groupId===g&&s.id===e))throw Error('Không tìm thấy học sinh trong nhóm.');if(!confirm('Mở lại bài cho học sinh này? Học sinh bắt đầu một lượt mới; bài đã nộp vẫn giữ nguyên.'))return;await unlockAttempt(db,g,aid,e);await showResults(aid);message('Đã mở lại bài.');return}
 if(action==='closeWork'&&currentWork?.status==='running'){if(!confirm('Đóng bài khi chưa nộp sẽ khóa bài. Tiếp tục?'))return;interruptWork(currentWork,'Đã đóng bài.');currentWork=null;paint();return}
 if(action==='logoutStudent'&&currentWork?.status==='running'){if(!confirm('Đăng xuất sẽ khóa bài đang làm. Tiếp tục?'))return;interruptWork(currentWork,'Đã đăng xuất.');await persistLocks();currentWork=null;await A.signOut(studentAuth);grants=[];updateAccess();paint();return}
 return priorAction(action,id)
};
document.addEventListener('visibilitychange',()=>{if(document.hidden)interruptWork(currentWork,'Đã rời tab hoặc ứng dụng.');else void persistLocks()});
window.addEventListener('pagehide',()=>interruptWork(currentWork,'Đã rời trang.'));
window.addEventListener('online',()=>void persistLocks());
window.addEventListener('mslynk:route',()=>{if(route()!=='lop-cua-toi')interruptWork(currentWork,'Đã rời trang làm bài.')});

window.addEventListener('mslynk:route',renderImportedCatalog);
window.addEventListener('mslynk:auth',()=>{importedCache.clear();renderImportedCatalog()});

// Read-only administrator diagnostic; only summaries, never student data or answer keys.
async function curriculumAudit(host){
 requireAdmin();const reports=[],media=new Map(),assetFailures=[],failed=[];let tested=0;
 const report=()=>{if(!host.isConnected)return;host.textContent=JSON.stringify({classes:reports,media:{unique:media.size,tested,failed:failed.length,failures:failed.slice(0,45)},assetErrors:assetFailures.slice(0,30)},null,2)};
 function add(src,kind,ref){if(!src)return;const url=mediaUrl(src,kind);if(!url){failed.push({kind,ref,error:'URL không hợp lệ'});return}let rec=media.get(url);if(!rec)media.set(url,{kind,ref});}
 function scan(node,ref,r){
  if(!node||typeof node!=='object')return;
  const pics=[...(Array.isArray(node.images)?node.images:node.images?[node.images]:[]),...(node.image?[node.image]:[]),...(node.pic?[node.pic]:[])];
  for(const p of pics){r.worksheetImages++;add(typeof p==='string'?p:p?.src||p?.url,'image',ref)}
  if(node.audio){r.worksheetAudio++;add(typeof node.audio==='string'?node.audio:node.audio?.src,'audio',ref)}
 }
 for(let n=6;n<=9;n++){
  const r={grade:n,flashcards:0,flashUnits:[],grammarUnits:0,wordformUnits:0,topics:0,worksheets:0,versions:{v1:0,v2:0,topic:0},stations:0,questions:0,manual:0,verifiedQuestions:0,scoreChecks:0,scoreFailures:0,worksheetImages:0,worksheetAudio:0,flashImages:0,flashAudio:0,missingFlashAudio:[],flashWithoutImage:0,missingListening:[],invalidQuestions:[],tooLarge:[],types:{}};reports.push(r);report();
  try{
   const program='lop-'+n,[l,t]=await Promise.all([readImported(program,'learning',true),readImported(program,'tasks',true)]);
   r.grammarUnits=Object.keys(l.globals['G'+n+'_THEORY']||{}).length;r.wordformUnits=Object.keys(l.globals['G'+n+'_WORDFORM']||{}).length;r.topics=l.topics.size;
   const tasks=importedTasks(t,program);r.worksheets=tasks.length;
   for(const w of tasks){const p=w.payload,key=p.g9Topic?'topic':'v'+versionOf(p);r.versions[key]++;r.stations+=p.stations.length;const bytes=new TextEncoder().encode(JSON.stringify(p)).length;if(bytes>5000000||chunkText(JSON.stringify(p)).length>40)r.tooLarge.push(w.id);
    p.stations.forEach((st,i)=>{const ref=w.id+' / '+(i+1);scan(st,ref,r);if(/(?:^|[.·:]\s*)listen(?:ing)?\b/i.test(st.name||st.title||'')&&!st.audio&&!p.audio&&!st.questions?.some(q=>q.audio))r.missingListening.push(ref);
     for(const [j,q] of (st.questions||[]).entries()){r.questions++;scan(q,ref+' / '+(j+1),r);const type=q.type||(q.o?'mc':q.manual?'manual':'text');r.types[type]=(r.types[type]||0)+1;const result=questionResult(q,q.a,p.manualAll,versionOf(p)===2);if(result.manual)r.manual++;
      if(q.gvVerified)r.verifiedQuestions++;
      const opts=q.o||q.options;
      if(!result.manual){
       const isV2=versionOf(p)===2,answers=interactiveAnswers(q,isV2),checks=[...answers.map(v=>[v,true]),['',false],['[MSL-INVALID-9827]',false]];
       if(q.type==='mc'&&Array.isArray(opts)&&opts.some(o=>answers.some(a=>String(a)===String(o))))for(const o of opts)checks.push([o,answers.some(a=>String(a)===String(o))]);
       r.scoreChecks+=checks.length;
       const failed=checks.map(([v,want])=>questionResult(q,v,p.manualAll,isV2).correct!==want).some(Boolean);
       if(failed){r.scoreFailures++;r.invalidQuestions.push({ref:ref+' / '+(j+1),reason:'Cần kiểm tra cách chấm câu đúng, sai hoặc bỏ trống.'});}
      }
      if(!result.manual&&Array.isArray(opts)&&opts.length&&!opts.some(x=>questionResult(q,x,p.manualAll,versionOf(p)===2).correct))r.invalidQuestions.push({ref:ref+' / '+(j+1),reason:'đáp án không có trong lựa chọn'});if(!q.q&&!q.question&&!q.image&&!q.images)r.invalidQuestions.push({ref:ref+' / '+(j+1),reason:'thiếu câu hỏi'});}
    });
   }
   for(const w of l.works.filter(w=>Array.isArray(w.flash)&&w.flash.length)){const u=Number(w['g'+n+'Unit']||String(w.unit||'').match(/Unit\s*(\d+)/i)?.[1]||0);r.flashUnits.push(u);
    for(const f of w.flash){r.flashcards++;let a=await flashAsset(f.word,n,u);if(a.pic?.src){r.flashImages++;add(a.pic.src,'image','Lớp '+n+' Unit '+u+' '+f.word)}else r.flashWithoutImage++;
     if(a.audio?.src){r.flashAudio++;add(a.audio.src,'audio','Lớp '+n+' Unit '+u+' '+f.word)}else r.missingFlashAudio.push(String(f.word));
    }report();
   }
  }catch(e){r.error=errText(e)}report();
 }
 const entries=[...media.entries()];await Promise.all(Array.from({length:12},async(_,i)=>{for(let k=i;k<entries.length;k+=12){if(!host.isConnected||!adminOK)return;const [src,m]=entries[k];const ok=await new Promise(resolve=>{let el=m.kind==='image'?new Image():new Audio();let done=false;const finish=(ok)=>{if(done)return;done=true;clearTimeout(timer);el.onload=el.onloadedmetadata=el.onerror=null;el.removeAttribute('src');if(m.kind==='audio')el.load();resolve(ok)};const timer=setTimeout(()=>finish(false),12000);el.onerror=()=>finish(false);if(m.kind==='image')el.onload=()=>finish(el.naturalWidth>0);else{el.preload='metadata';el.onloadedmetadata=()=>finish(Number.isFinite(el.duration)&&el.duration>0)}el.src=src});tested++;if(!ok)failed.push({...m,error:'không tải/giải mã được'});if(tested%20===0)report()}}));report();host.insertAdjacentText('beforebegin','Kiểm kê hoàn tất. ');
}
async function auditMarking(host){
 requireAdmin();const report=[];
 for(let n=6;n<=9;n++){const r={grade:n,worksheets:0,manualWorksheets:0,manualQuestions:0,choiceWithoutKey:0,choiceWithMatchingKey:0,choiceWithUnmatchedKey:0,writtenWithoutKey:0,writtenWithKey:0,manualByWorksheet:0,manualByQuestion:0,practiceTopics:0,practiceExercises:0,referenceExercises:0,affected:[]};report.push(r);
  try{const program='lop-'+n,[tasks,learning]=await Promise.all([readImported(program,'tasks',true),readImported(program,'learning',true)]);const ws=importedTasks(tasks,program);r.worksheets=ws.length;
   for(const w of ws){const p=w.payload;let manual=0;for(const st of p.stations)for(const q of st.questions||[]){if(!questionResult(q,q.a,p.manualAll,versionOf(p)===2).manual)continue;manual++;r.manualQuestions++;if(p.manualAll)r.manualByWorksheet++;else if(q.manual)r.manualByQuestion++;const values=gvCandidates(q);const choices=q.o||q.options;const matching=Array.isArray(choices)&&choices.some(o=>values.some(v=>nAnswer(v)===nAnswer(o)));if(Array.isArray(choices)&&choices.length){if(!values.length)r.choiceWithoutKey++;else if(matching)r.choiceWithMatchingKey++;else r.choiceWithUnmatchedKey++}else if(values.length)r.writtenWithKey++;else r.writtenWithoutKey++}if(manual){r.manualWorksheets++;r.affected.push({id:w.id,title:w.title,manual})}}
   r.practiceTopics=learning.topics.size;for(const p of learning.topics.values()){r.practiceExercises+=(p.practice||[]).length;r.referenceExercises+=(p.review||[]).length}
  }catch(e){r.error=errText(e)}host.textContent=JSON.stringify(report,null,2)
 }
}
async function runIntegrityQA(host){
 requireAdmin();const out=[],tag=crypto.randomUUID(),g='nmtest-'+tag,e='nmtest-'+tag,a='nmtest-worksheet',phone='0000000000',code=randomCode(),key=await keyFor(phone,code);
 let testApp,auth,sd,uid,setup=false;const refs=[];
 const log=s=>{out.push(s);host.textContent=out.join('\n')};
 const expectDenied=async(fn,label)=>{try{await fn()}catch(e){if(e.code==='permission-denied'){log('✓ '+label);return}throw e}throw Error('Quy tắc cho phép thao tác đáng lẽ phải bị từ chối: '+label)};
 const payload={title:'Bài kiểm thử',version:1,stations:[{name:'Trạm 1',questions:[{q:'A test question',o:['yes','no'],a:'yes',type:'mc'},{q:'Write a word',a:'apple'}]}]};
 const groupRef=doc(db,'classGroups',g),enrollRef=doc(db,'enrollments',e),ticketRef=doc(db,'tickets',key),asRef=assignmentDoc(db,g,a),chunkRef=F.doc(db,'classGroups',g,'assignments',a,'content','0000'),pRef=progressDoc(db,g,a,e),rRef=submissionDoc(db,g,a,e);
 try{
  testApp=appAPI.initializeApp(config,'mslynk-qa-'+tag);auth=A.getAuth(testApp);await A.setPersistence(auth,A.inMemoryPersistence);sd=F.getFirestore(testApp);
  const exp=F.Timestamp.fromMillis(Date.now()+3600000),batch=F.writeBatch(db);
  batch.set(groupRef,{name:'TEST tự động (không phải lớp thật)',program:'lop-6',test:true,createdAt:F.serverTimestamp()});
  batch.set(enrollRef,{studentName:'Học sinh TEST',parentName:'Phụ huynh TEST',phone,groupId:g,program:'lop-6',active:true,currentTicket:key,code,expiresAt:exp,createdAt:F.serverTimestamp()});
  batch.set(ticketRef,{enrollmentId:e,groupId:g,program:'lop-6',studentName:'Học sinh TEST',groupName:'TEST tự động',expiresAt:exp,usedBy:null,usedAt:null,createdAt:F.serverTimestamp()});
  batch.set(asRef,{worksheetId:a,title:'Bài kiểm thử',source:'TEST',unit:'TEST',prompt:'Worksheet tương tác',kind:'interactive',integrityVersion:1,active:true,dueAt:exp,createdAt:F.serverTimestamp(),updatedAt:F.serverTimestamp()});
  batch.set(chunkRef,{index:0,payload:JSON.stringify(payload)});await batch.commit();setup=true;log('✓ Nhóm, hồ sơ, mã 9 số, bài giao giả đã tạo.');
  uid=(await A.signInAnonymously(auth)).user.uid;
  const grantRef=F.doc(sd,'sessions',uid,'grants',key),enAccess=F.doc(sd,'sessions',uid,'enrollmentAccess',e),groupAccess=F.doc(sd,'sessions',uid,'groupAccess',g),attemptRef=doc(sd,'attempts',uid);
  refs.push(F.doc(db,'sessions',uid,'grants',key),F.doc(db,'sessions',uid,'enrollmentAccess',e),F.doc(db,'sessions',uid,'groupAccess',g),doc(db,'attempts',uid));
  await expectDenied(()=>F.getDocFromServer(assignmentDoc(sd,g,a)),'Học sinh chưa kích hoạt không đọc được bài');
  await F.setDoc(attemptRef,{key,requestedAt:F.serverTimestamp()});const b=F.writeBatch(sd);b.update(doc(sd,'tickets',key),{usedBy:uid,usedAt:F.serverTimestamp()});b.set(grantRef,{createdAt:F.serverTimestamp()});await b.commit();
  await F.setDoc(enAccess,{key});await F.setDoc(groupAccess,{key});log('✓ Kích hoạt mã một lần và cấp đúng quyền.');
  const q=await F.getDocsFromServer(F.query(assignmentCol(sd,g),F.where('active','==',true)));if(q.docs.length!==1)throw Error('Danh sách bài giao không đúng.');
  const read=await assignmentPayload(sd,g,a);if(read.title!==payload.title)throw Error('Nội dung bài khác.');log('✓ Học sinh đọc đúng đề được giao.');
  const rawSubmission=()=>F.setDoc(submissionDoc(sd,g,a,e),{answer:'[]',submittedAt:F.serverTimestamp()});
  await expectDenied(rawSubmission,'Không thể nộp trước khi bắt đầu');
  const attempt=await beginAttempt(sd,g,a,e);if(attempt.status!=='running')throw Error('Không bắt đầu được.');log('✓ Bắt đầu lượt làm.');
  await lockAttempt(sd,g,a,e,attempt.token);if((await F.getDocFromServer(progressDoc(sd,g,a,e))).data().status!=='locked')throw Error('Không khóa được.');
  await expectDenied(rawSubmission,'Không thể nộp khi đã khóa');
  await expectDenied(()=>F.setDoc(progressDoc(sd,g,a,e),{status:'ready',token:crypto.randomUUID(),updatedAt:F.serverTimestamp()}),'Học sinh không thể tự mở khóa');
  await unlockAttempt(db,g,a,e);const next=await beginAttempt(sd,g,a,e);if(next.status!=='running'||next.token===attempt.token)throw Error('Không mở lại được.');log('✓ Giáo viên mở lại; học sinh bắt đầu lượt mới.');
  const score=scoreInteractive(read,[['yes','apple']]);if(score.score!==2||score.total!==2)throw Error('Điểm bài giả không đúng.');
  const result=await guardedSubmit(sd,g,a,e,next.token,JSON.stringify([['yes','apple']]));if(!result.answer)throw Error('Không có bài nộp.');log('✓ Nộp bài 2/2 điểm, trạng thái đã nộp.');
  const saved=await F.getDocFromServer(rRef),status=await F.getDocFromServer(pRef);if(!saved.exists()||status.data().status!=='submitted')throw Error('Giáo viên chưa nhận kết quả.');
  await expectDenied(rawSubmission,'Không thể ghi đè bài đã nộp');
  if(scoreInteractive(read,JSON.parse(saved.data().answer)).score!==2)throw Error('Điểm giáo viên không khớp.');log('✓ Giáo viên nhận đúng bài làm và điểm.');
 }catch(e){log('✗ Kiểm thử chưa đạt: '+errText(e));throw e}
 finally{
  try{if(setup){const clean=F.writeBatch(db);[rRef,pRef,chunkRef,asRef,ticketRef,enrollRef,groupRef,...refs].forEach(ref=>clean.delete(ref));await clean.commit();log('✓ Đã dọn toàn bộ dữ liệu nhóm TEST.')}}
  catch(e){log('✗ Chưa dọn được nhóm TEST ID '+g+': '+errText(e))}
  try{if(auth?.currentUser)await A.deleteUser(auth.currentUser);if(testApp)await appAPI.deleteApp(testApp)}catch(e){log('! Phiên xác thực giả chưa dọn được: '+errText(e))}
 }
}

function exportCSV(rows,filename){
 // A spreadsheet should treat question text as literal text, never as a formula.
 const quote=v=>{const s=String(v??'');return '"'+(/^[=+@\-\t\r]/.test(s)?"'"+s:s).replace(/"/g,'""')+'"'};
 const blob=new Blob(['\ufeff'+rows.map(r=>r.map(quote).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'});
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
}
async function exportMissingMC(host){
 requireAdmin();
 const missing=[],known=new Map();
 const values=q=>gvCandidates(q);
 const hasMedia=x=>!!(x.audio||x.image||x.images?.length||x.pic);
 const sig=(st,q,choices)=>{
  const question=q.q||q.question||'';if(hasMedia(st)||hasMedia(q)||String(question).replace(/^\s*\d+[.)]?\s*/,'').trim().length<6)return '';
  return JSON.stringify([nAnswer(st.name),nAnswer(asText(st.context)),nAnswer(asText(st.tip)),nAnswer(question),nAnswer(asText(q.context)),choices.map(nAnswer).sort()]);
 };
 for(let n=6;n<=9;n++){
  const program='lop-'+n,tasks=importedTasks(await readImported(program,'tasks',true),program);
  for(const w of tasks)for(const [i,st] of w.payload.stations.entries())for(const [j,q] of (st.questions||[]).entries()){
   const choices=q.o||q.options;if(!Array.isArray(choices)||!choices.length)continue;
   const v=values(q),r=questionResult(q,q.a,w.payload.manualAll,versionOf(w.payload)===2),signature=sig(st,q,choices);
   const ref={grade:n,source:w.source,unit:w.unit,title:w.title,id:w.id,station:st.name||st.title||'Trạm '+(i+1),stationNum:i+1,questionNum:j+1,question:String(q.q||q.question||''),choices:choices.map(String),context:asText(st.context)||'',media:[(st.audio||q.audio)?'Audio':'',(hasMedia(st)||hasMedia(q))&&!st.audio&&!q.audio?'Hình / media':''].filter(Boolean).join(', '),flag:w.payload.manualAll?'Cả worksheet được nguồn đánh dấu chưa tự chấm':q.manual?'Câu được nguồn đánh dấu chưa tự chấm':'Không có giá trị key'};
   if(r.manual&&!v.length)missing.push({ref,signature});
   if(!r.manual&&signature){const matches=choices.filter(o=>questionResult(q,o,w.payload.manualAll,versionOf(w.payload)===2).correct);if(matches.length===1){const key=nAnswer(matches[0]),m=known.get(signature)||new Map();if(!m.has(key))m.set(key,{answer:matches[0],ref:n+' / '+w.id+' / trạm '+(i+1)+' / câu '+(j+1)});known.set(signature,m)}}
  }
  host.textContent='Đang kiểm tra lớp '+n+' · Đã tìm '+missing.length+' câu trắc nghiệm thiếu key.';
 }
 const rows=[['Lớp','Nguồn / phiên bản','Unit / chuyên đề','Tên bài','ID bài','Trạm / dạng bài','STT trạm','STT câu trong trạm','Câu hỏi (nguyên văn đã nhập)','Các phương án (nguyên văn đã nhập)','Ngữ cảnh chung','Ảnh / audio','Tình trạng dữ liệu','Kết quả tìm câu trùng','Đáp án ứng viên (chưa xác nhận)','Tham chiếu câu có key']];
 let matched=0,ambiguous=0;
 for(const {ref:r,signature} of missing){
  const m=signature?known.get(signature):null;let status='Không tìm thấy câu trùng đủ điều kiện trong kho bài đã chấm',answer='',reference='';
  if(m?.size===1){const x=[...m.values()][0];matched++;status='Có câu trùng đề, ngữ cảnh và phương án trong kho tự chấm; cần xác nhận';answer=x.answer;reference=x.ref}
  else if(m?.size>1){ambiguous++;status='Có nhiều key khác nhau cho câu tương tự; cần kiểm tra gốc'}
  rows.push([r.grade,r.source,r.unit,r.title,r.id,r.station,r.stationNum,r.questionNum,r.question,r.choices.join(' | '),r.context,r.media,r.flag+'; trường đáp án rỗng',status,answer,reference]);
 }
 exportCSV(rows,'Ms_Lynk_Trac_nghiem_thieu_key.csv');
 host.textContent=JSON.stringify({total:missing.length,byGrade:Object.fromEntries([6,7,8,9].map(n=>[n,missing.filter(x=>x.ref.grade===n).length])),matchedCandidates:matched,ambiguousCandidates:ambiguous,note:'Danh sách chỉ cho quản trị. Không thay đổi câu hỏi hoặc key gốc.'},null,2);
}

function mountAudit(){if(!adminOK||route()!=='quan-ly'||!new URLSearchParams(location.search).has('kiem-tra')||document.getElementById('nm-admin-audit'))return;const el=document.createElement('section');el.id='nm-admin-audit';el.className='access-block';el.innerHTML='<h2>Kiểm kê toàn bộ học liệu lớp 6–9</h2><p>Chỉ đọc kho nội dung và thử giải mã tệp ảnh/audio. Không tạo hoặc sửa hồ sơ.</p><button class="access-btn" id="nm-audit-start">Bắt đầu kiểm kê</button> <button class="access-btn secondary" id="nm-audit-marking">Rà soát câu chưa tự chấm</button> <button class="access-btn secondary" id="nm-audit-qa">Kiểm thử bằng dữ liệu giả</button> <button class="access-btn secondary" id="nm-audit-export">Xuất trắc nghiệm thiếu key (CSV)</button><pre style="white-space:pre-wrap;overflow-wrap:anywhere" id="nm-audit-report" role="status"></pre>';root.prepend(el);el.querySelector('button').onclick=async()=>{el.querySelector('button').disabled=true;try{await curriculumAudit(el.querySelector('pre'))}catch(e){el.querySelector('pre').textContent=errText(e)}el.querySelector('button').disabled=false};el.querySelector('#nm-audit-marking').onclick=async()=>{const buttons=[...el.querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);try{await auditMarking(el.querySelector('pre'))}catch(e){el.querySelector('pre').textContent=errText(e)}finally{buttons.forEach(b=>b.disabled=false)}};el.querySelector('#nm-audit-qa').onclick=async()=>{if(!confirm('Tạo nhóm TEST độc lập, kích hoạt mã giả và thử nộp bài, sau đó dọn sạch dữ liệu thử?'))return;const buttons=[...el.querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);try{await runIntegrityQA(el.querySelector('pre'))}catch(e){console.warn('QA',e.code||e.name)}finally{buttons.forEach(b=>b.disabled=false)}};el.querySelector('#nm-audit-export').onclick=async()=>{const buttons=[...el.querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);try{await exportMissingMC(el.querySelector('pre'))}catch(e){el.querySelector('pre').textContent=errText(e)}finally{buttons.forEach(b=>b.disabled=false)}};}
// Verified teacher-source correction overlay. Keys are stored only in protected curriculum records.
const gvCandidates=q=>[...new Set([q.a,...(Array.isArray(q.accepted)?q.accepted:[]),...(Array.isArray(q.g9Answers)?q.g9Answers:[]),...(Array.isArray(q.accept)?q.accept:[])].filter(v=>v!=null&&String(v).trim()!==''))];
function gvStable(v){
 if(Array.isArray(v))return '['+v.map(gvStable).join(',')+']';
 if(v&&typeof v==='object')return '{'+Object.keys(v).sort().map(k=>JSON.stringify(k)+':'+gvStable(v[k])).join(',')+'}';
 return JSON.stringify(v);
}
function gvHash(v){
 const inBytes=new TextEncoder().encode(gvStable(v)),n=inBytes.length,padded=new Uint8Array(Math.ceil((n+9)/64)*64);padded.set(inBytes);padded[n]=128;
 const dv=new DataView(padded.buffer);dv.setUint32(padded.length-4,n*8);
 const H=new Uint32Array([0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19]);
 const K=[0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2];
 const W=new Uint32Array(64),r=(x,k)=>(x>>>k)|(x<<(32-k));
 for(let off=0;off<padded.length;off+=64){
  for(let j=0;j<16;j++)W[j]=dv.getUint32(off+j*4);
  for(let j=16;j<64;j++){let x=W[j-15],y=W[j-2];W[j]=(W[j-16]+(r(x,7)^r(x,18)^(x>>>3))+W[j-7]+(r(y,17)^r(y,19)^(y>>>10)))>>>0}
  let [a,b,c,d,e,f,g,h]=H;
  for(let j=0;j<64;j++){let t1=(h+(r(e,6)^r(e,11)^r(e,25))+((e&f)^(~e&g))+K[j]+W[j])>>>0,t2=((r(a,2)^r(a,13)^r(a,22))+((a&b)^(a&c)^(b&c)))>>>0;h=g;g=f;f=e;e=(d+t1)>>>0;d=c;c=b;b=a;a=(t1+t2)>>>0}
  [a,b,c,d,e,f,g,h].forEach((x,j)=>H[j]=(H[j]+x)>>>0);
 }
 return [...H].map(x=>x.toString(16).padStart(8,'0')).join('');
}
function gvTextKey(v,format){
 let a=nAnswer(v).replace(/[–—−]/g,'-');
 if(format==='order'){
  const stripped=a.replace(/[\s,;./>→-]/g,'');
  return /^[a-z]+$/.test(stripped)?stripped:null;
 }
 if(format==='sentence')a=a.replace(/[,.!?;:]+(?=\s|$)/g,'').replace(/\s+/g,' ').trim();
 else if(!format)a=a.replace(/-/g,' ');
 return a;
}
function gvTextEqual(q,v){
 const a=gvTextKey(v,q.gvFormat);
 return a!==null&&a!==''&&gvCandidates(q).some(x=>gvTextKey(x,q.gvFormat)===a);
}
function gvValidReplacement(x){
 return x&&typeof x.q==='string'&&x.q.trim()&&typeof x.a==='string'&&typeof x.manual==='boolean'&&['mc','text'].includes(x.type)&&Array.isArray(x.o)&&x.o.every(y=>typeof y==='string')&&(x.type==='mc'?x.o.length>=2&&new Set(x.o).size===x.o.length&&(x.manual?!x.a||x.o.includes(x.a):x.o.includes(x.a)):x.o.length===0&&(x.manual||x.a.trim()))&&(!('context'in x)||typeof x.context==='string')&&(!('accepted'in x)||(x.type==='text'&&Array.isArray(x.accepted)&&x.accepted.length<=20&&x.accepted.every(a=>typeof a==='string'&&a.trim()&&a.length<=1000)))&&(!('gvFormat'in x)||(x.type==='text'&&['order','sentence'].includes(x.gvFormat)))&&(!('dropdown'in x)||typeof x.dropdown==='boolean');
}
function gvReplaceQuestion(q,x){
 const next={...q,q:x.q,o:[...x.o],a:x.a,type:x.type,manual:x.manual,gvVerified:true};
 if(x.type==='text')delete next.dropdown;
 if('dropdown'in x)next.dropdown=x.dropdown;
 if('accepted'in x)next.accepted=[...x.accepted];else if(q.a!==x.a||q.type!==x.type)delete next.accepted;
 if('gvFormat'in x)next.gvFormat=x.gvFormat;
 if('context'in x)next.context=x.context;
 else if('context'in q&&x.q!==q.q)delete next.context;
 return next;
}

function gvExpandBank(st,p,hasKey){
 const qs=st?.questions,groups=p.bankGroups;
 if(!st||typeof st.context!=='string'||!Array.isArray(qs)||qs.length!==p.expectedCount||gvHash([st.context,qs])!==p.expectedSha256||!Array.isArray(groups)||groups.length!==qs.length||!groups.length||groups.length>8||st.audio||st.image||st.images||st.pic)return null;
 const out=[];
 for(let i=0;i<groups.length;i++){
  const b=groups[i],q=qs[i],letters=['A','B','C','D'];
  if(!b||b.oldIndex!==i||typeof b.passage!=='string'||b.passage.length>14000||!b.passage.trim()||q.type!=='mc'||hasKey(q)||q.opwPair||q.wb||q.audio||q.image||q.images||q.pic||!Array.isArray(q.o)||q.o.length!==4||!q.o.every((x,j)=>typeof x==='string'&&x.trim().startsWith(letters[j]+'.')&&x.trim().length>3)||!Array.isArray(b.answers)||b.answers.length!==4||!b.answers.every(a=>a===''||letters.includes(a)))return null;
  const positions=[...b.passage.matchAll(/\(([1-4])\)\s*_{6}(?!_)/g)].map(m=>m[1]);
  if(positions.join('')!=='1234'||/\([1-4]\)\s*_+[ABCD]_+/i.test(b.passage)||new Set(b.answers.filter(Boolean)).size!==b.answers.filter(Boolean).length)return null;
  const newQs=letters.map((_,j)=>({q:'Blank ('+(j+1)+')',type:'mc',o:[...letters],a:b.answers[j],manual:!b.answers[j],dropdown:true,gvVerified:true}));
  const label='Đoạn '+(i+1)+' · Complete the text';
  out.push({...st,name:label,title:label,context:b.passage+'\n\n'+q.o.join('\n'),gvBank:{passage:b.passage,options:[...q.o]},questions:newQs});
 }
 return out;
}
function gvBankHTML(v){return String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}
function gvClozeNorm(v){return (String(v??'').normalize('NFKC').toLowerCase().replace(/[’‘]/g,"'").match(/[\p{L}\p{N}]+(?:'[\p{L}\p{N}]+)?/gu)||[]).join(' ');}
function gvClozeOldRows(q){
 if(q?.type!=='mc'||['image','images','pic','audio','wb','opwPair'].some(k=>q[k])||!Array.isArray(q.o))return null;
 let o=[...q.o];if(o.length===3)o=['A. '+String(q.q||'').replace(/^A\s*/,''),...o];
 if(!o.length||o.length%4||o.length>60)return null;
 const out=[];for(let i=0;i<o.length;i+=4){const opts=o.slice(i,i+4).map(v=>String(v).replace(/\n\s*\d+\.\s*$/,'').trim());if(!opts.every((v,j)=>v.startsWith('ABCD'[j]+'. ')))return null;
 const key=q.a&&o.length===4?String(q.a).match(/^([A-D])\.\s*/)?.[1]:'';if(q.a&&!key)return null;
 out.push({sig:JSON.stringify(opts.map(v=>gvClozeNorm(v.slice(3)))),answer:key||''});}return out;
}
function gvExpandCloze(st,p){
 if(!st||typeof st.context!=='string'||!Array.isArray(st.questions)||st.questions.length!==p.expectedCount||gvHash([st.context,st.questions])!==p.expectedSha256||['audio','image','images','pic'].some(k=>st[k])||!Array.isArray(p.clozeGroups)||!p.clozeGroups.length||p.clozeGroups.length>8)return null;
 const groups=[],letters=['A','B','C','D'];
 for(const [i,b] of p.clozeGroups.entries()){
  if(!b||typeof b.passage!=='string'||b.passage.length>14000||!b.passage.trim()||!Array.isArray(b.rows)||!b.rows.length||b.rows.length>15||b.rows.some(r=>!Array.isArray(r)||r.length!==5||r.slice(0,4).some(v=>typeof v!=='string'||!v.trim()||v.length>1500)||(r[4]&&r.slice(0,4).filter(x=>x===r['ABCD'.indexOf(r[4])]).length!==1)||!['',...letters].includes(r[4])))return null;
  const nums=[...b.passage.matchAll(/\((\d+)\)\s*_{6}(?!_)/g)].map(m=>Number(m[1]));if(nums.length!==b.rows.length||nums.some((n,j)=>n!==j+1)||/\(\d+\)\s*_+[ABCD]_+/.test(b.passage))return null;
  const opts=b.rows.map(r=>r.slice(0,4).map((v,j)=>letters[j]+'. '+v));
  const qs=b.rows.map((r,j)=>({q:'Đoạn '+(i+1)+' · Blank ('+(j+1)+')',type:'mc',o:[...letters],a:r[4],manual:!r[4],dropdown:true,gvVerified:true}));
  const label=String(st.name||st.title||'Reading').split(' · ')[0]+' · Đoạn '+(i+1);
  groups.push({...st,name:label,title:label,context:b.passage+'\n\n'+opts.map((o,j)=>(j+1)+'. '+o.join(' | ')).join('\n'),gvBank:{perBlank:true,passage:b.passage,options:opts},questions:qs});
 }
 return groups;
}
function gvClozePlan(workList,manualList,patches,grade){
 const byId=new Map([...workList,...manualList].map(w=>[String(w.id||'').replace(/^nm-/,''),w]));
 const pp=(patches||[]).filter(p=>p?.g===grade),key=x=>x.id+'|'+x.station,station=x=>byId.get(x.id)?.stations?.[x.station],valid=new Set(),used=new Set();
 for(const p of pp.filter(x=>Array.isArray(x.clozeGroups))){
  const base=station(p),expanded=gvExpandCloze(base,p);if(!expanded||!Array.isArray(p.dropRefs)||p.dropRefs.length>8)continue;
  const refs=[p],cells=expanded.flatMap(s=>s.gvBank.options.map((o,j)=>({sig:JSON.stringify(o.map(v=>gvClozeNorm(v.slice(3)))),answer:s.questions[j].a}))),seen=new Set();let ok=true;
  for(const r of p.dropRefs){const match=pp.filter(x=>key(x)===key(r)&&x.clozeDrop?.id===p.id&&x.clozeDrop?.station===p.station);if(match.length!==1){ok=false;break;}refs.push(match[0]);}
  if(!ok||new Set(refs.map(key)).size!==refs.length||refs.some(x=>used.has(key(x))||pp.filter(y=>key(y)===key(x)).length!==1))continue;
  for(const r of refs){const st=station(r);if(!st||st.context!==base.context||!Array.isArray(st.questions)||st.questions.length!==r.expectedCount||gvHash([st.context,st.questions])!==r.expectedSha256||['audio','image','images','pic'].some(k=>st[k])){ok=false;break;}
   for(const q of st.questions){const old=gvClozeOldRows(q);if(!old){ok=false;break;}for(const o of old){const indexes=cells.map((c,j)=>c.sig===o.sig&&!seen.has(j)?j:-1).filter(j=>j>=0);if(indexes.length!==1||o.answer&&o.answer!==cells[indexes[0]].answer){ok=false;break;}seen.add(indexes[0]);}if(!ok)break;}if(!ok)break;
  }
  if(ok&&seen.size&&cells.length>=seen.size){for(const r of refs){valid.add(r);used.add(key(r));}}
 }
 return valid;
}
function gvClozeMarkup(s,values,locked,attr,feedback){
 const b=s.gvBank,qs=s.questions,esc=gvBankHTML;if(!b?.perBlank||!Array.isArray(qs)||!Array.isArray(b.options)||b.options.length!==qs.length)return '';
 const parts=b.passage.split(/\((\d+)\)\s*_{6}(?!_)/g);
 const content=parts.map((t,i)=>{if(i%2===0)return esc(t).replace(/\n/g,'<br>');const j=Number(t)-1,q=qs[j],opts=b.options[j],val=String(values[j]||''),key=q.a;
  const options=q.o.map((o,k)=>'<option value="'+esc(o)+'" '+(val===o?'selected':'')+'>'+esc(opts[k])+'</option>').join('');
  const input='<select '+attr+'="'+j+'" aria-label="Blank '+t+'" style="vertical-align:baseline;display:inline-block;width:auto;min-width:7em;max-width:100%;min-height:44px;margin:3px 2px;font:inherit;border-radius:8px;border:1px solid #9b927d;background:#fff;color:#282520;padding:3px 5px" '+(locked?'disabled':'')+'><option value="">Chọn '+t+'</option>'+options+'</select>';
  const msg=feedback?(key?'<span style="font-weight:700;color:'+(gvCandidates(q).some(a=>String(a)===val)?'#25643d':'#a52222')+'"> '+(gvCandidates(q).some(a=>String(a)===val)?'✓':'✗ '+esc(opts[q.o.indexOf(key)]))+'</span>':'<small> · GV chưa xác nhận</small>'):'';
  return '<span style="display:inline-block;max-width:100%">('+t+') '+input+msg+'</span>';
 }).join('');
 return '<div class="gv-bank"><p style="margin:8px 0;color:#625c50;font-size:.92em">Chọn đáp án ngay trong từng chỗ trống.</p><div style="line-height:1.9;overflow-wrap:anywhere;font-size:1.05em;padding:10px 2px">'+content+'</div></div>';
}

function gvBankMarkup(s,values=[],locked=false,attr='data-q',feedback=false){
 const b=s.gvBank,qs=s.questions,allowed=['data-q','data-nm-answer','data-gv-manual-answer'];
 if(b?.perBlank)return allowed.includes(attr)?gvClozeMarkup(s,values,locked,attr,feedback):'';
 if(!b||!allowed.includes(attr)||!Array.isArray(b.options)||b.options.length!==4||!Array.isArray(qs)||qs.length!==4||typeof b.passage!=='string')return '';
 const esc=gvBankHTML,bank=b.options.map(t=>'<div style="margin:.35rem 0;line-height:1.45">'+esc(t)+'</div>').join('');
 const parts=b.passage.split(/\(([1-4])\)\s*_{6}(?!_)/g);
 const content=parts.map((t,i)=>{if(i%2===0)return esc(t).replace(/\n/g,'<br>');
  const j=Number(t)-1,q=qs[j],val=String(values[j]||''),key=q.a,select='<select '+attr+'="'+j+'" aria-label="Blank '+t+'" style="vertical-align:baseline;display:inline-block;width:5.4em;min-height:44px;margin:3px 2px;font:inherit;border-radius:8px;border:1px solid #9b927d;background:#fff;color:#282520;padding:3px 5px" '+(locked?'disabled':'')+'><option value="">('+t+') —</option>'+q.o.map((o,k)=>'<option value="'+esc(o)+'" '+(val===o?'selected':'')+'>'+esc(b.options[k])+'</option>').join('')+'</select>';
  const msg=feedback?(key?'<span style="font-weight:700;color:'+(gvCandidates(q).some(a=>String(a)===val)?'#25643d':'#a52222')+'"> '+(gvCandidates(q).some(a=>String(a)===val)?'✓':'✗ '+esc(key))+'</span>':'<small> · GV chưa xác nhận</small>'):'';
  return '<span style="display:inline-block;max-width:100%">('+t+') '+select+msg+'</span>';
 }).join('');
 return '<div class="gv-bank"><div style="border:1px solid #d8d1c2;border-radius:12px;padding:12px;margin:10px 0;background:#fff"><strong>Choose A–D</strong>'+bank+'</div><div style="line-height:1.8;overflow-wrap:anywhere;font-size:1.05em;padding:10px 2px">'+content+'</div></div>';
}
function gvManualBanks(root,w){
 for(const el of root.querySelectorAll('[data-gv-manual-bank]')){
  const station=w.stations[Number(el.dataset.gvManualBank)],qs=station?.questions;
  if(!station?.gvBank||!Array.isArray(qs))continue;
  const controls=Array.from(el.querySelectorAll('[data-gv-manual-answer]')),button=el.querySelector('[data-gv-manual-check]');
  if(!button||controls.length!==qs.length)continue;
  const refresh=()=>{button.disabled=controls.some(x=>!x.value);};
  controls.forEach(x=>x.addEventListener('change',refresh));refresh();
  button.addEventListener('click',()=>{if(button.disabled)return;const vals=controls.map(x=>x.value);el.innerHTML=gvBankMarkup(station,vals,true,'data-gv-manual-answer',true)+'<p role="status">Đã kiểm tra các chỗ trống có key xác nhận. Không lưu điểm của bài luyện này.</p>';});
 }
}

function gvUnderlineMode(w,s){return /^grade[6-9]$/.test(w?.cat||'')&&/phonetic|underlin|pronounc|closest in meaning|opposite in meaning|synonym|antonym/i.test([w.title,s.name,s.title,String(s.context||'').slice(0,200)].join(' '));}
function gvDisplayText(v,w,s,q){return (gvUnderlineMode(w,s)||q?.gvVerified)?String(v??'').replace(/\[([^\]]+)\]/g,'«$1»'):String(v??'');}
function gvMediaRepair(st,p,origin){
 if(!st||st.audio||!Array.isArray(st.questions)||st.questions.length!==p.expectedCount||gvHash([st.context,st.questions])!==p.expectedSha256||st.questions.some(q=>q.image||q.images||q.pic||q.audio)||['image','images','pic'].some(k=>st[k]))return null;
 if(p.mediaCopy){
  const ref=p.mediaCopy,src=origin.get(ref.id)?.stations?.[ref.station];if(!src||typeof src.audio!=='string'||!src.audio.startsWith('data:audio/')||src.audio.length>600000||gvHash([src.context,src.questions,src.audio])!==ref.sha||src.questions.length!==st.questions.length)return null;
  const tidy=v=>gvClozeNorm(String(v||'').replace(/^\s*(?:\d+|[A-D])[.)]\s*/,'')),stem=v=>tidy(v).replace('how do many volunteer organiztions need','what do many volunteer organizations need');
  if(!src.questions.every((q,i)=>{const o=st.questions[i];return q.type==='mc'&&o.type==='mc'&&stem(q.q)===stem(o.q)&&JSON.stringify(q.o.map(tidy))===JSON.stringify(o.o.map(tidy))&&q.o.includes(q.a)&&(!o.a||tidy(o.a)===tidy(q.a));}))return null;
  return {...st,audio:src.audio,questions:src.questions.map(q=>({...q,manual:false,gvVerified:true}))};
 }
 if(p.mediaHold&&Array.isArray(p.restoreChoices)&&p.restoreChoices.length===3&&st.questions[3]?.o?.length===2&&p.restoreChoices.slice(1).every((v,i)=>v===st.questions[3].o[i])){
  const questions=st.questions.map((q,i)=>({...q,...(i===3?{o:p.restoreChoices}:{}),a:'',manual:true,gvVerified:true}));
  return {...st,questions,tip:'Chưa có audio gốc – chỉ giáo viên xem để kiểm tra, không giao bài nghe này.'};
 }
 return null;
}

function gvBaseCorrections(workList,manualList,patches,grade) {
 const works=[...workList], manuals=[...manualList], applied=[], rejected=[], promoted=[], clozeReady=gvClozePlan(workList,manualList,patches,grade);
 const idOf=x=>String(x?.id||'').replace(/^nm-/,'');
 const origin=new Map([...workList,...manualList].map(w=>[idOf(w),w]));
 const group=new Map();
 for(const p of patches||[]){if(!p||p.g!==grade||typeof p.id!=='string'||(!['station','question'].includes(p.kind)&&(!Array.isArray(p.answers)||!p.answers.length||p.answers.length>4)))continue;if(!group.has(p.id))group.set(p.id,[]);group.get(p.id).push(p);}
 const hasKey=q=>[q.a,...(Array.isArray(q.accepted)?q.accepted:[]),...(Array.isArray(q.g9Answers)?q.g9Answers:[])].some(v=>typeof v==='string'&&v.trim()||typeof v==='number');
 const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const cleanTrailing=x=>String(x).replace(/\n\s*\d+\.\s*$/,'');
 const keyOf=p=>p.id+'|'+p.station+'|'+(p.kind==='station'?'station':p.question);
 for(const [id,ps] of group){
  const wi=works.findIndex(x=>idOf(x)===id),mi=manuals.findIndex(x=>idOf(x)===id);
  if(wi<0&&mi<0){rejected.push(...ps.map(p=>keyOf(p)+' · không tìm thấy bài'));continue;}
  const isManual=wi<0,w=JSON.parse(JSON.stringify(isManual?manuals[mi]:works[wi]));
  const done=[];
  for(const p of [...ps].sort((a,b)=>b.station-a.station||((a.mediaCopy||a.mediaHold)?1:(b.mediaCopy||b.mediaHold)?-1:(b.question||0)-(a.question||0)))){
   const st=w.stations?.[p.station],qs=st?.questions,q=qs?.[p.question];
   if(p.kind==='station'){
    if(p.mediaCopy||p.mediaHold){const base=origin.get(id)?.stations?.[p.station],fixed=gvMediaRepair(base,p,origin);if(!fixed){rejected.push(keyOf(p)+' · audio/nội dung gốc không khớp');continue;}if(p.mediaHold){w.stations.splice(p.station,1);/* Keep raw source in private curriculum; omit unavailable listening from new assignments. */}else if(isManual){w.stations.splice(p.station,1);works.push({...w,id:w.id+'-audio-'+p.station,cat:'grade'+grade,section:'unit',g8Skill:'Listening',manualAll:false,title:'Listening · Unit 6 · Exercise 5',stations:[fixed]});promoted.push(id+'-audio-'+p.station);}else w.stations[p.station]=fixed;done.push(p);continue;}
    if(p.clozeGroups||p.clozeDrop){if(!clozeReady.has(p)){rejected.push(keyOf(p)+' · nhóm Reading gốc không khớp');continue;}if(p.clozeDrop)w.stations.splice(p.station,1);else w.stations.splice(p.station,1,...gvExpandCloze(st,p));done.push(p);continue;}
    if(p.bankGroups){const expanded=gvExpandBank(st,p,hasKey);if(!expanded){rejected.push(keyOf(p)+' · đoạn văn hoặc ngân hàng đáp án gốc không khớp');continue;}w.stations.splice(p.station,1,...expanded);done.push(p);continue;}
    const repl=p.newQuestions,indices=Array.isArray(repl)?repl.map(x=>x.oldIndex):[];
    if(p.reviewed===true){
     // An explicit full-station repair from the administrator's private source key.
     // Bind to exact original text and questions. Keep audio, media and assignment identity.
     const valid=st&&Array.isArray(qs)&&Number.isInteger(p.station)&&p.station>=0&&qs.length===p.expectedCount&&gvHash([st.context,qs])===p.expectedSha256&&typeof p.newContext==='string'&&p.newContext.trim()&&p.newContext.length<=60000&&Array.isArray(repl)&&repl.length>0&&repl.length<=600&&repl.every(x=>Number.isInteger(x.oldIndex)&&x.oldIndex>=0&&x.oldIndex<qs.length&&gvValidReplacement(x))&&qs.every((old,i)=>indices.includes(i))&&[...new Set(indices)].every(i=>indices.filter(j=>j===i).length===1||(!hasKey(qs[i])&&qs[i].manual===true&&!qs[i].images&&!qs[i].image&&!qs[i].audio&&!qs[i].pic));
     if(!valid){rejected.push(keyOf(p)+' · bản gốc hoặc nhóm câu không khớp');continue;}
     w.stations[p.station]={...st,context:p.newContext,questions:repl.map(x=>gvReplaceQuestion(qs[x.oldIndex],x))};
     if(p.dropImagesSha){if(!Array.isArray(st.images)||gvHash(st.images)!==p.dropImagesSha){w.stations[p.station]=st;rejected.push(keyOf(p)+' · hình gốc không khớp');continue;}w.stations[p.station].images=[];}
     done.push(p);continue;
    }
    const simple=x=>String(x||'').replace(/[|]/g,'').replace(/\s+/g,' ').trim();
    const valid=st&&Number.isInteger(p.station)&&p.station>=0&&typeof st.context==='string'&&Array.isArray(qs)&&qs.length===p.expectedCount&&gvHash([st.context,qs])===p.expectedSha256&&typeof p.newContext==='string'&&p.newContext.trim()&&Array.isArray(repl)&&repl.length>0&&indices.length===new Set(indices).size&&repl.every(x=>Number.isInteger(x.oldIndex)&&x.oldIndex>=0&&x.oldIndex<qs.length&&gvValidReplacement(x)&&!hasKey(qs[x.oldIndex]))&&qs.every((old,i)=>indices.includes(i)||(!hasKey(old)&&simple(p.newContext).includes(simple(old.q))));
    if(!valid){rejected.push(keyOf(p)+' · bố cục hoặc nội dung gốc đã đổi');continue;}
    w.stations[p.station]={...st,context:p.newContext,questions:repl.map(x=>gvReplaceQuestion(qs[x.oldIndex],x))};done.push(p);continue;
   }
   if(p.kind==='question'){
    const reviewedAlternatives=!!(q&&p.reviewed===true&&p.repairAccepted===true&&q.type==='text'&&!q.manual&&typeof q.a==='string'&&q.a.includes('/')&&Array.isArray(q.accepted)&&q.accepted.length>=2&&p.new?.q===q.q&&p.new.type==='text'&&p.new.manual===false&&Array.isArray(p.new.accepted)&&p.new.accepted.length>=2&&p.new.accepted.includes(p.new.a));
    if(!q||!Number.isInteger(p.station)||!Number.isInteger(p.question)||p.station<0||p.question<0||gvStable(q)!==gvStable(p.expected)||(hasKey(q)&&!reviewedAlternatives)||!gvValidReplacement(p.new)){rejected.push(keyOf(p)+' · câu hoặc dạng nhập gốc không khớp');continue;}
    qs[p.question]=gvReplaceQuestion(q,p.new);done.push(p);continue;
   }
   const valid=Number.isInteger(p.station)&&Number.isInteger(p.question)&&p.station>=0&&p.question>=0&&q&&q.q===p.stem&&eq(q.o,p.oldChoices)&&!hasKey(q)&&!q.opwPair&&!q.wb&&p.answers.every(a=>Array.isArray(a.choices)&&a.choices.length>=2&&a.choices.every(x=>typeof x==='string')&&typeof a.answer==='string'&&a.choices.filter(x=>x===a.answer).length===1)&&eq(p.answers.flatMap(a=>a.choices),p.oldChoices.map(cleanTrailing));
   if(!valid){rejected.push(keyOf(p)+' · không khớp nguyên văn hoặc đã có key');continue;}
   if(p.answers.length>1&&(q.images||q.image||q.audio||q.pic)){rejected.push(keyOf(p)+' · không tự tách câu có hình/audio');continue;}
   const replacements=p.answers.map((a,i)=>({...q,q:p.answers.length===1?(typeof p.newStem==='string'&&p.newStem.trim()?p.newStem:p.stem):(a.sources?.[0]?.qnum?String(a.sources[0].qnum)+'. ':'')+p.stem,o:a.choices,a:a.answer,type:'mc',manual:false,gvVerified:true}));
   qs.splice(p.question,1,...replacements);done.push(p);
  }
  if(!done.length)continue;
  if(isManual&&!w.stations.length){manuals.splice(mi,1);}
  else if(isManual){
   const all=w.stations.every(s=>s.questions?.length&&s.questions.every(q=>hasKey(q)&&!q.manual));
   if(all){w.cat='grade'+grade;w.section='unit';w.manualAll=false;w.title=String(w.title||'').replace(/\s*[·–-]?\s*Luyện tập (?:chưa chấm(?: điểm)?|· cần giáo viên chấm)/gi,'').trim()+' · Bài bổ sung';manuals.splice(mi,1);works.push(w);promoted.push(id);}
   else{manuals[mi]=w;}
  }else works[wi]=w;
  applied.push(...done.map(p=>({id:p.id,station:p.station,question:p.question,count:p.kind==='station'?(p.mediaCopy?5:p.mediaHold?0:p.clozeDrop?0:p.clozeGroups?p.clozeGroups.reduce((n,b)=>n+b.rows.length,0):p.bankGroups?p.bankGroups.length*4:p.newQuestions.length):p.kind==='question'?1:p.answers.length})));
 }
 return {works,manuals,applied,rejected,promoted};
}
function gvEncodePack(pack){
 const b=new TextEncoder().encode(JSON.stringify(pack)),out=[],last=new Int32Array(65536),prev=new Int32Array(b.length);last.fill(-1);prev.fill(-1);
 const h=i=>((b[i]*251+b[i+1])*251+b[i+2])&65535;
 for(let i=0;i<b.length;){const cp=out.length;out.push(0);let flags=0;
  for(let bit=0;bit<8&&i<b.length;bit++){let len=0,dist=0;if(i+3<b.length){let j=last[h(i)],attempt=0;while(j>=0&&i-j<=65535&&attempt++<128){let n=0;if(len===0||b[j+len]===b[i+len]){while(n<258&&i+n<b.length&&b[j+n]===b[i+n])n++;if(n>len){len=n;dist=i-j;if(n===258||i+n===b.length)break;}}j=prev[j];}}
   if(len>=4){flags|=1<<bit;out.push(dist>>8,dist&255,len-3);}else{len=1;out.push(b[i]);}
   for(let k=0;k<len&&i+k+2<b.length;k++){const pos=i+k,key=h(pos);prev[pos]=last[key];last[key]=pos;}i+=len;
  }out[cp]=flags;
 }
 let str='';for(let i=0;i<out.length;i+=8192)str+=String.fromCharCode(...out.slice(i,i+8192));
 const raw=JSON.stringify(pack),packed=JSON.stringify({schema:3,grade:pack.grade,encoding:'lzss1',size:b.length,data:btoa(str)});return packed.length<raw.length?packed:raw;
}
function gvDecodePack(raw){
 const p=JSON.parse(raw);if(p.schema!==3)return p;
 if(p.encoding!=='lzss1'||!Number.isInteger(p.size)||p.size<1||p.size>2000000||typeof p.data!=='string'||p.data.length>100000)throw Error('Gói nén không hợp lệ');
 const bytes=atob(p.data),out=new Uint8Array(p.size);let i=0,j=0;
 while(i<bytes.length&&j<out.length){const flags=bytes.charCodeAt(i++);for(let bit=0;bit<8&&j<out.length;bit++){
  if(i>=bytes.length)throw Error('Gói nén bị thiếu');
  if(flags&(1<<bit)){if(i+2>=bytes.length)throw Error('Gói nén bị thiếu');const d=bytes.charCodeAt(i++)*256+bytes.charCodeAt(i++),n=bytes.charCodeAt(i++)+3;if(!d||d>j||j+n>out.length)throw Error('Gói nén không hợp lệ');for(let k=0;k<n;k++){out[j]=out[j-d];j++;}}
  else out[j++]=bytes.charCodeAt(i++);
 }}
 if(i!==bytes.length||j!==out.length)throw Error('Gói nén không hợp lệ');
 const d=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(out));if(d.schema!==2||d.grade!==p.grade)throw Error('Gói nén sai lớp');return d;
}

/* Additional teacher fixes are bound to the effective station after older corrections. */
function gvCorrections(workList,manualList,patches,grade){
 const prior=(patches||[]).filter(x=>x?.kind!=='verifiedRows'),out=gvBaseCorrections(workList,manualList,prior,grade);
 const newer=(patches||[]).filter(x=>x?.kind==='verifiedRows');
 const byKey=new Set(),promotable=new Set();
 const text=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n;
 const idOf=w=>String(w?.id||'').replace(/^nm-/,'');
 for(const p of newer){
  const key=p.id+'|'+p.station;
  try{
   if(p.g!==grade||!text(p.id,200)||!Number.isInteger(p.station)||p.station<0||byKey.has(key))throw Error('trùng vị trí');
   byKey.add(key);
   const matches=[...out.works,...out.manuals].filter(w=>idOf(w)===p.id);
   const w=matches[0],st=w?.stations?.[p.station],qs=st?.questions;
   if(matches.length!==1||!Array.isArray(qs)||gvHash([st.context,qs])!==p.expectedSha256)throw Error('đề hoặc đáp án gốc đã thay đổi');
   if(!Array.isArray(p.changes)||!p.changes.length||p.changes.length>qs.length||('context'in p&&typeof p.context!=='string')||(p.context||'').length>60000||('title'in p&&!text(p.title,600)))throw Error('sai nội dung nhóm câu');
   const changes=new Map(p.changes);
   if(changes.size!==p.changes.length||[...changes.keys()].some(i=>!Number.isInteger(i)||i<0||i>=qs.length))throw Error('sai vị trí câu');
   let count=0;
   const questions=qs.flatMap((old,i)=>{
    if(!changes.has(i))return [old];
    const r=changes.get(i);
    if(!r||typeof r!=='object')throw Error('thiếu câu');
    if(r.remove===true&&Object.keys(r).length===1)return [];
    const rows=r.rows||[r];if(!Array.isArray(rows)||!rows.length||rows.length>100)throw Error('sai nhóm câu');
    return rows.map(x=>{
     const q=x.q??old.q,o=x.o??(old.type==='mc'&&!r.rows?old.o:[]),a=x.a;
     const mc=Array.isArray(o)&&o.length>0,accepted=x.accepted||[];
     if(!text(q,12000)||!text(a,1000)||!Array.isArray(o)||!Array.isArray(accepted)||accepted.length>50||!accepted.every(v=>text(v,1000))||('gvFormat'in x&&!['order','sentence'].includes(x.gvFormat)))throw Error('sai định dạng câu '+(i+1));
     if(mc&&(o.length<2||o.length>150||!o.every(y=>text(y,4000))||new Set(o).size!==o.length||![a,...accepted].every(y=>o.includes(y))))throw Error('đáp án ngoài lựa chọn ở câu '+(i+1));
     if(st.gvBank&&(!mc||r.rows||o.join('')!==old.o.join('')))throw Error('sai bảng lựa chọn');
     const result={...old,q,a,type:mc?'mc':'text',o,manual:false,gvVerified:true};
     for(const k of ['accepted','accept','g9Answers','gvFormat'])delete result[k];
     if(!mc)delete result.dropdown;
     if(accepted.length)result.accepted=[...new Set([a,...accepted])];
     if(x.gvFormat)result.gvFormat=x.gvFormat;
     if(x.q&&x.q!==old.q&&old.context&&'context'in p)delete result.context;
     count++;return result;
    });
   });
   if(!questions.length||questions.length>600)throw Error('số câu không hợp lệ');
   const next={...w,stations:[...w.stations]},station={...st,questions};
   if('context'in p){
    station.context=p.context;
    if(st.gvBank&&p.context!==st.context){
     const cut=p.context.lastIndexOf('\n\n'),passage=p.context.slice(0,cut);
     const lines=p.context.slice(cut+2).trim().split('\n');
     const options=st.gvBank.perBlank?lines.map(x=>x.replace(/^\d+\.\s*/,'').split(' | ')):lines;
     const valid=cut>0&&options.length===questions.length&&(!st.gvBank.perBlank||options.every(x=>x.length===4))&&[...passage.matchAll(/\((\d+)\)\s*_{6}(?!_)/g)].length===questions.length;
     if(valid)station.gvBank={...st.gvBank,passage,options};else delete station.gvBank;
    }
   }
   if(p.title){
    station.title=p.title;station.name=p.title;
    if(next.stations.length===1){const prefix=String(w.title||'').split(' · ')[0];next.title=(!p.title.includes(' · ')&&String(w.title||'').includes(' · ')?prefix+' · ':'')+p.title;}
   }
   next.stations[p.station]=station;
   const list=out.works.includes(w)?out.works:out.manuals;
   list[list.indexOf(w)]=next;if(list===out.manuals)promotable.add(p.id);
   out.applied.push({id:p.id,station:p.station,count});
  }catch(e){out.rejected.push(key+' · '+e.message)}
 }
 for(const id of promotable){
  const i=out.manuals.findIndex(w=>idOf(w)===id),w=out.manuals[i];
  if(!w?.stations?.length||!w.stations.every(s=>s.questions?.length&&s.questions.every(q=>!q.manual&&String(q.a??'').trim())))continue;
  out.manuals.splice(i,1);out.works.push({...w,cat:'grade'+grade,section:'unit',manualAll:false,title:String(w.title||'').replace(/\s*[·–-]?\s*Luyện tập (?:chưa chấm(?: điểm)?|· cần giáo viên chấm)/gi,'').trim()+' · Bài bổ sung'});out.promoted.push(id);
 }
 return out;
}
function gvDictionary(ds,ids){
 const sel=new Set(ids),pieces=[];
 for(const w of [...ds.works,...ds.manuals].filter(w=>sel.has(w.id)).sort((a,b)=>a.id<b.id?-1:a.id>b.id?1:0)){
   for(const st of w.stations){
    if(st.context)pieces.push(st.context);
    for(const q of st.questions)pieces.push(q.q,...(q.o||[]));
   }
 }
 return pieces.join('\n');
}
// Reconstruct a private teacher pack from its original curriculum. Validate before use.
async function gvOpenPack(raw,rows){
 const p=JSON.parse(raw);
 if(p.schema!==4)return gvDecodePack(raw);
 const bad=()=>{throw Error('Bản sửa không khớp kho gốc. Vui lòng xuất lại worksheet.')};
 if(p.encoding!=='gzip-delta'||typeof p.data!=='string'||p.data.length>80000||!Number.isInteger(p.size)||p.size<=0||p.size>2000000||![6,7,8,9].includes(p.grade))bad();
 if(typeof DecompressionStream!=='function')throw Error('Cần trình duyệt hỗ trợ giải nén. Hãy cập nhật Chrome hoặc Safari.');
 const bytes=Uint8Array.from(atob(p.data),c=>c.charCodeAt(0));
 const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader();
 const result=new Uint8Array(p.size);let offset=0;
 for(;;){const {done,value}=await stream.read();if(done)break;if(offset+value.length>p.size){await stream.cancel();bad()}result.set(value,offset);offset+=value.length;}
 if(offset!==p.size)bad();
 const [ids,parts]=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(result));
 if(!Array.isArray(ids)||!Array.isArray(parts)||parts.length%3!==1||parts.length>200000)bad();
 const ds=gvRawDataset(rows,p.grade),dict=gvDictionary(ds,ids);
 let text='';
 for(let i=0;i<parts.length;i+=3){
  if(typeof parts[i]!=='string')bad();
  text+=parts[i];
  if(i+1<parts.length){
   const k=parts[i+1],n=parts[i+2];
   if(!Number.isInteger(k)||k<0||!Number.isInteger(n)||n<=0||k+n>dict.length)bad();
   text+=dict.slice(k,k+n);
  }
  if(text.length>2000000)bad();
 }
 const d=JSON.parse(text);
 if(d.schema!==2||d.grade!==p.grade||!Array.isArray(d.patches))bad();
 // The full pack checksum covers all expected station checksums. Rebuild them
 // from the previous verified snapshot before comparing with the saved checksum.
 const base=gvBaseCorrections(ds.works,ds.manuals,d.patches.filter(x=>x.kind!=='verifiedRows'),p.grade);
 if(base.rejected.length)bad();
 const indexed=new Map([...base.works,...base.manuals].map(w=>[String(w.id).replace(/^nm-/,''),w]));
 for(const x of d.patches.filter(x=>x.kind==='verifiedRows')){
   const st=indexed.get(x.id)?.stations?.[x.station];if(!st)bad();
   x.expectedSha256=gvHash([st.context,st.questions]);
 }
 if(gvHash(d)!==p.sha)bad();
 return d;
}
async function gvPatches(rows,grade){
 const values=rows.filter(r=>r.gvVerified);
 if(!values.length)return [];
 if(values.length!==1)throw Error('Kho có nhiều bản sửa chưa hợp nhất.');
 const d=await gvOpenPack(values[0].gvVerified,rows);
 if(![1,2].includes(d.schema)||d.grade!==grade||!Array.isArray(d.patches))throw Error('Gói đáp án sai lớp.');
 return d.patches;
}
function gvRawDataset(rows,grade){const groups=new Map();for(const r of rows){if(!/^\d+$|^v2-\d+$/.test(r.id))continue;const k=r.id.startsWith('v2-')?'v2':'legacy';if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r);}
 const works=[],manuals=[];for(const [k,rs] of groups){const sorted=rs.sort((a,b)=>a.index-b.index);if(sorted.some((r,i)=>r.index!==i||typeof r.payload!=='string'))throw Error('Gói dữ liệu gốc bị thiếu phần');const d=JSON.parse(sorted.map(r=>r.payload).join(''));const fix=x=>k==='v2'?{...x,id:String(x.id).startsWith('v2-')?x.id:'v2-'+x.id,version:2}:x;works.push(...(d.worksheets||[]).filter(w=>w.cat==='grade'+grade).map(fix));manuals.push(...(d.globals?.['G'+grade+'_MANUAL']||[]).map(fix))}
 return {works,manuals};
}

function gvExportCurriculumButton(el,adapter){
 const b=document.createElement('button');b.type='button';b.id='gv-export-all';b.textContent='Xuất worksheet lớp 6–9 (JSON)';const s=el.querySelector('#gv-status');el.querySelector('#gv-file').before(b,document.createElement('hr'));
 b.onclick=async()=>{if(!adapter.allowed())return;b.disabled=true;try{
  const grades={};
  for(const g of [6,7,8,9]){
   if(!adapter.allowed())throw Error('Phiên quản trị đã hết hạn.');
   s.textContent='Đang đọc kho worksheet lớp '+g+'…';
   const rows=await adapter.rows(g),dataset=gvRawDataset(rows,g);
   if(!dataset.works.length&&!dataset.manuals.length)throw Error('Không tìm thấy worksheet lớp '+g+'.');
   grades[g]={works:dataset.works,manuals:dataset.manuals,verifiedOverlay:await gvPatches(rows,g)};
  }
  if(!adapter.allowed())throw Error('Phiên quản trị đã hết hạn.');
  const data={schema:1,site:location.hostname,exportedAt:new Date().toISOString(),scope:'worksheet only; private admin data',grades};
  const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));const a=document.createElement('a');a.href=url;a.download=location.hostname.split('.')[0]+'_worksheet_6-9.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
  s.textContent='Đã xuất worksheet lớp 6–9, không gồm hồ sơ học sinh, bài đã giao hay kết quả. Tệp có đáp án; chỉ gửi riêng cho người phụ trách.';
 }catch(e){s.textContent='Chưa xuất được: '+(e.message||e.code||e)}finally{b.disabled=false}};
}
function gvMountPanel(container,adapter){
 if(!adapter.allowed()||document.getElementById('gv-repair-panel'))return;
 const el=document.createElement('section');el.className=adapter.cls;el.id='gv-repair-panel';el.innerHTML='<h2>Đối chiếu đáp án GV</h2><p><a href="/dong-bo-worksheet-lop2-9.html" class="btn green">Đồng bộ worksheet · Nhập tệp Bản 4 →</a></p><details><summary>Công cụ đối chiếu cũ · Bản 2</summary><p>Nhập tệp bản sửa riêng cho lớp 6–9. Mọi câu phải khớp bản gốc; bản sửa cũ được giữ nguyên. Không sửa bài đã giao hoặc dữ liệu trả lời đã nộp.</p><input type="file" id="gv-file" accept=".json,application/json"><button type="button" id="gv-preview">Kiểm tra bản sửa</button> <button type="button" id="gv-apply" disabled>Lưu bản đã xác nhận</button><pre id="gv-status" style="white-space:pre-wrap;overflow-wrap:anywhere" role="status"></pre></details>';container.prepend(el);
 const file=el.querySelector('#gv-file'),preview=el.querySelector('#gv-preview'),apply=el.querySelector('#gv-apply'),status=el.querySelector('pre');let pending=null;gvExportCurriculumButton(el,adapter);
 const key=p=>p.id+'|'+p.station+'|'+(p.kind==='station'?'station':p.question);
 const allowed=()=>{if(!adapter.allowed())throw Error('Phiên quản trị đã hết hạn.')};
 async function validate(payload){
  allowed();
  const packs=payload.schema===2&&Array.isArray(payload.grades)?payload.grades:payload.schema===1?[payload]:null;
  if(!packs?.length||packs.length>4||new Set(packs.map(p=>p.grade)).size!==packs.length)throw Error('Tệp bản sửa không hợp lệ.');
  const plans=[],messages=[];
  for(const p of packs){
   allowed();if(![6,7,8,9].includes(p.grade)||!Array.isArray(p.patches)||!p.patches.length||new Set(p.patches.map(key)).size!==p.patches.length)throw Error('Gói lớp không hợp lệ.');
   const rows=await adapter.rows(p.grade),targets=rows.filter(r=>/^\d+$/.test(r.id)&&r.index===0);
   if(targets.length!==1)throw Error('Không thấy phần đầu gói gốc lớp '+p.grade);
   const oldRaw=targets[0].gvVerified||'';
   if(rows.some(r=>r.id!==targets[0].id&&r.gvVerified))throw Error('Có nhiều bản sửa đang lưu, dừng để tránh ghi đè.');
   let merged=p.patches;
   if(oldRaw){
    const old=gvDecodePack(oldRaw),next=new Map(p.patches.map(x=>[key(x),x]));
    if(![1,2].includes(old.schema)||old.grade!==p.grade||!Array.isArray(old.patches)||old.patches.some(x=>next.has(key(x))&&gvStable(next.get(key(x)))!==gvStable(x)))throw Error('Lớp '+p.grade+': bản mới xung đột với bản sửa cũ. Dừng lưu.');
    merged=[...old.patches,...p.patches.filter(x=>!old.patches.some(o=>key(o)===key(x)))];
    // A station-wide correction must not overlap an older distinct correction.
    if(merged.some((x,i)=>merged.some((y,j)=>i!==j&&x.id===y.id&&x.station===y.station&&(x.reviewed===true||y.reviewed===true))))throw Error('Lớp '+p.grade+': có bản sửa trùng nhóm câu. Dừng lưu để bảo toàn dữ liệu.');
   }
   const d=gvRawDataset(rows,p.grade),out=gvCorrections(d.works,d.manuals,merged,p.grade);
   if(out.applied.length!==merged.length||out.rejected.length)throw Error('Lớp '+p.grade+': khớp '+out.applied.length+'/'+merged.length+' vị trí. '+out.rejected.join('\n'));
   const raw=gvEncodePack({schema:2,grade:p.grade,patches:merged});
   if(new TextEncoder().encode(raw).length>80000)throw Error('Gói lớp '+p.grade+' vượt kích thước an toàn.');
   plans.push({grade:p.grade,target:targets[0].id,oldRaw,oldPayload:targets[0].payload,raw});
   messages.push('Lớp '+p.grade+': khớp '+out.applied.length+'/'+merged.length+' mục sửa; '+out.applied.reduce((n,r)=>n+r.count,0)+' câu sau sửa; '+out.promoted.length+' bài chuyển tự chấm.');
  }
  return {plans,messages};
 }
 file.onchange=()=>{pending=null;apply.disabled=true;status.textContent=''};
 preview.onclick=async()=>{pending=null;apply.disabled=true;preview.disabled=true;try{allowed();if(!file.files?.[0])throw Error('Chọn tệp bản sửa');const raw=await file.files[0].text();if(raw.length>2000000)throw Error('Tệp quá lớn');const payload=JSON.parse(raw),x=await validate(payload);pending={payload,...x};status.textContent=x.messages.join('\n')+'\nTất cả khớp. Có thể lưu; bản sửa cũ được bảo toàn.';apply.disabled=false;}catch(e){status.textContent='Chưa thể lưu: '+(e.message||e.code||e);pending=null;}finally{preview.disabled=false}};
 apply.onclick=async()=>{if(!pending||!adapter.allowed()||!confirm('Lưu toàn bộ bản sửa đã kiểm tra vào thư viện riêng? Bài đã giao và điểm cũ không thay đổi.'))return;apply.disabled=true;preview.disabled=true;file.disabled=true;try{const x=await validate(pending.payload);allowed();await adapter.saveMany(x.plans);importedCache.clear();for(const p of x.plans){const after=await adapter.rows(p.grade);if(after.find(r=>r.id===p.target)?.gvVerified!==p.raw)throw Error('Chưa xác nhận được lớp '+p.grade+' sau lưu.')}status.textContent=x.messages.join('\n')+'\nĐã lưu và đọc lại chính xác cả '+x.plans.length+' khối lớp. Tải lại trang để áp dụng.';pending=null;}catch(e){status.textContent+='\nChưa xác nhận lưu: '+(e.message||e.code||e)}finally{preview.disabled=false;file.disabled=false}};
}

const auditPaint=paint;paint=function(){auditPaint();mountAudit();if(adminOK&&route()==='quan-ly')gvMountPanel(root,{allowed:()=>adminOK,cls:'access-block',rows:g=>listDocs(F.collection(db,'curriculumImports','grade'+g,'tasks')),saveMany:plans=>F.runTransaction(db,async tx=>{const refs=plans.map(p=>F.doc(db,'curriculumImports','grade'+p.grade,'tasks',p.target)),snaps=await Promise.all(refs.map(r=>tx.get(r)));if(!adminOK)throw Error('Không còn quyền quản trị.');snaps.forEach((s,i)=>{if(!s.exists()||(s.data().gvVerified||'')!==plans[i].oldRaw||s.data().payload!==plans[i].oldPayload)throw Error('Kho đề đã thay đổi. Kiểm tra lại.');});refs.forEach((r,i)=>tx.update(r,{gvVerified:plans[i].raw}));})})};

// Teacher-only roster and assignment reporting, using existing classGroups/enrollments.
const mgCollator=new Intl.Collator('vi',{numeric:true,sensitivity:'base'});
const mgName=v=>String(v??'').normalize('NFC').replace(/^\s*(?:STT\s*)?\d{1,4}(?:\s*[.)\]:–—-]\s*|\s+)(?=\p{L})/iu,'').trim();
const mgKey=v=>mgName(v).normalize('NFC').replace(/\s+/g,' ').toLocaleLowerCase('vi');
const mgSearchKey=v=>String(v??'').normalize('NFD').replace(/\p{M}/gu,'').replace(/đ/gi,'d').toLocaleLowerCase('vi');
const mgSort=(a,b)=>mgCollator.compare(mgName(a.studentName).split(/\s+/).at(-1),mgName(b.studentName).split(/\s+/).at(-1))||mgCollator.compare(mgName(a.studentName),mgName(b.studentName))||String(a.id).localeCompare(String(b.id));
const mgVisible=s=>!s.removedAt&&!s.archived;
const mgGroupRows=g=>histories.filter(s=>s.groupId===g&&mgVisible(s)).sort(mgSort);
const mgGroupActive=g=>!g.archived;
const mgGroupLink=g=>{const u=new URL(location.origin+'/');u.searchParams.set('class',g);u.hash='lop-cua-toi';return u.href};
const mgPhone=v=>String(v||'').replace(/[^0-9]/g,'');
let mgSearch='',mgStatus='all',mgReportFilter='all',mgReportEpoch=0;
function mgStatusOf(s){if(!s.active)return 'paused';const t=tickets.get(s.currentTicket);if(!s.currentTicket||!t)return 'none';if(t.usedBy)return 'active';if(t.expiresAt?.toMillis?.()<=Date.now())return 'expired';return 'pending'}
const mgStatusText=x=>({paused:'Tạm dừng',none:'Chưa cấp mã',active:'Đã kích hoạt',expired:'Mã hết hạn',pending:'Chờ kích hoạt'})[x];
function mgRow(s,i){const k=mgStatusOf(s),t=tickets.get(s.currentTicket),pending=k==='pending'&&s.code,contact=[s.parentName||'—',s.phone||''].filter(Boolean).join(' · '),multi=histories.filter(x=>mgVisible(x)&&x.active&&x.phone===s.phone&&mgKey(x.studentName)===mgKey(s.studentName)).length;
 return '<article class="access-student mg-student" data-mg-row data-status="'+k+'" data-search="'+html(mgSearchKey(mgName(s.studentName)+' '+contact))+'"><div class="mg-student-info"><span class="mg-no">'+(i+1)+'</span><div><strong>'+html(mgName(s.studentName))+'</strong><div class="access-meta">Ngày sinh: '+html(mgBirthDisplay(s.birthDate))+'</div><div class="access-meta">PH: '+html(s.parentName||'—')+'</div><div class="access-meta">Zalo: '+html(s.phone||'—')+'</div><span class="access-tag '+(k==='active'?'':k==='paused'||k==='none'||k==='expired'?'inactive':'warn')+'">'+mgStatusText(k)+'</span>'+(multi>1?' <span class="access-tag">'+multi+' lớp đang học</span>':'')+(t?.sharedKey?' <span class="access-tag">Mã chung</span>':'')+(pending?'<div class="access-code">'+html(s.code)+'</div><div class="access-meta">Hạn: '+html(formatDate(t.expiresAt))+'</div>':'')+'</div></div><div class="access-actions">'+btn('edit','Sửa hồ sơ','secondary',s.id)+(s.active?btn('issue',s.currentTicket?'Cấp mã mới':'Cấp mã','',s.id)+(mgV2&&multi>1?btn('mgSharedIssue','Cấp mã chung '+multi+' lớp','secondary',s.id):'')+(pending?btn('copy','Sao chép mã','secondary',s.id):'')+(s.currentTicket?btn('revoke','Thu hồi mã','secondary',s.id):'')+btn('mgPause','Tạm dừng','secondary',s.id):btn('mgResume','Mở lại','secondary',s.id))+btn('mgRemove','Xóa khỏi lớp','danger',s.id)+'</div></article>'}

// Optional student birth dates are private enrollment data; never copied to invitation tickets.
function mgBirthToday(now=new Date()){
 const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now).map(x=>[x.type,x.value]));
 return p.year+'-'+p.month+'-'+p.day;
}
function mgBirthValid(v,today=mgBirthToday()){
 if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||v<'1900-01-01'||v>today)return false;
 const d=new Date(v+'T00:00:00Z');return !Number.isNaN(d.valueOf())&&d.toISOString().slice(0,10)===v;
}
function mgBirthField(data){
 if(!data.has('birthDate'))return {};
 const v=String(data.get('birthDate')||'').trim();if(v&&!mgBirthValid(v))throw Error('Ngày sinh không hợp lệ hoặc ở tương lai.');
 return {birthDate:v};
}
function mgBirthDisplay(v){return mgBirthValid(v)?v.split('-').reverse().join('/'):'Chưa nhập'}
function mgRosterMarkup(group){const rows=mgGroupRows(group.id),old=histories.filter(s=>s.groupId===group.id&&!mgVisible(s)).sort(mgSort),e=rows.find(s=>s.id===editId);return '<section class="access-block"><div class="access-top"><div><h2>Danh sách học sinh &amp; phụ huynh · '+html(group.name)+'</h2><p class="access-note">Sắp xếp A–Z theo tên · '+rows.length+' học sinh · '+rows.filter(s=>s.active).length+' đang học · '+rows.filter(s=>!s.active).length+' tạm dừng</p></div>'+btn('refreshAdmin','↻ Làm mới','secondary')+'</div><div id="mg-student-form">'+(e?'<h3>Sửa hồ sơ '+html(mgName(e.studentName))+'</h3>':'')+'<form class="access-form mg-enroll-form" data-form="'+(e?'edit':'add')+'" style="margin-top:12px"><label>Họ và tên học sinh<input name="studentName" maxlength="100" required value="'+html(mgName(e?.studentName))+'"></label><label>Tên phụ huynh<input name="parentName" maxlength="100" required value="'+html(e?.parentName)+'"></label><label>Số điện thoại Zalo phụ huynh<input name="phone" required type="tel" inputmode="tel" maxlength="16" value="'+html(e?.phone)+'"></label><label>Ngày sinh học sinh<input name="birthDate" type="date" min="1900-01-01" max="'+html(mgBirthToday())+'" value="'+html(mgBirthValid(e?.birthDate)?e.birthDate:'')+'" aria-label="Ngày sinh học sinh (không bắt buộc)"></label><label class="full mg-check"><input type="checkbox" name="consent" '+(e?.consent===true?'checked':'')+'> Phụ huynh đồng ý nhận kết quả và nhắc bài qua Zalo</label><div class="access-actions full"><button type="submit" class="access-btn">'+(e?'Lưu hồ sơ':'+ Thêm học sinh')+'</button>'+(e?btn('cancelEdit','Hủy','secondary'):'')+'</div></form></div><div class="mg-filter"><label>Tìm học sinh<input id="mgSearch" type="search" placeholder="Tên, phụ huynh, Zalo" value="'+html(mgSearch)+'"></label><label>Trạng thái<select id="mgStatus">'+[['all','Tất cả'],['active','Đã kích hoạt'],['pending','Chờ kích hoạt'],['none','Chưa cấp mã'],['expired','Mã hết hạn'],['paused','Tạm dừng']].map(([v,n])=>'<option value="'+v+'" '+(v===mgStatus?'selected':'')+'>'+n+'</option>').join('')+'</select></label></div><p id="mg-visible" class="access-note"></p><div class="access-roster">'+(rows.map(mgRow).join('')||'<p class="access-empty">Chưa có học sinh trong lớp.</p>')+'</div>'+(old.length?'<details><summary>Hồ sơ đã xóa khỏi lớp ('+old.length+')</summary>'+old.map(s=>'<div class="work-item"><div><strong>'+html(mgName(s.studentName))+'</strong><div class="access-meta">Lịch sử kết quả được giữ nguyên.</div></div>'+btn('mgRestore','Khôi phục hồ sơ','secondary',s.id)+'</div>').join('')+'</details>':'')+'</section>'}
function mgClassMarkup(){const live=groups.filter(mgGroupActive),arch=groups.filter(g=>!mgGroupActive(g));return '<section class="access-block"><div class="access-top"><h2>Quản lý nhóm lớp</h2><span class="access-tag">'+live.length+' lớp · '+histories.filter(s=>s.active&&mgVisible(s)&&live.some(g=>g.id===s.groupId)).length+' lượt học</span></div><label>Chọn nhóm lớp<select id="groupSelect" class="access-select">'+live.map(g=>'<option value="'+html(g.id)+'" '+(g.id===selected?'selected':'')+'>'+html(programName(g.program)+' · '+g.name+' ('+mgGroupRows(g.id).length+' HS)')+'</option>').join('')+'</select></label><div class="mg-groups">'+live.map(g=>{const rr=mgGroupRows(g.id);return '<button type="button" class="mg-group '+(g.id===selected?'is-selected':'')+'" data-action="mgSelect" data-id="'+html(g.id)+'"><small>'+html(programName(g.program))+'</small><b>'+html(g.name)+'</b><span>'+rr.length+' học sinh · '+rr.filter(s=>s.active).length+' đang học</span></button>'}).join('')+'</div><details><summary>+ Tạo nhóm lớp mới</summary><form class="access-form" data-form="group" style="margin-top:12px"><label>Tên nhóm lớp<input name="name" placeholder="Ví dụ: Lớp 6A" required maxlength="80"></label><label>Chương trình<select name="program">'+options(programs,'lop-6')+'</select></label><div class="full"><button class="access-btn" type="submit">Tạo nhóm lớp</button></div></form></details>'+(arch.length?'<details><summary>Lớp đã lưu trữ ('+arch.length+')</summary>'+arch.map(g=>'<div class="work-item"><strong>'+html(g.name)+'</strong>'+btn('mgRestoreGroup','Khôi phục lớp','secondary',g.id)+'</div>').join('')+'</details>':'')+'</section>'}
const mgOriginalPaintAdmin=paintAdmin;
paintAdmin=function(){if(!adminOK)return mgOriginalPaintAdmin();const g=groups.find(x=>x.id===selected&&mgGroupActive(x));root.innerHTML='<div class="access-panel"><div class="access-top"><div><h1>Quản lý lớp học</h1><p class="access-note">Quản trị viên · Ms Lynk</p></div><div class="access-actions">'+btn('refreshAdmin','Làm mới','secondary')+btn('logoutAdmin','Đăng xuất','secondary')+'</div></div><p class="access-status" role="status" aria-live="polite"></p>'+(!fetched?'<div class="access-empty">Đang tải nhóm lớp…</div>':mgClassMarkup()+(g?'<section class="access-block"><div class="access-top"><div><h2>'+html(g.name)+'</h2><p class="access-note">'+html(programName(g.program))+'</p></div><div class="access-actions">'+btn('mgCopyLink','Sao chép link lớp','secondary',g.id)+btn('mgCopyClass','Sao chép thông báo Zalo','secondary',g.id)+btn('mgArchiveGroup','Xóa lớp','danger',g.id)+'</div></div><details><summary>Sửa tên nhóm lớp</summary><form class="access-form" data-form="renameGroup"><label>Tên mới<input name="name" maxlength="80" required value="'+html(g.name)+'"></label><div><button class="access-btn" type="submit">Lưu tên nhóm</button></div></form></details></section>'+mgRosterMarkup(g)+(mgV2?'':'<p class="access-note">Mã chung nhiều lớp và nhật ký tự học sẽ hiện khi Firebase được bật Rules mới.</p>')+'<section class="access-block" id="mg-report"><div class="access-top"><div><h2>Báo cáo &amp; nhắc bài</h2><p class="access-note">Theo dõi bài đã giao, bài chưa nộp, điểm và bài bị khóa theo từng học sinh.</p></div>'+btn('mgReport','Xem báo cáo','',g.id)+'</div><div id="mg-report-body"></div></section><section class="access-block"><div class="access-top"><div><h2>Nhật ký tự học từ vựng &amp; ngữ pháp</h2><p class="access-note">Lượt mở bài, lần học gần nhất, thẻ đã xem và thời gian hiển thị.</p></div>'+(mgV2?btn('mgStudyReport','Xem nhật ký','',g.id):'<span class="access-tag inactive">Chờ bật Firebase</span>')+'</div><div id="mg-study-report-body"></div></section>'+assignmentPanel(g):'<div class="access-empty">Chọn hoặc tạo nhóm lớp để quản lý học sinh.</div>'))+'</div>';mgApplySearch()};
function mgApplySearch(){const rows=[...root.querySelectorAll('[data-mg-row]')];let count=0;const term=mgSearchKey(mgSearch.trim());for(const r of rows){r.hidden=!!(term&&!r.dataset.search.includes(term)||mgStatus!=='all'&&r.dataset.status!==mgStatus);if(!r.hidden)count++}const line=root.querySelector('#mg-visible');if(line)line.textContent='Hiển thị '+count+'/'+rows.length+' học sinh'}
root.addEventListener('input',e=>{if(e.target.id==='mgSearch'){mgSearch=e.target.value;mgApplySearch()}});
root.addEventListener('change',e=>{if(e.target.id==='mgStatus'){mgStatus=e.target.value;mgApplySearch()}});
function mgResetFilters(){mgSearch='';mgStatus='all';mgReportFilter='all';mgReportEpoch++;}
const mgStudentFields=studentFields;
studentFields=function(data){const fields=mgStudentFields(data);fields.studentName=mgName(fields.studentName);if(!fields.studentName||fields.studentName.length>100||fields.parentName.length>100)throw Error('Tên không hợp lệ.');return {...fields,...mgBirthField(data),consent:data.has('consent')}};
async function mgChangeStudent(id,mode){requireAdmin();const s=histories.find(x=>x.id===id&&x.groupId===selected);if(!s)throw Error('Không tìm thấy học sinh.');const label=mode==='pause'?'Tạm dừng học sinh? Mã hiện có được giữ nhưng học sinh không thể truy cập lớp trong thời gian tạm dừng.':mode==='remove'?'Xóa học sinh khỏi lớp này? Mã bị thu hồi; bài đã nộp và lớp khác vẫn giữ.':mode==='restore'?'Khôi phục hồ sơ đã xóa? Cần cấp mã mới.':'Mở lại quyền học của học sinh?';if(!confirm(label))return;
 await F.runTransaction(db,async tx=>{const ref=doc(db,'enrollments',id),snap=await tx.get(ref),grp=await tx.get(doc(db,'classGroups',selected));if(!snap.exists()||snap.data().groupId!==selected||!grp.exists()||grp.data().archived)throw Error('Hồ sơ hoặc lớp đã thay đổi.');const v=snap.data();tx.update(doc(db,'classGroups',selected),{rosterRevision:F.increment(1)});if(mode==='pause'){if(!v.active||v.removedAt)throw Error('Học sinh không còn hoạt động.');tx.update(ref,{active:false,pausedAt:F.serverTimestamp()})}else if(mode==='resume'){if(v.removedAt||v.archived||v.pausedByGroup)throw Error('Hồ sơ cần được khôi phục.');tx.update(ref,{active:true,pausedAt:null})}else if(mode==='restore'){if(!v.removedAt&&!v.archived)throw Error('Hồ sơ chưa bị xóa.');if(histories.some(x=>x.id!==id&&x.groupId===selected&&mgVisible(x)&&mgKey(x.studentName)===mgKey(v.studentName)&&x.phone===v.phone))throw Error('Đã có hồ sơ trùng trong lớp.');tx.update(ref,{active:true,archived:false,removedAt:null,pausedAt:null,pausedByGroup:false,currentTicket:null,code:'',expiresAt:null})}else{if(v.currentTicket)tx.delete(doc(db,'tickets',v.currentTicket));tx.update(ref,{active:false,archived:true,removedAt:F.serverTimestamp(),pausedAt:null,pausedByGroup:false,currentTicket:null,code:'',expiresAt:null})}});editId='';await refreshAdmin(false);message('Đã cập nhật hồ sơ. Các kết quả cũ được giữ nguyên.')}
async function mgArchiveGroup(gid,restore){requireAdmin();const group=groups.find(g=>g.id===gid);if(!group||!!group.archived!==restore)throw Error('Trạng thái lớp đã thay đổi.');if(!confirm(restore?'Khôi phục lớp và học sinh từng được mở khi lưu trữ?':'Xóa lớp khỏi danh sách đang hoạt động (lưu trữ)? Học sinh đang học sẽ tạm mất quyền truy cập. Bài đã giao, mã và kết quả vẫn được giữ; cô có thể khôi phục lớp.'))return;
 const before=await F.getDocFromServer(doc(db,'classGroups',gid));if(!before.exists()||!!before.data().archived!==restore)throw Error('Trạng thái lớp đã thay đổi.');const revision=before.data().rosterRevision||0;const rows=await getAll(db,'enrollments'),en=rows.filter(s=>s.groupId===gid&&(restore?s.pausedByGroup===true:s.active===true)&&mgVisible(s));if(en.length>450)throw Error('Lớp quá lớn; cần xử lý riêng.');
 await F.runTransaction(db,async tx=>{const gr=doc(db,'classGroups',gid),gs=await tx.get(gr),refs=en.map(s=>doc(db,'enrollments',s.id)),ss=await Promise.all(refs.map(r=>tx.get(r)));if(!gs.exists()||!!gs.data().archived!==restore||(gs.data().rosterRevision||0)!==revision||ss.some((s,i)=>!s.exists()||s.data().groupId!==gid||s.data().active!==en[i].active||!mgVisible(s.data())))throw Error('Danh sách đã thay đổi. Làm mới và thử lại.');tx.update(gr,{archived:!restore,active:restore,updatedAt:F.serverTimestamp(),rosterRevision:F.increment(1)});refs.forEach(r=>tx.update(r,{active:restore,pausedByGroup:!restore}))});if(!restore&&selected===gid)selected='';if(restore)selected=gid;editId='';mgResetFilters();await refreshAdmin(false);message(restore?'Đã khôi phục lớp.':'Đã lưu trữ lớp; không xóa bài đã giao hoặc bài nộp.')}
async function mgCopy(text,label){try{await navigator.clipboard.writeText(text);message('Đã sao chép '+label+'.')}catch{prompt('Sao chép '+label+' (không gửi tự động):',text)}}
function mgCSV(rows,name){const safe=v=>{let t=String(v??'');if(/^[\s]*[=+@-]/.test(t))t="'"+t;return '"'+t.replace(/"/g,'""')+'"'};const blob=new Blob(['\ufeff'+rows.map(r=>r.map(safe).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),3000)}
function mgBuildReport(students,assignments,records){const list=[];for(const s of students){const lessons=[];for(const a of assignments){const row=records.get(a.id);if(!row)continue;const r=row.submissions.get(s.id),p=row.progress.get(s.id);if(!r&&(!a.active||!mgVisible(s)))continue;const late=!r&&a.active&&a.dueAt?.toMillis?.()<=Date.now();let grade=null,manual=r&&a.kind!=='interactive'?1:0;if(r&&row.payload){try{const answers=JSON.parse(r.answer);if(Array.isArray(answers)){const review=gvLynkHistoricalView(row.payload,answers,row.reviewedPlan);const scored=scoreInteractive(review.payload,review.answers);grade=scored.total?Math.round(scored.score/scored.total*100)/10:null;manual=scored.manual}}catch{}}lessons.push({a,r,p,late,grade,manual,status:r?'Đã nộp':p?.status==='locked'?'Đã khóa':late?'Quá hạn':p?.status==='running'?'Đang làm':p?.status==='ready'?'Đã mở lại':'Chưa làm'})}if(!mgVisible(s)&&!lessons.length)continue;list.push({s,lessons,done:lessons.filter(x=>x.r).length,late:lessons.filter(x=>x.late).length,locked:lessons.filter(x=>!x.r&&x.p?.status==='locked').length})}return list}
async function mgReport(gid){requireAdmin();if(selected!==gid)return;const host=root.querySelector('#mg-report-body');if(!host)return;if(assignmentError){host.innerHTML='<p class="work-error">Không đọc được danh sách bài đã giao. Hãy làm mới trước khi xem báo cáo.</p>';return;}const epoch=++mgReportEpoch;host.innerHTML='<p role="status">Đang đọc kết quả và hạn nộp…</p>';const gs=groups.find(g=>g.id===gid),all=assigned.slice(),rows=histories.filter(x=>x.groupId===gid).sort(mgSort),records=new Map(),errors=[];let cursor=0;
 async function worker(){while(cursor<all.length){const a=all[cursor++];if(epoch!==mgReportEpoch||!adminOK)return;try{const [rs,ps]=await Promise.all([listDocs(submissionCol(db,gid,a.id)),listDocs(progressCol(db,gid,a.id))]);let payload=null;if(rs.length&&a.kind==='interactive')try{payload=await assignmentPayload(db,gid,a.id)}catch{errors.push('Chưa đọc được đề: '+a.title)}records.set(a.id,{submissions:new Map(rs.map(x=>[x.id,x])),progress:new Map(ps.map(x=>[x.id,x])),payload,reviewedPlan:payload?await gvLynkHistoricalPlan(payload):null})}catch{errors.push('Chưa tải được kết quả: '+a.title)}}}
 await Promise.all(Array.from({length:Math.min(4,all.length)},worker));if(epoch!==mgReportEpoch||!adminOK||selected!==gid||!host.isConnected)return;const list=mgBuildReport(rows,all,records);
 const render=()=>{const visible=list.filter(x=>mgReportFilter==='all'||mgReportFilter==='missing'&&x.lessons.some(l=>!l.r)||mgReportFilter==='late'&&x.late||mgReportFilter==='locked'&&x.locked);
 host.innerHTML='<div class="mg-filter"><label>Lọc báo cáo<select id="mgReportFilter">'+[['all','Tất cả học sinh'],['missing','Có bài chưa nộp'],['late','Có bài quá hạn'],['locked','Có bài đã khóa']].map(([v,n])=>'<option value="'+v+'" '+(mgReportFilter===v?'selected':'')+'>'+n+'</option>').join('')+'</select></label><button type="button" id="mgExportReport" class="access-btn secondary">Tải CSV</button></div>'+(errors.length?'<p class="work-error">'+html(errors.length+' mục dữ liệu chưa đọc được; không tính là học sinh chưa làm. '+errors.slice(0,3).join(' · '))+'</p>':'')+'<div class="mg-report-grid">'+(visible.map((x,i)=>'<article class="mg-report-card"><div class="access-top"><h3>'+html(mgName(x.s.studentName))+'</h3><span class="access-tag">'+(!mgVisible(x.s)?'Đã rời lớp':x.s.active?'Đang học':'Tạm dừng')+'</span></div><div class="mg-metrics">'+[['Đã nộp',x.done],['Chưa nộp',x.lessons.length-x.done],['Quá hạn',x.late],['Đã khóa',x.locked]].map(([label,val])=>'<div><strong>'+val+'</strong><span>'+label+'</span></div>').join('')+'</div>'+(mgVisible(x.s)&&x.s.consent&&x.s.phone?'<div class="access-actions"><button type="button" class="access-btn secondary" data-mg-remind="'+html(x.s.id)+'">Soạn nhắc bài / kết quả Zalo</button></div>':'<p class="access-note">Chưa ghi nhận đồng ý nhận thông báo của phụ huynh.</p>')+'<details><summary>Chi tiết '+x.lessons.length+' bài</summary>'+x.lessons.map(l=>'<div class="mg-lesson"><div><b>'+html(l.a.title)+'</b><small>'+html(l.a.unit||'')+' · Hạn: '+html(formatDate(l.a.dueAt))+'</small></div><span class="'+(l.r?'mg-good':l.late||l.status==='Đã khóa'?'mg-late':'')+'">'+html(l.status)+(l.r&&l.grade!==null?' · '+l.grade+'/10':'')+(l.manual?' · '+l.manual+' câu chờ chấm':'')+(!l.r&&l.late&&l.status!=='Quá hạn'?' · Quá hạn':'')+(l.r?' · '+html(formatDate(l.r.submittedAt)):'')+'</span>'+(l.r?btn('viewResults','Xem bài','secondary',l.a.id):l.p&&['locked','running'].includes(l.p.status)&&x.s.active?btn('unlockWork','Mở lại bài','secondary',l.a.id+'|'+x.s.id):'')+'</div>').join('')+'</details></article>').join('')||'<p class="access-empty">Không có học sinh phù hợp.</p>')+'</div><div id="mg-parent-draft"></div>';
 host.querySelector('#mgReportFilter').onchange=e=>{mgReportFilter=e.target.value;render()};host.querySelector('#mgExportReport').onclick=()=>{requireAdmin();if(selected!==gid)return;mgCSV([['Học sinh','Lớp','Bài tập','Unit','Trạng thái','Điểm tự chấm /10','Câu chờ chấm','Hạn nộp','Ngày nộp'],...visible.flatMap(x=>x.lessons.map(l=>[mgName(x.s.studentName),gs.name,l.a.title,l.a.unit,l.status,l.grade??'',l.manual||'',formatDate(l.a.dueAt),formatDate(l.r?.submittedAt)]))],'Bao_cao_Ms_Lynk.csv')};
 host.querySelectorAll('[data-mg-remind]').forEach(b=>b.onclick=()=>{if(!adminOK||selected!==gid)return;const x=list.find(z=>z.s.id===b.dataset.mgRemind);if(!x?.s.consent||!x.s.phone)return;const draft=host.querySelector('#mg-parent-draft'),msg='Ms Lynk’s English Class – '+gs.name+'\nHọc sinh: '+mgName(x.s.studentName)+'\nĐã nộp '+x.done+'/'+x.lessons.length+' bài.\n'+x.lessons.map(l=>'- '+l.a.title+': '+l.status+(l.grade!==null?' ('+l.grade+'/10)':'')+(l.manual?' · '+l.manual+' câu chờ chấm':'')+(!l.r?' · Hạn '+formatDate(l.a.dueAt):'')).join('\n')+'\n'+mgGroupLink(gid);draft.innerHTML='<div class="access-block"><h3>Soạn Zalo · '+html(mgName(x.s.studentName))+'</h3><p>Phụ huynh: '+html(x.s.parentName)+' · '+html(x.s.phone)+'</p><textarea id="mg-msg" rows="8" style="width:100%">'+html(msg)+'</textarea><label class="mg-check"><input type="checkbox" id="mg-confirm"> Tôi đã đối chiếu đúng học sinh, điểm và số Zalo.</label><div class="access-actions"><button type="button" class="access-btn" id="mg-copy-msg" disabled>Sao chép tin nhắn</button><button type="button" class="access-btn secondary" id="mg-copy-phone" disabled>Sao chép số Zalo</button><button type="button" class="access-btn secondary" id="mg-zalo" disabled>Mở Zalo Web</button></div><p class="access-note">Giáo viên tự kiểm tra và gửi. Website không tự gửi tin.</p></div>';const check=draft.querySelector('#mg-confirm'),actions=[...draft.querySelectorAll('button')];check.onchange=()=>actions.forEach(a=>a.disabled=!check.checked);const approved=()=>adminOK&&selected===gid&&check.checked;actions[0].onclick=()=>{if(approved())mgCopy(draft.querySelector('#mg-msg').value,'tin nhắn')};actions[1].onclick=()=>{if(approved())mgCopy(x.s.phone,'số Zalo')};actions[2].onclick=()=>{if(approved())window.open('https://chat.zalo.me/','_blank','noopener,noreferrer')};draft.scrollIntoView({block:'nearest'})})};
 render();
}
const mgBeforeAction=doAction;
doAction=async function(action,id){if(action.startsWith('mg')){requireAdmin();if(action==='mgSelect'){if(!groups.some(g=>g.id===id&&mgGroupActive(g)))return;selected=id;editId='';libraryEdit='';assigned=[];mgResetFilters();await loadLibrary();paint();return}if(action==='mgPause'||action==='mgResume'||action==='mgRemove'||action==='mgRestore')return mgChangeStudent(id,({mgPause:'pause',mgResume:'resume',mgRemove:'remove',mgRestore:'restore'})[action]);if(action==='mgArchiveGroup'||action==='mgRestoreGroup')return mgArchiveGroup(id,action==='mgRestoreGroup');if(action==='mgCopyLink'||action==='mgCopyClass'){const g=groups.find(x=>x.id===id&&mgGroupActive(x));if(!g)return;return mgCopy(action==='mgCopyLink'?mgGroupLink(id):'Ms Lynk’s English Class – '+g.name+'\nCô đã giao bài. Các em vào '+mgGroupLink(id)+' và hoàn thành các bài chưa nộp.','thông báo lớp')}if(action==='mgReport')return mgReport(id)}return mgBeforeAction(action,id)};
const mgCss=document.createElement('style');mgCss.textContent=`
.mg-groups{display:grid;grid-template-columns:repeat(auto-fit,minmax(155px,1fr));gap:9px;margin:14px 0}.mg-group{display:flex;flex-direction:column;align-items:flex-start;text-align:left;padding:13px;border:1px solid #ded7ab;border-radius:12px;background:#fffdf0;color:#4b341b;font:inherit;cursor:pointer;min-width:0;gap:4px}.mg-group:hover,.mg-group.is-selected{background:#fff1a8;border-color:#a77c1f;box-shadow:0 0 0 1px #a77c1f}.mg-group b{overflow-wrap:anywhere}.mg-group small,.mg-group span{font-size:.82rem;color:#60532d}.mg-filter{display:grid;grid-template-columns:minmax(0,2fr) minmax(0,1fr);gap:12px;align-items:end;margin:14px 0}.mg-filter input,.mg-filter select{width:100%}.mg-student-info{display:flex;gap:12px;align-items:flex-start;min-width:0;overflow-wrap:anywhere}.mg-no{display:grid;place-items:center;flex:none;background:#eef3d9;color:#426620;font-weight:800;width:35px;height:35px;border-radius:9px}.mg-check{display:flex!important;align-items:center;gap:9px;line-height:1.4}.mg-check input{width:18px!important;height:18px!important;flex:none}.mg-report-grid{display:grid;gap:12px}.mg-report-card{border:1px solid #e0d5aa;border-radius:13px;padding:15px;background:#fffdf3}.mg-metrics{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:12px 0}.mg-metrics div{display:flex;flex-direction:column;background:#fff5ce;border:1px solid #eedc97;padding:10px;border-radius:9px;min-width:0}.mg-metrics strong{font-size:1.4rem;color:#4a5b20}.mg-metrics span{font-size:.85rem}.mg-lesson{display:grid;grid-template-columns:minmax(0,1.4fr) minmax(0,1fr) auto;gap:10px;align-items:center;border-bottom:1px solid #ede5c9;padding:10px 0;overflow-wrap:anywhere}.mg-lesson small{display:block;color:#6a624f}.mg-good{color:#35642c}.mg-late{color:#9b3128}.mg-student[hidden]{display:none!important}.mg-student .access-actions{flex-wrap:wrap;justify-content:flex-start}@media(max-width:600px){.mg-filter,.mg-lesson{grid-template-columns:1fr}.mg-metrics{grid-template-columns:repeat(2,minmax(0,1fr))}.mg-student{display:block!important}.mg-student[hidden]{display:none!important}.mg-student .access-actions{margin-top:10px}.mg-groups{grid-template-columns:repeat(2,minmax(0,1fr))}}
`;document.head.append(mgCss);

// Additive, gated features. Existing tickets and assignments require no migration.
let mgV2=false,mgV2AdminUid='',mgV2CheckedAt=0;
async function mgFeature(d){try{await F.getDocFromServer(F.doc(d,'features','msManagementV2'));return true}catch{return false}}
const mgRefreshBeforeV2=refreshAdmin;
refreshAdmin=async function(seed=true){
 const uid=adminAuth?.currentUser?.uid;
 if(adminOK&&uid&&(mgV2AdminUid!==uid||Date.now()-mgV2CheckedAt>15000)){
  const ok=await mgFeature(db);if(adminOK&&uid===adminAuth?.currentUser?.uid){mgV2=ok;mgV2AdminUid=uid;mgV2CheckedAt=Date.now()}
 }
 return mgRefreshBeforeV2(seed);
};
function mgLinkedRows(s){return histories.filter(x=>mgVisible(x)&&x.active&&x.phone===s.phone&&mgKey(x.studentName)===mgKey(s.studentName)&&groups.some(g=>g.id===x.groupId&&!g.archived)).sort((a,b)=>mgCollator.compare(groups.find(g=>g.id===a.groupId)?.name||'',groups.find(g=>g.id===b.groupId)?.name||''))}
async function mgTicketKey(alias,id){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('mslynk-multi-v1|'+alias+'|'+id))),v=>v.toString(16).padStart(2,'0')).join('')}
async function mgSharedIssue(id){
 requireAdmin();if(!mgV2||!await mgFeature(db))throw Error('Cần phát hành Rules quản lý học sinh trước.');
 const s=histories.find(x=>x.id===id&&x.groupId===selected&&x.active&&mgVisible(x));if(!s)throw Error('Hồ sơ không hợp lệ.');
 const linked=mgLinkedRows(s);if(linked.length<2||linked.length>8||new Set(linked.map(x=>x.groupId)).size!==linked.length)throw Error('Cần 2–8 hồ sơ cùng tên, cùng Zalo ở các lớp khác nhau; kiểm tra hồ sơ trùng.');
 if(!confirm('Xác nhận các hồ sơ dưới đây ĐÚNG LÀ CÙNG MỘT HỌC SINH: '+mgName(s.studentName)+'\n'+linked.map(x=>'• '+groups.find(g=>g.id===x.groupId).name).join('\n')+'\n\nCấp mã chung mới sẽ thu hồi mã và phiên cũ của các hồ sơ được liệt kê. Bài đã giao và kết quả giữ nguyên. Tiếp tục?'))return;
 let created=false;
 for(let k=0;k<5&&!created;k++){
  const code=randomCode(),alias=await keyFor(s.phone,code),keys=await Promise.all(linked.map(x=>mgTicketKey(alias,x.id))),expiresAt=F.Timestamp.fromMillis(Date.now()+7*86400000);
  created=await F.runTransaction(db,async tx=>{
   const ar=doc(db,'sharedInvites',alias),nr=doc(db,'tickets',alias);
   const er=linked.map(x=>doc(db,'enrollments',x.id)),gr=linked.map(x=>doc(db,'classGroups',x.groupId)),tr=keys.map(key=>doc(db,'tickets',key));
   const [a,n,es,gs,ts]=await Promise.all([tx.get(ar),tx.get(nr),Promise.all(er.map(r=>tx.get(r))),Promise.all(gr.map(r=>tx.get(r))),Promise.all(tr.map(r=>tx.get(r)))]);
   if(a.exists()||n.exists()||ts.some(t=>t.exists())||keys.includes(alias))return false;
   if(es.some((v,i)=>!v.exists()||!v.data().active||!mgVisible(v.data())||v.data().phone!==linked[i].phone||mgKey(v.data().studentName)!==mgKey(s.studentName)||v.data().groupId!==linked[i].groupId||v.data().currentTicket!==linked[i].currentTicket)||gs.some(g=>!g.exists()||g.data().archived))throw Error('Danh sách đã thay đổi; hãy làm mới.');
   tx.set(ar,{ticketKeys:keys,expiresAt,usedBy:null,usedAt:null,createdAt:F.serverTimestamp()});
   es.forEach((v,i)=>{const e=v.data(),g=gs[i].data();if(e.currentTicket)tx.delete(doc(db,'tickets',e.currentTicket));tx.set(tr[i],{sharedKey:alias,enrollmentId:linked[i].id,groupId:e.groupId,program:g.program,studentName:e.studentName,groupName:g.name,expiresAt,usedBy:null,usedAt:null,createdAt:F.serverTimestamp()});tx.update(er[i],{currentTicket:keys[i],sharedKey:alias,code,expiresAt})});
   return true;
  });
 }
 if(!created)throw Error('Chưa tạo được mã chung, hãy thử lại.');
 await refreshAdmin(false);message('Đã cấp mã chung 9 số cho '+linked.length+' lớp. Mã cũ của các lớp đó đã được thu hồi.');
}
function mgInviteMessage(studentName,classNames,phone,code,expiresAt){
 return [
  'Học tiếng Anh cùng cô Thùy Linh xin trân trọng gửi mã e-learning:',
  'Học sinh: '+mgName(studentName),
  (classNames.length>1?'Các lớp: ':'Lớp: ')+classNames.join(', '),
  'Số Zalo đăng ký: '+phone,
  'Mã kích hoạt dùng một lần: '+code,
  'Hạn kích hoạt: '+formatDate(expiresAt),
  '',
  'Mở trực tiếp trang đăng nhập học sinh / phụ huynh:',
  'https://mslynkenglish.github.io/?view=student#lop-cua-toi',
  'Nhập số Zalo và mã được cấp. Không chia sẻ mã. Sau khi kích hoạt hãy duy trì đăng nhập; đổi thiết bị cần được giáo viên cấp mã mới.'
 ].join('\n');
}
async function mgCopyCode(id){
 requireAdmin();const s=histories.find(x=>x.id===id&&x.groupId===selected&&x.active),t=tickets.get(s?.currentTicket);
 if(!s||!t||t.usedBy||t.expiresAt?.toMillis?.()<=Date.now())throw Error('Mã không còn chờ kích hoạt.');
 if(!t.sharedKey)return false;
 const linked=histories.filter(x=>x.active&&mgVisible(x)&&tickets.get(x.currentTicket)?.sharedKey===t.sharedKey);
 const alias=await F.getDocFromServer(doc(db,'sharedInvites',t.sharedKey));
 if(!alias.exists()||alias.data().usedBy)throw Error('Mã chung đã kích hoạt. Nếu cần thêm thiết bị, cô cấp mã mới.');
 await mgCopy(mgInviteMessage(s.studentName,linked.map(x=>groups.find(g=>g.id===x.groupId)?.name||'Lớp học'),s.phone,s.code,t.expiresAt),'mã chung');return true;
}
const mgTicketCommit=async(uid,key,d=studentDb)=>{const batch=F.writeBatch(d);batch.update(doc(d,'tickets',key),{usedBy:uid,usedAt:F.serverTimestamp()});batch.set(F.doc(d,'sessions',uid,'grants',key),{createdAt:F.serverTimestamp()});await batch.commit()};
const mgDenied=e=>['permission-denied','not-found'].includes(e?.code);
async function mgClaimShared(uid,alias,d=studentDb){
 const ref=doc(d,'sharedInvites',alias);let snap;
 try{snap=await F.getDocFromServer(ref)}catch(e){if(!mgDenied(e))throw e}
 if(!snap?.exists()){
  try{await F.updateDoc(ref,{usedBy:uid,usedAt:F.serverTimestamp()})}catch(e){if(mgDenied(e))return [];throw e}
  snap=await F.getDocFromServer(ref);
 }
 if(!snap.exists()||snap.data().usedBy!==uid)return [];
 const keys=snap.data().ticketKeys;
 if(!Array.isArray(keys)||keys.length<2||keys.length>8||keys.some(k=>!/^[a-f0-9]{64}$/.test(k)))return [];
 for(const key of keys){
  // Each grant is an atomic ticket + grant pair. A revoked class does not block the others.
  try{await mgTicketCommit(uid,key,d)}catch(e){if(!mgDenied(e))throw e}
 }
 return keys;
}
activate=async function(data){
 if(studentProfileLocked())throw Error('Hãy hoàn tất hoặc đóng bài đang làm trước khi thêm hồ sơ.');
 const phone=phoneNorm(data.get('phone')),code=codeNorm(data.get('code'));
 if(Date.now()-lastAttempt<8000)throw Error('Vui lòng chờ 8 giây trước khi thử lại.');
 const key=await keyFor(phone,code);if(!studentAuth.currentUser)await A.signInAnonymously(studentAuth);
 const uid=studentAuth.currentUser?.uid;if(!uid||!studentAuth.currentUser.isAnonymous)throw Error('Không tạo được phiên học sinh.');
 lastAttempt=Date.now();await F.setDoc(doc(studentDb,'attempts',uid),{key,requestedAt:F.serverTimestamp()});
 let keys=[key],shared=false;
 try{await mgTicketCommit(uid,key)}catch(e){
  if(!mgDenied(e))throw e;
  await refreshStudents(true);
  if(!grants.some(g=>g.key===key)){
   const matched=await mgClaimShared(uid,key);if(!matched.length)throw Error('Không kích hoạt được. Kiểm tra số Zalo, mã, mã đã dùng hoặc hết hạn.');keys=matched;shared=true;
  }
 }
 await refreshStudents(true);const gained=grants.filter(g=>keys.includes(g.key));
 if(!gained.length)throw Error('Chưa xác nhận được quyền truy cập. Hãy kiểm tra mã hoặc làm mới.');
 if(currentWork&&currentWork.key!==gained[0].key)currentWork=null;
 rememberStudentEnrollment(gained[0].enrollmentId);studentAddFirst=false;
 mgStudySelection.set(gained[0].program,gained[0].enrollmentId);
 paint();message(shared?'Đã mở '+gained.length+' lớp được cấp quyền.'+(gained.length<keys.length?' Một số lớp đã hết hạn hoặc bị thu hồi. Liên hệ giáo viên nếu cần.':''):'Đã kích hoạt hồ sơ. Các lớp khác vẫn giữ nguyên.');
};
const mgActionBeforeV2=doAction;
doAction=async function(action,id){
 if(action==='mgSharedIssue')return mgSharedIssue(id);
 if(action==='copy'&&mgV2&&tickets.get(histories.find(x=>x.id===id)?.currentTicket)?.sharedKey){await mgCopyCode(id);return}
 if(action==='mgStudyReport')return mgStudyReport(id);
 return mgActionBeforeV2(action,id);
};

// Self-study sessions: no page history outside the course, no answers, no background recording.
let mgStudySelection=new Map(),mgStudy=null,mgStudySerial=0;
function mgStudyProfiles(program){return grants.filter(g=>g.program===program)}
function mgStudyPick(program){const p=mgStudyProfiles(program);if(p.length===1)return p[0];return p.find(g=>g.enrollmentId===mgStudySelection.get(program))}
function mgStudySelector(program){if(adminOK)return '';const profiles=mgStudyProfiles(program);if(profiles.length<2)return '';const picked=mgStudyPick(program);return '<label class="mg-study-profile">Hồ sơ đang tự học<select id="mg-study-profile"><option value="">Chọn học sinh / lớp</option>'+profiles.map(g=>'<option value="'+html(g.enrollmentId)+'" '+(picked?.enrollmentId===g.enrollmentId?'selected':'')+'>'+html(mgName(g.studentName)+' · '+g.groupName)+'</option>').join('')+'</select></label>'}
function mgStudyAllowed(program){if(adminOK)return true;if(mgStudyPick(program))return true;alert('Chọn đúng học sinh và lớp ở mục Hồ sơ đang tự học.');return false}
function mgStudyIdentityOK(s){return !adminOK&&studentAuth?.currentUser?.uid===s.uid&&grants.some(g=>g.enrollmentId===s.enrollmentId&&g.groupId===s.groupId&&g.key===s.key)}
function mgStudyAccumulate(s){
 const now=performance.now();if(s.visible&&s.last!==null)s.seconds=Math.min(86400,s.seconds+Math.min(60,Math.max(0,Math.floor((now-s.last)/1000))));
 s.last=now;
}
function mgStudyQueue(s,force=false){
 if(!s||s.failed||!mgStudyIdentityOK(s))return;
 const saved=s.saved||{seconds:0,viewed:0,finished:false};
 if(!force&&saved.seconds===s.seconds&&saved.viewed===s.viewed.size&&saved.finished===s.finished)return;
 const current={seconds:s.seconds,viewed:s.viewed.size,finished:s.finished};s.saved=current;
 s.chain=s.chain.then(async()=>{if(!s.ready||s.failed||!mgStudyIdentityOK(s))return;await F.updateDoc(s.ref,{...current,updatedAt:F.serverTimestamp()});if(s.host?.isConnected&&current.finished)s.host.textContent=s.total?'Đã lưu · Xem hết '+s.total+' thẻ':'Đã lưu xác nhận đọc xong.'}).catch(()=>{s.failed=true;if(s.host?.isConnected)s.host.textContent='Chưa lưu được nhật ký tự học. Kiểm tra mạng hoặc báo giáo viên.'});
}
function mgStudyStop(){
 const s=mgStudy;mgStudy=null;mgStudySerial++;if(!s)return;
 mgStudyAccumulate(s);s.visible=false;s.last=null;mgStudyQueue(s,true);
}
function mgStudyView(i){const s=mgStudy;if(!s||s.total<1||!Number.isInteger(i)||i<0||i>=s.total)return;s.viewed.add(i);if(s.viewed.size===s.total)s.finished=true;if(s.host?.isConnected&&s.ready&&!s.failed)s.host.textContent='Đã xem '+s.viewed.size+'/'+s.total+' thẻ · '+(s.finished?'Đã xem hết thẻ':'Đang tự học')}
async function mgStudyStart(program,meta,host){
 mgStudyStop();if(adminOK||!meta||!host)return;
 const p=mgStudyPick(program),uid=studentAuth?.currentUser?.uid;if(!p||!uid)return;
 const s={uid,key:p.key,groupId:p.groupId,enrollmentId:p.enrollmentId,program,kind:meta.kind,topic:String(meta.title||'Bài tự học').slice(0,160),lesson:String(meta.lesson||'').slice(0,180),total:meta.total||0,viewed:new Set(),finished:false,seconds:0,last:performance.now(),visible:!document.hidden,ready:false,failed:false,host,chain:Promise.resolve()};
 mgStudy=s;host.textContent='Đang kết nối nhật ký tự học…';
 s.chain=(async()=>{const enabled=await mgFeature(studentDb);if(!mgStudyIdentityOK(s))return;if(!enabled){s.failed=true;host.textContent='Nhật ký tự học chưa được bật; vẫn có thể học bình thường.';return}const ref=F.doc(F.collection(studentDb,'classGroups',s.groupId,'studySessions'));s.ref=ref;await F.setDoc(ref,{enrollmentId:s.enrollmentId,ownerUid:uid,program,kind:s.kind,topic:s.topic,lesson:s.lesson,startedAt:F.serverTimestamp(),updatedAt:F.serverTimestamp(),seconds:0,viewed:0,total:s.total,finished:false});s.ready=true;if(host.isConnected)host.textContent=s.total?'Nhật ký tự học đang được lưu · Thẻ đã xem: '+s.viewed.size+'/'+s.total:'Nhật ký tự học đang được lưu · '+mgName(p.studentName)})().catch(()=>{s.failed=true;if(host.isConnected)host.textContent='Không lưu được nhật ký tự học. Vẫn có thể học bình thường.'});
}
function mgStudyComplete(){const s=mgStudy;if(!s||s.total>0||s.failed)return;s.finished=true;mgStudyAccumulate(s);mgStudyQueue(s,true);if(s.host?.isConnected)s.host.textContent='Em đã đánh dấu đọc xong. Đang lưu nhật ký…'}
setInterval(()=>{const s=mgStudy;if(!s)return;if(route()!==s.program||!s.host?.isConnected||!mgStudyIdentityOK(s)){mgStudyStop();return}if(document.hidden)return;mgStudyAccumulate(s);mgStudyQueue(s)},45000);
document.addEventListener('visibilitychange',()=>{const s=mgStudy;if(!s)return;if(document.hidden){mgStudyAccumulate(s);s.visible=false;s.last=null;mgStudyQueue(s)}else{s.visible=true;s.last=performance.now()}});
window.addEventListener('pagehide',mgStudyStop);
window.addEventListener('mslynk:route',()=>{if(mgStudy&&route()!==mgStudy.program)mgStudyStop()});
window.addEventListener('mslynk:auth',()=>{if(mgStudy&&!mgStudyIdentityOK(mgStudy))mgStudyStop()});
function mgStudyReportRows(students,sessions){
 const map=new Map();for(const s of sessions){if(!map.has(s.enrollmentId))map.set(s.enrollmentId,[]);map.get(s.enrollmentId).push(s)}
 return students.map(s=>{const list=(map.get(s.id)||[]).sort((a,b)=>(b.updatedAt?.toMillis?.()||0)-(a.updatedAt?.toMillis?.()||0));return {s,list,vocab:list.filter(x=>x.kind==='vocab').length,grammar:list.filter(x=>x.kind==='grammar').length,seconds:list.reduce((v,x)=>v+(Number(x.seconds)||0),0),finished:list.filter(x=>x.finished===true).length}});
}
const mgStudyTime=v=>String(Math.floor((Number(v)||0)/60))+' phút '+String((Number(v)||0)%60)+' giây';
async function mgStudyReport(gid){
 requireAdmin();if(gid!==selected)return;const host=root.querySelector('#mg-study-report-body');if(!host)return;
 if(!mgV2||!await mgFeature(db)){host.innerHTML='<p class="work-error">Chưa bật quy tắc lưu nhật ký tự học trong Firebase.</p>';return}
 host.innerHTML='<p role="status">Đang tải nhật ký tự học 30 ngày gần nhất…</p>';
 try{
 const threshold=F.Timestamp.fromMillis(Date.now()-30*86400000);
 const sessions=await listDocs(F.query(F.collection(db,'classGroups',gid,'studySessions'),F.where('startedAt','>=',threshold),F.orderBy('startedAt','desc'),F.limit(3001)));
 if(!adminOK||selected!==gid||!host.isConnected)return;
 const capped=sessions.length>3000;if(capped)sessions.pop();
 const rows=mgStudyReportRows(histories.filter(x=>x.groupId===gid&&(mgVisible(x)||sessions.some(y=>y.enrollmentId===x.id))).sort(mgSort),sessions);
 host.innerHTML='<p class="access-note">30 ngày gần nhất · '+sessions.length+' lượt tự học. Chỉ tính lúc trang bài học đang hiển thị; không phải điểm kiểm tra. Dữ liệu cũ trước khi bật chức năng không được khôi phục.'+(capped?' Giới hạn 3.000 lượt mới nhất — số liệu có thể chưa đầy đủ.':'')+'</p><button id="mg-study-csv" class="access-btn secondary" type="button">Tải nhật ký CSV</button>'+rows.map(x=>'<details class="mg-report-card"><summary><b>'+html(mgName(x.s.studentName))+'</b> · '+(x.list.length?x.vocab+' lượt từ vựng · '+x.grammar+' lượt ngữ pháp':'Chưa ghi nhận lượt tự học')+'</summary>'+(x.list.length?'<div class="mg-metrics"><div><strong>'+x.list.length+'</strong><span>Lượt tự học</span></div><div><strong>'+Math.floor(x.seconds/60)+'</strong><span>Phút ghi nhận</span></div><div><strong>'+x.finished+'</strong><span>Lượt xem hết / tự xác nhận</span></div></div><p class="access-note">Lần gần nhất: '+html(formatDate(x.list[0].updatedAt))+'</p>'+x.list.map(l=>'<div class="mg-lesson"><div><b>'+html(l.topic)+'</b><small>'+html(formatDate(l.startedAt))+' · '+(l.kind==='vocab'?'Từ vựng':'Ngữ pháp')+'</small></div><span>'+mgStudyTime(l.seconds)+(l.total?' · '+l.viewed+'/'+l.total+' thẻ':'')+'</span><span>'+ (l.finished?(l.total?'Đã xem hết':'Tự xác nhận đã đọc'):'Đã mở bài')+'</span></div>').join(''):'<p class="access-note">Không có nhật ký trong khoảng thời gian này.</p>')+'</details>').join('');
 host.querySelector('#mg-study-csv').onclick=()=>{if(!adminOK||gid!==selected)return;mgCSV([['Học sinh','Loại','Bài học','Bắt đầu','Lần cuối','Giây hiển thị','Thẻ đã xem','Tổng thẻ','Trạng thái'],...rows.flatMap(x=>x.list.map(l=>[mgName(x.s.studentName),l.kind,l.topic,formatDate(l.startedAt),formatDate(l.updatedAt),l.seconds,l.viewed,l.total,l.finished?'Xem hết / tự xác nhận':'Đã mở']))],'Nhat_ky_tu_hoc_Ms_Lynk.csv')};
 }catch(e){if(host.isConnected)host.innerHTML='<p class="work-error">'+html('Chưa đọc được nhật ký: '+errText(e))+'</p>'}
}

// Live integration test, accessible only to the verified administrator on the audit route.
let mgLiveQA=false;
async function mgRunLiveQA(host){
 requireAdmin();if(mgLiveQA)return;mgLiveQA=true;
 const tag=crypto.randomUUID(),logRows=[],refs=[],apps=[],ownership=[],phone='0000000000',ids=[0,1,2].map(i=>'nmtest-'+tag+'-'+i);
 const log=t=>{logRows.push(t);host.textContent=logRows.join('\n')};
 const deny=async(fn,label)=>{try{await fn()}catch(e){if(e?.code==='permission-denied'){log('✓ '+label);return}throw e}throw Error('Quyền không đúng: '+label)};
 let setUp=false,cleanOK=true,success=false;
 try{
  const ok=await mgFeature(db);if(!ok)throw Error('Chưa xác nhận được Rules mới trên Firebase.');
  log('✓ Rules quản lý mới đã hoạt động.');
  const code=randomCode(),legacyCode=randomCode(),alias=await keyFor(phone,code),legacy=await keyFor(phone,legacyCode),keys=await Promise.all(ids.slice(0,2).map(id=>mgTicketKey(alias,id)));keys.push(legacy);
  if(new Set([alias,...keys]).size!==4)throw Error('Trùng mã thử ngẫu nhiên, chạy lại.');
  const ar=doc(db,'sharedInvites',alias),tr=keys.map(k=>doc(db,'tickets',k)),gr=ids.map(id=>doc(db,'classGroups',id)),er=ids.map(id=>doc(db,'enrollments',id)),programs=['lop-6','lop-7','lop-8'],exp=F.Timestamp.fromMillis(Date.now()+3600000);
  const all=[ar,...tr,...gr,...er];refs.push(...all);
  await F.runTransaction(db,async tx=>{
   const snaps=await Promise.all(all.map(r=>tx.get(r)));if(snaps.some(s=>s.exists()))throw Error('Đụng ID có sẵn. Không tạo dữ liệu thử.');
   tx.set(ar,{ticketKeys:keys.slice(0,2),expiresAt:exp,usedBy:null,usedAt:null,createdAt:F.serverTimestamp()});
   for(let i=0;i<3;i++){
    const name='TEST nghiệm thu '+(i+1),studentName=i===2?'Học sinh TEST khác':'Học sinh TEST chung';
    tx.set(gr[i],{name,program:programs[i],test:true,createdAt:F.serverTimestamp()});
    tx.set(er[i],{studentName,parentName:'PH TEST',phone,groupId:ids[i],program:programs[i],active:true,code:i===2?legacyCode:code,currentTicket:keys[i],sharedKey:i===2?null:alias,expiresAt:exp,createdAt:F.serverTimestamp()});
    let ticket={enrollmentId:ids[i],groupId:ids[i],program:programs[i],studentName,groupName:name,expiresAt:exp,usedBy:null,usedAt:null,createdAt:F.serverTimestamp()};if(i!==2)ticket.sharedKey=alias;tx.set(tr[i],ticket);
   }
  });setUp=true;log('✓ Tạo 3 lớp và 3 hồ sơ TEST độc lập, không dùng thông tin thật.');
  for(let i=0;i<2;i++){const app=appAPI.initializeApp(config,'mslynk-v2-qa-'+tag+'-'+i);const auth=A.getAuth(app);apps.push({app,auth});await A.setPersistence(auth,A.inMemoryPersistence);const uid=(await A.signInAnonymously(auth)).user.uid,d=F.getFirestore(app);ownership.push({uid,d})}
  const [u,v]=ownership;
  const claim=async(o,key)=>{const ref=doc(o.d,'attempts',o.uid);refs.push(doc(db,'attempts',o.uid));await F.setDoc(ref,{key,requestedAt:F.serverTimestamp()});o.lastClaim=performance.now()};
  const rememberGrant=(o,i)=>{refs.push(F.doc(db,'sessions',o.uid,'grants',keys[i]),F.doc(db,'sessions',o.uid,'groupAccess',ids[i]),F.doc(db,'sessions',o.uid,'enrollmentAccess',ids[i]),F.doc(db,'sessions',o.uid,'programAccess',programs[i]))};
  const access=async(o,i)=>{await F.setDoc(F.doc(o.d,'sessions',o.uid,'enrollmentAccess',ids[i]),{key:keys[i]});await F.setDoc(F.doc(o.d,'sessions',o.uid,'groupAccess',ids[i]),{key:keys[i]});await F.setDoc(F.doc(o.d,'sessions',o.uid,'programAccess',programs[i]),{key:keys[i]});const s=await F.getDocFromServer(doc(o.d,'classGroups',ids[i]));if(!s.exists())throw Error('Không vào được lớp TEST.')};
  const studyRef=(o,i)=>F.doc(F.collection(o.d,'classGroups',ids[i],'studySessions'));
  const rememberStudy=(r,i)=>refs.push(F.doc(db,'classGroups',ids[i],'studySessions',r.id));
  const record=(o,i,kind,total)=>({enrollmentId:ids[i],ownerUid:o.uid,program:programs[i],kind,topic:'Bài TEST '+kind,lesson:'qa-'+kind,startedAt:F.serverTimestamp(),updatedAt:F.serverTimestamp(),seconds:0,viewed:0,total,finished:false});
  if(!await mgFeature(u.d))throw Error('Học sinh không nhận được tính năng mới.');
  await deny(()=>F.getDocFromServer(doc(u.d,'sharedInvites',alias)),'Chưa kích hoạt không đọc được mã chung');
  await deny(()=>F.getDocFromServer(doc(u.d,'classGroups',ids[0])),'Chưa kích hoạt không vào được lớp');
  const before=studyRef(u,0);rememberStudy(before,0);await deny(()=>F.setDoc(before,record(u,0,'vocab',2)),'Chưa cấp quyền không được ghi nhật ký');
  await claim(u,alias);rememberGrant(u,0);rememberGrant(u,1);const redeemed=await mgClaimShared(u.uid,alias,u.d);
  if(redeemed.length!==2||!keys.slice(0,2).every(k=>redeemed.includes(k)))throw Error('Mã chung không mở được đúng 2 lớp.');
  await access(u,0);await access(u,1);log('✓ Một mã chung 9 số mở đúng 2 lớp.');
  await mgClaimShared(u.uid,alias,u.d);for(const i of [0,1])if(!(await F.getDocFromServer(doc(u.d,'classGroups',ids[i]))).exists())throw Error('Nhập lại mã làm mất quyền lớp.');log('✓ Nhập lại mã trên cùng thiết bị không làm mất lớp.');
  await deny(()=>F.getDocFromServer(doc(u.d,'classGroups',ids[2])),'Không thể đọc lớp ngoài mã chung');
  // Second device tests single-use alias, then legacy activation without waiting 8s by using separate test ordering.
  await claim(v,alias);
  const blocked=await mgClaimShared(v.uid,alias,v.d);if(blocked.length)throw Error('Thiết bị khác dùng lại được mã.');
  log('✓ Thiết bị khác không dùng lại được mã chung.');
  // Use a server-verified timestamp and the ordinary 8-second cooldown, do not bypass it.
  const delay=Math.max(0,8500-(performance.now()-v.lastClaim));
  if(delay>0)await new Promise(resolve=>setTimeout(resolve,Math.min(delay,9000)));
  await claim(v,legacy);rememberGrant(v,2);await mgTicketCommit(v.uid,legacy,v.d);await access(v,2);log('✓ Mã riêng 9 số kiểu cũ vẫn kích hoạt bình thường.');
  const vocab=studyRef(u,0),grammar=studyRef(u,1);rememberStudy(vocab,0);rememberStudy(grammar,1);
  await F.setDoc(vocab,record(u,0,'vocab',2));await F.updateDoc(vocab,{seconds:2,viewed:2,finished:true,updatedAt:F.serverTimestamp()});log('✓ Từ vựng lưu đúng lượt học, số giây, 2/2 thẻ và xem hết.');
  await F.setDoc(grammar,record(u,1,'grammar',0));await F.updateDoc(grammar,{seconds:1,viewed:0,finished:true,updatedAt:F.serverTimestamp()});log('✓ Ngữ pháp lưu lượt học và xác nhận đã đọc.');
  const foreign=studyRef(v,0);rememberStudy(foreign,0);await deny(()=>F.setDoc(foreign,record(v,0,'vocab',2)),'Học sinh lớp khác không ghi nhật ký thay người khác');
  const foreignUpdate=F.doc(v.d,'classGroups',ids[0],'studySessions',vocab.id);await deny(()=>F.updateDoc(foreignUpdate,{viewed:2,updatedAt:F.serverTimestamp()}),'Học sinh khác không sửa nhật ký');
  await deny(()=>F.getDocsFromServer(F.collection(u.d,'classGroups',ids[0],'studySessions')),'Học sinh không xem danh sách nhật ký');
  await deny(()=>F.updateDoc(vocab,{seconds:2000,updatedAt:F.serverTimestamp()}),'Từ chối tăng thời gian bất thường');
  const read=await Promise.all(ids.slice(0,2).map(g=>listDocs(F.query(F.collection(db,'classGroups',g,'studySessions'),F.where('startedAt','>=',F.Timestamp.fromMillis(Date.now()-86400000)),F.orderBy('startedAt','desc'),F.limit(3001)))));
  const row=mgStudyReportRows(ids.slice(0,2).map(id=>({id,studentName:'Học sinh TEST'})),read.flat());
  if(row[0].vocab!==1||row[0].seconds!==2||row[1].grammar!==1||row[1].finished!==1||row[1].seconds!==1)throw Error('Báo cáo tự học không khớp dữ liệu đã ghi.');
  log('✓ Giáo viên đọc báo cáo đúng theo từng lớp và từng học sinh.');
  await F.updateDoc(er[0],{active:false});await deny(()=>F.getDocFromServer(doc(u.d,'classGroups',ids[0])),'Tạm dừng một hồ sơ khóa đúng quyền lớp đó');
  if(!(await F.getDocFromServer(doc(u.d,'classGroups',ids[1]))).exists())throw Error('Khóa nhầm lớp khác.');
  await deny(()=>F.updateDoc(vocab,{seconds:3,updatedAt:F.serverTimestamp()}),'Hồ sơ tạm dừng không tiếp tục ghi nhật ký');
  log('✓ Lớp còn lại của cùng học sinh vẫn truy cập được.');success=true;
 }catch(e){log('✗ Chưa đạt: '+errText(e)+(e?.code?' ['+e.code+']':''))}
 finally{
  if(setUp)try{const b=F.writeBatch(db);const uniq=new Map(refs.map(r=>[r.path,r]));uniq.forEach(r=>b.delete(r));await b.commit();const check=await Promise.all(ids.map(id=>F.getDocFromServer(doc(db,'classGroups',id))));if(check.some(s=>s.exists()))throw Error('Chưa dọn được lớp TEST.');log('✓ Đã dọn sạch các hồ sơ, mã, nhật ký và quyền thử.')}catch(e){cleanOK=false;log('✗ Cần dọn nhóm TEST: '+ids.join(', ')+' · '+errText(e))}
  for(const {app,auth} of apps)try{if(auth.currentUser)await A.deleteUser(auth.currentUser);await appAPI.deleteApp(app)}catch(e){cleanOK=false;log('! Chưa xóa được một phiên đăng nhập giả: '+errText(e))}
  if(success&&cleanOK)log('KẾT QUẢ: ĐẠT – Mã chung, mã riêng, nhật ký, báo cáo và cách ly quyền.');else log('KẾT QUẢ: CHƯA NGHIỆM THU ĐẦY ĐỦ.');
  mgLiveQA=false;
 }
}
const mgAuditBase=mountAudit;
mountAudit=function(){
 mgAuditBase();const el=document.getElementById('nm-admin-audit');if(!adminOK||!el||el.querySelector('#mg-live-qa'))return;
 const button=document.createElement('button');button.id='mg-live-qa';button.type='button';button.className='access-btn';button.textContent='Nghiệm thu quản lý học sinh (mã + tự học)';el.insertBefore(button,el.querySelector('pre'));
 button.onclick=async()=>{if(!confirm('Chạy thử bằng 3 lớp/hồ sơ giả, sau đó tự dọn. Không thay đổi lớp, học sinh, bài đã giao hoặc điểm thật. Tiếp tục?'))return;const bs=[...el.querySelectorAll('button')];bs.forEach(b=>b.disabled=true);try{await mgRunLiveQA(el.querySelector('pre'))}finally{bs.forEach(b=>b.disabled=false)}};
};

// Staff workspace: separate navigation and views, using existing authenticated operations.
const staffPages=[
 ['classes','Lớp học'],['results','Kết quả lớp'],['report','Báo cáo Unit & nhắc hạn'],
 ['study','Quản lý học tập'],['builder','+ Tạo phiếu'],['teachers','Quản lý giáo viên']
];
const staffTitles={classes:'Quản lý lớp học',detail:'Quản lý lớp',results:'Kết quả lớp',report:'Báo cáo Unit & nhắc hạn',study:'Quản lý học tập',builder:'Tạo phiếu bài tập',teachers:'Quản lý giáo viên',materials:'Quản lý học liệu'};
let staffPage='classes';
const staffStyle=document.createElement('style');
staffStyle.textContent=`
.ms-admin .site-header{background:#ffdc42}
.ms-staff-header{display:flex;align-items:center;gap:10px;justify-content:flex-end;flex-wrap:wrap}
.ms-staff-nav{background:#f1f5e2;border-bottom:1px solid #cddab3;padding:10px 0}
.ms-staff-nav .wrap{display:flex;gap:9px;flex-wrap:wrap;align-items:center}
.ms-staff-nav button,.ms-staff-header button,.ms-staff-header a{border:1px solid #d2d9be;border-radius:11px;background:#fffdf7;padding:11px 15px;font-weight:800;color:#39551c;cursor:pointer;text-decoration:none;white-space:nowrap;box-shadow:none}
.ms-staff-nav button[aria-current="page"],.ms-staff-header button[aria-current="page"]{background:#fff1aa;border-color:#cc9d13;color:#542b12;box-shadow:inset 0 -3px #b57d13}
.ms-staff-header .staff-account{background:#fff7d1;color:#542b12;text-align:left;border-radius:12px;border:1px solid #efd06c;line-height:1.35;max-width:100%;overflow-wrap:anywhere;white-space:normal}
.staff-account small{display:block;font-weight:600;font-size:.75rem}
#accessView .ms-staff-panel{max-width:none}
.ms-staff-panel .access-top h1{margin:0;font-size:clamp(1.65rem,3vw,2.25rem)}
.ms-staff-panel .access-status:empty{display:none}
.ms-staff-panel .staff-create{padding:20px 24px}
.staff-create .access-form{margin-top:12px}
.staff-class-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px;margin:16px 0}
.staff-class-card{display:flex;flex-direction:column;align-items:flex-start;background:#fffef9;border:1px solid #e3d4af;border-radius:18px;padding:22px;min-width:0;box-shadow:0 4px 13px #7c59100a}
.staff-class-card .access-tag{border-radius:8px;background:#fff0b5;color:#69411d;padding:7px 11px;font-size:.88rem}
.staff-class-card h3{margin:15px 0 8px;font-size:1.3rem;overflow-wrap:anywhere;color:#542b12;line-height:1.35}
.staff-class-card p{margin:7px 0;color:#665941}
.staff-class-card .staff-count{color:#375810;font-size:1.16rem;font-weight:850;margin:14px 0 17px}
.staff-class-card .staff-open{width:100%;margin:auto 0 13px;min-height:48px;background:#fffdf5;border-color:#cdd7a8}
.staff-class-card .access-actions{gap:9px;justify-content:flex-start}
.staff-class-card .access-btn{font-size:.95rem;min-height:44px}
#mg-student-form{margin:12px 0 22px}
.mg-enroll-form{gap:16px}
.mg-enroll-form label{font-size:1rem}
.mg-enroll-form .mg-check{flex-direction:row;min-height:48px;border:1px solid #d6c79b;border-radius:10px;padding:10px 12px;background:#fff;font-weight:600;align-items:center}
.mg-enroll-form .mg-check input{min-height:18px;padding:0;margin:0;accent-color:#59762b}
.mg-enroll-form .access-btn[type="submit"]{min-height:48px;font-size:1rem;padding:11px 20px}
.mg-filter input,.mg-filter select{box-sizing:border-box;min-height:44px;padding:9px 12px;background:#fff;border:1px solid #d6c79b;border-radius:10px;font:inherit;color:#37240d}
@media(max-width:600px){.staff-class-card{padding:16px}.mg-enroll-form .access-btn[type="submit"]{width:100%}}
.staff-shortcuts{display:flex;gap:9px;flex-wrap:wrap;margin:12px 0}
.staff-programs{display:grid;grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:8px;margin:12px 0}
.staff-programs a{display:block;color:#385717;background:#f6f8eb;text-decoration:none;border:1px solid #d8dfbe;border-radius:10px;padding:12px;font-weight:750;text-align:center}
.staff-group-select{display:flex;align-items:end;gap:10px;flex-wrap:wrap}
.staff-group-select label{flex:1;min-width:220px}
.staff-group-select .access-select{width:100%}
#gv-repair-panel{margin:16px 0}
.ms-staff-panel #assignmentPanel details{scroll-margin-top:145px}
@media(max-width:950px){.ms-staff-header{gap:5px}.ms-staff-header button,.ms-staff-header a{padding:8px 10px;font-size:.83rem}.staff-class-grid{grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:600px){.ms-admin .header-inner{flex-wrap:wrap;gap:8px;padding-top:9px;padding-bottom:9px}.ms-staff-header{width:100%;justify-content:flex-start}.ms-staff-header .staff-account{font-size:.76rem}.ms-staff-nav{padding:7px 0}.ms-staff-nav .wrap{flex-wrap:nowrap;overflow-x:auto;padding-bottom:3px}.ms-staff-nav button{font-size:.83rem;padding:8px 10px;flex:none}.staff-class-grid{grid-template-columns:1fr}.ms-staff-panel .staff-create{padding:14px}.staff-group-select label{min-width:0;flex-basis:100%}.ms-staff-panel #assignmentPanel details{scroll-margin-top:200px}}
`;
staffStyle.textContent+=`
/* Vertical staff task rail; no space is reserved for guests or students. */
.ms-staff-nav{box-sizing:border-box;min-width:0;padding:14px}
.ms-staff-nav .wrap{display:flex;flex-direction:column;align-items:stretch;flex-wrap:nowrap;gap:9px;margin:0;max-width:none;padding:0;width:100%;overflow:visible}
.ms-staff-nav .wrap>button{width:100%;min-width:0;min-height:48px;text-align:left;white-space:normal;line-height:1.35;overflow-wrap:anywhere;padding:12px 14px}
.ms-staff-nav .wrap>.staff-menu-toggle{display:none}
.ms-staff-nav[hidden],.ms-staff-nav button[hidden]{display:none!important}
@media(min-width:1000px){
 body.ms-admin:has(> .ms-staff-nav:not([hidden])){display:grid;grid-template-columns:clamp(224px,17.5vw,264px) minmax(0,1fr);grid-template-rows:auto minmax(0,1fr) auto}
 body.ms-admin:has(> .ms-staff-nav:not([hidden]))>.site-header{grid-column:1/-1;grid-row:1;z-index:15}
 body.ms-admin>.ms-staff-nav:not([hidden]){grid-column:1;grid-row:2;position:sticky;top:var(--staff-header-height,84px);align-self:start;min-height:calc(100vh - var(--staff-header-height,84px));max-height:calc(100vh - var(--staff-header-height,84px));min-height:calc(100dvh - var(--staff-header-height,84px));max-height:calc(100dvh - var(--staff-header-height,84px));overflow-y:auto;overscroll-behavior:contain;border-bottom:0;border-right:1px solid #cddab3;padding:18px 13px;z-index:7}
 body.ms-admin:has(> .ms-staff-nav:not([hidden]))>#main{grid-column:2;grid-row:2;min-width:0;width:100%;max-width:1460px;margin:0 auto;align-self:start;padding-inline:clamp(18px,2.4vw,36px)}
 body.ms-admin:has(> .ms-staff-nav:not([hidden]))>footer{grid-column:2;grid-row:3;min-width:0;width:100%}
 body.ms-admin:has(> .ms-staff-nav:not([hidden]))>footer .wrap{width:100%;max-width:1460px;margin-inline:auto;padding-inline:clamp(24px,2.4vw,36px);align-items:center}
 body.ms-admin:has(> .ms-staff-nav:not([hidden]))>footer strong{overflow-wrap:anywhere}
 .ms-staff-nav button[aria-current="page"]{box-shadow:inset 4px 0 #b57d13}
}
@media(max-width:999px){
 .ms-staff-nav{padding:9px 14px;border-bottom:1px solid #cddab3}
 .ms-staff-nav .wrap>.staff-menu-toggle{display:flex;align-items:center;justify-content:space-between;min-height:44px;font-weight:800}
 .ms-staff-nav .staff-menu-toggle::after{content:'+';font-size:1.3em;line-height:1}
 .ms-staff-nav.staff-menu-open .staff-menu-toggle::after{content:'−'}
 .ms-staff-nav:not(.staff-menu-open) .wrap>[data-staff-page]{display:none!important}
 .ms-staff-nav .wrap>button[data-staff-page]{font-size:.92rem;min-height:44px;padding:11px 14px}
}
@media print{
 body.ms-admin:has(> .ms-staff-nav:not([hidden])){display:block!important;min-height:0}
 .ms-staff-nav{display:none!important}
 body.ms-admin>#main{width:100%!important;max-width:none!important;padding:0!important}
}`;
document.head.append(staffStyle);
const staffHead=document.querySelector('.site-header');
const staffGuestNav=staffHead.querySelector('.access-nav');
const staffTop=document.createElement('nav');
staffTop.className='ms-staff-header';staffTop.setAttribute('aria-label','Điều hướng quản trị');staffTop.hidden=true;
staffTop.innerHTML='<button type="button" data-staff-page="materials">Phiếu bài tập</button><button type="button" data-staff-page="results">Kết quả</button><button type="button" data-staff-page="report">Báo cáo chi tiết</button><button type="button" data-staff-page="teachers" class="staff-account">Quản trị viên Ms Lynk<small>'+html(ADMIN)+' ▾</small></button>';
staffGuestNav.after(staffTop);
const staffBar=document.createElement('nav');
staffBar.className='ms-staff-nav';staffBar.setAttribute('aria-label','Tác vụ giáo viên');staffBar.hidden=true;
staffBar.innerHTML='<div class="wrap">'+staffPages.map(([id,label])=>'<button type="button" data-staff-page="'+id+'">'+html(label)+'</button>').join('')+'</div>';
staffHead.after(staffBar);
staffBar.id='staffTaskMenu';
const staffToggle=document.createElement('button');
staffToggle.type='button';staffToggle.className='staff-menu-toggle';staffToggle.textContent='☰  Tác vụ giáo viên';
staffToggle.setAttribute('aria-expanded','false');staffToggle.setAttribute('aria-controls','staffTaskMenu');
staffBar.querySelector('.wrap').prepend(staffToggle);
const staffLibraryMenu=document.createElement('details');
staffLibraryMenu.className='staff-library-menu';staffLibraryMenu.open=true;
staffLibraryMenu.innerHTML='<summary>Thư viện học liệu</summary><a data-staff-library="thcs" href="#thcs">THCS <small>Lớp 6–9</small></a><a data-staff-library="thpt" href="#thpt">THPT <small>Lớp 10–12</small></a><a data-staff-library="ngu-phap" href="#ngu-phap">Khóa học ngữ pháp</a>';
staffToggle.after(staffLibraryMenu);
staffStyle.textContent+=`
.staff-library-menu{border:1px solid #d2d9be;background:#fffdf7;border-radius:12px;padding:7px 9px;margin:0 0 6px;overflow:hidden}
.staff-library-menu summary{cursor:pointer;font-weight:800;color:#39551c;padding:7px 5px}
.staff-library-menu a{display:block;padding:10px 8px;color:#39551c;text-decoration:none;font-weight:750;border-radius:8px;line-height:1.3}
.staff-library-menu a small{display:block;font-weight:600;color:#6a7758;font-size:.77rem;margin-top:2px}
.staff-library-menu a:hover,.staff-library-menu a[aria-current="page"]{background:#fff0aa;color:#542b12}
@media(max-width:999px){.ms-staff-nav:not(.staff-menu-open) .staff-library-menu{display:none}}
`;
staffLibraryMenu.addEventListener('click',e=>{if(e.target.closest('a')&&window.matchMedia('(max-width:999px)').matches)staffMenuOpen(false)});
function staffMenuOpen(open){staffBar.classList.toggle('staff-menu-open',open);staffToggle.setAttribute('aria-expanded',String(open))}
staffToggle.addEventListener('click',()=>staffMenuOpen(!staffBar.classList.contains('staff-menu-open')));
staffBar.addEventListener('keydown',event=>{if(event.key==='Escape'&&staffBar.classList.contains('staff-menu-open')){staffMenuOpen(false);staffToggle.focus()}});
function staffMeasureHeader(){document.body.style.setProperty('--staff-header-height',Math.ceil(staffHead.getBoundingClientRect().height)+'px')}
if(typeof ResizeObserver==='function')new ResizeObserver(staffMeasureHeader).observe(staffHead);
window.addEventListener('resize',staffMeasureHeader,{passive:true});staffMeasureHeader();
function staffSyncNav(){
 const showStaff=staffView();staffTop.hidden=!showStaff;staffBar.hidden=!showStaff;staffGuestNav.hidden=showStaff;if(!showStaff)staffMenuOpen(false);staffMeasureHeader();
 const loc=route(),grade=Number(loc.match(/^lop-(\d+)$/)?.[1]||0),section=grade>=6&&grade<=9?'thcs':grade>=10&&grade<=12?'thpt':loc;
 for(const a of staffLibraryMenu.querySelectorAll('[data-staff-library]')){if(a.dataset.staffLibrary===section)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current')}

 for(const b of [...staffHead.querySelectorAll('[data-staff-page]'),...staffBar.querySelectorAll('[data-staff-page]')]){
  const current=adminOK&&route()==='quan-ly'&&(b.dataset.staffPage===staffPage||staffPage==='detail'&&b.dataset.staffPage==='classes');
  if(current)b.setAttribute('aria-current','page');else b.removeAttribute('aria-current');
 }
}
const staffAction=(page,label,cls='secondary')=>'<button type="button" class="access-btn '+cls+'" data-staff-page="'+page+'">'+html(label)+'</button>';
function staffGo(page){
 if(!adminOK||busy||mgLiveQA||!Object.hasOwn(staffTitles,page))return;
 staffPage=page;editId='';libraryEdit='';mgResetFilters();
 if(route()!=='quan-ly'){location.hash='quan-ly';return}
 paint();window.scrollTo({top:0,behavior:'instant'});
}
staffHead.addEventListener('click',e=>{const b=e.target.closest('[data-staff-page]');if(b&&staffHead.contains(b))staffGo(b.dataset.staffPage)});
staffBar.addEventListener('click',e=>{const b=e.target.closest('[data-staff-page]');if(!b||!staffBar.contains(b))return;if(window.matchMedia('(max-width:999px)').matches)staffMenuOpen(false);staffGo(b.dataset.staffPage)});
root.addEventListener('click',e=>{const p=e.target.closest('[data-staff-page]');if(p){staffGo(p.dataset.staffPage);return}const c=e.target.closest('[data-staff-open]');if(!c||!adminOK||busy||mgLiveQA)return;const id=c.dataset.staffOpen;if(!groups.some(g=>g.id===id&&mgGroupActive(g)))return;
 staffPage='detail';run(async()=>{await doAction('mgSelect',id);if(c.dataset.staffEdit==='1'){const rename=root.querySelector('[data-form="renameGroup"]');if(rename){rename.closest('details').open=true;rename.querySelector('input').focus()}}window.scrollTo({top:0,behavior:'instant'})});
});
function staffClassSelector(label='Chọn lớp học'){
 const live=groups.filter(mgGroupActive);
 return '<section class="access-block"><div class="staff-group-select"><label>'+html(label)+'<select id="groupSelect" class="access-select">'+live.map(g=>'<option value="'+html(g.id)+'" '+(g.id===selected?'selected':'')+'>'+html(programName(g.program)+' · '+g.name)+'</option>').join('')+'</select></label>'+staffAction('classes','Danh sách lớp')+'</div></section>';
}
function staffClassList(){
 const live=groups.filter(mgGroupActive),arch=groups.filter(g=>!mgGroupActive(g));
 const cards=live.map(g=>{const rr=mgGroupRows(g.id);return '<article class="staff-class-card"><span class="access-tag">'+html(programName(g.program))+'</span><h3>'+html(g.name)+'</h3><p class="access-meta">Đang hoạt động · 1 giáo viên quản trị</p><p class="staff-count">'+rr.length+' học sinh</p><button type="button" class="access-btn secondary staff-open" data-staff-open="'+html(g.id)+'">Mở lớp</button><div class="access-actions"><button type="button" class="access-btn secondary" data-staff-open="'+html(g.id)+'" data-staff-edit="1">Sửa tên</button>'+btn('mgArchiveGroup','Xóa lớp','danger',g.id)+'</div></article>'}).join('');
 return '<section class="access-block staff-create"><h2>Tạo lớp mới</h2><form class="access-form" data-form="group"><label>Tên lớp<input name="name" placeholder="VD: Lớp 6A" required maxlength="80"></label><label>Chương trình<select name="program">'+options(programs,'lop-6')+'</select></label><div class="full"><button type="submit" class="access-btn">+ Tạo lớp</button></div></form></section><div class="access-top"><h2>Danh sách lớp học</h2><span class="access-tag">'+live.length+' lớp đang hoạt động</span></div><div class="staff-class-grid">'+(cards||'<p>Chưa có lớp. Tạo lớp mới ở trên.</p>')+'</div>'+(arch.length?'<section class="access-block"><details><summary>Lớp đã lưu trữ ('+arch.length+')</summary>'+arch.map(g=>'<div class="work-item"><strong>'+html(g.name)+'</strong>'+btn('mgRestoreGroup','Khôi phục lớp','secondary',g.id)+'</div>').join('')+'</details></section>':'');
}
function staffReportPanel(g){
 return '<section class="access-block" id="mg-report"><div class="access-top"><div><h2>Báo cáo bài đã giao</h2><p class="access-note">Theo từng học sinh: bài đã nộp, chưa nộp, quá hạn, bị khóa và điểm.</p></div>'+btn('mgReport','Xem báo cáo','',g.id)+'</div><div id="mg-report-body"></div><div id="assignmentResults"></div></section>';
}
function staffStudyPanel(g){
 return '<section class="access-block"><div class="access-top"><div><h2>Nhật ký tự học từ vựng &amp; ngữ pháp</h2><p class="access-note">Lượt học, thời gian hiển thị, lần học gần nhất và thẻ đã xem.</p></div>'+(mgV2?btn('mgStudyReport','Xem nhật ký','',g.id):'<span class="access-tag inactive">Chờ kết nối Rules</span>')+'</div><div id="mg-study-report-body"></div></section>';
}
function staffDetail(g){
 return '<section class="access-block"><div class="access-top"><div><h2>'+html(g.name)+'</h2><p class="access-note">'+html(programName(g.program))+' · '+mgGroupRows(g.id).length+' học sinh</p></div>'+staffAction('classes','← Danh sách lớp')+'</div><div class="staff-shortcuts">'+staffAction('builder','Giao bài / tạo phiếu','')+staffAction('materials','Quản lý học liệu')+staffAction('results','Kết quả lớp')+staffAction('report','Báo cáo & nhắc hạn')+staffAction('study','Quản lý học tập')+'</div><div class="access-actions">'+btn('mgCopyLink','Sao chép link lớp','secondary',g.id)+btn('mgCopyClass','Sao chép thông báo Zalo','secondary',g.id)+btn('mgArchiveGroup','Xóa lớp','danger',g.id)+'</div><details><summary>Sửa tên nhóm lớp</summary><form class="access-form" data-form="renameGroup"><label>Tên mới<input name="name" maxlength="80" required value="'+html(g.name)+'"></label><div><button class="access-btn" type="submit">Lưu tên nhóm</button></div></form></details></section>'+mgRosterMarkup(g)+(!mgV2?'<p class="access-note">Nhật ký tự học và mã chung đang chờ kết nối Rules.</p>':'');
}
function staffResults(g){
 const list=assigned.map(a=>'<article class="work-item"><div><strong>'+html(a.title)+'</strong><div class="access-meta">'+html(a.source||'')+' · '+html(a.unit||'')+' · Hạn '+html(formatDate(a.dueAt))+'</div><span class="access-tag">'+html(workState(a))+'</span></div>'+btn('viewResults','Xem kết quả','secondary',a.id)+'</article>').join('');
 return '<section class="access-block"><h2>Bài tập đã giao · '+html(g.name)+'</h2>'+(assignmentError?'<p class="work-error">'+html(assignmentError)+'</p>':'')+'<div class="work-list">'+(list||'<p class="access-empty">Lớp chưa có bài được giao.</p>')+'</div><div id="assignmentResults" aria-live="polite"></div></section>';
}
function staffTeachers(){
 return '<section class="access-block"><h2>Tài khoản giáo viên</h2><div class="access-profile"><div><strong>Ms Lynk</strong><div class="access-meta">'+html(ADMIN)+'</div><span class="access-tag">Quản trị viên · Toàn quyền quản lý</span></div></div><p>Website này sử dụng một tài khoản giáo viên kiêm quản trị. Không cần bổ nhiệm thêm giáo viên theo lớp.</p><div class="access-actions">'+btn('passwordReset','Đặt/đổi mật khẩu qua email','secondary')+btn('logoutAdmin','Đăng xuất','secondary')+'</div></section>';
}
const staffCurriculumFolders=[
 {id:'thcs',title:'THCS',desc:'Lớp 6–9',tone:'gold',cover:'thcs'},
 {id:'thpt',title:'THPT',desc:'Lớp 10–12',tone:'green',cover:'thpt'},
 {id:'ngu-phap',title:'Khóa học ngữ pháp',desc:'Ngữ pháp tiếng Anh',tone:'brown',cover:'grammar'}
];
function staffMaterials(){
 const folders=staffCurriculumFolders.map(p=>'<a href="#'+html(p.id)+'" class="folder-card group-card '+html(p.tone)+'"><div class="group-cover cover-'+html(p.cover)+'" aria-hidden="true"></div><div class="card-info"><div><h3>'+html(p.title)+'</h3><p>'+html(p.desc)+'</p></div><span class="open-label">Mở</span></div></a>').join('');
 return '<section class="access-block"><div class="access-top"><h2>Thư viện chương trình</h2><a class="access-link secondary" href="#">Mở thư viện</a></div><div class="folder-grid group-grid staff-curriculum">'+folders+'</div><p class="access-note">Chọn thư mục rồi mở lớp để xem từ vựng, ngữ pháp và worksheet. Chọn nhóm lớp bên dưới để quản lý phiếu và giao bài.</p></section>';
}
const staffOldPaintAdmin=paintAdmin;
paintAdmin=function(){
 if(!adminOK)return staffOldPaintAdmin();
 const g=groups.find(x=>x.id===selected&&mgGroupActive(x));
 if(staffPage==='detail'&&!g&&fetched)staffPage='classes';
 let content='';
 if(staffPage==='teachers')content=staffTeachers();
 else if(!fetched)content='<div class="access-empty">Đang tải nhóm lớp…</div>';
 else if(staffPage==='classes')content=staffClassList();
 else if(staffPage==='detail')content=staffDetail(g);
 else {
  if(staffPage==='materials')content+=staffMaterials();
  content+=staffClassSelector(staffPage==='materials'||staffPage==='builder'?'Lớp / chương trình áp dụng':'Chọn lớp học');
  if(!g)content+='<p class="access-empty">Tạo hoặc khôi phục lớp trước khi sử dụng chức năng này.</p>';
  else if(staffPage==='results')content+=staffResults(g);
  else if(staffPage==='report')content+=staffReportPanel(g);
  else if(staffPage==='study')content+=staffStudyPanel(g)+staffReportPanel(g);
  else content+=assignmentPanel(g);
 }
 const extras=staffPage==='classes'?staffAction('materials','Quản lý học liệu')+staffAction('teachers','Quản lý giáo viên',''):'';
 root.innerHTML='<div class="access-panel ms-staff-panel"><div class="access-top"><div><h1>'+html(staffTitles[staffPage])+'</h1><p class="access-note">'+(staffPage==='classes'?'Tạo lớp, mở lớp và quản lý học sinh.':'Quản trị viên · Ms Lynk')+'</p></div><div class="access-actions">'+btn('refreshAdmin','↻ Làm mới','secondary')+extras+'</div></div><p class="access-status" role="status" aria-live="polite"></p>'+content+'</div>';
 if(staffPage==='detail')mgApplySearch();
 if(staffPage==='builder'){const f=root.querySelector('[data-form="saveWorksheet"]');if(f)f.closest('details').open=true}
};
const staffPaint=paint;
paint=function(){
 staffPaint();
 if(adminOK&&route()==='quan-ly'){
  const gv=root.querySelector('#gv-repair-panel'),panel=root.querySelector('.ms-staff-panel');
  if(gv&&panel){if(staffPage==='materials')panel.append(gv);else gv.remove()}
  if(staffPage==='materials'&&libraryEdit){const f=root.querySelector('[data-form="saveWorksheet"]');if(f)f.closest('details').open=true}
 }
 staffSyncNav();bnMsCenter?.sync();
};
window.addEventListener('mslynk:auth',staffSyncNav);
window.addEventListener('mslynk:route',staffSyncNav);
staffSyncNav();

function bnToday(now=new Date()){
 const p=Object.fromEntries(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now).map(x=>[x.type,x.value]));
 return p.year+'-'+p.month+'-'+p.day;
}
function bnValid(v,today=bnToday()){
 if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||v<'1900-01-01'||v>today)return false;
 const d=new Date(v+'T00:00:00Z');return Number.isFinite(+d)&&d.toISOString().slice(0,10)===v;
}
function bnAnnual(v,y){
 const x=y+v.slice(4),d=new Date(x+'T00:00:00Z');
 return v.slice(5)==='02-29'&&d.toISOString().slice(0,10)!==x?y+'-02-28':x;
}
function bnDue(p,today=bnToday()){
 if(!bnValid(p?.birthDate,today)||!bnValid(p?.enabledFrom,today))return null;
 const y=+today.slice(0,4),cur=bnAnnual(p.birthDate,y),last=cur<=today?cur:bnAnnual(p.birthDate,y-1),next=cur>=today?cur:bnAnnual(p.birthDate,y+1);
 return {last:last>=p.enabledFrom?last:null,next,days:Math.round((Date.parse(next)-Date.parse(today))/86400000)};
}
function bnFormat(x){return x?x.split('-').reverse().join('/'):''}
function bnNew(v){return {birthDate:v,enabledFrom:bnToday(),readKey:''}}

function bnInstall(cfg){
 if(!cfg.mount||document.getElementById('bnNotification'))return null;
 const css=document.createElement('style');css.textContent=
 '.bn-notify{display:inline-flex;align-items:center;gap:.35em;justify-content:center;white-space:nowrap;border:1px solid #d6cdb6;background:#fffaf0;color:#47351f;border-radius:12px;padding:10px 13px;font:inherit;font-weight:750;cursor:pointer;position:relative}.bn-notify[hidden]{display:none!important}.bn-notify em{font-style:normal;background:#ad2525;color:#fff;font-size:.72em;line-height:1.7;border-radius:99px;min-width:1.7em;text-align:center}.bn-notify em[hidden]{display:none!important}#bnDialog{width:min(94vw,620px);box-sizing:border-box;max-height:min(85dvh,780px);overflow:auto;border:1px solid #d6cdb6;border-radius:18px;background:#fffdf7;color:#33291e;padding:20px;box-shadow:0 12px 60px #0003;font:inherit}#bnDialog::backdrop{background:#0005}#bnDialog .bn-top{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:14px}#bnDialog h2{font-size:1.35em;margin:0}#bnDialog h3{font-size:1.05em;margin:14px 0 8px}#bnDialog p{margin:5px 0 10px;line-height:1.5}#bnDialog .bn-item{border:1px solid #ded7bd;border-radius:12px;background:#fff;padding:12px;margin:8px 0}#bnDialog .bn-sub{font-size:.88em;color:#5f5545}#bnDialog button{font:inherit;font-weight:700;border:1px solid #d4c9ad;background:#fff6d6;color:#493719;border-radius:9px;padding:8px 12px;cursor:pointer}.bn-field input{width:100%}.bn-field small{display:block} @media(max-width:600px){.bn-notify{padding:8px 10px;font-size:.82rem}#bnDialog{padding:15px}}';
 document.head.append(css);
 const btn=document.createElement('button');btn.type='button';btn.id='bnNotification';btn.className='bn-notify';btn.hidden=true;btn.setAttribute('aria-haspopup','dialog');btn.innerHTML='<span aria-hidden="true">🔔</span> Notification <em hidden></em>';
 cfg.mount(btn);
 const badge=btn.querySelector('em'),d=document.createElement('dialog');d.id='bnDialog';d.setAttribute('aria-labelledby','bnTitle');
 d.innerHTML='<div class="bn-top"><h2 id="bnTitle">Notification</h2><button type="button" aria-label="Đóng thông báo">Đóng</button></div><div class="bn-content" role="status" aria-live="polite"></div>';document.body.append(d);
 d.querySelector('button').onclick=()=>d.close();const box=d.querySelector('.bn-content');
 let last='',rows=[],err='',loading=false,epoch=0,lastAt=0,lastDay='',run=null;
 const identity=()=>{try{return cfg.identity()||null}catch(_){return null}};
 const key=i=>i?i.type+'|'+i.uid+'|'+(i.scope||''):'';
 const seenKey=(i,row)=>'bnStaffSeen:'+i.uid+':'+row.cid+':'+row.sid+':'+row.due.next;
 const wasSeen=(i,r)=>{try{return localStorage.getItem(seenKey(i,r))==='1'}catch(_){return false}};
 const markStaff=(i,r)=>{try{localStorage.setItem(seenKey(i,r),'1')}catch(_){}};
 function count(i){return rows.filter(r=>i?.type==='staff'?r.due.days===0&&!wasSeen(i,r):!!r.due.last&&r.p.readKey!==r.due.last).length}
 function updateBadge(i){const n=count(i);badge.hidden=!n;badge.textContent=n>99?'99+':String(n);btn.setAttribute('aria-label','Notification'+(n?' – '+n+' thông báo mới':''));}
 function para(text,cls){const p=document.createElement('p');p.textContent=text;if(cls)p.className=cls;return p}
 function item(title,sub,body){const a=document.createElement('article');a.className='bn-item';const b=document.createElement('strong');b.textContent=title;a.append(b,para(sub,'bn-sub'));if(body)a.append(para(body));return a}
 function section(title){const h=document.createElement('h3');h.textContent=title;box.append(h)}
 function paint(i){
  box.replaceChildren();if(!i){box.append(para('Vui lòng đăng nhập.'));return}
  if(loading&&!rows.length){box.append(para('Đang kiểm tra thông báo…'));return}
  if(err){box.append(para(err,'bn-sub'))}
  if(i.type==='staff'){
   const today=rows.filter(r=>r.due.days===0);
   section('Sinh nhật hôm nay ('+today.length+')');
   today.forEach(r=>box.append(item('🎂 '+r.name,r.className+' · '+bnFormat(r.due.next),r.p.readKey===r.due.next?'Học sinh đã đọc lời chúc.':'Lời chúc có sẵn trong tài khoản học sinh khi đăng nhập.')));
   if(!today.length&&!err)box.append(para('Hôm nay không có sinh nhật đã đăng ký.'));
  }else{
   const notices=rows.filter(r=>r.due.last);
   if(!notices.length&&!err)box.append(para('Hiện chưa có thông báo mới.'));
   notices.forEach(r=>{const a=item('🎉 Happy Birthday, '+r.name+'!',bnFormat(r.due.last)+(r.p.readKey===r.due.last?' · Đã đọc':' · Mới'),'Chúc mừng sinh nhật em! '+cfg.brand+' chúc em tuổi mới mạnh khỏe, luôn vui vẻ, tự tin và học tiếng Anh thật tốt. Happy birthday! 🎂');if(r.p.readKey!==r.due.last){const b=document.createElement('button');b.type='button';b.textContent='Đánh dấu đã đọc';b.onclick=async()=>{const now=identity();if(key(now)!==key(i))return; b.disabled=true;try{await cfg.read(now,r);if(key(identity())!==key(i))return;r.p.readKey=r.due.last;updateBadge(i);paint(i)}catch(e){b.disabled=false;box.append(para('Chưa lưu được trạng thái đã đọc. Vui lòng thử lại.','bn-sub'))}};a.append(b)}box.append(a)})
  }
 }
 function sync(){
  const i=identity(),k=key(i);btn.hidden=!i; if(k!==last){last=k;rows=[];err='';lastAt=0;lastDay='';epoch++;loading=false;run=null;if(d.open)d.close()}
  updateBadge(i);if(i&&(Date.now()-lastAt>=900000||lastDay!==bnToday()))void refresh(false);
 }
 async function refresh(force=false){
  const i=identity(),k=key(i);if(!i)return;if(k!==last){last=k;rows=[];err='';epoch++;lastAt=0;run=null}
  if(run)return run;
  if(!force&&Date.now()-lastAt<900000&&lastDay===bnToday())return;
  const n=++epoch;loading=true;err='';if(d.open)paint(i);
  run=(async()=>{try{
    const data=await cfg.load(i);
    if(n!==epoch||key(identity())!==k)return;
    rows=data.map(r=>({...r,due:bnDue(r.p)})).filter(r=>r.due&&(i.type==='staff'?r.due.days===0:r.due.last)).sort((a,b)=>a.due.days-b.due.days||a.name.localeCompare(b.name,'vi'));
   }catch(e){if(n!==epoch||key(identity())!==k)return;rows=[];err=e?.code==='permission-denied'?'Chưa có quyền đọc thông báo. Vui lòng kiểm tra cấu hình Firebase.':'Chưa tải được thông báo. Hãy kiểm tra kết nối và mở lại.'}
   finally{if(n===epoch&&key(identity())===k){loading=false;lastAt=Date.now();lastDay=bnToday();if(d.open&&i.type==='staff')rows.filter(r=>r.due.days===0).forEach(r=>markStaff(i,r));updateBadge(i);if(d.open)paint(i);run=null}}
  })();return run;
 }
 btn.onclick=async()=>{const i=identity();if(!i||cfg.blocked?.())return;if(!d.open){d.showModal();paint(i)}await refresh(true);if(key(identity())===key(i)&&i.type==='staff'){rows.filter(r=>r.due.days===0).forEach(r=>markStaff(i,r));updateBadge(i);paint(i)}};
 window.addEventListener('focus',()=>{sync();if(Date.now()-lastAt>60000)void refresh(true)});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()});
 setInterval(sync,30000);sync();
 return {sync,refresh:()=>refresh(true)};
}

const bnMsCol=(d,cid)=>F.collection(d,'classGroups',cid,'birthdayProfiles');
const bnMsRef=(d,cid,sid)=>F.doc(d,'classGroups',cid,'birthdayProfiles',sid);
function bnMsIdentity(){
 if(staffView()&&adminAuth?.currentUser&&fetched){const classes=groups.filter(mgGroupActive);return {type:'staff',uid:adminAuth.currentUser.uid,classes,scope:classes.map(c=>c.id).sort().join(',')};}
 const m=activeStudentProfile();if(!staffView()&&m&&studentAuth?.currentUser?.isAnonymous)return {type:'student',uid:studentAuth.currentUser.uid,member:m,scope:m.groupId+':'+m.enrollmentId};
 return null;
}
async function bnMsLoad(i){
 if(i.type==='student'){
  const m=i.member,d=await F.getDocFromServer(bnMsRef(studentDb,m.groupId,m.enrollmentId));
  return d.exists()?[{cid:m.groupId,sid:m.enrollmentId,name:mgName(m.studentName),className:m.groupName,p:d.data()}]:[];
 }
 const rows=await Promise.all(i.classes.map(async c=>{
  const active=histories.filter(e=>e.groupId===c.id&&e.active&&mgVisible(e));
  if(!active.length)return [];
  const dates=new Map((await F.getDocsFromServer(bnMsCol(db,c.id))).docs.map(d=>[d.id,d.data()]));
  const results=[];
  for(const e of active){
   if(!adminOK||adminAuth.currentUser?.uid!==i.uid)break;
   let p=dates.get(e.id),v=bnValid(e.birthDate)?e.birthDate:'';
   if((p?.birthDate||'')!==v){
    // Read the latest roster date in the transaction; never overwrite another teacher's edit.
    p=await F.runTransaction(db,async tx=>{
      const ref=bnMsRef(db,c.id,e.id),es=await tx.get(doc(db,'enrollments',e.id)),ps=await tx.get(ref);
      if(!adminOK||adminAuth.currentUser?.uid!==i.uid||!es.exists()||es.data().groupId!==c.id||!es.data().active)return null;
      const dob=bnValid(es.data().birthDate)?es.data().birthDate:'',old=ps.exists()?ps.data():null;
      if(!dob){if(old)tx.delete(ref);return null}
      if(old?.birthDate===dob)return old;
      const fresh=bnNew(dob);tx.set(ref,fresh);return fresh;
    });
   }
   if(p)results.push({cid:c.id,sid:e.id,name:mgName(e.studentName),className:c.name,p});
  }
  return results;
 }));return rows.flat();
}
const bnMsCenter=bnInstall({brand:'Cô Thùy Linh',mount:b=>{
 const wrap=staffHead.querySelector('.header-inner');if(wrap)wrap.append(b);
},identity:bnMsIdentity,load:bnMsLoad,read:async(i,r)=>{
 if(i.type!=='student'||i.member.groupId!==r.cid||i.member.enrollmentId!==r.sid||studentAuth.currentUser?.uid!==i.uid)throw Error('Phiên đã thay đổi');
 await F.updateDoc(bnMsRef(studentDb,r.cid,r.sid),{readKey:r.due.last});
},blocked:()=>{if(studentProfileLocked()){message('Hãy hoàn thành bài đang làm trước khi xem thông báo.',true);return true}return false}});
window.addEventListener('mslynk:auth',()=>bnMsCenter?.sync());
window.addEventListener('mslynk:route',()=>bnMsCenter?.sync());


/* Unit review and contextual Back: teacher previews never create student attempts. */
(function(){
'use strict';
const unitLabel=a=>{
 const raw=String(a.unit||'').trim(),title=String(a.title||'');
 const m=raw.match(/\b(Unit|Review)\s*(\d+)/i)||title.match(/\b(Unit|Review)\s*(\d+)/i);
 return m?(m[1].toLowerCase()==='review'?'Review ':'Unit ')+Number(m[2]):raw||'Chuyên đề khác';
};
const unitGroups=rows=>{
 const map=new Map();
 for(const a of rows){const label=unitLabel(a),source=String(a.source||'').trim(),key=source+'|'+label;if(!map.has(key))map.set(key,{key,label,source,rows:[]});map.get(key).rows.push(a);}
 return [...map.values()].sort((a,b)=>(a.source+' '+a.label).localeCompare(b.source+' '+b.label,'vi',{numeric:true})).map(u=>({...u,rows:[...u.rows].sort((a,b)=>String(a.title).localeCompare(String(b.title),'vi',{numeric:true}))}));
};
const mayReview=gid=>!!(adminOK&&adminAuth?.currentUser&&route()==='quan-ly'&&selected===gid&&groups.some(g=>g.id===gid&&mgGroupActive(g)));
const groupMarkup=g=>mayReview(g.id)?'<section class="access-block" id="ms-unit-review-groups"><h2>Xem bài đã giao theo Unit</h2><p class="access-note">Xem trước nội dung cả Unit, không cần nhập tên hay lớp.</p>'+ (unitGroups(assigned).map(u=>'<div class="work-item"><div><strong>'+html(u.label)+'</strong><div class="access-meta">'+html(u.source||'Bài tập')+' · '+u.rows.length+' bài</div></div><button type="button" class="access-btn" data-ms-unit-review="'+html(u.rows[0].id)+'">Xem cả '+html(u.label)+'</button></div>').join('')||'<p class="access-empty">Chưa có bài được giao.</p>')+'</section>':'';
const previousDetail=staffDetail;staffDetail=function(g){return previousDetail(g)+groupMarkup(g);};
const previousResults=staffResults;staffResults=function(g){return groupMarkup(g)+previousResults(g);};
const previousAssignment=assignmentPanel;assignmentPanel=function(g){return groupMarkup(g)+previousAssignment(g);};
let dialog=null,review=null,serial=0;
const make=(name,cls,text)=>{const e=document.createElement(name);if(cls)e.className=cls;if(text)e.textContent=text;return e;};
function closeReview(){serial++;review=null;if(dialog){if(dialog.open)dialog.close();dialog.remove();dialog=null;}}
function validReview(r){return r&&review===r&&r.uid===adminAuth?.currentUser?.uid&&mayReview(r.gid)&&dialog?.open;}
function reviewButton(text,fn,secondary=true){const b=make('button','access-btn'+(secondary?' secondary':''),text);b.type='button';b.onclick=fn;return b;}
async function showReview(aid){
 const r=review;if(!validReview(r))return closeReview();
 const a=r.rows.find(x=>x.id===aid);if(!a)return;
 const token=++serial;
 dialog.replaceChildren();
 const top=make('div','access-top');top.style.cssText='position:sticky;top:0;background:#fffdf2;padding:10px 0;z-index:3;flex-wrap:wrap;gap:10px';
 top.append(reviewButton('‹ Quay lại trang trước',closeReview),make('h2','',r.label+' · '+r.rows.length+' bài đã giao'));
 dialog.append(top,make('p','access-note','Xem trước dành cho giáo viên · Không tạo kết quả học sinh.'));
 const controls=make('div','access-actions');controls.style.flexWrap='wrap';
 const idx=r.rows.indexOf(a),prev=reviewButton('‹ Bài trước',()=>void showReview(r.rows[idx-1]?.id)),next=reviewButton('Bài tiếp theo ›',()=>void showReview(r.rows[idx+1]?.id));
 prev.disabled=idx===0;next.disabled=idx===r.rows.length-1;
 const select=make('select');select.setAttribute('aria-label','Chọn bài trong Unit');select.style.cssText='flex:1;min-width:0;max-width:100%;padding:9px;border:1px solid #d7d4bd;border-radius:8px';
 r.rows.forEach((x,i)=>{const opt=make('option','',(i+1)+'. '+x.title+(x.active?'':' (đã thu hồi)'));opt.value=x.id;opt.selected=x.id===aid;select.append(opt)});
 select.onchange=()=>void showReview(select.value);controls.append(prev,select,next);dialog.append(controls);
 const title=make('h3','',a.title),host=make('div','nm-detail','Đang tải bài tập…');dialog.append(title,host);dialog.scrollTop=0;
 try{
  if(a.kind==='interactive'){
   const payload=await assignmentPayload(db,r.gid,a.id);
   if(!validReview(r)||token!==serial)return;
   mountInteractive(host,payload,{preview:true});
  }else{if(validReview(r)&&token===serial){host.className='work-prompt';host.textContent=a.prompt||'Chưa có nội dung đề bài.';}}
 }catch(e){if(validReview(r)&&token===serial)host.textContent='Không tải được phiếu: '+errText(e);}
}
function openReview(aid){
 const gid=selected;if(!mayReview(gid))return;
 const u=unitGroups(assigned).find(x=>x.rows.some(a=>a.id===aid));if(!u)return;
 closeReview();review={...u,gid,uid:adminAuth.currentUser.uid};
 dialog=document.createElement('dialog');dialog.setAttribute('aria-label','Xem bài đã giao theo Unit');dialog.style.cssText='box-sizing:border-box;width:min(1100px,96vw);max-width:96vw;max-height:92vh;overflow:auto;padding:18px;border:1px solid #d9d3a0;border-radius:18px;background:#fffdf2;color:#48280e';
 dialog.addEventListener('close',()=>{if(dialog&&!dialog.open)closeReview()});document.body.append(dialog);dialog.showModal();void showReview(aid);
}
root.addEventListener('click',e=>{const b=e.target.closest('[data-ms-unit-review]');if(b){e.preventDefault();openReview(b.dataset.msUnitReview);}});
const previousPaint=paint;paint=function(){if(review&&!validReview(review))closeReview();return previousPaint();};
window.addEventListener('mslynk:auth',()=>{if(review&&!validReview(review))closeReview()});
window.addEventListener('mslynk:route',()=>{if(review&&!validReview(review))closeReview()});
window.addEventListener('hashchange',()=>{if(review&&!validReview(review))closeReview()});
const stuList=studentAssignmentList;studentAssignmentList=function(t){
 const as=studentWork.get(t.groupId)||[];if(!as.length)return stuList(t);
 return '<div class="work-student-list"><h3>Bài được giao</h3>'+unitGroups(as).map(u=>'<details class="ms-student-unit" data-ms-unit="'+html(u.key)+'" open><summary><strong>'+html(u.label)+'</strong> · '+html(u.source)+' · '+u.rows.length+' bài</summary>'+u.rows.map(a=>'<div class="work-item"><div><strong>'+html(a.title)+'</strong><div class="access-meta">'+html(a.unit)+' · Hạn: '+html(formatDate(a.dueAt))+'</div></div>'+btn("openWork",a.dueAt?.toMillis?.()<=Date.now()?"Xem trạng thái":"Làm bài","secondary",t.key+"|"+a.id)+'</div>').join('')+'</details>').join('')+'</div>';
};
let studentBack=null;
const previousOpen=openWork;openWork=async function(id){
 const before=currentWork,profile=activeStudentProfile();
 const ctx={id:String(id),profile:profile?.enrollmentId,uid:studentAuth?.currentUser?.uid,y:window.scrollY,open:[...root.querySelectorAll('details[data-ms-unit]')].map(d=>[d.dataset.msUnit,d.open])};
 const r=await previousOpen(id);if(currentWork&&currentWork!==before&&currentWork.key+'|'+currentWork.a.id===ctx.id)studentBack=ctx;return r;
};
const previousPanel=studentWorkPanel;studentWorkPanel=function(){return previousPanel().replace(/(data-action="closeWork"[^>]*>)Đóng bài/g,'$1‹ Quay lại trang trước');};
const previousAction=doAction;doAction=async function(action,id){
 if(action!=='closeWork')return previousAction(action,id);
 const ctx=studentBack,w=currentWork;const ret=await previousAction(action,id);
 if(w&&!currentWork&&ctx&&ctx.uid===studentAuth?.currentUser?.uid&&ctx.profile===activeStudentProfile()?.enrollmentId){
  studentBack=null;requestAnimationFrame(()=>{if(route()!=='lop-cua-toi'||currentWork)return;for(const d of root.querySelectorAll('details[data-ms-unit]')){const p=ctx.open.find(x=>x[0]===d.dataset.msUnit);if(p)d.open=p[1];}const b=[...root.querySelectorAll('[data-action="openWork"]')].find(b=>b.dataset.id===ctx.id);if(b?.closest('details'))b.closest('details').open=true;window.scrollTo(0,ctx.y);});
 }return ret;
};
})();

boot();

// Keep existing classes and assignments usable while the new Firestore rules roll out.
import('./teacher-works-v1.js?v=5-every-class').then(()=>{
 let check=null,folderGroupsEpoch=-1;
 const staff=()=>staffView() && !!adminAuth?.currentUser?.uid;
 const profile=()=>route()==='lop-cua-toi' && studentAuth?.currentUser?.uid && activeStudentProfile();
 const identity=()=>{
   if(staff())return 'staff:'+adminAuth.currentUser.uid;
   const p=profile();
   return p?'student:'+studentAuth.currentUser.uid+':'+p.groupId+':'+p.enrollmentId:'';
 };
 const mount=()=>{
   const uid=identity();
   if(!uid){check=null;return null}
   const teacher=staff();
   const host=teacher?(route()==='quan-ly'?root.querySelector('.ms-staff-panel .access-top .access-actions'):null):root.querySelector('#selectedStudentWork');
   if(!host || !F)return null;
   const cid=teacher?(groups.find(g=>g.id===selected&&mgGroupActive(g))||groups.find(mgGroupActive))?.id:profile()?.groupId;
   if(!cid)return null;
   // A single read of the same class query verifies access without creating any documents.
   if(!check||check.uid!==uid||check.cid!==cid||Date.now()>=check.retryAt){
     const slot=check={uid,cid,ok:false,retryAt:Infinity};
     const c=F.collection(teacher?db:studentDb,'classGroups',cid,'teacherAssignmentsV1');
     F.getDocsFromServer(F.query(c,F.where('active','==',true),F.limit(1)))
       .then(()=>{slot.ok=true})
       .catch(()=>{slot.retryAt=Date.now()+60000});
   }
   return check.ok?host:null;
 };
 globalThis.TeacherWorksV1.install({
   root:'classGroups',identity,staff,mount,
   services:()=>({F,db:staff()?db:studentDb}),
   classes:()=>groups.map(g=>({...g,active:mgGroupActive(g)})),
   selected:()=>selected,
   prepare:async()=>{if(fetched||folderGroupsEpoch===adminEpoch)return;const epoch=adminEpoch,rows=await getAll(db,'classGroups');if(adminOK&&epoch===adminEpoch){if(!fetched)groups=rows;folderGroupsEpoch=epoch;}},
   programLabel:programName,
   folders:()=>{
    const program=route(),view=document.getElementById('folderView');
    if(programs.some(p=>p.id===program)&&view&&!view.hidden){const head=view.querySelector(':scope > .folder-head');return [{host:view,program,before:head?.nextElementSibling}]}
    if(program==='quan-ly'&&staffPage==='detail'){const g=groups.find(g=>g.id===selected&&mgGroupActive(g)),host=root.querySelector('.staff-shortcuts');if(g&&host)return [{host,program:g.program,before:host.firstElementChild}]}
    return [];
   },
   roster:async cid=>(await listDocs(F.query(F.collection(db,'enrollments'),F.where('groupId','==',cid))))
     .sort(mgSort).map(s=>({id:s.id,name:s.studentName,removed:!mgVisible(s)})),
   legacy:async program=>(await listDocs(F.query(F.collection(db,'worksheetLibrary'),F.where('program','==',program))))
     .filter(w=>w.kind!=='interactive'&&w.prompt),
   legacyState:async (w,remove)=>{requireAdmin();await F.updateDoc(doc(db,'worksheetLibrary',w.id),{deleted:remove,archived:remove,updatedAt:F.serverTimestamp()});await loadLibrary();if(route()==='quan-ly')paint();},
   student:()=>{const p=profile();return p?{cid:p.groupId,sid:p.enrollmentId,name:p.studentName,className:p.groupName}:null},
   examRunning:()=>studentProfileLocked()
 });
}).catch(()=>console.warn('Không tải được tính năng phiếu giáo viên.'));

