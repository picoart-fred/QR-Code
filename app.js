const state = {
  type: "text",
  qr: null,
  logo: null,
  logoUrl: "",
};

const elements = {
  tabs: document.querySelectorAll(".type-tab"),
  panels: document.querySelectorAll(".form-panel"),
  content: document.querySelector("#contentInput"),
  charCount: document.querySelector("#charCount"),
  wifiName: document.querySelector("#wifiName"),
  wifiPassword: document.querySelector("#wifiPassword"),
  wifiSecurity: document.querySelector("#wifiSecurity"),
  wifiHidden: document.querySelector("#wifiHidden"),
  emailAddress: document.querySelector("#emailAddress"),
  emailSubject: document.querySelector("#emailSubject"),
  emailBody: document.querySelector("#emailBody"),
  foreground: document.querySelector("#foregroundColor"),
  foregroundHex: document.querySelector("#foregroundHex"),
  background: document.querySelector("#backgroundColor"),
  backgroundHex: document.querySelector("#backgroundHex"),
  size: document.querySelector("#sizeSelect"),
  errorLevel: document.querySelector("#errorLevel"),
  logoInput: document.querySelector("#logoInput"),
  logoLabel: document.querySelector("#logoLabel"),
  removeLogo: document.querySelector("#removeLogo"),
  canvas: document.querySelector("#qrCanvas"),
  emptyState: document.querySelector("#emptyState"),
  currentSpecs: document.querySelector("#currentSpecs"),
  reset: document.querySelector("#resetButton"),
  downloadPng: document.querySelector("#downloadPng"),
  downloadSvg: document.querySelector("#downloadSvg"),
  toast: document.querySelector("#toast"),
};

function escapeWifi(value) {
  return value.replace(/([\\;,":])/g, "\\$1");
}

function getContent() {
  if (state.type === "wifi") {
    const name = elements.wifiName.value.trim();
    if (!name) return "";
    const password = escapeWifi(elements.wifiPassword.value);
    const security = elements.wifiSecurity.value;
    return `WIFI:T:${security};S:${escapeWifi(name)};P:${password};H:${elements.wifiHidden.checked ? "true" : "false"};;`;
  }

  if (state.type === "email") {
    const address = elements.emailAddress.value.trim();
    if (!address) return "";
    const params = new URLSearchParams();
    if (elements.emailSubject.value) params.set("subject", elements.emailSubject.value);
    if (elements.emailBody.value) params.set("body", elements.emailBody.value);
    const query = params.toString();
    return `mailto:${address}${query ? `?${query}` : ""}`;
  }

  return elements.content.value.trim();
}

function validHex(value) {
  return /^#[0-9a-f]{6}$/i.test(value);
}

function createQr() {
  const content = getContent();
  if (!content || typeof qrcode === "undefined") {
    state.qr = null;
    showEmpty(true);
    return;
  }

  try {
    const qr = qrcode(0, elements.errorLevel.value);
    qr.addData(content);
    qr.make();
    state.qr = qr;
    showEmpty(false);
    renderCanvas();
  } catch (error) {
    state.qr = null;
    showEmpty(true);
    showToast("内容过长，请精简后重试");
  }
}

function renderCanvas() {
  if (!state.qr) return;

  const canvas = elements.canvas;
  const ctx = canvas.getContext("2d");
  const size = Number(elements.size.value);
  const count = state.qr.getModuleCount();
  const marginModules = 4;
  const totalModules = count + marginModules * 2;
  const cell = size / totalModules;

  canvas.width = size;
  canvas.height = size;
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = elements.background.value;
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = elements.foreground.value;

  for (let row = 0; row < count; row += 1) {
    for (let col = 0; col < count; col += 1) {
      if (!state.qr.isDark(row, col)) continue;
      const x1 = Math.round((col + marginModules) * cell);
      const y1 = Math.round((row + marginModules) * cell);
      const x2 = Math.round((col + marginModules + 1) * cell);
      const y2 = Math.round((row + marginModules + 1) * cell);
      ctx.fillRect(x1, y1, x2 - x1, y2 - y1);
    }
  }

  if (state.logo) {
    const logoSize = Math.round(size * 0.19);
    const padding = Math.round(size * 0.014);
    const x = Math.round((size - logoSize) / 2);
    const y = Math.round((size - logoSize) / 2);
    const radius = Math.round(size * 0.018);

    ctx.fillStyle = elements.background.value;
    roundedRect(ctx, x - padding, y - padding, logoSize + padding * 2, logoSize + padding * 2, radius);
    ctx.fill();
    ctx.save();
    roundedRect(ctx, x, y, logoSize, logoSize, radius * 0.65);
    ctx.clip();
    ctx.drawImage(state.logo, x, y, logoSize, logoSize);
    ctx.restore();
  }
}

function roundedRect(ctx, x, y, width, height, radius) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, radius);
}

function showEmpty(isEmpty) {
  elements.emptyState.hidden = !isEmpty;
  elements.canvas.style.opacity = isEmpty ? "0" : "1";
}

function updateSpecs() {
  const levels = { L: "低", M: "中", Q: "高", H: "最高" };
  elements.currentSpecs.textContent =
    `${elements.size.value} × ${elements.size.value} px · ${levels[elements.errorLevel.value]}容错`;
}

function update() {
  elements.charCount.textContent = elements.content.value.length;
  updateSpecs();
  createQr();
}

function switchType(type) {
  state.type = type;
  elements.tabs.forEach((tab) => tab.classList.toggle("active", tab.dataset.type === type));
  elements.panels.forEach((panel) => panel.classList.toggle("active", panel.dataset.panel === type));
  update();
}

function syncColor(source, target) {
  target.value = source.value.toUpperCase();
  update();
}

function applyHex(source, target) {
  if (validHex(source.value)) {
    target.value = source.value;
    source.value = source.value.toUpperCase();
    update();
  }
}

function getSvg() {
  if (!state.qr) return "";
  const count = state.qr.getModuleCount();
  const margin = 4;
  const total = count + margin * 2;
  const path = [];

  for (let row = 0; row < count; row += 1) {
    for (let col = 0; col < count; col += 1) {
      if (state.qr.isDark(row, col)) {
        path.push(`M${col + margin},${row + margin}h1v1h-1z`);
      }
    }
  }

  let logoMarkup = "";
  if (state.logoUrl) {
    const logoSize = total * 0.19;
    const logoPos = (total - logoSize) / 2;
    const pad = total * 0.014;
    logoMarkup = `
      <rect x="${logoPos - pad}" y="${logoPos - pad}" width="${logoSize + pad * 2}" height="${logoSize + pad * 2}" rx="${total * 0.018}" fill="${elements.background.value}"/>
      <image href="${state.logoUrl}" x="${logoPos}" y="${logoPos}" width="${logoSize}" height="${logoSize}" preserveAspectRatio="xMidYMid slice"/>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" shape-rendering="crispEdges">
  <rect width="${total}" height="${total}" fill="${elements.background.value}"/>
  <path d="${path.join("")}" fill="${elements.foreground.value}"/>
  ${logoMarkup}
</svg>`;
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function downloadPng() {
  if (!state.qr) {
    showToast("请先输入要生成的内容");
    return;
  }
  elements.canvas.toBlob((blob) => {
    if (blob) downloadBlob(blob, "moma-qrcode.png");
  }, "image/png");
}

function downloadSvg() {
  const svg = getSvg();
  if (!svg) {
    showToast("请先输入要生成的内容");
    return;
  }
  downloadBlob(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }), "moma-qrcode.svg");
}

function loadLogo(file) {
  if (!file) return;
  if (file.size > 5 * 1024 * 1024) {
    showToast("图片请控制在 5MB 以内");
    return;
  }

  const reader = new FileReader();
  reader.onload = () => {
    const image = new Image();
    image.onload = () => {
      state.logo = image;
      state.logoUrl = reader.result;
      elements.logoLabel.textContent = file.name.length > 10
        ? `${file.name.slice(0, 8)}…`
        : file.name;
      elements.removeLogo.hidden = false;
      if (elements.errorLevel.value === "L" || elements.errorLevel.value === "M") {
        elements.errorLevel.value = "H";
      }
      update();
    };
    image.src = reader.result;
  };
  reader.readAsDataURL(file);
}

function removeLogo() {
  state.logo = null;
  state.logoUrl = "";
  elements.logoInput.value = "";
  elements.logoLabel.textContent = "选择图片";
  elements.removeLogo.hidden = true;
  update();
}

function resetAll() {
  state.type = "text";
  elements.content.value = "https://example.com";
  elements.wifiName.value = "";
  elements.wifiPassword.value = "";
  elements.wifiSecurity.value = "WPA";
  elements.wifiHidden.checked = false;
  elements.emailAddress.value = "";
  elements.emailSubject.value = "";
  elements.emailBody.value = "";
  elements.foreground.value = "#17211b";
  elements.foregroundHex.value = "#17211B";
  elements.background.value = "#ffffff";
  elements.backgroundHex.value = "#FFFFFF";
  elements.size.value = "1000";
  elements.errorLevel.value = "M";
  removeLogo();
  switchType("text");
  showToast("已恢复默认设置");
}

let toastTimer;
function showToast(message) {
  clearTimeout(toastTimer);
  elements.toast.textContent = message;
  elements.toast.classList.add("show");
  toastTimer = setTimeout(() => elements.toast.classList.remove("show"), 2200);
}

elements.tabs.forEach((tab) => tab.addEventListener("click", () => switchType(tab.dataset.type)));

[
  elements.content,
  elements.wifiName,
  elements.wifiPassword,
  elements.wifiSecurity,
  elements.wifiHidden,
  elements.emailAddress,
  elements.emailSubject,
  elements.emailBody,
  elements.size,
  elements.errorLevel,
].forEach((element) => {
  element.addEventListener(element.tagName === "SELECT" || element.type === "checkbox" ? "change" : "input", update);
});

elements.foreground.addEventListener("input", () => syncColor(elements.foreground, elements.foregroundHex));
elements.background.addEventListener("input", () => syncColor(elements.background, elements.backgroundHex));
elements.foregroundHex.addEventListener("change", () => applyHex(elements.foregroundHex, elements.foreground));
elements.backgroundHex.addEventListener("change", () => applyHex(elements.backgroundHex, elements.background));
elements.logoInput.addEventListener("change", (event) => loadLogo(event.target.files[0]));
elements.removeLogo.addEventListener("click", removeLogo);
elements.downloadPng.addEventListener("click", downloadPng);
elements.downloadSvg.addEventListener("click", downloadSvg);
elements.reset.addEventListener("click", resetAll);

window.addEventListener("load", () => {
  if (typeof qrcode === "undefined") {
    showToast("二维码组件加载失败，请检查网络后刷新");
    showEmpty(true);
    return;
  }
  update();
});
