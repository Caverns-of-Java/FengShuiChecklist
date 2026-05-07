const STORAGE_KEY = "rental-inspection-v1";
const QUERY_KEY = "s";

const COMPASS_DIRECTIONS = [
  { key: "n",  label: "North" },
  { key: "ne", label: "North East" },
  { key: "e",  label: "East" },
  { key: "se", label: "South East" },
  { key: "s",  label: "South" },
  { key: "sw", label: "South West" },
  { key: "w",  label: "West" },
  { key: "nw", label: "North West" }
];

const CHECKLIST_DATA = [
  {
    title: "1. Entryway",
    items: [
      "Entry is bright and open",
      "Door opens fully without obstruction",
      "No wall directly in front of the door",
      "Entry does NOT face a bathroom",
      "Entry does NOT face a toilet",
      "Entry does NOT face the kitchen",
      "Hallway is not narrow or dark",
      "Entry does NOT face stairs leading up"
    ]
  },
  {
    title: "2. Natural Light and Airflow",
    items: [
      "Rooms have good natural light",
      "No room feels dim or stagnant",
      "Windows are not blocked by walls or light wells",
      "Cross-ventilation possible",
      "No musty or damp smell"
    ]
  },
  {
    title: "3. Bedroom Layout",
    items: [
      "Bed can be placed with a solid wall behind",
      "Bed is NOT directly in line with the door",
      "When lying down, you must turn your head to see the door",
      "No beams above the bed",
      "No slanted or oppressive ceiling",
      "Bed does not have to go under a window"
    ]
  },
  {
    title: "4. Kitchen",
    items: [
      "Kitchen is not directly visible from the front door",
      "Stove is not directly opposite the sink",
      "Stove is not directly next to the sink",
      "Stove is not right next to a window",
      "Good ventilation"
    ]
  },
  {
    title: "5. Bathroom and Toilet",
    items: [
      "Bathroom does NOT face the front door",
      "Bathroom does NOT face the kitchen",
      "Bathroom does NOT face the bed",
      "Bathroom is not in the center of the home",
      "No damp smell",
      "Good ventilation"
    ]
  },
  {
    title: "6. Floor Plan and Flow",
    items: [
      "Rooms transition smoothly",
      "No long, narrow corridor directing energy straight at a room",
      "No sharp corners pointing at bed or seating",
      "No awkward dead corners",
      "Doors do not collide or block each other"
    ]
  },
  {
    title: "7. External Environment",
    items: [
      "Not facing a T-junction",
      "Not facing a busy road",
      "No sharp building corners pointing at windows",
      "Not overshadowed by tall buildings",
      "Not facing dumpsters or dark alleys",
      "Not next to hospitals, fire stations, or police stations"
    ]
  },
  {
    title: "8. Overall Feeling",
    items: [
      "Space feels calm",
      "Space feels open",
      "Space feels supportive",
      "No uneasy or compressed feeling"
    ]
  }
];

const elements = {
  checklist: document.getElementById("checklist"),
  categoryTemplate: document.getElementById("category-template"),
  itemTemplate: document.getElementById("item-template"),
  overallScore: document.getElementById("overall-score"),
  overallRating: document.getElementById("overall-rating"),
  overallMeterFill: document.getElementById("overall-meter-fill"),
  progressText: document.getElementById("progress-text"),
  categoryBreakdown: document.getElementById("category-breakdown"),
  address: document.getElementById("address"),
  copyShareLink: document.getElementById("copy-share-link"),
  resetAll: document.getElementById("reset-all"),
  shareFeedback: document.getElementById("share-feedback")
};

const totalItems = CHECKLIST_DATA.reduce((sum, group) => sum + group.items.length, 0);

function defaultCompass() {
  const obj = {};
  COMPASS_DIRECTIONS.forEach(function(d) { obj[d.key] = ""; });
  return obj;
}

function restoreCompass(raw) {
  const result = defaultCompass();
  if (raw && typeof raw === "object") {
    COMPASS_DIRECTIONS.forEach(function(d) {
      if (typeof raw[d.key] === "string") { result[d.key] = raw[d.key]; }
    });
  }
  return result;
}

const state = {
  address: "",
  checks: Array(totalItems).fill(false),
  compass: defaultCompass()
};

function encodeState(payload) {
  return btoa(encodeURIComponent(JSON.stringify(payload)))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function decodeState(encoded) {
  try {
    const normalized = encoded.replace(/-/g, "+").replace(/_/g, "/");
    const padLength = (4 - (normalized.length % 4)) % 4;
    const padded = normalized + "=".repeat(padLength);
    const decodedText = atob(padded);
    return JSON.parse(decodeURIComponent(decodedText));
  } catch (error) {
    return null;
  }
}

function clampChecks(rawChecks) {
  if (!Array.isArray(rawChecks)) {
    return Array(totalItems).fill(false);
  }

  const checks = Array(totalItems).fill(false);
  for (let i = 0; i < totalItems; i += 1) {
    checks[i] = Boolean(rawChecks[i]);
  }

  return checks;
}

function loadInitialState() {
  const params = new URLSearchParams(window.location.search);
  const encoded = params.get(QUERY_KEY);
  if (encoded) {
    const parsed = decodeState(encoded);
    if (parsed && typeof parsed === "object") {
      state.address = typeof parsed.address === "string" ? parsed.address : "";
      state.checks = clampChecks(parsed.checks);
      state.compass = restoreCompass(parsed.compass);
      return;
    }
  }

  const stored = window.localStorage.getItem(STORAGE_KEY);
  if (!stored) {
    return;
  }

  try {
    const parsed = JSON.parse(stored);
    state.address = typeof parsed.address === "string" ? parsed.address : "";
    state.checks = clampChecks(parsed.checks);
    state.compass = restoreCompass(parsed.compass);
  } catch (error) {
    state.address = "";
    state.checks = Array(totalItems).fill(false);
    state.compass = defaultCompass();
  }
}

function saveState() {
  const payload = {
    address: state.address,
    checks: state.checks,
    compass: state.compass
  };

  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
}

function ratingFromScore(score) {
  if (score >= 85) {
    return { text: "Excellent", className: "rating-excellent" };
  }

  if (score >= 70) {
    return { text: "Good", className: "rating-good" };
  }

  if (score >= 50) {
    return { text: "Fair", className: "rating-fair" };
  }

  return { text: "Poor", className: "rating-poor" };
}

function scoreLabel(checked, total) {
  const percent = total === 0 ? 0 : Math.round((checked / total) * 100);
  return `${checked}/${total} (${percent}%)`;
}

function renderChecklist() {
  elements.checklist.innerHTML = "";

  let globalIndex = 0;

  CHECKLIST_DATA.forEach((category) => {
    const categoryNode = elements.categoryTemplate.content.firstElementChild.cloneNode(true);
    categoryNode.querySelector(".category-title").textContent = category.title;

    const categoryScore = categoryNode.querySelector(".category-score");
    const itemList = categoryNode.querySelector(".item-list");

    category.items.forEach((itemText) => {
      const itemNode = elements.itemTemplate.content.firstElementChild.cloneNode(true);
      const checkbox = itemNode.querySelector("input");
      const text = itemNode.querySelector(".item-text");

      checkbox.checked = state.checks[globalIndex];
      checkbox.dataset.index = String(globalIndex);
      text.textContent = itemText;

      checkbox.addEventListener("change", (event) => {
        const changedIndex = Number(event.target.dataset.index);
        state.checks[changedIndex] = event.target.checked;
        saveState();
        renderSummary();
      });

      itemList.appendChild(itemNode);
      globalIndex += 1;
    });

    categoryScore.textContent = "0/0 (0%)";
    elements.checklist.appendChild(categoryNode);
  });
}

function renderSummary() {
  const categoryCards = Array.from(document.querySelectorAll(".category-card"));
  elements.categoryBreakdown.innerHTML = "";

  let checkedTotal = 0;
  let globalIndex = 0;

  CHECKLIST_DATA.forEach((category, categoryIndex) => {
    let checkedInCategory = 0;

    category.items.forEach(() => {
      if (state.checks[globalIndex]) {
        checkedInCategory += 1;
      }
      globalIndex += 1;
    });

    checkedTotal += checkedInCategory;

    const categoryScoreText = scoreLabel(checkedInCategory, category.items.length);
    const categoryCard = categoryCards[categoryIndex];
    categoryCard.querySelector(".category-score").textContent = categoryScoreText;

    const li = document.createElement("li");
    const name = document.createElement("span");
    const value = document.createElement("span");
    name.textContent = category.title.replace(/^\d+\.\s*/, "");
    value.textContent = categoryScoreText;
    li.append(name, value);
    elements.categoryBreakdown.appendChild(li);
  });

  const overallPercent = Math.round((checkedTotal / totalItems) * 100);
  const overallRating = ratingFromScore(overallPercent);

  elements.overallScore.textContent = `${overallPercent}%`;
  elements.overallRating.textContent = overallRating.text;
  elements.overallRating.className = `summary-rating ${overallRating.className}`;
  elements.overallMeterFill.style.width = `${overallPercent}%`;
  elements.progressText.textContent = `${checkedTotal} of ${totalItems} checks completed`;
}

function setFeedback(message, isError = false) {
  elements.shareFeedback.textContent = message;
  elements.shareFeedback.style.color = isError ? "#8c2f39" : "#4f5a4d";
}

async function copyShareLink() {
  const payload = {
    address: state.address,
    checks: state.checks,
    compass: state.compass
  };

  const encoded = encodeState(payload);
  const url = new URL(window.location.href);
  url.searchParams.set(QUERY_KEY, encoded);

  try {
    await navigator.clipboard.writeText(url.toString());
    setFeedback("Share link copied. Anyone with this link sees the same checklist state.");
  } catch (error) {
    setFeedback("Could not copy automatically. Copy this link manually: " + url.toString(), true);
  }
}

function resetAll() {
  state.address = "";
  state.checks = Array(totalItems).fill(false);
  state.compass = defaultCompass();

  elements.address.value = "";
  COMPASS_DIRECTIONS.forEach(function(d) {
    const input = document.getElementById("dir-" + d.key);
    if (input) { input.value = ""; }
  });
  window.localStorage.removeItem(STORAGE_KEY);

  const url = new URL(window.location.href);
  url.searchParams.delete(QUERY_KEY);
  window.history.replaceState({}, "", url.toString());

  renderChecklist();
  renderSummary();
  setFeedback("Checklist and address reset.");
}

function bindInputs() {
  elements.address.value = state.address;
  elements.address.addEventListener("input", (event) => {
    state.address = event.target.value;
    saveState();
  });

  COMPASS_DIRECTIONS.forEach(function(d) {
    const input = document.getElementById("dir-" + d.key);
    if (!input) { return; }
    input.value = state.compass[d.key];
    input.addEventListener("input", function(event) {
      state.compass[d.key] = event.target.value;
      saveState();
    });
  });

  elements.copyShareLink.addEventListener("click", copyShareLink);
  elements.resetAll.addEventListener("click", resetAll);
}

function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) {
    return;
  }

  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch(() => {
      setFeedback("Offline mode is unavailable in this browser.", true);
    });
  });
}

function init() {
  loadInitialState();
  renderChecklist();
  renderSummary();
  bindInputs();
  registerServiceWorker();

  if (new URLSearchParams(window.location.search).has(QUERY_KEY)) {
    saveState();
    setFeedback("Loaded checklist state from shared link.");
  }
}

init();
