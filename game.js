"use strict";

const telegram = window.Telegram?.WebApp;
telegram?.ready();
telegram?.expand();

const key = "antverse-nesting-v1";
const upgrades = [
  { name: "BMJewels · Dignity Ring", effect: "+1 stardust per tap", price: 60 },
  { name: "Potion · Candle of Magic", effect: "+20 maximum energy", price: 90 },
  { name: "Galaxy · Colony Outpost", effect: "+2 stardust per tap", price: 160 }
];
const element = id => document.getElementById(id);
const fresh = { dust: 0, energy: 100, levels: [0, 0, 0], updated: Date.now(), day: "", taps: 0, claimed: false };
let state = fresh;
try {
  const saved = JSON.parse(localStorage.getItem(key));
  if (saved && Array.isArray(saved.levels) && saved.levels.length === upgrades.length) state = { ...fresh, ...saved };
} catch {
  // Play remains available if browser storage is blocked.
}

const capacity = () => 100 + 20 * state.levels[1];
const tapYield = () => 1 + state.levels[0] + 2 * state.levels[2];
const cost = index => upgrades[index].price * (state.levels[index] + 1);

function refresh() {
  const now = Date.now();
  const day = new Date(now).toISOString().slice(0, 10);
  if (state.day !== day) Object.assign(state, { day, taps: 0, claimed: false });
  const recovered = Math.floor((now - state.updated) / 4000);
  if (recovered > 0) {
    state.energy = Math.min(capacity(), state.energy + recovered);
    state.updated += recovered * 4000;
  }
}

function save() {
  try {
    localStorage.setItem(key, JSON.stringify(state));
  } catch {
    element("notice").textContent = "Progress is temporary because browser storage is unavailable.";
  }
}

const upgradeButtons = upgrades.map((upgrade, index) => {
  const row = document.createElement("div");
  row.className = "upgrade";
  const title = document.createElement("div");
  title.textContent = upgrade.name;
  const detail = document.createElement("small");
  detail.textContent = upgrade.effect;
  title.append(detail);
  const button = document.createElement("button");
  button.className = "action";
  button.addEventListener("click", () => {
    refresh();
    const price = cost(index);
    if (state.dust < price) return;
    state.dust -= price;
    state.levels[index]++;
    if (index === 1) state.energy += 20;
    update();
  });
  row.append(title, button);
  element("upgrades").append(row);
  return button;
});

function update() {
  refresh();
  save();
  element("dust").textContent = state.dust.toLocaleString();
  element("rank").textContent = "Colony Lv. " + (1 + state.levels.reduce((sum, level) => sum + level, 0));
  element("yield").textContent = "+" + tapYield() + " stardust per tap";
  element("energy").textContent = state.energy + " / " + capacity();
  element("meter").max = capacity();
  element("meter").value = state.energy;
  element("tap").disabled = state.energy < 1;
  element("quest").textContent = "Harvest 35 times today · " + Math.min(35, state.taps) + " / 35";
  element("claim").textContent = state.claimed ? "Reward claimed" : "Claim 75 stardust";
  element("claim").disabled = state.claimed || state.taps < 35;
  upgradeButtons.forEach((button, index) => {
    button.textContent = cost(index).toLocaleString() + " ✦";
    button.disabled = state.dust < cost(index);
    button.setAttribute("aria-label", "Upgrade " + upgrades[index].name + " for " + cost(index) + " stardust");
  });
}

element("tap").addEventListener("click", () => {
  refresh();
  if (state.energy < 1) return;
  state.energy--;
  state.dust += tapYield();
  state.taps++;
  telegram?.HapticFeedback?.impactOccurred("light");
  update();
});

element("claim").addEventListener("click", () => {
  refresh();
  if (state.claimed || state.taps < 35) return;
  state.claimed = true;
  state.dust += 75;
  update();
});

update();
setInterval(update, 1000);
