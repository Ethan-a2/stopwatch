const clockModeBtn = document.querySelector("#clockModeBtn");
const stopwatchModeBtn = document.querySelector("#stopwatchModeBtn");
const clockPanel = document.querySelector("#clockPanel");
const stopwatchPanel = document.querySelector("#stopwatchPanel");
const lapsPanel = document.querySelector("#lapsPanel");
const currentTimeDisplay = document.querySelector("#currentTimeDisplay");
const currentDateDisplay = document.querySelector("#currentDateDisplay");
const timezoneDisplay = document.querySelector("#timezoneDisplay");
const analogClock = document.querySelector("#analogClock");
const display = document.querySelector("#display");
const statusBadge = document.querySelector("#statusBadge");
const startStopBtn = document.querySelector("#startStopBtn");
const lapBtn = document.querySelector("#lapBtn");
const resetBtn = document.querySelector("#resetBtn");
const copyBtn = document.querySelector("#copyBtn");
const lapsList = document.querySelector("#lapsList");
const emptyLaps = document.querySelector("#emptyLaps");

const state = {
  running: false,
  startedAt: 0,
  elapsedBeforeStart: 0,
  animationFrameId: 0,
  clockFrameId: 0,
  activeMode: "clock",
  laps: [],
};

const dateFormatter = new Intl.DateTimeFormat("zh-CN", {
  dateStyle: "full",
});

const timezoneName = Intl.DateTimeFormat().resolvedOptions().timeZone || "本地时区";
timezoneDisplay.textContent = timezoneName;

const unixOriginMilliseconds = performance.timeOrigin ?? Date.now() - performance.now();

function getElapsedMicroseconds(now = performance.now()) {
  const elapsedMs = state.running
    ? state.elapsedBeforeStart + now - state.startedAt
    : state.elapsedBeforeStart;

  return Math.max(0, Math.round(elapsedMs * 1000));
}

function formatMicroseconds(totalMicroseconds) {
  const microseconds = totalMicroseconds % 1000;
  const totalMilliseconds = Math.floor(totalMicroseconds / 1000);
  const milliseconds = totalMilliseconds % 1000;
  const totalSeconds = Math.floor(totalMilliseconds / 1000);
  const seconds = totalSeconds % 60;
  const totalMinutes = Math.floor(totalSeconds / 60);
  const minutes = totalMinutes % 60;
  const hours = Math.floor(totalMinutes / 60);

  return [
    String(hours).padStart(2, "0"),
    String(minutes).padStart(2, "0"),
    String(seconds).padStart(2, "0"),
  ].join(":") + `.${String(milliseconds).padStart(3, "0")}${String(microseconds).padStart(3, "0")}`;
}

function formatClockTime(totalMilliseconds) {
  const date = new Date(totalMilliseconds);
  const microsecondPart = Math.floor((totalMilliseconds % 1) * 1000);

  return [
    String(date.getHours()).padStart(2, "0"),
    String(date.getMinutes()).padStart(2, "0"),
    String(date.getSeconds()).padStart(2, "0"),
  ].join(":") + `.${String(date.getMilliseconds()).padStart(3, "0")}${String(microsecondPart).padStart(3, "0")}`;
}

function updateCurrentClock(now = performance.now()) {
  const totalMilliseconds = unixOriginMilliseconds + now;
  const date = new Date(totalMilliseconds);
  const millisecondsSinceMidnight =
    ((date.getHours() * 60 + date.getMinutes()) * 60 + date.getSeconds()) * 1000 +
    date.getMilliseconds() +
    (totalMilliseconds % 1);
  const seconds = millisecondsSinceMidnight / 1000;
  const minutes = seconds / 60;
  const hours = minutes / 60;

  currentTimeDisplay.value = formatClockTime(totalMilliseconds);
  currentDateDisplay.textContent = dateFormatter.format(date);
  analogClock.style.setProperty("--hour-angle", `${(hours % 12) * 30}deg`);
  analogClock.style.setProperty("--minute-angle", `${(minutes % 60) * 6}deg`);
  analogClock.style.setProperty("--second-angle", `${(seconds % 60) * 6}deg`);
  analogClock.style.setProperty("--subsecond-angle", `${(millisecondsSinceMidnight % 1000) * 0.36}deg`);

  state.clockFrameId = requestAnimationFrame(updateCurrentClock);
}

function updateDisplay(now) {
  display.value = formatMicroseconds(getElapsedMicroseconds(now));
}

function setMode(mode) {
  state.activeMode = mode;

  const isClockMode = mode === "clock";
  clockPanel.hidden = !isClockMode;
  stopwatchPanel.hidden = isClockMode;
  lapsPanel.hidden = isClockMode;

  clockModeBtn.classList.toggle("active", isClockMode);
  stopwatchModeBtn.classList.toggle("active", !isClockMode);
  clockModeBtn.setAttribute("aria-selected", String(isClockMode));
  stopwatchModeBtn.setAttribute("aria-selected", String(!isClockMode));
}

function tick(now) {
  updateDisplay(now);
  state.animationFrameId = requestAnimationFrame(tick);
}

function syncControls() {
  startStopBtn.textContent = state.running ? "暂停" : "开始";
  startStopBtn.classList.toggle("stop", state.running);
  lapBtn.disabled = !state.running;
  statusBadge.textContent = state.running ? "计时中" : state.elapsedBeforeStart > 0 ? "已暂停" : "待开始";
  statusBadge.classList.toggle("running", state.running);
  copyBtn.disabled = state.laps.length === 0;
}

function start() {
  if (state.running) {
    return;
  }

  state.running = true;
  state.startedAt = performance.now();
  state.animationFrameId = requestAnimationFrame(tick);
  syncControls();
}

function stop() {
  if (!state.running) {
    return;
  }

  state.elapsedBeforeStart = state.elapsedBeforeStart + performance.now() - state.startedAt;
  state.running = false;
  cancelAnimationFrame(state.animationFrameId);
  updateDisplay();
  syncControls();
}

function toggleStartStop() {
  if (state.running) {
    stop();
  } else {
    start();
  }
}

function reset() {
  cancelAnimationFrame(state.animationFrameId);
  state.running = false;
  state.startedAt = 0;
  state.elapsedBeforeStart = 0;
  state.animationFrameId = 0;
  state.laps = [];
  display.value = "00:00:00.000000";
  renderLaps();
  syncControls();
}

function addLap() {
  if (!state.running) {
    return;
  }

  const elapsedMicroseconds = getElapsedMicroseconds();
  const previousMicroseconds = state.laps.at(0)?.elapsedMicroseconds ?? 0;

  state.laps.unshift({
    index: state.laps.length + 1,
    elapsedMicroseconds,
    deltaMicroseconds: elapsedMicroseconds - previousMicroseconds,
  });

  renderLaps();
  syncControls();
}

function renderLaps() {
  lapsList.innerHTML = "";
  emptyLaps.hidden = state.laps.length > 0;

  state.laps.forEach((lap) => {
    const item = document.createElement("li");
    item.className = "lap-item";

    const meta = document.createElement("span");
    meta.className = "lap-meta";

    const index = document.createElement("span");
    index.className = "lap-index";
    index.textContent = `#${lap.index}`;

    const delta = document.createElement("span");
    delta.className = "lap-delta";
    delta.textContent = `间隔 +${formatMicroseconds(lap.deltaMicroseconds)}`;

    const time = document.createElement("span");
    time.className = "lap-time";
    time.textContent = formatMicroseconds(lap.elapsedMicroseconds);

    meta.append(index, delta);
    item.append(meta, time);
    lapsList.append(item);
  });
}

async function copyLaps() {
  if (state.laps.length === 0) {
    return;
  }

  const text = [...state.laps]
    .reverse()
    .map(
      (lap) =>
        `#${lap.index}\t${formatMicroseconds(lap.elapsedMicroseconds)}\t+${formatMicroseconds(lap.deltaMicroseconds)}`,
    )
    .join("\n");

  try {
    await navigator.clipboard.writeText(`序号\t时间\t间隔\n${text}`);
    copyBtn.textContent = "已复制";
    window.setTimeout(() => {
      copyBtn.textContent = "复制记录";
    }, 1400);
  } catch {
    window.alert("复制失败，请手动选择记录内容。此功能需要浏览器允许剪贴板权限。");
  }
}

startStopBtn.addEventListener("click", toggleStartStop);
lapBtn.addEventListener("click", addLap);
resetBtn.addEventListener("click", reset);
copyBtn.addEventListener("click", copyLaps);
clockModeBtn.addEventListener("click", () => setMode("clock"));
stopwatchModeBtn.addEventListener("click", () => setMode("stopwatch"));

document.addEventListener("keydown", (event) => {
  if (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement) {
    return;
  }

  const key = event.key.toLowerCase();

  if (key === " ") {
    event.preventDefault();
    if (state.activeMode === "stopwatch") {
      toggleStartStop();
    }
  }

  if (key === "l" && state.activeMode === "stopwatch") {
    addLap();
  }

  if (key === "r" && state.activeMode === "stopwatch") {
    reset();
  }
});

setMode("clock");
syncControls();
updateCurrentClock();
