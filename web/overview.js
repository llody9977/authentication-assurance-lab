"use strict";

for (const card of document.querySelectorAll(".dimension")) {
  const buttons = card.querySelectorAll("button");
  const texts = card.querySelectorAll(".level-text p");
  buttons.forEach((button, index) => button.addEventListener("click", () => {
    buttons.forEach((other, i) => {
      other.setAttribute("aria-pressed", String(i === index));
      texts[i].hidden = i !== index;
    });
  }));
  card.querySelector("a").append(Lab.icon("arrow"));
}
document.querySelector(".journey a").append(Lab.icon("arrow"));
