import { $, recipeCard, mealDB, showToast } from "./common.js";
const grid = $("#featured-grid");
async function loadFeatured() {
  try {
    const response = await fetch(`${mealDB}/search.php?s=`);
    const data = await response.json();
    grid.innerHTML = (data.meals || []).slice(0, 6).map(meal =>
      recipeCard(meal, meal.idMeal, "themealdb")).join("");
  } catch {
    grid.innerHTML = `<div class="empty-state">Chưa tải được món nổi bật. Bạn có thể vào Khám phá để thử lại.</div>`;
  }
}
loadFeatured();
