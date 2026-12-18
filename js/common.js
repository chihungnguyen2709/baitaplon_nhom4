import { auth, firebaseConfigured, onAuthStateChanged, signOut } from "./firebase.js";

export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
export const escapeHTML = (value = "") => String(value).replace(/[&<>"']/g, c => ({
  "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
}[c]));
export const formatDate = value => {
  if (!value) return "Vừa cập nhật";
  const date = value.toDate ? value.toDate() : new Date(value);
  return Number.isNaN(date.getTime()) ? "Vừa cập nhật" : date.toLocaleDateString("vi-VN");
};
export const showToast = (message, type = "info") => {
  let toast = $("#toast");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "toast";
    toast.className = "toast";
    document.body.append(toast);
  }
  toast.textContent = message;
  toast.dataset.type = type;
  toast.classList.add("show");
  clearTimeout(window.__toastTimer);
  window.__toastTimer = setTimeout(() => toast.classList.remove("show"), 3200);
};
export const requireConfig = () => {
  if (!firebaseConfigured) {
    showToast("Bạn cần cấu hình Firebase trong js/firebase-config.js trước.", "error");
    return false;
  }
  return true;
};
export const currentUser = () => auth?.currentUser || null;
export const waitForUser = () => new Promise(resolve => {
  if (!auth) return resolve(null);
  const unsub = onAuthStateChanged(auth, user => { unsub(); resolve(user); });
});
export const protectPage = async () => {
  if (!requireConfig()) return null;
  const user = await waitForUser();
  if (!user) location.href = "login.html";
  return user;
};
export const renderAuthNav = () => {
  const slot = $("#auth-nav");
  if (!slot) return;
  if (!firebaseConfigured) {
    slot.innerHTML = `<a class="btn btn-outline" href="login.html">Đăng nhập</a>`;
    return;
  }
  onAuthStateChanged(auth, user => {
    slot.innerHTML = user
      ? `<a class="nav-user" href="dashboard.html">Xin chào, ${escapeHTML(user.displayName || user.email)}</a><button class="btn btn-outline btn-small" id="logout-btn">Đăng xuất</button>`
      : `<a class="btn btn-outline" href="login.html">Đăng nhập</a><a class="btn btn-primary" href="register.html">Tạo tài khoản</a>`;
    $("#logout-btn")?.addEventListener("click", async () => {
      await signOut(auth);
      location.href = "index.html";
    });
  });
};
export const setYear = () => { const el = $("#year"); if (el) el.textContent = new Date().getFullYear(); };
export const imageFallback = "https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=900&q=80";
export const mealDB = "https://www.themealdb.com/api/json/v1/1";
export function recipeCard(recipe, id, source = "firestore") {
  const title = escapeHTML(recipe.name || recipe.strMeal || "Món ăn");
  const image = recipe.image || recipe.strMealThumb || "https://images.unsplash.com/photo-1547592180-85f173990554?auto=format&fit=crop&w=900&q=80";
  const tags = (recipe.tags || []).slice(0, 2).map(t => `<span class="tag">${escapeHTML(t)}</span>`).join("");
  const link = `detail.html?id=${encodeURIComponent(id)}&source=${source}`;
  return `<article class="recipe-card">
    <a href="${link}" class="recipe-image"><img src="${escapeHTML(image)}" alt="${title}" loading="lazy"></a>
    <div class="recipe-card-body"><div class="tag-row">${tags || `<span class="tag">${escapeHTML(recipe.category || "Món ngon")}</span>`}</div>
    <h3><a href="${link}">${title}</a></h3>
    <p>${escapeHTML(recipe.description || recipe.strArea || "Khám phá công thức và cách chế biến.")}</p>
    <div class="card-meta"><span>◷ ${Number(recipe.cookingTime || 30)} phút</span><span>♧ ${Number(recipe.servings || 2)} người</span></div>
    </div></article>`;
}
