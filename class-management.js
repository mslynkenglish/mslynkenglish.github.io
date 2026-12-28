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
 try{worksheets=sortedWork(await getAll(db,"worksheetLibrary"));await loadAssigned();}
 catch(e){worksheets=[];assigned=[];assignmentError=errText(e);}
}
function assignmentPanel(group){
 const available=worksheets.filter(w=>w.program===group.program);
 const activeRows=available.map(w=>{const already=assigned.some(a=>a.id===w.id);return '<label class="work-choice" data-work-row data-search="'+html([w.title,w.source,w.unit].join(" ").toLocaleLowerCase("vi"))+'"><input type="checkbox" name="work" value="'+html(w.id)+'"'+(already?' disabled':'')+'><span><strong>'+html(w.title)+'</strong><small>'+html(w.source||"Bài bổ trợ")+' · '+html(w.unit||"Không theo Unit")+(already?' · Đã có trong nhóm':'')+'</small></span></label>';}).join("");
 const existing=assigned.map(a=>'<article class="work-item"><div><strong>'+html(a.title)+'</strong><div class="access-meta">'+html(a.source)+' · '+html(a.unit)+' · '+html(formatDate(a.dueAt))+'</div><span class="access-tag">'+workState(a)+'</span></div><details><summary>Hạn nộp / trạng thái</summary><form class="access-form" data-form="updateAssignment" data-id="'+html(a.id)+'"><label>Hạn nộp<input type="datetime-local" name="due" value="'+dueInput(a.dueAt)+'" required></label><div class="access-actions"><button class="access-btn" type="submit">'+(a.active?'Lưu hạn nộp':'Mở lại bài')+'</button>'+(a.active?btn("recallAssignment","Thu hồi","danger",a.id):"")+'</div></form></details>'+btn("viewResults","Xem bài đã nộp","secondary",a.id)+'</article>').join("");
 const editor=worksheets.find(w=>w.id===libraryEdit);
 return '<section class="access-block" id="assignmentPanel"><div class="access-top"><h2>Giao bài · '+html(group.name)+'</h2><span class="access-tag">'+assigned.length+' bài</span></div>'+(assignmentError?'<p class="work-error">'+html(assignmentError)+'</p>':'')+
 '<details'+(editor?' open':'')+'><summary>'+(editor?'Sửa bài trong thư viện':'+ Tạo bài tập trong thư viện')+'</summary><p class="access-note">Tạo bài trả lời viết để giao ngay. Các worksheet tương tác sẽ được bổ sung vào thư viện khi có tài liệu.</p><form class="access-form" data-form="saveWorksheet"><label>Tên bài tập<input name="title" maxlength="120" required value="'+html(editor?.title)+'"></label><label>Giáo trình / chủ đề<input name="source" maxlength="100" placeholder="Ví dụ: Global Success" value="'+html(editor?.source)+'"></label><label>Unit<input name="unit" maxlength="80" placeholder="Ví dụ: Unit 1" value="'+html(editor?.unit)+'"></label><label class="full">Nội dung đề bài<textarea name="prompt" rows="5" required maxlength="20000">'+html(editor?.prompt)+'</textarea></label><div class="access-actions full"><button class="access-btn" type="submit">'+(editor?'Lưu bài tập':'Thêm vào thư viện')+'</button>'+(editor?btn("cancelWorksheet","Hủy","secondary"):"")+'</div></form></details>'+
 '<form class="work-assign-form" data-form="assign"><label>Tìm theo tên bài, giáo trình hoặc Unit<input id="workSearch" placeholder="Tìm bài tập…" type="search"></label><div class="access-actions"><button type="button" class="access-btn secondary" data-select-work="all">Chọn tất cả đang hiển thị</button><button type="button" class="access-btn secondary" data-select-work="none">Bỏ chọn</button></div><div class="work-choices">'+(activeRows||'<p class="access-empty">Chưa có bài tập của chương trình này. Cô có thể tạo bài ở trên.</p>')+'</div><label>Hạn nộp<input name="due" type="datetime-local" value="'+dueInput()+'" required></label><button class="access-btn" type="submit"'+(!available.some(w=>!assigned.some(a=>a.id===w.id))?' disabled':'')+'>Giao bài đã chọn</button></form>'+
 (available.length?'<details><summary>Quản lý thư viện bài tập</summary><div class="work-list">'+available.map(w=>'<div class="work-item"><strong>'+html(w.title)+'</strong><div class="access-meta">'+html(w.source)+' · '+html(w.unit)+'</div>'+btn("editWorksheet","Sửa nội dung","secondary",w.id)+'</div>').join("")+'</div></details>':'')+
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
 await F.runTransaction(db,async tx=>{const refs=ws.map(w=>assignmentDoc(db,group.id,w.id));const snapshots=await Promise.all(refs.map(r=>tx.get(r)));if(snapshots.some(s=>s.exists()))throw Error("Có bài đã giao ở thiết bị khác. Làm mới danh sách.");ws.forEach((w,i)=>tx.set(refs[i],{worksheetId:w.id,title:w.title,source:w.source,unit:w.unit,prompt:w.prompt,kind:"written",active:true,dueAt,createdAt:F.serverTimestamp(),updatedAt:F.serverTimestamp()}));});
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

function updateAccess(){window.msAccess={role:adminOK?"admin":grants.length?"student":"guest",grants:grants.map(x=>({...x}))};document.body.classList.toggle("ms-admin",adminOK);document.getElementById("studentNav").textContent=grants.length?"Lớp của tôi ("+grants.length+")":"Học sinh / phụ huynh";window.dispatchEvent(new Event("mslynk:auth"));}
function paint(){if(!["quan-ly","lop-cua-toi"].includes(route()))return;
  if(initialError){root.innerHTML='<div class="access-panel"><h1>Chưa kết nối được hệ thống lớp học</h1><p>'+html(initialError)+'</p><a class="access-link" href="">Tải lại trang</a></div>';return;}
  if(!booted){root.innerHTML='<div class="access-panel"><h1>Đang kết nối hệ thống lớp học…</h1></div>';return;}
  if(route()==="quan-ly")paintAdmin();else paintStudent();
}
function studentForm(){return '<div class="access-block"><h2>Thêm lớp hoặc học sinh</h2><p class="access-note">Nhập số Zalo đã đăng ký và mã giáo viên cấp. Nếu có nhiều lớp hoặc nhiều con, có thể thêm lần lượt vào cùng thiết bị.</p><form class="access-form" data-form="activate"><label>Số điện thoại Zalo<input name="phone" type="tel" inputmode="tel" autocomplete="tel" placeholder="09xxxxxxxx" required maxlength="16"></label><label>Mã truy cập 9 số<input name="code" type="text" inputmode="numeric" autocomplete="one-time-code" placeholder="123456789" maxlength="13" required></label><div class="full"><button class="access-btn" type="submit">Thêm hồ sơ / vào lớp</button></div></form></div>';}
function paintStudent(){let list=grants.map(t=>'<div class="access-profile"><div><strong>'+html(t.studentName)+'</strong><div class="access-meta">'+html(t.groupName)+' · '+html(programName(t.program))+'</div></div><a class="access-link secondary" href="#'+html(t.program)+'">Vào lớp</a></div>'+studentAssignmentList(t)).join("");root.innerHTML='<div class="access-panel"><div class="access-top"><div><h1>Lớp của tôi</h1><p class="access-note">Học sinh không cần Gmail.</p></div>'+btn("refreshStudents","Làm mới","secondary")+'</div><div class="access-block"><h2>Các lớp được cấp quyền trên thiết bị này</h2><div class="access-profile-list">'+(list||'<div class="access-empty">'+(studentChecked?"Chưa có hồ sơ được kích hoạt.":"Đang kiểm tra phiên học sinh…")+'</div>')+'</div></div>'+studentWorkPanel()+studentForm()+'<span class="access-status" role="status"></span>'+(grants.length?'<hr class="access-divider"><p class="access-note">Thông tin đăng nhập được lưu trên trình duyệt này. Nếu đăng xuất hoặc xóa dữ liệu trình duyệt, cần xin mã mới.</p>'+btn("logoutStudent","Đăng xuất hồ sơ trên thiết bị","secondary"):'')+'</div>';}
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
  groups=g.sort((a,b)=>programs.findIndex(p=>p.id===a.program)-programs.findIndex(p=>p.id===b.program)||a.name.localeCompare(b.name,"vi"));histories=r;roster=r.filter(s=>s.active===true).sort((a,b)=>a.studentName.localeCompare(b.studentName,"vi"));tickets=new Map(ts.map(t=>[t.id,t]));if(!groups.some(g=>g.id===selected))selected=groups[0]?.id||"";await loadLibrary();if(epoch!==adminEpoch||!adminOK)return;fetched=true;paint();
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
async function saveStudent(data,editing){requireAdmin();let fields=studentFields(data),group=groups.find(g=>g.id===selected);if(!group)throw Error("Chọn nhóm lớp.");if(roster.some(s=>s.groupId===selected&&s.id!==editId&&s.phone===fields.phone&&s.studentName.toLocaleLowerCase("vi")===fields.studentName.toLocaleLowerCase("vi")))throw Error("Học sinh này đã có trong nhóm lớp.");
  if(!editing){await F.addDoc(col(db,"enrollments"),{...fields,groupId:group.id,program:group.program,active:true,currentTicket:null,code:"",expiresAt:null,createdAt:F.serverTimestamp()});}
  else{let id=editId;if(!id)throw Error("Chọn hồ sơ.");await F.runTransaction(db,async tx=>{let ref=doc(db,"enrollments",id),snap=await tx.get(ref);if(!snap.exists()||!snap.data().active||snap.data().groupId!==group.id)throw Error("Hồ sơ không còn trong nhóm.");let s=snap.data(),tref=s.currentTicket?doc(db,"tickets",s.currentTicket):null, ts=tref?await tx.get(tref):null;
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
 if(!confirm(remove?"Xóa hồ sơ "+s.studentName+" khỏi nhóm lớp này? Mã truy cập bị thu hồi; lịch sử bài nộp và quyền của nhóm khác vẫn giữ nguyên.":"Thu hồi mã và quyền của học sinh trong nhóm lớp này?"))return;
 await F.runTransaction(db,async tx=>{let ref=doc(db,"enrollments",id),snap=await tx.get(ref);if(!snap.exists())return;let current=snap.data();if(current.currentTicket)tx.delete(doc(db,"tickets",current.currentTicket));if(remove)tx.update(ref,{active:false,currentTicket:null,code:"",expiresAt:null,removedAt:F.serverTimestamp()});else tx.update(ref,{currentTicket:null,code:"",expiresAt:null});});editId="";await refreshAdmin(false);message(remove?"Đã xóa hồ sơ khỏi đúng nhóm lớp.":"Đã thu hồi quyền nhóm lớp này.");}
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
 case "copy":{requireAdmin();let s=roster.find(r=>r.id===id),t=tickets.get(s?.currentTicket);if(!t||t.usedBy||t.expiresAt.toMillis()<Date.now())throw Error("Mã không còn dùng được.");let txt="Ms Lynk’s English Class\nHọc sinh: "+s.studentName+"\nNhóm lớp: "+(groups.find(g=>g.id===s.groupId)?.name||t.groupName)+"\nSố Zalo: "+s.phone+"\nMã truy cập: "+s.code+"\nHạn dùng: "+formatDate(t.expiresAt)+"\nhttps://mslynkenglish.github.io/#lop-cua-toi";try{await navigator.clipboard.writeText(txt);message("Đã sao chép thông tin gửi phụ huynh.");}catch{message("Trình duyệt không cho sao chép tự động. Mã: "+s.code);}break;}
 }}
async function run(fn){if(busy)return;busy=true;const buttons=()=>root.querySelectorAll("button");buttons().forEach(b=>b.disabled=true);message("Đang xử lý…");try{await fn();}catch(e){message(errText(e),true);}finally{busy=false;buttons().forEach(b=>b.disabled=false);}}
root.addEventListener("submit",e=>{e.preventDefault();const form=e.target;if(!form.dataset.form)return;const data=new FormData(form),type=form.dataset.form;run(()=>type==="activate"?activate(data):type==="passwordLogin"?passwordLogin(data):type==="passwordSetup"?passwordSetup(data):type==="group"?addGroup(data):type==="renameGroup"?renameGroup(data):type==="saveWorksheet"?saveWorksheet(data):type==="assign"?assignWorks(data):type==="updateAssignment"?updateAssigned(form.dataset.id,data):type==="submitWork"?submitWork(data):saveStudent(data,type==="edit"));});
root.addEventListener("click",e=>{const selectWork=e.target.closest("[data-select-work]");if(selectWork){root.querySelectorAll("[data-work-row]:not([hidden]) input:not(:disabled)").forEach(c=>c.checked=selectWork.dataset.selectWork==="all");return;}const toggle=e.target.closest("[data-password-toggle]");if(toggle){const input=document.getElementById(toggle.dataset.passwordToggle);if(input){const show=input.type==="password";input.type=show?"text":"password";toggle.textContent=show?"Ẩn":"Hiện";toggle.setAttribute("aria-pressed",String(show));toggle.setAttribute("aria-label",(show?"Ẩn ":"Hiện ")+input.labels[0].textContent.toLowerCase());}return;}const b=e.target.closest("[data-action]");if(b){e.preventDefault();run(()=>doAction(b.dataset.action,b.dataset.id));}});
root.addEventListener("input",e=>{if(e.target.id==="workSearch"){const term=e.target.value.trim().toLocaleLowerCase("vi");root.querySelectorAll("[data-work-row]").forEach(row=>{row.hidden=!row.dataset.search.includes(term);});return;}if(e.target.closest('[data-form="submitWork"]')&&currentWork){currentWork.draft=e.target.value;return;}const form=e.target.closest('[data-form="passwordSetup"]');if(!form)return;const a=form.elements.password.value,b=form.elements.confirm.value,hint=form.querySelector("#passwordMatch");hint.hidden=!b;if(b){const match=a===b;hint.textContent=match?"✓ Hai mật khẩu đã khớp.":"Hai mật khẩu chưa khớp. Bấm Hiện để kiểm tra lại.";hint.style.color=match?"#385c13":"#a23122";}});
root.addEventListener("change",e=>{if(e.target.id==="groupSelect"){selected=e.target.value;editId="";libraryEdit="";assigned=[];run(async()=>{await loadAssigned();paint();});}});
for(const type of ["copy","cut","paste","contextmenu","dragstart"]){document.addEventListener(type,e=>{if(adminOK)return;const login=e.target.closest?.('[data-form="activate"] input,[data-form="passwordLogin"] input,[data-form="passwordSetup"] input');if(login&&(type==="paste"||type==="contextmenu"))return;e.preventDefault();},true);}
window.addEventListener("mslynk:route",()=>{paint();if(route()==="quan-ly"&&adminOK&&!fetched)refreshAdmin().catch(e=>message(errText(e),true));if(!adminOK&&studentAuth?.currentUser?.isAnonymous)refreshStudents().then(()=>{if(!busy&&route()==="lop-cua-toi")paint();}).catch(e=>message(errText(e),true));});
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
boot();

