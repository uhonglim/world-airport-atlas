"use strict";

const home = document.getElementById("home-view");
const detail = document.getElementById("detail-view");
const cards = document.getElementById("cards");
const regions = document.getElementById("regions");
const search = document.getElementById("search");
const count = document.getElementById("count");
const atlasTitle = "世界机场图集 · World Airport Atlas";
let airports = [];
let region = "全部";
let releaseViewer = () => {};
let initialized = false;

const html = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
const normalize = (value) => String(value ?? "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[\s·’'\-/]/g, "").toLowerCase();
const passengersShort = (n) => (n / 10000).toLocaleString("zh-CN", { maximumFractionDigits: 1, minimumFractionDigits: 1 }) + " 万";
const codePath = (code) => "#airport/" + encodeURIComponent(code);
const mapPath = (code) => "./assets/maps/" + encodeURIComponent(code) + ".svg";
const previewPath = (code) => "./assets/previews/" + encodeURIComponent(code) + ".webp";

function renderRegions() {
  const options = ["全部", ...new Set(airports.map((item) => item.region))];
  regions.innerHTML = options.map((name) => '<button type="button" data-region="' + html(name) + '" aria-pressed="' + (region === name) + '">' + (name === "全部" ? "全部地区" : html(name)) + "</button>").join("");
}

function createCard(item) {
  const title = html(item.name);
  return '<a class="card" href="' + codePath(item.code) + '" aria-label="' + html(item.code + " " + item.name + "，全球排名第 " + item.rank) + '">' +
    '<div class="card-visual"><img src="' + previewPath(item.code) + '" loading="lazy" decoding="async" alt="" data-map-fallback="' + mapPath(item.code) + '"></div>' +
    '<div class="card-meta"><span class="order">#' + String(item.rank).padStart(2, "0") + '</span><span>' + html(item.city) + ' · ' + html(item.country) + '</span></div>' +
    '<h3 class="card-title"><strong>' + html(item.code) + '</strong><span>' + title + '</span></h3>' +
    '<div class="card-tail"><b>' + html(passengersShort(item.passengers)) + '</b>人次</div></a>';
}

function renderCards() {
  const query = normalize(search.value);
  const matches = airports.filter((item) =>
    (region === "全部" || item.region === region) && (!query || item.searchKey.includes(query))
  );
  count.textContent = matches.length + " / " + airports.length + " 座机场";
  cards.innerHTML = matches.length ? matches.map(createCard).join("") :
    '<p class="status">没有匹配的机场。<button type="button" data-clear>清除筛选</button></p>';
}

regions.addEventListener("click", (event) => {
  const button = event.target.closest("[data-region]");
  if (!button) return;
  region = button.dataset.region;
  renderRegions();
  renderCards();
  [...regions.querySelectorAll("button")].find((item) => item.dataset.region === region)?.focus();
});
search.addEventListener("input", () => { if (initialized) renderCards(); });
cards.addEventListener("click", (event) => {
  if (event.target.closest("[data-clear]")) {
    search.value = "";
    region = "全部";
    renderRegions();
    renderCards();
    search.focus();
  }
});
document.addEventListener("error", (event) => {
  const img = event.target;
  if (img instanceof HTMLImageElement && img.dataset.mapFallback) {
    const fallback = img.dataset.mapFallback;
    delete img.dataset.mapFallback;
    img.src = fallback;
  }
}, true);

function neighbor(item, direction) {
  if (!item) return "";
  return '<a href="' + codePath(item.code) + '" aria-label="' + html(direction + "，" + item.name) + '"><img aria-hidden="true" alt="" src="' + previewPath(item.code) + '" data-map-fallback="' + mapPath(item.code) + '"><span>' + html(direction) + ' · <strong>' + html(item.code) + '</strong> ' + html(item.city) + '</span></a>';
}

function showDetail(item) {
  const index = airports.indexOf(item);
  const previous = airports[index - 1];
  const next = airports[index + 1];
  const sourceUrl = /^https:\/\//i.test(item.source ?? "") ? item.source : "";
  const sourceLink = sourceUrl ? ' <a href="' + html(sourceUrl) + '" target="_blank" rel="noopener">布局资料 ↗</a>' : "";
  detail.innerHTML = '<a class="back" href="#collection"><span aria-hidden="true">←</span> 返回机场目录</a>' +
    '<div class="detail-header"><div><div class="detail-code"><strong>' + html(item.code) + '</strong><span>' + html(item.icao) + ' · ' + html(item.city) + '，' + html(item.country) + '</span></div>' +
    '<h1 tabindex="-1">' + html(item.name) + '</h1><p class="english-name" lang="en">' + html(item.nameEn) + '</p></div>' +
    '<div class="detail-stats"><strong>' + Number(item.passengers).toLocaleString("en-US") + '</strong><span>2025 年旅客人次 · 全球第 ' + item.rank + ' 名</span></div></div>' +
    '<div class="viewer"><div class="viewport" tabindex="0" role="region" aria-label="' + html(item.name + "地图，可用加减键缩放、方向键平移、Home 键复位") + '">' +
    '<img src="' + mapPath(item.code) + '" draggable="false" alt="' + html(item.name + "跑道、航站区与滑行道总平面图") + '"></div>' +
    '<div class="toolbar"><div class="control" role="group" aria-label="地图控制"><button type="button" class="zoom-btn" data-action="zoom-out" aria-label="缩小地图">−</button>' +
    '<span data-zoom>100%</span><button type="button" class="zoom-btn" data-action="zoom-in" aria-label="放大地图">+</button>' +
    '<button type="button" data-action="reset">复位</button><button type="button" data-action="fullscreen">全屏</button></div>' +
    '<a class="download" href="' + mapPath(item.code) + '" download="' + html(item.code) + '-airport-map.svg">下载 SVG ↓</a></div></div>' +
    (item.caption ? '<p class="detail-note">' + html(item.caption) + sourceLink + '</p>' : '') +
    (item.code === "HND" ? '<p class="detail-note">金色轮廓为独立设计的 T3 卫星候机厅概念方案。灰色部分呈现羽田机场已记录的设施。</p>' : '') +
    '<nav class="neighbors" aria-label="按排名浏览机场">' + neighbor(previous, "上一座") + neighbor(next, "下一座") + '</nav>';
  releaseViewer = setupMapViewer(detail.querySelector(".viewport"), detail.querySelector(".viewport img"), detail.querySelector(".control"));
}

function renderRoute(initial = false) {
  if (!initialized) return;
  const hash = window.location.hash;
  const airportRoute = /^#airport\/([A-Z0-9]{3})$/i.exec(hash);
  releaseViewer();
  releaseViewer = () => {};
  if (airportRoute) {
    const item = airports.find((airport) => airport.code === airportRoute[1].toUpperCase());
    home.hidden = true;
    detail.hidden = false;
    if (item) {
      document.title = item.code + " " + item.name + " · 世界机场图集";
      showDetail(item);
      if (!initial) detail.querySelector("h1").focus({ preventScroll: true });
    } else {
      document.title = atlasTitle;
      detail.innerHTML = '<h1>未收录这座机场</h1><p><a class="back" href="#collection">← 返回机场目录</a></p>';
    }
    window.scrollTo(0, 0);
    return;
  }
  detail.hidden = true;
  detail.innerHTML = "";
  home.hidden = false;
  document.title = atlasTitle;
  if (hash === "#collection" || hash === "#sources" || hash === "#main") {
    requestAnimationFrame(() => document.getElementById(hash.slice(1)).scrollIntoView());
  } else {
    window.scrollTo(0, 0);
  }
}

async function loadAtlas() {
  try {
    const response = await fetch("./airports.json");
    if (!response.ok) throw new Error("Airport catalog unavailable");
    airports = (await response.json()).sort((a, b) => a.rank - b.rank);
    for (const item of airports) {
      item.searchKey = normalize([item.code, item.icao, item.city, item.country, item.region, item.name, item.nameEn].join(" "));
    }
    renderRegions();
    renderCards();
    initialized = true;
    renderRoute(true);
  } catch (error) {
    cards.innerHTML = '<p class="status">机场目录暂时无法加载。<button type="button" data-retry>重试</button></p>';
    cards.querySelector("[data-retry]").addEventListener("click", loadAtlas, { once: true });
    console.error(error);
  }
}
document.querySelector(".skip").addEventListener("click", (event) => {
  event.preventDefault();
  document.getElementById("main").focus();
});
window.addEventListener("hashchange", () => renderRoute());
// Attach the controls to one vector map. The image remains sharp at every zoom level.
function setupMapViewer(stage, img, controls) {
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  const maxZoom = 12;
  const zoomLabel = controls.querySelector('[data-zoom]');
  const zoomIn = controls.querySelector('[data-action="zoom-in"]');
  const zoomOut = controls.querySelector('[data-action="zoom-out"]');
  const fullscreen = controls.querySelector('[data-action="fullscreen"]');
  const originalStageStyle = stage.getAttribute('style');
  const originalImageStyle = img.getAttribute('style');
  const originalTabIndex = stage.getAttribute('tabindex');
  let zoom = 1;
  let offsetX = 0;
  let offsetY = 0;
  let drag = null;
  let touch = null;
  let fullscreenTarget = stage;
  while (fullscreenTarget.parentElement && !fullscreenTarget.contains(controls)) {
    if (fullscreenTarget.parentElement === document.body) {
      fullscreenTarget = stage;
      break;
    }
    fullscreenTarget = fullscreenTarget.parentElement;
  }

  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  img.style.transformOrigin = 'center center';
  img.style.userSelect = 'none';
  stage.style.overflow = 'hidden';
  if (originalTabIndex === null) stage.tabIndex = 0;

  function render() {
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    let baseWidth = width;
    let baseHeight = height;
    if (img.naturalWidth && img.naturalHeight) {
      const fit = Math.min(width / img.naturalWidth, height / img.naturalHeight);
      baseWidth = fit * img.naturalWidth;
      baseHeight = fit * img.naturalHeight;
    }
    const limitX = Math.max(0, (baseWidth * zoom - width) / 2);
    const limitY = Math.max(0, (baseHeight * zoom - height) / 2);
    offsetX = clamp(offsetX, -limitX, limitX);
    offsetY = clamp(offsetY, -limitY, limitY);
    img.style.transform = 'translate(' + offsetX + 'px,' + offsetY + 'px) scale(' + zoom + ')';
    stage.style.touchAction = zoom > 1 ? 'none' : 'pan-y';
    stage.style.cursor = zoom > 1 ? (drag ? 'grabbing' : 'grab') : '';
    if (zoomLabel) zoomLabel.textContent = Math.round(zoom * 100) + '%';
    if (zoomIn) zoomIn.disabled = zoom >= maxZoom;
    if (zoomOut) zoomOut.disabled = zoom <= 1;
  }

  function setZoom(nextZoom, startPoint, endPoint = startPoint) {
    const value = clamp(nextZoom, 1, maxZoom);
    const ratio = value / zoom;
    if (startPoint && endPoint) {
      const bounds = stage.getBoundingClientRect();
      const centerX = bounds.left + bounds.width / 2;
      const centerY = bounds.top + bounds.height / 2;
      offsetX = endPoint.x - centerX - (startPoint.x - centerX - offsetX) * ratio;
      offsetY = endPoint.y - centerY - (startPoint.y - centerY - offsetY) * ratio;
    } else {
      offsetX *= ratio;
      offsetY *= ratio;
    }
    zoom = value;
    render();
  }

  function pointer(event) {
    return { x: event.clientX, y: event.clientY };
  }

  function changeFullscreen() {
    if (document.fullscreenElement === fullscreenTarget) {
      document.exitFullscreen().catch(() => {});
    } else if (fullscreenTarget.requestFullscreen) {
      fullscreenTarget.requestFullscreen().catch(() => {
        window.open(img.currentSrc || img.src, '_blank', 'noopener');
      });
    } else {
      window.open(img.currentSrc || img.src, '_blank', 'noopener');
    }
  }

  controls.addEventListener('click', event => {
    const button = event.target.closest('[data-action]');
    if (!button || button.disabled) return;
    switch (button.dataset.action) {
      case 'zoom-in': setZoom(zoom * 1.5); break;
      case 'zoom-out': setZoom(zoom / 1.5); break;
      case 'reset': setZoom(1); break;
      case 'fullscreen': changeFullscreen(); break;
    }
  }, options);

  stage.addEventListener('wheel', event => {
    if (!event.deltaY) return;
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 16 : event.deltaMode === 2 ? stage.clientHeight : 1;
    const delta = clamp(event.deltaY * unit, -240, 240);
    setZoom(zoom * Math.exp(-delta * 0.0028), pointer(event));
  }, { ...options, passive: false });
  img.addEventListener('dragstart', event => event.preventDefault(), options);

  stage.addEventListener('pointerdown', event => {
    if (event.pointerType === 'touch' || event.button !== 0 || zoom <= 1) return;
    stage.focus({ preventScroll: true });
    drag = { id: event.pointerId, ...pointer(event) };
    stage.setPointerCapture(event.pointerId);
    render();
  }, options);
  stage.addEventListener('pointermove', event => {
    if (!drag || event.pointerId !== drag.id) return;
    offsetX += event.clientX - drag.x;
    offsetY += event.clientY - drag.y;
    drag.x = event.clientX;
    drag.y = event.clientY;
    render();
  }, options);
  function stopDrag(event) {
    if (drag && event.pointerId === drag.id) {
      drag = null;
      render();
    }
  }
  stage.addEventListener('pointerup', stopDrag, options);
  stage.addEventListener('lostpointercapture', stopDrag, options);
  stage.addEventListener('pointercancel', stopDrag, options);
  stage.addEventListener('dblclick', event => {
    if (event.detail > 0) setZoom(zoom > 1 ? 1 : 2, pointer(event));
  }, options);

  function touchState(points) {
    if (!points.length) return null;
    if (points.length === 1) return { count: 1, center: pointer(points[0]), distance: 0 };
    const a = pointer(points[0]);
    const b = pointer(points[1]);
    return {
      count: 2,
      center: { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 },
      distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y))
    };
  }
  function syncTouch(event) {
    touch = touchState(event.touches);
  }
  stage.addEventListener('touchstart', syncTouch, { ...options, passive: true });
  stage.addEventListener('touchend', syncTouch, { ...options, passive: true });
  stage.addEventListener('touchcancel', syncTouch, { ...options, passive: true });
  stage.addEventListener('touchmove', event => {
    const next = touchState(event.touches);
    if (next && touch && next.count === touch.count && (next.count === 2 || zoom > 1)) {
      if (event.cancelable) event.preventDefault();
      const scale = next.count === 2 ? next.distance / touch.distance : 1;
      setZoom(zoom * scale, touch.center, next.center);
    }
    touch = next;
  }, { ...options, passive: false });

  stage.addEventListener('keydown', event => {
    if (event.ctrlKey || event.altKey || event.metaKey || event.target !== stage) return;
    switch (event.key) {
      case '+': case '=': setZoom(zoom * 1.5); break;
      case '-': setZoom(zoom / 1.5); break;
      case '0': case 'Home': setZoom(1); break;
      case 'ArrowLeft': case 'ArrowRight': case 'ArrowUp': case 'ArrowDown':
        if (zoom === 1) return;
        if (event.key === 'ArrowLeft') offsetX += 48;
        if (event.key === 'ArrowRight') offsetX -= 48;
        if (event.key === 'ArrowUp') offsetY += 48;
        if (event.key === 'ArrowDown') offsetY -= 48;
        render();
        break;
      default: return;
    }
    event.preventDefault();
  }, options);
  document.addEventListener('fullscreenchange', () => {
    if (fullscreen) {
      const expanded = document.fullscreenElement === fullscreenTarget;
      fullscreen.setAttribute('aria-pressed', String(expanded));
      fullscreen.setAttribute('aria-label', expanded ? '退出全屏' : '全屏查看地图');
    }
    render();
  }, options);
  img.addEventListener('load', render, options);
  const watcher = typeof ResizeObserver === 'function' ? new ResizeObserver(render) : null;
  if (watcher) watcher.observe(stage);
  else window.addEventListener('resize', render, options);
  render();
  return () => {
    listeners.abort();
    if (watcher) watcher.disconnect();
    if (document.fullscreenElement === fullscreenTarget) document.exitFullscreen().catch(() => {});
    for (const [node, style] of [[stage, originalStageStyle], [img, originalImageStyle]]) {
      if (style === null) node.removeAttribute('style');
      else node.setAttribute('style', style);
    }
    if (originalTabIndex === null) stage.removeAttribute('tabindex');
  };
}

loadAtlas();
