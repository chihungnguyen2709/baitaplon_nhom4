import { $, $$, protectPage, showToast, escapeHTML } from "./common.js";
import { db, collection, doc, getDoc, addDoc, updateDoc, serverTimestamp } from "./firebase.js";

const user = await protectPage();
const params = new URLSearchParams(location.search);
const recipeId = params.get("id");
const form = $("#recipe-form");
let ingredients = [];
let steps = [];

function parseTags(raw) {
  return [...new Set(String(raw || "").split(",").map(s => s.trim()).filter(Boolean))];
}

function syncTagChips() {
  const tagsInput = $("[name=tags]");
  if (!tagsInput) return;
  const active = new Set(parseTags(tagsInput.value).map(t => t.toLocaleLowerCase("vi")));
  $$("#tag-suggestions .tag-chip").forEach(btn => {
    btn.classList.toggle("is-active", active.has(btn.dataset.tag.toLocaleLowerCase("vi")));
  });
}

if (user && form) {
  if (recipeId) {
    $("#form-title").textContent = "Chỉnh sửa công thức";
    try {
      const snap = await getDoc(doc(db, "recipes", recipeId));
      if (!snap.exists() || snap.data().userId !== user.uid) {
        showToast("Không tìm thấy công thức hoặc bạn không có quyền sửa.", "error");
        location.href = "manage.html";
      } else {
        const r = snap.data();
        ["name", "description", "image", "cookingTime", "servings", "category"].forEach(k => {
          const field = $(`[name="${k}"]`);
          if (field) field.value = r[k] ?? "";
        });
        $("#visibility").value = r.visibility || "private";
        $("[name=tags]").value = (r.tags || []).join(", ");
        syncTagChips();
        ingredients = Array.isArray(r.ingredients) ? r.ingredients.map(i => ({ ...i })) : [];
        steps = Array.isArray(r.instructions) ? [...r.instructions] : [];
        renderIngredients();
        renderSteps();
      }
    } catch (error) {
      showToast("Không tải được công thức: " + error.message, "error");
    }
  } else {
    ingredients = [{ name: "", quantity: 1, unit: "gram", scalable: true }];
    steps = [""];
    renderIngredients();
    renderSteps();
  }

  $("[name=tags]")?.addEventListener("input", syncTagChips);
  $("#tag-suggestions")?.addEventListener("click", e => {
    const btn = e.target.closest(".tag-chip");
    if (!btn) return;
    const tagsInput = $("[name=tags]");
    const current = parseTags(tagsInput.value);
    const target = btn.dataset.tag;
    const idx = current.findIndex(t => t.toLocaleLowerCase("vi") === target.toLocaleLowerCase("vi"));
    if (idx >= 0) current.splice(idx, 1);
    else current.push(target);
    tagsInput.value = current.join(", ");
    syncTagChips();
  });

  $("#add-ingredient").addEventListener("click", () => {
    ingredients.push({ name: "", quantity: 1, unit: "gram", scalable: true });
    renderIngredients();
  });
  $("#add-step").addEventListener("click", () => {
    steps.push("");
    renderSteps();
  });
  $("#ingredient-list").addEventListener("input", e => {
    const row = e.target.closest("[data-index]");
    if (!row) return;
    const i = Number(row.dataset.index);
    const field = e.target.dataset.field;
    if (!field) return;
    if (field === "quantity") ingredients[i].quantity = Number(e.target.value);
    else if (field === "scalable") ingredients[i].scalable = e.target.checked;
    else ingredients[i][field] = e.target.value;
  });
  $("#ingredient-list").addEventListener("change", e => {
    const row = e.target.closest("[data-index]");
    if (!row || e.target.dataset.field !== "scalable") return;
    ingredients[Number(row.dataset.index)].scalable = e.target.checked;
  });
  $("#ingredient-list").addEventListener("click", e => {
    const btn = e.target.closest(".remove-row");
    if (!btn) return;
    ingredients.splice(Number(btn.dataset.index), 1);
    renderIngredients();
  });
  $("#step-list").addEventListener("input", e => {
    const row = e.target.closest("[data-index]");
    if (row) steps[Number(row.dataset.index)] = e.target.value;
  });
  $("#step-list").addEventListener("click", e => {
    const btn = e.target.closest(".remove-row");
    if (!btn) return;
    steps.splice(Number(btn.dataset.index), 1);
    renderSteps();
  });

  form.addEventListener("submit", async e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(form).entries());
    const cleanIngredients = ingredients
      .filter(i => String(i.name || "").trim())
      .map(i => {
        const scalable = i.scalable !== false;
        return {
          name: String(i.name).trim(),
          quantity: Number(i.quantity),
          unit: String(i.unit || "").trim(),
          scalable,
          originalMeasure: scalable ? "" : (i.originalMeasure || String(i.unit || "").trim() || "Theo khẩu vị")
        };
      });
    const cleanSteps = steps.map(s => String(s).trim()).filter(Boolean);
    const cookingTime = Number(data.cookingTime);
    const servings = Number(data.servings);

    if (String(data.name || "").trim().length < 2) return showToast("Tên món cần có ít nhất 2 ký tự.", "error");
    if (!cleanIngredients.length) return showToast("Hãy thêm ít nhất một nguyên liệu.", "error");
    if (cleanIngredients.some(i => i.scalable && (!Number.isFinite(i.quantity) || i.quantity <= 0))) {
      return showToast("Số lượng nguyên liệu phải lớn hơn 0.", "error");
    }
    if (!cleanSteps.length) return showToast("Hãy thêm ít nhất một bước thực hiện.", "error");
    if (!Number.isInteger(servings) || servings < 1 || servings > 50) return showToast("Khẩu phần phải từ 1 đến 50 người.", "error");
    if (!Number.isInteger(cookingTime) || cookingTime < 1 || cookingTime > 1440) return showToast("Thời gian nấu phải từ 1 đến 1440 phút.", "error");

    const payload = {
      userId: user.uid,
      name: String(data.name).trim(),
      description: String(data.description || "").trim(),
      image: String(data.image || "").trim(),
      cookingTime,
      servings,
      category: data.category || "Khác",
      tags: parseTags(data.tags),
      ingredients: cleanIngredients,
      instructions: cleanSteps,
      visibility: data.visibility || "private",
      updatedAt: serverTimestamp()
    };

    const button = $("button[type=submit]", form);
    try {
      button.disabled = true;
      button.textContent = "Đang lưu...";
      if (recipeId) await updateDoc(doc(db, "recipes", recipeId), payload);
      else await addDoc(collection(db, "recipes"), { ...payload, createdAt: serverTimestamp() });
      showToast(recipeId ? "Đã cập nhật công thức." : "Đã tạo công thức.");
      location.href = "manage.html";
    } catch (err) {
      showToast("Lưu thất bại: " + err.message, "error");
      button.disabled = false;
      button.textContent = "Lưu công thức";
    }
  });
}

function renderIngredients() {
  $("#ingredient-list").innerHTML = ingredients.map((i, index) => `
    <div class="dynamic-row" data-index="${index}">
      <input placeholder="Tên nguyên liệu" value="${escapeHTML(i.name || "")}" data-field="name" required>
      <input type="number" min="0.001" step="any" placeholder="SL" value="${Number(i.quantity) || 1}" data-field="quantity" required>
      <input placeholder="Đơn vị" value="${escapeHTML(i.unit || "")}" data-field="unit">
      <label class="scale-toggle" title="Tự động nhân theo số người ăn">
        <input type="checkbox" data-field="scalable" ${i.scalable !== false ? "checked" : ""}>
        <span>Chia khẩu phần</span>
      </label>
      <button type="button" class="icon-btn remove-row" data-index="${index}" aria-label="Xóa">×</button>
    </div>`).join("");
}

function renderSteps() {
  $("#step-list").innerHTML = steps.map((s, index) => `
    <div class="dynamic-step" data-index="${index}">
      <span>${index + 1}</span>
      <textarea placeholder="Mô tả bước thực hiện..." data-field="step">${escapeHTML(s)}</textarea>
      <button type="button" class="icon-btn remove-row" data-index="${index}" aria-label="Xóa">×</button>
    </div>`).join("");
}
