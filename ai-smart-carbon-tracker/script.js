// =====================================================
// AI Smart Carbon Footprint Tracker - Main App Logic
// =====================================================

const STORAGE_KEYS = {
  USERS: "eco_users",
  CURRENT_USER: "eco_current_user",
  CAMPUS: "eco_campus_meter",
  AQI_CITY: "eco_aqi_city",
  CHAT_OPEN: "eco_chat_open",
  PERF_MODE: "eco_performance_mode"
};

const AQI_REFRESH_MS = 20000;
const OPENWEATHER_API_KEY = "KEY";
const LLM_CONFIG = {
  // OpenAI-compatible endpoint (currently Groq).
  endpoint: "https://api.groq.com/openai/v1/chat/completions",
  model: "llama-3.1-8b-instant",
  apiKey: "KEY",
  temperature: 0.35,
  maxTokens: 380,
  appName: "EcoPulse AI"
};

const COEFFICIENTS = {
  transport: {
    walk: 0.0,
    bike: 0.2,
    bus: 1.4,
    car: 3.8
  },
  electricityPerHour: 0.42,
  food: {
    veg: 1.1,
    mixed: 2.2,
    "non-veg": 3.4
  },
  // Simplified equivalent metric for demo storytelling.
  treeOffsetRate: 0.8
};

const CHALLENGES = [
  { id: "public_transport", text: "Use public transport for one trip today", xp: 30 },
  { id: "no_single_use", text: "Avoid single-use plastic bottle today", xp: 25 },
  { id: "veggie_meal", text: "Take one vegetarian meal today", xp: 30 },
  { id: "switch_off", text: "Switch off lights/fans for 30 mins", xp: 20 },
  { id: "walk_2km", text: "Walk or cycle at least 2 km today", xp: 35 }
];

const BADGES = [
  { id: "first_step", title: "First Step", rule: "Complete first carbon calculation" },
  { id: "low_carbon", title: "Low Carbon Champ", rule: "Get a score under 3.5" },
  { id: "consistency", title: "Consistency Master", rule: "3 recent scores under 5" },
  { id: "influencer", title: "Campus Influencer", rule: "Earn 300+ XP" },
  { id: "planet_saver", title: "Planet Saver", rule: "Earn 600+ XP" }
];

const DUMMY_LEADERBOARD = [
  { name: "Aarav", score: 3.1 },
  { name: "Isha", score: 3.3 },
  { name: "Vivaan", score: 3.9 },
  { name: "Meera", score: 4.1 },
  { name: "Kabir", score: 4.5 },
  { name: "Ananya", score: 4.8 }
];

const appState = {
  currentUser: null,
  performanceMode: false,
  aqiTimer: null,
  aqiHeartbeatTimer: null,
  aqiLastUpdatedAt: 0,
  aqiRequestInFlight: false,
  chatInFlight: false,
  chatHistory: [],
  charts: {
    weekly: null,
    monthly: null,
    admin: null
  }
};

const refs = {
  authScreen: document.getElementById("authScreen"),
  appShell: document.getElementById("appShell"),
  loginTab: document.getElementById("loginTab"),
  signupTab: document.getElementById("signupTab"),
  loginForm: document.getElementById("loginForm"),
  signupForm: document.getElementById("signupForm"),
  loginUsername: document.getElementById("loginUsername"),
  signupUsername: document.getElementById("signupUsername"),
  authMessage: document.getElementById("authMessage"),
  sidebarUser: document.getElementById("sidebarUser"),
  welcomeText: document.getElementById("welcomeText"),
  logoutBtn: document.getElementById("logoutBtn"),
  navButtons: document.querySelectorAll(".nav-btn"),
  mobileNavToggle: document.getElementById("mobileNavToggle"),
  sidebarNav: document.getElementById("sidebarNav"),
  sections: document.querySelectorAll(".content-section"),
  calculatorForm: document.getElementById("calculatorForm"),
  calcResult: document.getElementById("calcResult"),
  resultScore: document.getElementById("resultScore"),
  resultLevel: document.getElementById("resultLevel"),
  resultTrees: document.getElementById("resultTrees"),
  resultTreeVisual: document.getElementById("resultTreeVisual"),
  scoreCardValue: document.getElementById("scoreCardValue"),
  scoreCardStatus: document.getElementById("scoreCardStatus"),
  xpValue: document.getElementById("xpValue"),
  levelValue: document.getElementById("levelValue"),
  treeCountValue: document.getElementById("treeCountValue"),
  treeVisual: document.getElementById("treeVisual"),
  campusCarbonValue: document.getElementById("campusCarbonValue"),
  suggestionsList: document.getElementById("suggestionsList"),
  historyList: document.getElementById("historyList"),
  leaderboardBody: document.getElementById("leaderboardBody"),
  challengeList: document.getElementById("challengeList"),
  badgeList: document.getElementById("badgeList"),
  dailyChallengeText: document.getElementById("dailyChallengeText"),
  completeChallengeBtn: document.getElementById("completeChallengeBtn"),
  profileUsername: document.getElementById("profileUsername"),
  profileLevel: document.getElementById("profileLevel"),
  profileXP: document.getElementById("profileXP"),
  profileCalcs: document.getElementById("profileCalcs"),
  profileAverage: document.getElementById("profileAverage"),
  profileJoinDate: document.getElementById("profileJoinDate"),
  adminUsers: document.getElementById("adminUsers"),
  adminAverage: document.getElementById("adminAverage"),
  adminEcoStudent: document.getElementById("adminEcoStudent"),
  adminReduction: document.getElementById("adminReduction"),
  weeklyChart: document.getElementById("weeklyChart"),
  monthlyChart: document.getElementById("monthlyChart"),
  adminChart: document.getElementById("adminChart"),
  chatMessages: document.getElementById("chatMessages"),
  chatForm: document.getElementById("chatForm"),
  chatInput: document.getElementById("chatInput"),
  floatingChatToggle: document.getElementById("floatingChatToggle"),
  floatingChatPanel: document.getElementById("floatingChatPanel"),
  floatingChatClose: document.getElementById("floatingChatClose"),
  floatingChatMessages: document.getElementById("floatingChatMessages"),
  floatingChatForm: document.getElementById("floatingChatForm"),
  floatingChatInput: document.getElementById("floatingChatInput"),
  floatingChatQuickActions: document.getElementById("floatingChatQuickActions"),
  aqiForm: document.getElementById("aqiForm"),
  cityInput: document.getElementById("cityInput"),
  aqiCity: document.getElementById("aqiCity"),
  aqiWeather: document.getElementById("aqiWeather"),
  aqiValue: document.getElementById("aqiValue"),
  aqiMessage: document.getElementById("aqiMessage"),
  aqiLiveStatus: document.getElementById("aqiLiveStatus"),
  aqiUpdatedAt: document.getElementById("aqiUpdatedAt")
};

function safeGetJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function safeSetJSON(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function detectPerformanceMode() {
  const saved = localStorage.getItem(STORAGE_KEYS.PERF_MODE);
  if (saved === "1") {
    return true;
  }
  if (saved === "0") {
    return false;
  }

  const cores = navigator.hardwareConcurrency || 8;
  const memory = navigator.deviceMemory || 8;
  const reducedMotion =
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const isMobile = /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

  return reducedMotion || cores <= 4 || memory <= 4 || isMobile;
}

function applyPerformanceMode() {
  appState.performanceMode = detectPerformanceMode();
  document.body.classList.toggle("performance-mode", appState.performanceMode);
}

function getTodayDateKey() {
  return new Date().toISOString().slice(0, 10);
}

function formatReadableDate(input) {
  const date = new Date(input);
  return date.toLocaleString(undefined, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function getUsers() {
  return safeGetJSON(STORAGE_KEYS.USERS, []);
}

function saveUsers(users) {
  safeSetJSON(STORAGE_KEYS.USERS, users);
}

function defaultUserData(username) {
  return {
    username,
    joinDate: new Date().toISOString(),
    xp: 0,
    history: [],
    challenges: {},
    badges: {}
  };
}

function getUserData(username) {
  return safeGetJSON(`eco_user_data_${username}`, defaultUserData(username));
}

function saveUserData(username, data) {
  safeSetJSON(`eco_user_data_${username}`, data);
}

function sanitizeUsername(value) {
  return value.trim().replace(/\s+/g, "_");
}

function showAuthMessage(message, type = "warn") {
  refs.authMessage.textContent = message;
  refs.authMessage.style.color = type === "ok" ? "#8cffb1" : "#ffd166";
}

function switchAuthTab(target) {
  const loginActive = target === "login";
  refs.loginTab.classList.toggle("active", loginActive);
  refs.signupTab.classList.toggle("active", !loginActive);
  refs.loginForm.classList.toggle("active", loginActive);
  refs.signupForm.classList.toggle("active", !loginActive);
  refs.authMessage.textContent = "";
}

function setCurrentUser(username) {
  appState.currentUser = username;
  localStorage.setItem(STORAGE_KEYS.CURRENT_USER, username);
  refs.authScreen.classList.add("hidden");
  refs.appShell.classList.remove("hidden");
  refs.sidebarUser.textContent = `@${username}`;
  refs.welcomeText.textContent = `Welcome, ${username}`;
  restoreFloatingChatState();
  seedCoachWelcomeMessage();
  renderAll();
  startLiveAqiUpdates();
}

function logoutUser() {
  appState.currentUser = null;
  appState.chatInFlight = false;
  appState.chatHistory = [];
  stopLiveAqiUpdates();
  localStorage.removeItem(STORAGE_KEYS.CURRENT_USER);
  refs.authScreen.classList.remove("hidden");
  refs.appShell.classList.add("hidden");
  refs.loginUsername.value = "";
  refs.chatMessages.innerHTML = "";
  refs.floatingChatMessages.innerHTML = "";
  refs.floatingChatPanel.classList.add("hidden");
  refs.floatingChatToggle.classList.add("hidden");
}

function handleSignup(event) {
  event.preventDefault();
  const username = sanitizeUsername(refs.signupUsername.value);
  if (!username) {
    showAuthMessage("Please enter a valid username.");
    return;
  }

  const users = getUsers();
  if (users.includes(username)) {
    showAuthMessage("Username already exists. Please login.");
    return;
  }

  users.push(username);
  saveUsers(users);
  saveUserData(username, defaultUserData(username));
  showAuthMessage("Account created successfully.", "ok");
  refs.signupUsername.value = "";
  setCurrentUser(username);
}

function handleLogin(event) {
  event.preventDefault();
  const username = sanitizeUsername(refs.loginUsername.value);
  if (!username) {
    showAuthMessage("Please enter username.");
    return;
  }

  const users = getUsers();
  if (!users.includes(username)) {
    showAuthMessage("User not found. Please sign up first.");
    return;
  }

  setCurrentUser(username);
}

function showSection(sectionId) {
  refs.sections.forEach((section) => {
    section.classList.toggle("active", section.id === sectionId);
  });
  refs.navButtons.forEach((button) => {
    button.classList.toggle("active", button.dataset.section === sectionId);
  });
  if (sectionId === "dashboardSection" && appState.currentUser) {
    const data = getUserData(appState.currentUser);
    renderCharts(data.history);
    startLiveAqiUpdates(false);
    if (appState.charts.weekly) {
      appState.charts.weekly.resize();
    }
    if (appState.charts.monthly) {
      appState.charts.monthly.resize();
    }
  }
  if (sectionId === "adminSection" && appState.currentUser) {
    renderAdminPanel();
    if (appState.charts.admin) {
      appState.charts.admin.resize();
    }
  }
}

function getScoreLevel(score) {
  if (score < 4) {
    return "Low";
  }
  if (score < 8) {
    return "Medium";
  }
  return "High";
}

function calculateFootprint({ transport, electricity, food }) {
  const transportScore = COEFFICIENTS.transport[transport] ?? 0;
  const electricityScore = electricity * COEFFICIENTS.electricityPerHour;
  const foodScore = COEFFICIENTS.food[food] ?? 0;
  const score = Number((transportScore + electricityScore + foodScore).toFixed(2));
  return score;
}

function calculateTrees(score) {
  return Math.max(1, Math.ceil(score / COEFFICIENTS.treeOffsetRate));
}

function getXpFromScore(score) {
  if (score < 4) {
    return 40;
  }
  if (score < 8) {
    return 25;
  }
  return 12;
}

function getLevelFromXP(xp) {
  if (xp >= 600) {
    return "Planet Saver";
  }
  if (xp >= 250) {
    return "Eco Hero";
  }
  return "Beginner";
}

function setCampusMeter(increment = 0) {
  const today = getTodayDateKey();
  const meter = safeGetJSON(STORAGE_KEYS.CAMPUS, { date: today, total: 0 });
  if (meter.date !== today) {
    meter.date = today;
    meter.total = 0;
  }
  meter.total = Number((meter.total + increment).toFixed(2));
  safeSetJSON(STORAGE_KEYS.CAMPUS, meter);
  animateValue(refs.campusCarbonValue, meter.total);
  return meter.total;
}

function animateValue(element, value) {
  const target = Number(value) || 0;
  const start = Number(element.dataset.value || 0);
  if (appState.performanceMode || Math.abs(target - start) < 0.02) {
    element.textContent = target.toFixed(2);
    element.dataset.value = String(target);
    return;
  }
  const stepCount = 25;
  let current = 0;

  const timer = setInterval(() => {
    current += 1;
    const next = start + ((target - start) * current) / stepCount;
    element.textContent = next.toFixed(2);
    if (current >= stepCount) {
      clearInterval(timer);
      element.textContent = target.toFixed(2);
      element.dataset.value = String(target);
    }
  }, 20);
}

function renderTreeVisual(target, trees) {
  const capped = Math.min(trees, 24);
  const extra = trees - capped;
  target.innerHTML = `${"🌳".repeat(capped)}${extra > 0 ? ` +${extra}` : ""}`;
}

function getUserInsights(data) {
  const history = data.history || [];
  const latest = history[0] || null;
  const average = history.length
    ? Number((history.reduce((sum, item) => sum + item.score, 0) / history.length).toFixed(2))
    : 0;
  return { latest, average };
}

function updateBadges(data) {
  const recent = data.history.slice(0, 3);
  data.badges.first_step = data.history.length >= 1;
  data.badges.low_carbon = data.history.some((entry) => entry.score < 3.5);
  data.badges.consistency = recent.length >= 3 && recent.every((entry) => entry.score < 5);
  data.badges.influencer = data.xp >= 300;
  data.badges.planet_saver = data.xp >= 600;
}

function getDailyChallenge() {
  const todayKey = getTodayDateKey();
  const indexSeed = todayKey.split("-").reduce((sum, item) => sum + Number(item), 0);
  return CHALLENGES[indexSeed % CHALLENGES.length];
}

function completeChallenge(challengeId) {
  const userData = getUserData(appState.currentUser);
  const key = `${getTodayDateKey()}_${challengeId}`;
  if (userData.challenges[key]) {
    return;
  }

  const challenge = CHALLENGES.find((item) => item.id === challengeId);
  if (!challenge) {
    return;
  }

  userData.challenges[key] = true;
  userData.xp += challenge.xp;
  updateBadges(userData);
  saveUserData(appState.currentUser, userData);
  renderAll();
}

function renderSuggestions(latestEntry) {
  if (!refs.suggestionsList) {
    return;
  }
  const suggestions = [];
  if (!latestEntry) {
    suggestions.push("Start by logging your first footprint in the calculator section.");
    suggestions.push("Try a no-plastic day challenge to earn quick eco XP.");
    suggestions.push("Track your data for one week to unlock better insights.");
  } else {
    if (latestEntry.transport === "car") {
      suggestions.push("Use public transport 3 days/week to cut commute emissions.");
    }
    if (latestEntry.electricity >= 6) {
      suggestions.push("Reduce AC usage by 1 hour daily and enable eco mode.");
    }
    if (latestEntry.food === "non-veg") {
      suggestions.push("Add two vegetarian meals weekly to lower food footprint.");
    }

    if (latestEntry.score >= 8) {
      suggestions.push("Your score is high. Focus first on transport + electricity for fastest gains.");
      suggestions.push("Carry a reusable bottle and avoid packaged drinks today.");
    } else if (latestEntry.score >= 4) {
      suggestions.push("Good effort. Shift one short trip from motor vehicle to cycle/walk.");
      suggestions.push("Unplug chargers when not in use to reduce standby power draw.");
    } else {
      suggestions.push("Excellent score. Keep consistency and mentor classmates.");
      suggestions.push("Share your eco routine in campus communities to boost impact.");
    }
  }

  refs.suggestionsList.innerHTML = suggestions
    .slice(0, 6)
    .map((item) => `<li>${item}</li>`)
    .join("");
}

function renderHistory(history) {
  if (!history.length) {
    refs.historyList.innerHTML = "<p class='soft-text'>No calculations yet. Start with the calculator.</p>";
    return;
  }

  refs.historyList.innerHTML = history
    .slice(0, 12)
    .map(
      (entry) => `
      <div class="history-item">
        <strong>${entry.score.toFixed(2)} kg CO2 - ${entry.level}</strong>
        <p>${formatReadableDate(entry.date)}</p>
        <p>Transport: ${entry.transport} | Electricity: ${entry.electricity}h | Food: ${entry.food}</p>
      </div>
    `
    )
    .join("");
}

function createOrUpdateChart(chartName, canvasEl, config) {
  const existing = appState.charts[chartName];
  if (existing && existing.config.type === config.type) {
    existing.data.labels = config.data.labels;
    existing.data.datasets = config.data.datasets;
    existing.options = config.options;
    existing.update(appState.performanceMode ? "none" : "active");
    return;
  }
  if (existing) {
    existing.destroy();
  }
  appState.charts[chartName] = new Chart(canvasEl, config);
}

function getLastWeekSeries(history) {
  const recent = [...history].slice(0, 7).reverse();
  return {
    labels: recent.map((item) => new Date(item.date).toLocaleDateString(undefined, { weekday: "short" })),
    values: recent.map((item) => item.score)
  };
}

function getMonthlySeries(history) {
  const days = 30;
  const totals = {};
  history.forEach((item) => {
    const key = item.date.slice(0, 10);
    totals[key] = (totals[key] || 0) + item.score;
  });

  const labels = [];
  const values = [];
  for (let i = days - 1; i >= 0; i -= 1) {
    const date = new Date();
    date.setDate(date.getDate() - i);
    const key = date.toISOString().slice(0, 10);
    labels.push(date.toLocaleDateString(undefined, { month: "short", day: "numeric" }));
    values.push(Number((totals[key] || 0).toFixed(2)));
  }
  return { labels, values };
}

function renderCharts(history) {
  const weekly = getLastWeekSeries(history);
  const monthly = getMonthlySeries(history);

  createOrUpdateChart("weekly", refs.weeklyChart, {
    type: "line",
    data: {
      labels: weekly.labels,
      datasets: [
        {
          label: "kg CO2",
          data: weekly.values,
          borderColor: "#7dffde",
          backgroundColor: "rgba(125, 255, 222, 0.2)",
          fill: true,
          tension: 0.35,
          pointRadius: 4
        }
      ]
    },
    options: baseChartOptions()
  });

  createOrUpdateChart("monthly", refs.monthlyChart, {
    type: "bar",
    data: {
      labels: monthly.labels,
      datasets: [
        {
          label: "kg CO2/day",
          data: monthly.values,
          borderRadius: 8,
          backgroundColor: "rgba(56, 239, 125, 0.55)",
          borderColor: "#8effbf",
          borderWidth: 1
        }
      ]
    },
    options: baseChartOptions()
  });
}

function baseChartOptions() {
  return {
    responsive: true,
    maintainAspectRatio: false,
    animation: appState.performanceMode ? false : { duration: 420 },
    plugins: {
      legend: {
        labels: { color: "#d6f5e7" }
      }
    },
    scales: {
      x: {
        ticks: { color: "#caebde", maxRotation: 0, autoSkip: true },
        grid: { color: "rgba(255,255,255,0.08)" }
      },
      y: {
        ticks: { color: "#caebde" },
        grid: { color: "rgba(255,255,255,0.08)" }
      }
    }
  };
}

function renderLeaderboard(currentUserData) {
  const currentAverage = currentUserData.history.length
    ? currentUserData.history.reduce((sum, item) => sum + item.score, 0) / currentUserData.history.length
    : 5.5;

  const entries = [...DUMMY_LEADERBOARD];
  const existing = entries.find((item) => item.name === appState.currentUser);
  if (existing) {
    existing.score = Number(currentAverage.toFixed(2));
  } else {
    entries.push({ name: appState.currentUser, score: Number(currentAverage.toFixed(2)) });
  }

  entries.sort((a, b) => a.score - b.score);

  refs.leaderboardBody.innerHTML = entries
    .map((item, index) => {
      const rank = index + 1;
      let medal = "";
      if (rank === 1) medal = "🥇";
      if (rank === 2) medal = "🥈";
      if (rank === 3) medal = "🥉";
      const rowClass = item.name === appState.currentUser ? "current-user" : "";
      return `
        <tr class="${rowClass}">
          <td>#${rank}</td>
          <td>${item.name}</td>
          <td>${medal || "🌱"}</td>
          <td>${item.score.toFixed(2)} kg CO2</td>
        </tr>
      `;
    })
    .join("");
}

function renderChallenges(data) {
  const todayKey = getTodayDateKey();
  refs.challengeList.innerHTML = CHALLENGES.map((challenge) => {
    const key = `${todayKey}_${challenge.id}`;
    const done = Boolean(data.challenges[key]);
    return `
      <div class="challenge-item">
        <span>${challenge.text}</span>
        <button class="secondary-btn challenge-complete-btn" data-id="${challenge.id}" ${done ? "disabled" : ""}>
          ${done ? "Done" : `+${challenge.xp} XP`}
        </button>
      </div>
    `;
  }).join("");

  const todayChallenge = getDailyChallenge();
  refs.dailyChallengeText.textContent = todayChallenge.text;
  refs.completeChallengeBtn.dataset.id = todayChallenge.id;
  const todayDone = Boolean(data.challenges[`${todayKey}_${todayChallenge.id}`]);
  refs.completeChallengeBtn.disabled = todayDone;
  refs.completeChallengeBtn.textContent = todayDone ? "Completed Today" : `Complete +${todayChallenge.xp} XP`;
}

function renderBadges(data) {
  refs.badgeList.innerHTML = BADGES.map((badge) => {
    const unlocked = Boolean(data.badges[badge.id]);
    return `
      <div class="badge-item">
        <div>
          <strong>${unlocked ? "🏆" : "🔒"} ${badge.title}</strong>
          <p class="soft-text">${badge.rule}</p>
        </div>
        <span class="badge-pill ${unlocked ? "unlocked" : ""}">${unlocked ? "Unlocked" : "Locked"}</span>
      </div>
    `;
  }).join("");
}

function renderProfile(data, average) {
  refs.profileUsername.textContent = data.username;
  refs.profileLevel.textContent = getLevelFromXP(data.xp);
  refs.profileXP.textContent = String(data.xp);
  refs.profileCalcs.textContent = String(data.history.length);
  refs.profileAverage.textContent = `${average.toFixed(2)} kg CO2`;
  refs.profileJoinDate.textContent = new Date(data.joinDate).toLocaleDateString();
}

function renderAdminPanel() {
  const users = getUsers();
  let allEntries = [];
  const userAverages = [];

  users.forEach((user) => {
    const data = getUserData(user);
    if (data.history.length) {
      const avg = data.history.reduce((sum, entry) => sum + entry.score, 0) / data.history.length;
      userAverages.push({ user, avg });
      allEntries = allEntries.concat(data.history);
    }
  });

  const totalUsers = users.length;
  const avgCarbon = allEntries.length
    ? allEntries.reduce((sum, entry) => sum + entry.score, 0) / allEntries.length
    : 0;

  userAverages.sort((a, b) => a.avg - b.avg);
  const ecoStudent = userAverages[0]?.user || "No data";

  const reduction = calculateCampusReduction(allEntries);

  refs.adminUsers.textContent = String(totalUsers);
  refs.adminAverage.textContent = avgCarbon.toFixed(2);
  refs.adminEcoStudent.textContent = ecoStudent;
  refs.adminReduction.textContent = `${reduction.toFixed(1)}%`;

  const dist = {
    low: allEntries.filter((entry) => entry.score < 4).length,
    medium: allEntries.filter((entry) => entry.score >= 4 && entry.score < 8).length,
    high: allEntries.filter((entry) => entry.score >= 8).length
  };

  createOrUpdateChart("admin", refs.adminChart, {
    type: "doughnut",
    data: {
      labels: ["Low", "Medium", "High"],
      datasets: [
        {
          data: [dist.low || 1, dist.medium || 1, dist.high || 1],
          backgroundColor: ["#8cffb1", "#ffd166", "#ff7f7f"],
          borderColor: "rgba(8, 38, 28, 0.8)",
          borderWidth: 1
        }
      ]
    },
    options: {
      plugins: {
        legend: {
          labels: { color: "#d6f5e7" }
        }
      }
    }
  });
}

function calculateCampusReduction(entries) {
  if (entries.length < 8) {
    return 0;
  }

  const sorted = [...entries].sort((a, b) => new Date(a.date) - new Date(b.date));
  const mid = Math.floor(sorted.length / 2);
  const first = sorted.slice(0, mid);
  const second = sorted.slice(mid);

  const firstAvg = first.reduce((sum, item) => sum + item.score, 0) / first.length;
  const secondAvg = second.reduce((sum, item) => sum + item.score, 0) / second.length;
  if (firstAvg <= 0) {
    return 0;
  }
  const drop = ((firstAvg - secondAvg) / firstAvg) * 100;
  return Math.max(-100, drop);
}

function updateScoreCards(data) {
  const latest = data.history[0];
  const latestScore = latest ? latest.score : 0;
  const level = latest ? latest.level : "Low";
  const trees = latest ? latest.trees : 0;

  refs.scoreCardValue.textContent = latestScore.toFixed(2);
  refs.scoreCardStatus.textContent = level;
  refs.scoreCardStatus.className = `status-chip ${level.toLowerCase()}`;
  refs.xpValue.textContent = String(data.xp);
  refs.levelValue.textContent = getLevelFromXP(data.xp);
  refs.treeCountValue.textContent = String(trees);
  renderTreeVisual(refs.treeVisual, trees);
}

function renderAll() {
  if (!appState.currentUser) {
    return;
  }

  const data = getUserData(appState.currentUser);
  updateBadges(data);
  saveUserData(appState.currentUser, data);

  const { latest, average } = getUserInsights(data);

  updateScoreCards(data);
  renderSuggestions(latest);
  renderHistory(data.history);
  if (document.getElementById("dashboardSection").classList.contains("active")) {
    renderCharts(data.history);
  }
  renderLeaderboard(data);
  renderChallenges(data);
  renderBadges(data);
  renderProfile(data, average);
  if (document.getElementById("adminSection").classList.contains("active")) {
    renderAdminPanel();
  }
  setCampusMeter(0);
}

function applyCalculationResult({ score, level, trees }) {
  refs.calcResult.classList.remove("hidden");
  refs.resultScore.textContent = score.toFixed(2);
  refs.resultLevel.textContent = level;
  refs.resultTrees.textContent = String(trees);
  renderTreeVisual(refs.resultTreeVisual, trees);
}

function handleCalculatorSubmit(event) {
  event.preventDefault();
  const transport = document.getElementById("transport").value;
  const electricity = Number(document.getElementById("electricity").value || 0);
  const food = document.getElementById("food").value;

  const score = calculateFootprint({ transport, electricity, food });
  const level = getScoreLevel(score);
  const trees = calculateTrees(score);

  const userData = getUserData(appState.currentUser);
  const xpEarned = getXpFromScore(score);

  const entry = {
    date: new Date().toISOString(),
    transport,
    electricity,
    food,
    score,
    level,
    trees,
    xpEarned
  };

  userData.history.unshift(entry);
  userData.history = userData.history.slice(0, 120);
  userData.xp += xpEarned;
  updateBadges(userData);
  saveUserData(appState.currentUser, userData);

  setCampusMeter(score);
  applyCalculationResult({ score, level, trees });
  showSection("dashboardSection");
  renderAll();
}

function setFloatingChatOpen(isOpen) {
  if (!refs.floatingChatPanel || !refs.floatingChatToggle) {
    return;
  }
  refs.floatingChatPanel.classList.toggle("hidden", !isOpen);
  refs.floatingChatToggle.classList.toggle("hidden", isOpen || !appState.currentUser);
  localStorage.setItem(STORAGE_KEYS.CHAT_OPEN, isOpen ? "1" : "0");
}

function restoreFloatingChatState() {
  if (!appState.currentUser) {
    refs.floatingChatPanel.classList.add("hidden");
    refs.floatingChatToggle.classList.add("hidden");
    return;
  }
  const isOpen = localStorage.getItem(STORAGE_KEYS.CHAT_OPEN) === "1";
  setFloatingChatOpen(isOpen);
}

function addChatMessageToContainer(container, message, role) {
  if (!container) {
    return;
  }
  const bubble = document.createElement("div");
  bubble.className = `chat-bubble ${role}`;
  bubble.textContent = message;
  container.appendChild(bubble);
  container.scrollTop = container.scrollHeight;
}

function addChatMessage(message, role) {
  addChatMessageToContainer(refs.chatMessages, message, role);
  addChatMessageToContainer(refs.floatingChatMessages, message, role);
}

function seedCoachWelcomeMessage() {
  const hasMessages =
    refs.chatMessages.children.length > 0 || refs.floatingChatMessages.children.length > 0;
  if (hasMessages) {
    return;
  }
  const welcome =
    "Hi! I am your Climate Copilot. Ask me anything, and I can also use your carbon data for personalized suggestions.";
  addChatMessage(welcome, "bot");
  appState.chatHistory.push({ role: "assistant", content: welcome });
}

function getFallbackCoachResponse(inputText) {
  const text = inputText.toLowerCase();
  const userData = getUserData(appState.currentUser);
  const latest = userData.history[0];
  const history = userData.history;
  const average = history.length
    ? history.reduce((sum, item) => sum + item.score, 0) / history.length
    : 0;
  const level = getLevelFromXP(userData.xp);
  const challenge = getDailyChallenge();
  const challengeDone = Boolean(userData.challenges[`${getTodayDateKey()}_${challenge.id}`]);
  const campusMeter = safeGetJSON(STORAGE_KEYS.CAMPUS, { date: getTodayDateKey(), total: 0 });
  const campusToday = campusMeter.date === getTodayDateKey() ? campusMeter.total : 0;

  if (/\b(hi|hello|hey)\b/.test(text)) {
    return `Hello ${appState.currentUser}. Your eco level is ${level} with ${userData.xp} XP.`;
  }
  if (
    text.includes("what is carbon footprint") ||
    text.includes("define carbon footprint") ||
    text.includes("meaning of carbon footprint")
  ) {
    return "Carbon footprint is the total greenhouse gas emissions from daily activities like transport, electricity, and food choices.";
  }
  if (text.includes("calculate") || text.includes("formula")) {
    return "Current model: transport factor + (electricity hours × 0.42) + food factor. Use Calculator tab for your exact daily score.";
  }
  if (text.includes("transport") || text.includes("car") || text.includes("bus") || text.includes("bike")) {
    return "Shift 2-3 short trips weekly to cycle/walk or bus. That usually gives the fastest score drop for students.";
  }
  if (text.includes("food") || text.includes("veg") || text.includes("diet")) {
    return "Try two vegetarian days each week and avoid food waste. This can significantly reduce your food-related emissions.";
  }
  if (text.includes("electricity") || text.includes("ac") || text.includes("power")) {
    return "Cut AC usage by 1 hour/day, use natural ventilation, and unplug idle chargers to lower electricity emissions.";
  }
  if (text.includes("tree") || text.includes("offset")) {
    if (!latest) {
      return "Log your first footprint and I will calculate how many trees are needed to offset it.";
    }
    return `Your latest score needs about ${latest.trees} trees for offset. Reducing transport and AC usage lowers this quickly.`;
  }
  if (text.includes("campus")) {
    return `Campus carbon today is ${Number(campusToday).toFixed(2)} kg CO2. Encourage classmates to use public transport for a visible drop.`;
  }
  if (text.includes("xp") || text.includes("level") || text.includes("badge")) {
    return `You are ${level} with ${userData.xp} XP. Complete today's challenge: "${challenge.text}" (${challengeDone ? "already done" : "pending"}).`;
  }
  if (text.includes("score") || text.includes("improve") || text.includes("reduce")) {
    if (!latest) {
      return "Calculate your first score and I will give a personalized reduction plan.";
    }
    return `Latest score: ${latest.score.toFixed(2)} (${latest.level}). Average: ${average.toFixed(2)}. Priority action: ${latest.transport === "car" ? "switch commute mode" : "optimize electricity + food mix"}.`;
  }
  return "Start with small actions: fewer car trips, smarter electricity use, and more plant-based meals. Consistency beats one-time changes.";
}

function hasLlmKey() {
  return (
    typeof LLM_CONFIG.apiKey === "string" &&
    LLM_CONFIG.apiKey.length > 20 &&
    !LLM_CONFIG.apiKey.includes("PASTE_YOUR_FREE_LLM_API_KEY_HERE")
  );
}

function buildChatContextPrompt() {
  const userData = getUserData(appState.currentUser);
  const latest = userData.history[0];
  const average = userData.history.length
    ? userData.history.reduce((sum, item) => sum + item.score, 0) / userData.history.length
    : 0;
  const campusMeter = safeGetJSON(STORAGE_KEYS.CAMPUS, { date: getTodayDateKey(), total: 0 });
  const campusToday = campusMeter.date === getTodayDateKey() ? campusMeter.total : 0;

  return [
    `User: ${appState.currentUser || "student"}`,
    `Eco level: ${getLevelFromXP(userData.xp)}, XP: ${userData.xp}`,
    `Latest carbon score: ${latest ? `${latest.score.toFixed(2)} (${latest.level})` : "No entries yet"}`,
    `Average carbon score: ${average.toFixed(2)}`,
    `Campus carbon today: ${Number(campusToday).toFixed(2)} kg CO2`
  ].join("\n");
}

function getLlmMessages() {
  const recentHistory = appState.chatHistory.slice(-12);
  return [
    {
      role: "system",
      content:
        "You are EcoPulse Climate Copilot. Answer any student question clearly and directly. For carbon/sustainability questions, give practical steps with measurable actions. Keep answers concise and useful."
    },
    {
      role: "system",
      content: `Current app context:\n${buildChatContextPrompt()}`
    },
    ...recentHistory
  ];
}

function extractLlmText(payload) {
  const content = payload?.choices?.[0]?.message?.content;
  if (typeof content === "string") {
    return content.trim();
  }
  if (Array.isArray(content)) {
    const merged = content
      .map((part) => {
        if (typeof part === "string") {
          return part;
        }
        return part?.text || "";
      })
      .join("")
      .trim();
    return merged;
  }
  return "";
}

function addTypingIndicator() {
  const token = `typing_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  [refs.chatMessages, refs.floatingChatMessages].forEach((container) => {
    if (!container) {
      return;
    }
    const bubble = document.createElement("div");
    bubble.className = "chat-bubble bot";
    bubble.dataset.typingToken = token;
    bubble.textContent = "Thinking...";
    container.appendChild(bubble);
    container.scrollTop = container.scrollHeight;
  });
  return token;
}

function removeTypingIndicator(token) {
  document.querySelectorAll(`[data-typing-token="${token}"]`).forEach((node) => node.remove());
}

async function fetchLlmResponse() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 25000);
  const headers = {
    "Content-Type": "application/json",
    Authorization: `Bearer ${LLM_CONFIG.apiKey}`
  };

  const safeOrigin =
    typeof window.location.origin === "string" && window.location.origin.startsWith("http")
      ? window.location.origin
      : "http://localhost";
  if (LLM_CONFIG.endpoint.includes("openrouter.ai")) {
    headers["HTTP-Referer"] = safeOrigin;
    headers["X-Title"] = LLM_CONFIG.appName;
  }

  let response;
  try {
    response = await fetch(LLM_CONFIG.endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: LLM_CONFIG.model,
        messages: getLlmMessages(),
        temperature: LLM_CONFIG.temperature,
        max_tokens: LLM_CONFIG.maxTokens
      }),
      signal: controller.signal
    });
  } finally {
    clearTimeout(timeout);
  }

  if (!response.ok) {
    let details = "";
    try {
      const errorPayload = await response.json();
      details =
        errorPayload?.error?.message ||
        errorPayload?.message ||
        JSON.stringify(errorPayload);
    } catch {
      details = await response.text();
    }
    throw new Error(`LLM ${response.status}: ${details || "request failed"}`);
  }

  const data = await response.json();
  const text = extractLlmText(data);
  if (!text) {
    throw new Error("Empty LLM response");
  }
  return text;
}

async function submitChatPrompt(text) {
  if (!text) {
    return;
  }
  if (appState.chatInFlight) {
    addChatMessage("One response is already in progress. Please wait a moment.", "bot");
    return;
  }

  appState.chatHistory.push({ role: "user", content: text });
  addChatMessage(text, "user");
  const typingToken = addTypingIndicator();
  appState.chatInFlight = true;

  try {
    let responseText = "";
    if (hasLlmKey()) {
      responseText = await fetchLlmResponse();
    } else {
      responseText =
        `${getFallbackCoachResponse(text)}\n\n(LLM key not configured yet. Add your key in LLM_CONFIG.apiKey in script.js.)`;
    }
    addChatMessage(responseText, "bot");
    appState.chatHistory.push({ role: "assistant", content: responseText });
    appState.chatHistory = appState.chatHistory.slice(-16);
  } catch (error) {
    const reason = typeof error?.message === "string" ? error.message : "Unknown API error";
    const fallback = `${getFallbackCoachResponse(text)}\n\n(Live LLM request failed: ${reason}. Fallback mode active.)`;
    addChatMessage(fallback, "bot");
    appState.chatHistory.push({ role: "assistant", content: fallback });
    appState.chatHistory = appState.chatHistory.slice(-16);
  } finally {
    appState.chatInFlight = false;
    removeTypingIndicator(typingToken);
  }
}

function handleChat(event) {
  event.preventDefault();
  const text = refs.chatInput.value.trim();
  if (!text) {
    return;
  }
  void submitChatPrompt(text);
  refs.chatInput.value = "";
}

function handleFloatingChat(event) {
  event.preventDefault();
  const text = refs.floatingChatInput.value.trim();
  if (!text) {
    return;
  }
  void submitChatPrompt(text);
  refs.floatingChatInput.value = "";
}

function handleQuickChatAction(event) {
  const button = event.target.closest(".quick-chat-btn");
  if (!button) {
    return;
  }
  const query = button.dataset.query || "";
  if (!query) {
    return;
  }
  setFloatingChatOpen(true);
  void submitChatPrompt(query);
}

function getAqiPreferences() {
  const city = localStorage.getItem(STORAGE_KEYS.AQI_CITY) || "Delhi";
  const apiKey = OPENWEATHER_API_KEY;
  return { city, apiKey };
}

function ensureAQISeedInputs() {
  const { city } = getAqiPreferences();
  refs.cityInput.value = city;
}

function getAqiCategory(aqi) {
  if (aqi <= 50) {
    return "Good";
  }
  if (aqi <= 100) {
    return "Moderate";
  }
  if (aqi <= 150) {
    return "Unhealthy for Sensitive Groups";
  }
  if (aqi <= 200) {
    return "Unhealthy";
  }
  if (aqi <= 300) {
    return "Very Unhealthy";
  }
  return "Hazardous";
}

function getAqiGuidance(aqi) {
  if (aqi <= 50) {
    return "Air quality is good today. Walking and cycling are ideal choices.";
  }
  if (aqi <= 100) {
    return "Air quality is moderate. Limit prolonged outdoor activity near heavy traffic.";
  }
  if (aqi <= 150) {
    return "Sensitive groups should reduce outdoor exertion. Prefer cleaner commute options.";
  }
  if (aqi <= 200) {
    return "Air is unhealthy. Avoid unnecessary outdoor exposure and skip high-traffic routes.";
  }
  if (aqi <= 300) {
    return "Very unhealthy air. Minimize outdoor activity and avoid vehicle emissions today.";
  }
  return "Hazardous air quality. Stay indoors as much as possible and avoid pollution exposure.";
}

function pm25ToUsAqi(pm25Input) {
  const pm25 = Math.max(0, Math.floor(pm25Input * 10) / 10);
  const breakpoints = [
    { cLow: 0.0, cHigh: 12.0, iLow: 0, iHigh: 50 },
    { cLow: 12.1, cHigh: 35.4, iLow: 51, iHigh: 100 },
    { cLow: 35.5, cHigh: 55.4, iLow: 101, iHigh: 150 },
    { cLow: 55.5, cHigh: 150.4, iLow: 151, iHigh: 200 },
    { cLow: 150.5, cHigh: 250.4, iLow: 201, iHigh: 300 },
    { cLow: 250.5, cHigh: 350.4, iLow: 301, iHigh: 400 },
    { cLow: 350.5, cHigh: 500.4, iLow: 401, iHigh: 500 }
  ];

  const bp = breakpoints.find((item) => pm25 >= item.cLow && pm25 <= item.cHigh) || breakpoints[breakpoints.length - 1];
  const aqi =
    ((bp.iHigh - bp.iLow) / (bp.cHigh - bp.cLow)) * (Math.min(pm25, bp.cHigh) - bp.cLow) + bp.iLow;
  return Math.round(Math.max(0, Math.min(500, aqi)));
}

function mapOpenWeatherIndexToApproxAqi(index) {
  const mapping = { 1: 35, 2: 75, 3: 125, 4: 180, 5: 300 };
  return mapping[index] || 125;
}

async function fetchAqiFromApi(city, apiKey) {
  const geoRes = await fetch(
    `https://api.openweathermap.org/geo/1.0/direct?q=${encodeURIComponent(city)}&limit=1&appid=${apiKey}`
  );
  const geoData = await geoRes.json();
  if (!geoData?.length) {
    throw new Error("City not found");
  }

  const { lat, lon, name } = geoData[0];

  const [weatherRes, airRes] = await Promise.all([
    fetch(
      `https://api.openweathermap.org/data/2.5/weather?lat=${lat}&lon=${lon}&units=metric&appid=${apiKey}`
    ),
    fetch(`https://api.openweathermap.org/data/2.5/air_pollution?lat=${lat}&lon=${lon}&appid=${apiKey}`)
  ]);

  const weatherData = await weatherRes.json();
  const airData = await airRes.json();

  const weather = weatherData?.weather?.[0]?.main || "Unknown";
  const pm25 = airData?.list?.[0]?.components?.pm2_5;
  const openWeatherIndex = airData?.list?.[0]?.main?.aqi || 3;
  const aqi = typeof pm25 === "number" ? pm25ToUsAqi(pm25) : mapOpenWeatherIndexToApproxAqi(openWeatherIndex);

  return {
    city: name,
    weather,
    aqi,
    category: getAqiCategory(aqi),
    message: getAqiGuidance(aqi),
    pm25: typeof pm25 === "number" ? pm25.toFixed(1) : "N/A"
  };
}

function generateSimulatedAqi(city) {
  const weatherOptions = ["Clouds", "Clear", "Haze", "Rain"];
  const weather = weatherOptions[Math.floor(Math.random() * weatherOptions.length)];
  const aqi = Math.floor(Math.random() * 170) + 35;

  return {
    city,
    weather,
    aqi,
    category: getAqiCategory(aqi),
    message: `${getAqiGuidance(aqi)} (Simulated data)`,
    pm25: "Simulated"
  };
}

function renderAqiResult(data) {
  refs.aqiCity.textContent = data.city;
  refs.aqiWeather.textContent = data.weather;
  refs.aqiValue.textContent = `${data.aqi} (${data.category})`;
  refs.aqiMessage.textContent = `${data.message} PM2.5: ${data.pm25}`;
  refs.aqiUpdatedAt.textContent = new Date().toLocaleTimeString();
  appState.aqiLastUpdatedAt = Date.now();
  refs.aqiLiveStatus.textContent = `Live updates: ${data.source} | next in ${Math.floor(AQI_REFRESH_MS / 1000)}s`;
}

function updateAqiCountdownLabel() {
  if (!appState.currentUser || !appState.aqiTimer || !appState.aqiLastUpdatedAt) {
    return;
  }
  const elapsed = Date.now() - appState.aqiLastUpdatedAt;
  const remaining = Math.max(0, Math.ceil((AQI_REFRESH_MS - elapsed) / 1000));
  const currentText = refs.aqiLiveStatus.textContent || "";
  const source = currentText.split("|")[0].trim() || "Live updates";
  refs.aqiLiveStatus.textContent = `${source} | next in ${remaining}s`;
}

async function fetchAndRenderAqi(city, apiKey) {
  if (appState.aqiRequestInFlight) {
    return;
  }
  appState.aqiRequestInFlight = true;
  refs.aqiLiveStatus.textContent = "Live updates: refreshing...";
  try {
    if (!apiKey) {
      const simulated = generateSimulatedAqi(city);
      renderAqiResult({ ...simulated, source: "simulation mode" });
      return;
    }

    const result = await fetchAqiFromApi(city, apiKey);
    renderAqiResult({ ...result, source: "OpenWeather live" });
  } catch (error) {
    const simulated = generateSimulatedAqi(city);
    const reason = typeof error?.message === "string" ? error.message.slice(0, 60) : "api error";
    renderAqiResult({ ...simulated, source: `simulation fallback (${reason})` });
  } finally {
    appState.aqiRequestInFlight = false;
  }
}

function startLiveAqiUpdates(immediate = true) {
  if (!appState.currentUser) {
    return;
  }
  stopLiveAqiUpdates();
  ensureAQISeedInputs();
  const { city, apiKey } = getAqiPreferences();
  if (immediate) {
    void fetchAndRenderAqi(city, apiKey);
  }
  appState.aqiTimer = setInterval(() => {
    const prefs = getAqiPreferences();
    void fetchAndRenderAqi(prefs.city, prefs.apiKey);
  }, AQI_REFRESH_MS);
  appState.aqiHeartbeatTimer = setInterval(updateAqiCountdownLabel, 1000);
}

function stopLiveAqiUpdates() {
  if (appState.aqiTimer) {
    clearInterval(appState.aqiTimer);
    appState.aqiTimer = null;
  }
  if (appState.aqiHeartbeatTimer) {
    clearInterval(appState.aqiHeartbeatTimer);
    appState.aqiHeartbeatTimer = null;
  }
}

async function handleAqiFetch(event) {
  event.preventDefault();
  const city = refs.cityInput.value.trim() || "Delhi";
  localStorage.setItem(STORAGE_KEYS.AQI_CITY, city);
  startLiveAqiUpdates(true);
}

function handleChallengeClick(event) {
  const button = event.target.closest(".challenge-complete-btn");
  if (!button) {
    return;
  }
  const id = button.dataset.id;
  completeChallenge(id);
}

function registerEvents() {
  refs.loginTab.addEventListener("click", () => switchAuthTab("login"));
  refs.signupTab.addEventListener("click", () => switchAuthTab("signup"));
  refs.loginForm.addEventListener("submit", handleLogin);
  refs.signupForm.addEventListener("submit", handleSignup);

  refs.logoutBtn.addEventListener("click", logoutUser);

  refs.navButtons.forEach((button) => {
    button.addEventListener("click", () => {
      showSection(button.dataset.section);
      refs.sidebarNav.classList.remove("open");
    });
  });

  refs.mobileNavToggle.addEventListener("click", () => {
    refs.sidebarNav.classList.toggle("open");
  });

  refs.calculatorForm.addEventListener("submit", handleCalculatorSubmit);
  refs.chatForm.addEventListener("submit", handleChat);
  refs.floatingChatForm.addEventListener("submit", handleFloatingChat);
  refs.floatingChatToggle.addEventListener("click", () => setFloatingChatOpen(true));
  refs.floatingChatClose.addEventListener("click", () => setFloatingChatOpen(false));
  refs.floatingChatQuickActions.addEventListener("click", handleQuickChatAction);
  refs.aqiForm.addEventListener("submit", handleAqiFetch);
  refs.cityInput.addEventListener("change", () => {
    const city = refs.cityInput.value.trim();
    if (!city) {
      return;
    }
    localStorage.setItem(STORAGE_KEYS.AQI_CITY, city);
    startLiveAqiUpdates(true);
  });
  refs.challengeList.addEventListener("click", handleChallengeClick);
  refs.completeChallengeBtn.addEventListener("click", () => {
    completeChallenge(refs.completeChallengeBtn.dataset.id);
  });

  document.addEventListener("visibilitychange", () => {
    if (!appState.currentUser) {
      return;
    }
    if (document.visibilityState === "visible") {
      startLiveAqiUpdates(true);
    }
  });

  window.addEventListener("focus", () => {
    if (!appState.currentUser) {
      return;
    }
    startLiveAqiUpdates(true);
  });
}

function bootSession() {
  const savedUser = localStorage.getItem(STORAGE_KEYS.CURRENT_USER);
  const users = getUsers();
  if (savedUser && users.includes(savedUser)) {
    setCurrentUser(savedUser);
    return;
  }
  switchAuthTab("login");
}

function init() {
  applyPerformanceMode();
  registerEvents();
  bootSession();
}

init();
