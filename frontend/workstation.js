const state = {
  role: "receiver",
  inspectorName: "质检员 A",
  data: null
};

const categoryLabels = {
  phone: "手机",
  laptop: "笔记本",
  camera: "相机",
  console: "游戏机",
  tablet: "平板",
  headphone: "耳机"
};

const priorityLabels = {
  high: "高优先级",
  medium: "中优先级",
  low: "低优先级"
};

const els = {
  roleTabs: document.querySelectorAll(".ws-role-tab"),
  inspectorInput: document.querySelector("#inspectorInput"),
  inspectorName: document.querySelector("#inspectorName"),
  todayCompleted: document.querySelector("#todayCompleted"),
  refreshBtn: document.querySelector("#refreshBtn"),
  receiverView: document.querySelector("#receiverView"),
  inspectorView: document.querySelector("#inspectorView"),
  toStoreList: document.querySelector("#toStoreList"),
  toHandoverList: document.querySelector("#toHandoverList"),
  toStoreCount: document.querySelector("#toStoreCount"),
  toHandoverCount: document.querySelector("#toHandoverCount"),
  myTasksList: document.querySelector("#myTasksList"),
  availableList: document.querySelector("#availableList"),
  myTasksCount: document.querySelector("#myTasksCount"),
  availableCount: document.querySelector("#availableCount"),
  toast: document.querySelector("#toast")
};

function dateText(value) {
  if (!value) return "-";
  return new Date(value).toLocaleString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit"
  });
}

function showToast(message) {
  els.toast.textContent = message;
  els.toast.classList.add("show");
  window.clearTimeout(showToast.timer);
  showToast.timer = window.setTimeout(() => els.toast.classList.remove("show"), 2200);
}

async function api(path, options = {}) {
  const response = await fetch(path, {
    headers: { "Content-Type": "application/json" },
    ...options
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.error || "请求失败");
  }
  return data;
}

function taskCard(device, type) {
  const category = categoryLabels[device.category] || device.category;
  const priority = device.priority || "medium";
  const priorityLabel = priorityLabels[priority] || "中优先级";

  let actions = "";
  if (type === "available") {
    actions = `
      <div class="ws-task-actions">
        <button class="ws-task-btn primary" data-action="claim" data-id="${device.id}">领取任务</button>
      </div>
    `;
  } else if (type === "myTasks") {
    actions = `
      <div class="ws-task-actions">
        <button class="ws-task-btn primary" data-action="process" data-id="${device.id}">开始质检</button>
        <button class="ws-task-btn secondary" data-action="release" data-id="${device.id}">释放</button>
      </div>
    `;
  } else if (type === "toStore") {
    actions = `
      <div class="ws-task-actions">
        <button class="ws-task-btn primary" data-action="store" data-id="${device.id}">入库上架</button>
      </div>
    `;
  } else if (type === "toHandover") {
    actions = `
      <div class="ws-task-actions">
        <button class="ws-task-btn primary" data-action="handover" data-id="${device.id}">查看详情</button>
      </div>
    `;
  }

  return `
    <div class="ws-task-card priority-${priority}" data-id="${device.id}">
      <div class="ws-task-card-header">
        <span class="ws-task-code">${device.code}</span>
        <span class="ws-task-priority">${priorityLabel}</span>
      </div>
      <div class="ws-task-category">${category} · ${device.brand} ${device.model}</div>
      <div class="ws-task-device-name">客户：${device.ownerName}</div>
      <div class="ws-task-meta">
        <span class="ws-task-time">🕐 ${dateText(device.createdAt)}</span>
        <span>预期价 ￥${Number(device.expectedPrice || 0).toLocaleString()}</span>
      </div>
      ${actions}
    </div>
  `;
}

function emptyState(text) {
  return `
    <div class="ws-empty">
      <div class="ws-empty-icon">📭</div>
      <p>${text}</p>
    </div>
  `;
}

function renderReceiverView(data) {
  const toStore = data.toStore || [];
  const toHandover = data.toHandover || [];

  els.toStoreCount.textContent = `${toStore.length} 台`;
  els.toHandoverCount.textContent = `${toHandover.length} 台`;

  els.toStoreList.innerHTML = toStore.length
    ? toStore.map((d) => taskCard(d, "toStore")).join("")
    : emptyState("暂无待入库设备");

  els.toHandoverList.innerHTML = toHandover.length
    ? toHandover.map((d) => taskCard(d, "toHandover")).join("")
    : emptyState("暂无待移交设备");
}

function renderInspectorView(data) {
  const myTasks = data.myTasks || [];
  const available = data.available || [];

  els.myTasksCount.textContent = `${myTasks.length} 台`;
  els.availableCount.textContent = `${available.length} 台`;

  els.myTasksList.innerHTML = myTasks.length
    ? myTasks.map((d) => taskCard(d, "myTasks")).join("")
    : emptyState("暂无待处理任务，快去领取吧");

  els.availableList.innerHTML = available.length
    ? available.map((d) => taskCard(d, "available")).join("")
    : emptyState("任务池已空，辛苦了！");
}

function renderStats(data) {
  els.todayCompleted.textContent = data.completedToday || 0;
}

async function loadTasks() {
  try {
    const params = new URLSearchParams();
    params.set("role", state.role);
    if (state.role === "inspector") {
      params.set("inspector", state.inspectorName);
    }

    const data = await api(`/api/workstation/tasks?${params.toString()}`);
    state.data = data;

    renderStats(data);

    if (state.role === "receiver") {
      renderReceiverView(data);
    } else {
      renderInspectorView(data);
    }
  } catch (error) {
    showToast(error.message);
  }
}

async function claimTask(id) {
  try {
    await api(`/api/workstation/tasks/${id}/claim`, {
      method: "POST",
      body: JSON.stringify({ inspector: state.inspectorName })
    });
    showToast("任务领取成功");
    await loadTasks();
  } catch (error) {
    showToast(error.message);
  }
}

async function releaseTask(id) {
  try {
    await api(`/api/workstation/tasks/${id}/release`, {
      method: "POST",
      body: JSON.stringify({ inspector: state.inspectorName })
    });
    showToast("任务已释放");
    await loadTasks();
  } catch (error) {
    showToast(error.message);
  }
}

function openDeviceDetail(id, action) {
  const url = `./index.html?deviceId=${id}&action=${action}`;
  window.open(url, "_blank");
}

function handleCardClick(event) {
  const card = event.target.closest(".ws-task-card");
  if (!card) return;

  const deviceId = card.dataset.id;
  const actionBtn = event.target.closest("[data-action]");

  if (actionBtn) {
    event.stopPropagation();
    const action = actionBtn.dataset.action;

    switch (action) {
      case "claim":
        claimTask(deviceId);
        break;
      case "release":
        releaseTask(deviceId);
        break;
      case "process":
      case "store":
      case "handover":
        openDeviceDetail(deviceId, action);
        break;
    }
    return;
  }

  openDeviceDetail(deviceId, state.role === "receiver" ? "view" : "process");
}

function switchRole(role) {
  state.role = role;

  els.roleTabs.forEach((tab) => {
    tab.classList.toggle("active", tab.dataset.role === role);
  });

  if (role === "receiver") {
    els.receiverView.style.display = "grid";
    els.inspectorView.style.display = "none";
    els.inspectorInput.style.display = "none";
  } else {
    els.receiverView.style.display = "none";
    els.inspectorView.style.display = "grid";
    els.inspectorInput.style.display = "block";
  }

  loadTasks();
}

els.roleTabs.forEach((tab) => {
  tab.addEventListener("click", () => switchRole(tab.dataset.role));
});

els.inspectorName.addEventListener("change", (event) => {
  state.inspectorName = event.target.value.trim() || "质检员 A";
  if (state.role === "inspector") {
    loadTasks();
  }
});

els.inspectorName.addEventListener("blur", (event) => {
  state.inspectorName = event.target.value.trim() || "质检员 A";
  if (state.role === "inspector") {
    loadTasks();
  }
});

els.refreshBtn.addEventListener("click", () => {
  loadTasks();
  showToast("已刷新");
});

els.toStoreList.addEventListener("click", handleCardClick);
els.toHandoverList.addEventListener("click", handleCardClick);
els.myTasksList.addEventListener("click", handleCardClick);
els.availableList.addEventListener("click", handleCardClick);

setInterval(() => {
  loadTasks();
}, 30000);

loadTasks();
