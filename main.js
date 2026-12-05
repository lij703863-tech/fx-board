const API_URL = "https://open.er-api.com/v6/latest/CNY";
const CACHE_KEY = "fx-board-cny-v1";
const AUTO_REFRESH_MS = 5 * 60 * 1000;
const SNAPSHOT_TIME = "Sat, 05 Dec 2026 00:02:31 +0000";
const SNAPSHOT_NEXT = "Sun, 06 Dec 2026 00:19:41 +0000";

const CURRENCY_NAMES = {
  CNY: "人民币", HKD: "港币", USD: "美元", EUR: "欧元", JPY: "日元", GBP: "英镑",
  AUD: "澳大利亚元", SGD: "新加坡元", MOP: "澳门元", TWD: "新台币", KRW: "韩元",
  CAD: "加拿大元", CHF: "瑞士法郎", NZD: "新西兰元", THB: "泰铢", MYR: "马来西亚林吉特",
  IDR: "印尼盾", PHP: "菲律宾比索", VND: "越南盾", INR: "印度卢比", AED: "阿联酋迪拉姆",
  SAR: "沙特里亚尔", RUB: "俄罗斯卢布", BRL: "巴西雷亚尔", MXN: "墨西哥比索",
  ZAR: "南非兰特", SEK: "瑞典克朗", NOK: "挪威克朗", DKK: "丹麦克朗", PLN: "波兰兹罗提",
  CZK: "捷克克朗", HUF: "匈牙利福林", TRY: "土耳其里拉", ILS: "以色列新谢克尔",
  QAR: "卡塔尔里亚尔", KWD: "科威特第纳尔", BHD: "巴林第纳尔", EGP: "埃及镑",
  PKR: "巴基斯坦卢比", BDT: "孟加拉塔卡", LKR: "斯里兰卡卢比", NPR: "尼泊尔卢比",
  KZT: "哈萨克斯坦坚戈", UAH: "乌克兰格里夫纳", ARS: "阿根廷比索", CLP: "智利比索",
  COP: "哥伦比亚比索", PEN: "秘鲁索尔", ISK: "冰岛克朗", RON: "罗马尼亚列伊",
  BGN: "保加利亚列弗", HRK: "克罗地亚库纳", NGN: "尼日利亚奈拉", KES: "肯尼亚先令"
};

const POPULAR = ["HKD", "USD", "EUR", "JPY", "GBP", "MOP", "AUD", "SGD", "TWD", "KRW", "CAD", "CHF", "NZD", "THB", "MYR"];
const SNAPSHOT_RATES = {
  CNY: 1,
  HKD: 1.172616,
  USD: 0.149687,
  EUR: 0.138427,
  JPY: 24.07682,
  GBP: 0.115466,
  AUD: 0.227622,
  SGD: 0.193905,
  MOP: 1.207787
};

const state = {
  rates: { ...SNAPSHOT_RATES },
  amount: 100,
  from: "CNY",
  to: "HKD",
  dataTime: SNAPSHOT_TIME,
  nextUpdate: SNAPSHOT_NEXT,
  source: "snapshot",
  marketMode: "popular",
  search: "",
  loading: false,
  lastCheckedTime: 0
};

const $ = (id) => document.getElementById(id);
const dom = {
  statusDot: $("statusDot"), statusText: $("statusText"), refreshButton: $("refreshButton"),
  tickerTrack: $("tickerTrack"), marketTime: $("marketTime"), marketTimeNote: $("marketTimeNote"),
  notice: $("notice"), noticeText: $("noticeText"), noticeRetry: $("noticeRetry"),
  amountInput: $("amountInput"), amountCurrency: $("amountCurrency"), amountError: $("amountError"),
  fromCurrency: $("fromCurrency"), toCurrency: $("toCurrency"), swapButton: $("swapButton"),
  resultBlock: $("resultBlock"), resultCaption: $("resultCaption"), resultValue: $("resultValue"),
  resultCurrency: $("resultCurrency"), resultName: $("resultName"), directRate: $("directRate"),
  inverseRate: $("inverseRate"), copyButton: $("copyButton"), autoRefresh: $("autoRefresh"),
  lastChecked: $("lastChecked"), marketBase: $("marketBase"), currencySearch: $("currencySearch"),
  popularTab: $("popularTab"), allTab: $("allTab"), marketList: $("marketList"), emptyState: $("emptyState"),
  tablePair: $("tablePair"), tableFromHeading: $("tableFromHeading"), tableToHeading: $("tableToHeading"),
  amountTableBody: $("amountTableBody"), nextUpdate: $("nextUpdate"), toast: $("toast")
};

function currencyName(code) {
  return CURRENCY_NAMES[code] || code;
}

function parseProviderTime(value) {
  const timestamp = Date.parse(value);
  return Number.isFinite(timestamp) ? timestamp : 0;
}

function formatDateTime(value) {
  const timestamp = parseProviderTime(value);
  if (!timestamp) return "时间未知";
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai", month: "2-digit", day: "2-digit",
    hour: "2-digit", minute: "2-digit", hour12: false
  }).format(new Date(timestamp)).replaceAll("/", "-");
}

function formatClock(date) {
  return new Intl.DateTimeFormat("zh-CN", {
    timeZone: "Asia/Shanghai", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false
  }).format(date);
}

function formatRate(value) {
  if (!Number.isFinite(value)) return "—";
  const absolute = Math.abs(value);
  const maximumFractionDigits = absolute >= 100 ? 2 : absolute >= 1 ? 6 : 8;
  return new Intl.NumberFormat("zh-CN", { maximumFractionDigits }).format(value);
}

function formatResult(value) {
  if (!Number.isFinite(value)) return "—";
  const absolute = Math.abs(value);
  const maximumFractionDigits = absolute >= 1000 ? 2 : absolute >= 1 ? 4 : 6;
  return new Intl.NumberFormat("zh-CN", { maximumFractionDigits }).format(value);
}

function getRate(from = state.from, to = state.to) {
  const fromRate = state.rates[from];
  const toRate = state.rates[to];
  if (!Number.isFinite(fromRate) || !Number.isFinite(toRate) || fromRate <= 0) return NaN;
  return toRate / fromRate;
}

function setStatus(mode, text) {
  dom.statusText.textContent = text;
  dom.statusDot.className = "status-dot";
  if (mode === "connecting") dom.statusDot.classList.add("is-connecting");
  if (mode === "warning") dom.statusDot.classList.add("is-warning");
  if (mode === "error") dom.statusDot.classList.add("is-error");
}

function showToast(message) {
  window.clearTimeout(showToast.timer);
  dom.toast.textContent = message;
  dom.toast.hidden = false;
  showToast.timer = window.setTimeout(() => { dom.toast.hidden = true; }, 2400);
}

function sourceLabel() {
  if (state.source === "live") return "免费公开行情 · 北京时间";
  if (state.source === "cache") return "此浏览器的缓存行情 · 北京时间";
  return "内置离线快照 · 等待联网更新";
}

function renderDataMeta() {
  dom.marketTime.textContent = formatDateTime(state.dataTime);
  dom.marketTimeNote.textContent = sourceLabel();
  dom.nextUpdate.textContent = state.nextUpdate ? `${formatDateTime(state.nextUpdate)}（预计）` : "由数据源返回";
}

function renderOptions() {
  const popularSet = new Set(POPULAR);
  const codes = Object.keys(state.rates).sort((a, b) => {
    if (a === "CNY") return -1;
    if (b === "CNY") return 1;
    if (popularSet.has(a) && popularSet.has(b)) return POPULAR.indexOf(a) - POPULAR.indexOf(b);
    if (popularSet.has(a)) return -1;
    if (popularSet.has(b)) return 1;
    return a.localeCompare(b);
  });

  for (const select of [dom.fromCurrency, dom.toCurrency]) {
    const current = select === dom.fromCurrency ? state.from : state.to;
    const fragment = document.createDocumentFragment();
    for (const code of codes) {
      const option = document.createElement("option");
      option.value = code;
      option.textContent = `${code} · ${currencyName(code)}`;
      fragment.append(option);
    }
    select.replaceChildren(fragment);
    select.value = current;
  }
}

function animateResult() {
  dom.resultBlock.classList.remove("is-updated");
  void dom.resultBlock.offsetWidth;
  dom.resultBlock.classList.add("is-updated");
}

function renderConverter(animate = false) {
  const validAmount = Number.isFinite(state.amount) && state.amount >= 0;
  const rate = getRate();
  const converted = validAmount ? state.amount * rate : NaN;

  dom.amountCurrency.textContent = state.from;
  dom.amountError.textContent = validAmount ? "" : "请输入大于或等于 0 的有效金额";
  dom.resultCaption.textContent = validAmount
    ? `${formatResult(state.amount)} ${currencyName(state.from)}可兑换`
    : "等待输入有效金额";
  dom.resultValue.textContent = formatResult(converted);
  dom.resultCurrency.textContent = state.to;
  dom.resultName.textContent = currencyName(state.to);
  dom.directRate.textContent = `1 ${state.from} = ${formatRate(rate)} ${state.to}`;
  dom.inverseRate.textContent = `1 ${state.to} = ${formatRate(1 / rate)} ${state.from}`;
  dom.copyButton.disabled = !Number.isFinite(converted);

  document.querySelectorAll("[data-amount]").forEach((button) => {
    button.classList.toggle("is-active", validAmount && Number(button.dataset.amount) === state.amount);
  });

  if (animate) animateResult();
}

function renderAmountTable() {
  const amounts = [100, 500, 1000, 5000, 10000];
  const rate = getRate();
  const fragment = document.createDocumentFragment();
  dom.tablePair.textContent = `${state.from} → ${state.to}`;
  dom.tableFromHeading.textContent = `${currencyName(state.from)}（${state.from}）`;
  dom.tableToHeading.textContent = `${currencyName(state.to)}（${state.to}）`;

  for (const amount of amounts) {
    const row = document.createElement("tr");
    const fromCell = document.createElement("td");
    const toCell = document.createElement("td");
    fromCell.textContent = new Intl.NumberFormat("zh-CN").format(amount);
    toCell.textContent = formatResult(amount * rate);
    row.append(fromCell, toCell);
    fragment.append(row);
  }
  dom.amountTableBody.replaceChildren(fragment);
}

function makeTickerGroup(hidden = false) {
  const group = document.createElement("div");
  group.className = "ticker-group";
  if (hidden) group.setAttribute("aria-hidden", "true");

  for (const code of POPULAR.slice(0, 10)) {
    if (!state.rates[code] || code === "CNY") continue;
    const item = document.createElement("div");
    item.className = "ticker-item";
    const pair = document.createElement("strong");
    const value = document.createElement("span");
    pair.textContent = `CNY / ${code}`;
    value.textContent = formatRate(state.rates[code]);
    item.append(pair, value);
    group.append(item);
  }
  return group;
}

function renderTicker() {
  dom.tickerTrack.replaceChildren(makeTickerGroup(false), makeTickerGroup(true));
}

function renderMarket() {
  const sourceCodes = state.marketMode === "popular" ? POPULAR : Object.keys(state.rates);
  const query = state.search.trim().toLowerCase();
  const codes = [...new Set(sourceCodes)].filter((code) => {
    if (!state.rates[code] || code === state.from) return false;
    if (state.marketMode === "popular" && code === state.to && !state.rates[code]) return false;
    return !query || code.toLowerCase().includes(query) || currencyName(code).toLowerCase().includes(query);
  });
  if (state.marketMode === "all") codes.sort((a, b) => a.localeCompare(b));

  dom.marketBase.textContent = `1 ${state.from} 可兑换`;
  dom.popularTab.classList.toggle("is-active", state.marketMode === "popular");
  dom.allTab.classList.toggle("is-active", state.marketMode === "all");
  dom.popularTab.setAttribute("aria-pressed", String(state.marketMode === "popular"));
  dom.allTab.setAttribute("aria-pressed", String(state.marketMode === "all"));

  const fragment = document.createDocumentFragment();
  for (const code of codes) {
    const rate = getRate(state.from, code);
    const row = document.createElement("div");
    row.className = `market-row${code === state.to ? " is-selected" : ""}`;

    const currency = document.createElement("div");
    currency.className = "market-currency";
    const currencyCode = document.createElement("strong");
    const name = document.createElement("span");
    currencyCode.textContent = code;
    name.textContent = currencyName(code);
    currency.append(currencyCode, name);

    const rateBlock = document.createElement("div");
    rateBlock.className = "market-rate";
    const rateValue = document.createElement("strong");
    const inverse = document.createElement("span");
    rateValue.textContent = formatRate(rate);
    inverse.textContent = `1 ${code} ≈ ${formatRate(1 / rate)} ${state.from}`;
    rateBlock.append(rateValue, inverse);

    const action = document.createElement("button");
    action.type = "button";
    action.className = "market-action";
    action.textContent = "换算";
    action.setAttribute("aria-label", `将${currencyName(code)}设为目标币种`);
    action.addEventListener("click", () => {
      state.to = code;
      dom.toCurrency.value = code;
      renderConverter(true);
      renderAmountTable();
      renderMarket();
      if (window.matchMedia("(max-width: 900px)").matches) {
        $("converter").scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
      }
    });

    row.append(currency, rateBlock, action);
    fragment.append(row);
  }
  dom.marketList.replaceChildren(fragment);
  dom.marketList.hidden = codes.length === 0;
  dom.emptyState.hidden = codes.length !== 0;
}

function renderAll(animate = false) {
  renderConverter(animate);
  renderAmountTable();
  renderMarket();
  renderDataMeta();
}

function readCache() {
  try {
    const cached = JSON.parse(localStorage.getItem(CACHE_KEY));
    if (!cached || !cached.rates || !cached.rates.HKD || !cached.dataTime) return;
    if (parseProviderTime(cached.dataTime) <= parseProviderTime(SNAPSHOT_TIME)) return;
    state.rates = { CNY: 1, ...cached.rates };
    state.dataTime = cached.dataTime;
    state.nextUpdate = cached.nextUpdate || "";
    state.source = "cache";
  } catch {
    // Storage can be unavailable in private browsing; the live request still works.
  }
}

function writeCache(data) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify({
      rates: data.rates,
      dataTime: data.time_last_update_utc,
      nextUpdate: data.time_next_update_utc
    }));
  } catch {
    // A failed cache write must not block conversion.
  }
}

async function fetchRates(manual = false) {
  if (state.loading) return;
  state.loading = true;
  state.lastCheckedTime = Date.now();
  dom.refreshButton.disabled = true;
  dom.refreshButton.textContent = "刷新中…";
  setStatus("connecting", "更新行情");

  const controller = new AbortController();
  const timeout = window.setTimeout(() => controller.abort(), 12000);

  try {
    const response = await fetch(API_URL, { signal: controller.signal, cache: "no-store", headers: { Accept: "application/json" } });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    if (data.result !== "success" || !data.rates || !data.rates.HKD) throw new Error("Invalid rates payload");

    state.rates = { CNY: 1, ...data.rates };
    state.dataTime = data.time_last_update_utc;
    state.nextUpdate = data.time_next_update_utc || "";
    state.source = "live";
    writeCache(data);
    renderOptions();
    renderTicker();
    renderAll(true);
    dom.notice.hidden = true;
    setStatus("live", "行情已更新");
    if (manual) showToast("已获取最新可用行情");
  } catch {
    setStatus(state.source === "snapshot" ? "error" : "warning", "更新失败");
    const label = state.source === "cache" ? "浏览器缓存" : state.source === "snapshot" ? "内置离线快照" : "最近一次成功行情";
    dom.noticeText.textContent = `暂时无法连接免费数据源，当前显示${label}（${formatDateTime(state.dataTime)}）。换算功能仍可使用。`;
    dom.notice.hidden = false;
    if (manual) showToast("连接失败，请稍后重试");
  } finally {
    window.clearTimeout(timeout);
    state.loading = false;
    dom.refreshButton.disabled = false;
    dom.refreshButton.textContent = "刷新行情";
    dom.lastChecked.textContent = `上次检查 ${formatClock(new Date())}`;
  }
}

async function copyResult() {
  const converted = state.amount * getRate();
  if (!Number.isFinite(converted)) return;
  const text = `${formatResult(state.amount)} ${state.from} = ${formatResult(converted)} ${state.to}（参考汇率：1 ${state.from} = ${formatRate(getRate())} ${state.to}，行情时间：${formatDateTime(state.dataTime)}）`;
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
    } else {
      const textarea = document.createElement("textarea");
      textarea.value = text;
      textarea.style.position = "fixed";
      textarea.style.opacity = "0";
      document.body.append(textarea);
      textarea.select();
      const copied = document.execCommand("copy");
      textarea.remove();
      if (!copied) throw new Error("Copy unavailable");
    }
    dom.copyButton.textContent = "已复制";
    showToast("换算结果已复制");
    window.setTimeout(() => { dom.copyButton.textContent = "复制换算结果"; }, 1800);
  } catch {
    showToast("复制失败，请手动选择结果");
  }
}

function bindEvents() {
  dom.amountInput.addEventListener("input", () => {
    state.amount = dom.amountInput.value.trim() === "" ? NaN : Number(dom.amountInput.value);
    renderConverter();
  });
  dom.fromCurrency.addEventListener("change", () => {
    const previous = state.from;
    state.from = dom.fromCurrency.value;
    if (state.to === state.from) state.to = previous;
    renderOptions();
    renderAll(true);
  });
  dom.toCurrency.addEventListener("change", () => {
    const previous = state.to;
    state.to = dom.toCurrency.value;
    if (state.from === state.to) state.from = previous;
    renderOptions();
    renderAll(true);
  });
  dom.swapButton.addEventListener("click", () => {
    [state.from, state.to] = [state.to, state.from];
    renderOptions();
    renderAll(true);
  });
  document.querySelectorAll("[data-amount]").forEach((button) => {
    button.addEventListener("click", () => {
      state.amount = Number(button.dataset.amount);
      dom.amountInput.value = String(state.amount);
      renderConverter(true);
    });
  });
  dom.copyButton.addEventListener("click", copyResult);
  dom.refreshButton.addEventListener("click", () => fetchRates(true));
  dom.noticeRetry.addEventListener("click", () => fetchRates(true));
  dom.currencySearch.addEventListener("input", () => {
    state.search = dom.currencySearch.value;
    renderMarket();
  });
  dom.popularTab.addEventListener("click", () => { state.marketMode = "popular"; renderMarket(); });
  dom.allTab.addEventListener("click", () => { state.marketMode = "all"; renderMarket(); });
  dom.autoRefresh.addEventListener("change", () => {
    showToast(dom.autoRefresh.checked ? "已开启每 5 分钟检查更新" : "已关闭自动检查，可手动刷新");
  });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && dom.autoRefresh.checked && Date.now() - state.lastCheckedTime > AUTO_REFRESH_MS) fetchRates(false);
  });
}

readCache();
renderOptions();
renderTicker();
renderAll();
bindEvents();
fetchRates(false);
window.setInterval(() => {
  if (dom.autoRefresh.checked && !document.hidden) fetchRates(false);
}, AUTO_REFRESH_MS);
