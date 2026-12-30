import { $, protectPage, escapeHTML, formatDate, showToast, imageFallback } from "./common.js";
import { db, collection, getDocs, query, where, orderBy, deleteDoc, doc } from "./firebase.js";

const user = await protectPage();
const tbody = $("#recipe-table-body");

async function fetchMyRecipes(uid) {
  try {
    const snap = await getDocs(
      query(collection(db, "recipes"), where("userId", "==", uid), orderBy("createdAt", "desc"))
    );
    return snap.docs.map(d => ({ id: d.id, ...d.data() }));
  } catch {
    const snap = await getDocs(query(collection(db, "recipes"), where("userId", "==", uid)));
    return snap.docs
      .map(d => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (b.createdAt?.seconds || 0) - (a.createdAt?.seconds || 0));
  }
}

if (user) {
  async function load() {
    try {
      const rows = await fetchMyRecipes(user.uid);
      tbody.innerHTML = rows.length
        ? rows.map(r => {
            const tagsHtml = (r.tags || []).slice(0, 3).map(t => `<span class="tag">${escapeHTML(t)}</span>`).join("");
            const isPublic = r.visibility === "public";
            return `<tr>
              <td>
                <a class="table-recipe" href="detail.html?id=${encodeURIComponent(r.id)}">
                  <img src="${escapeHTML(r.image || imageFallback)}" alt="">
                  <strong>${escapeHTML(r.name)}</strong>
                </a>
              </td>
              <td>
                <div>${escapeHTML(r.category || "Khác")}</div>
                ${tagsHtml ? `<div class="tag-row" style="margin-top:4px">${tagsHtml}</div>` : ""}
              </td>
              <td><span class="badge ${isPublic ? "is-public" : ""}">${isPublic ? "Công khai" : "Riêng tư"}</span></td>
              <td>${Number(r.cookingTime || 0)} phút</td>
              <td>${formatDate(r.createdAt)}</td>
              <td>
                <div class="table-actions">
                  <a class="btn btn-outline btn-small" href="detail.html?id=${encodeURIComponent(r.id)}">Xem</a>
                  <a class="btn btn-outline btn-small" href="create-edit.html?id=${encodeURIComponent(r.id)}">Sửa</a>
                  <button class="btn btn-danger btn-small delete-btn" data-id="${escapeHTML(r.id)}" data-name="${escapeHTML(r.name)}">Xóa</button>
                </div>
              </td>
            </tr>`;
          }).join("")
        : `<tr><td colspan="6" class="empty-cell">Chưa có công thức. Hãy tạo món đầu tiên!</td></tr>`;
    } catch (err) {
      tbody.innerHTML = `<tr><td colspan="6" class="empty-cell">Không tải được danh sách: ${escapeHTML(err.message)}</td></tr>`;
    }
  }

  await load();
  tbody.addEventListener("click", async e => {
    const btn = e.target.closest(".delete-btn");
    if (!btn) return;
    if (!confirm(`Bạn có chắc muốn xóa "${btn.dataset.name}"?`)) return;
    try {
      await deleteDoc(doc(db, "recipes", btn.dataset.id));
      showToast("Đã xóa công thức.");
      await load();
    } catch (err) {
      showToast("Không thể xóa: " + err.message, "error");
    }
  });
}
