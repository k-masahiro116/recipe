import { MAX_SERVINGS, scaleQuantity } from "./lib.js";

export function setupServings(root) {
  const original = Number(root.dataset.servings);
  let count = original;
  const buttons = root.querySelectorAll("[data-step]");
  const update = () => {
    root.querySelector("[data-count]").textContent = count;
    root.querySelector("[data-scale-note]").hidden = count === original;
    for (const cell of root.querySelectorAll("[data-quantity]")) {
      cell.textContent = scaleQuantity(cell.dataset.quantity, count / original);
    }
    for (const button of buttons) {
      const next = count + Number(button.dataset.step);
      button.disabled = next < 1 || next > MAX_SERVINGS;
    }
  };
  for (const button of buttons) {
    button.addEventListener("click", () => { count += Number(button.dataset.step); update(); });
  }
  update();
}

// 生成済みの個別ページでは、読み込んだだけで動く。
const page = document.querySelector(".recipe");
if (page) setupServings(page);
