import { $, protectPage, formatDate, escapeHTML, showToast, imageFallback } from "./common.js";
import { auth, db, doc, getDoc, setDoc, collection, getDocs, query, where, updateProfile, serverTimestamp } from "./firebase.js";
const user = await protectPage();
if (user) {
  const profileRef=doc(db,"users",user.uid);
  try {
    const profileSnap=await getDoc(profileRef);
    const profile=profileSnap.exists()?profileSnap.data():{};
    const name=user.displayName||profile.fullName||"Người dùng";
    $("#profile-name").textContent=name;
    $("#profile-email").textContent=user.email||"";
    $("#profile-fullname").value=name;
    $("#profile-email-readonly").value=user.email||"";
    $("#profile-phone").value=profile.phone||"";
    $("#profile-bio").value=profile.bio||"";
  } catch(error) { showToast("Không tải được hồ sơ: "+error.message,"error"); }

  const [recipes, favorites] = await Promise.all([
    getDocs(query(collection(db,"recipes"),where("userId","==",user.uid))),
    getDocs(query(collection(db,"favorites"),where("userId","==",user.uid)))
  ]);
  $("#recipe-count").textContent=recipes.size;
  $("#favorite-count").textContent=favorites.size;
  $("#tag-count").textContent=new Set(recipes.docs.flatMap(d=>d.data().tags||[])).size;
  $("#recent-count").textContent=recipes.docs.filter(d=>{const date=d.data().createdAt?.toDate?.();return date&&Date.now()-date.getTime()<7*86400000;}).length;
  const recent=recipes.docs.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.createdAt?.seconds||0)-(a.createdAt?.seconds||0)).slice(0,5);
  $("#recent-recipes").innerHTML=recent.length?recent.map(r=>`<a class="recent-item" href="detail.html?id=${encodeURIComponent(r.id)}"><img src="${escapeHTML(r.image||imageFallback)}" alt=""><span><strong>${escapeHTML(r.name)}</strong><small>${formatDate(r.createdAt)}</small></span></a>`).join(""):`<p class="muted">Bạn chưa tạo công thức nào.</p>`;

  $("#profile-form").addEventListener("submit",async e=>{
    e.preventDefault();
    const fullName=$("#profile-fullname").value.trim(), phone=$("#profile-phone").value.trim(), bio=$("#profile-bio").value.trim();
    if(fullName.length<2)return showToast("Họ tên cần có ít nhất 2 ký tự.","error");
    const button=$("button[type=submit]",e.currentTarget);button.disabled=true;button.textContent="Đang cập nhật...";
    try{
      await updateProfile(auth.currentUser,{displayName:fullName});
      await setDoc(profileRef,{uid:user.uid,fullName,email:user.email||"",phone,bio,updatedAt:serverTimestamp()},{merge:true});
      $("#profile-name").textContent=fullName;
      showToast("Đã cập nhật hồ sơ cá nhân.");
    }catch(error){showToast("Cập nhật hồ sơ thất bại: "+error.message,"error");}
    finally{button.disabled=false;button.textContent="Lưu hồ sơ";}
  });
}
