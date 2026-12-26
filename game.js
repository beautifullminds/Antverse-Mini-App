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
// The four pairings follow page 4 of the BMverse traits diagram.
const recipes = [
  { id: "gravity", force: "Gravity", element: "Earth", traits: [
    ["Bedrock", "Earth", 1, 0], ["Iron Bastion", "Metal", 0, 16], ["Heavy Orbit", "Earth", 1, 6]
  ] },
  { id: "electromagnetic", force: "Electromagnetism", element: "Air", traits: [
    ["Gust", "Air", 1, 0], ["Prism", "Light", 2, 0], ["Updraft", "Air", 0, 18]
  ] },
  { id: "strong", force: "Strong nuclear", element: "Fire", traits: [
    ["Ember", "Fire", 2, 0], ["Eclipse", "Darkness", 1, 10], ["Forge", "Fire", 0, 22]
  ] },
  { id: "weak", force: "Weak nuclear", element: "Water", traits: [
    ["Undertow", "Water", 1, 8], ["Bloom", "Nature", 0, 24], ["Spring", "Water", 0, 18]
  ] }
];
const showcase = { id: "antoan", name: "Antoan Anstian", core: "Space", price: 0, level: 50, tap: 5, energy: 50 };
const characters = [
  showcase,
  { id: "berenice", name: "Queen Berenice", core: "The Fifth", price: 0, tap: 0, energy: 0 },
  { id: "warden", name: "Earth Warden", core: "Quintessence", price: 90, tap: 0, energy: 25 },
  { id: "scout", name: "Air Scout", core: "Space", price: 115, tap: 1, energy: 10 },
  { id: "sentinel", name: "Fire Sentinel", core: "The Fifth", price: 145, tap: 2, energy: 0 },
  { id: "weaver", name: "Water Weaver", core: "Quintessence", price: 170, tap: 1, energy: 30 }
];
const traitLimit = 3;
const traitPrice = 40;
const allTraits = recipes.flatMap(recipe => recipe.traits);

const element = id => document.getElementById(id);
const fresh = { dust: 0, energy: 100, levels: [0, 0, 0], updated: Date.now(), day: "", taps: 0, claimed: false, owned: ["berenice"], character: "berenice", traits: [], totalTaps: 0, totalHarvest: 0, expeditions: 0 };
let state = fresh;
try {
  const saved = JSON.parse(localStorage.getItem(key));
  if (saved && Array.isArray(saved.levels) && saved.levels.length === upgrades.length) state = { ...fresh, ...saved };
} catch {
  // Play remains available if browser storage is blocked.
}

// The showcase is available on both new and existing saves.
if (!state.owned.includes(showcase.id)) state.owned = [...state.owned, showcase.id];
const selected = () => characters.find(character => character.id === state.character) ?? characters[1];
const traitBonus = index => allTraits.reduce((sum, trait) => sum + (state.traits.includes(trait[0]) ? trait[index] : 0), 0);
const capacity = () => 100 + 20 * state.levels[1] + selected().energy + traitBonus(3);
const tapYield = () => 1 + state.levels[0] + 2 * state.levels[2] + selected().tap + traitBonus(2);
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
  element(index < 2 ? "ability-shop" : "upgrades").append(row);
  return button;
});

function shopRow(container, title, description, label, action) {
  const row = document.createElement("div");
  row.className = "upgrade";
  const details = document.createElement("div");
  details.textContent = title;
  const detail = document.createElement("small");
  detail.textContent = description;
  details.append(detail);
  const button = document.createElement("button");
  button.className = "action";
  button.textContent = label;
  button.addEventListener("click", action);
  row.append(details, button);
  container.append(row);
  return button;
}

const characterRows = characters.map(character => {
  const details = character.core + " · +" + character.tap + " per tap · +" + character.energy + " max energy";
  const select = shopRow(element("roster"), character.name, details, "Select", () => {
    if (!state.owned.includes(character.id)) return;
    selectCharacter(character);
  });
  const buy = shopRow(element("character-shop"), character.name, details, character.price + " ✦", () => {
    if (state.owned.includes(character.id) || state.dust < character.price) return;
    state.dust -= character.price;
    state.owned.push(character.id);
    update();
  });
  return { character, select, buy };
});

const recipePicker = element("recipe");
const traitButtons = recipes.flatMap(recipe => {
  const option = document.createElement("option");
  option.value = recipe.id;
  option.textContent = recipe.force + " + " + recipe.element;
  recipePicker.append(option);
  return recipe.traits.map(([name, magic, tap, energy]) => {
    const button = shopRow(element("traits"), name, magic + " · +" + tap + " per tap · +" + energy + " max energy", "", () => {
      if (recipePicker.value !== recipe.id || state.traits.includes(name) || state.traits.length >= traitLimit || state.dust < traitPrice) return;
      state.dust -= traitPrice;
      state.traits.push(name);
      update();
    });
    return { recipe, name, button };
  });
});
recipePicker.addEventListener("change", update);

const navigation = document.querySelectorAll("[data-screen]");
navigation.forEach(button => button.addEventListener("click", () => {
  navigation.forEach(item => {
    const active = item === button;
    element(item.dataset.screen).hidden = !active;
    if (active) item.setAttribute("aria-current", "page");
    else item.removeAttribute("aria-current");
  });
}));

function selectCharacter(character) {
  refresh();
  state.character = character.id;
  state.energy = Math.min(state.energy, capacity());
  update();
}

element("showcase-select").addEventListener("click", () => selectCharacter(showcase));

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
  const character = selected();
  element("active-character").textContent = character.name + " · Lv. " + (character.level ?? 1) + " · " + character.core;
  element("showcase-select").disabled = character.id === showcase.id;
  element("showcase-select").textContent = character.id === showcase.id ? "Selected" : "Play as Antoan";
  element("total-taps").textContent = state.totalTaps.toLocaleString();
  element("total-harvest").textContent = state.totalHarvest.toLocaleString();
  element("expeditions").textContent = state.expeditions.toLocaleString();
  document.querySelectorAll(".balance").forEach(balance => {
    balance.textContent = state.dust.toLocaleString() + " stardust available";
  });
  characterRows.forEach(({ character, select, buy }) => {
    const owned = state.owned.includes(character.id);
    select.parentElement.hidden = !owned;
    select.disabled = selected().id === character.id;
    select.textContent = select.disabled ? "Selected" : "Select";
    buy.parentElement.hidden = owned;
    buy.disabled = state.dust < character.price;
  });
  element("trait-count").textContent = state.traits.length + " / " + traitLimit + " traits created" +
    (state.traits.length ? " · " + state.traits.join(", ") : "");
  element("mutation-core").textContent = "The Fifth · Quintessence / Space";
  traitButtons.forEach(({ recipe, name, button }) => {
    const owned = state.traits.includes(name);
    button.parentElement.hidden = recipe.id !== recipePicker.value;
    button.disabled = owned || state.traits.length >= traitLimit || state.dust < traitPrice;
    button.textContent = owned ? "Created" : "Create · " + traitPrice + " ✦";
  });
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
  const harvested = tapYield();
  state.dust += harvested;
  state.totalHarvest += harvested;
  state.totalTaps++;
  state.taps++;
  telegram?.HapticFeedback?.impactOccurred("light");
  update();
});

element("claim").addEventListener("click", () => {
  refresh();
  if (state.claimed || state.taps < 35) return;
  state.claimed = true;
  state.dust += 75;
  state.expeditions++;
  update();
});

update();
setInterval(update, 1000);
