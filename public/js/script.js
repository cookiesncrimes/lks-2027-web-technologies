const W = 982, H = 450;
const viewport = document.querySelector("#viewport");
const world = document.querySelector("#world");
const pins = document.querySelector("#pins");
const lines = document.querySelector("#connections");
const popup = document.querySelector("#popup");
const from = document.querySelector("#from"), to = document.querySelector("#to");
const search = document.querySelector("#search"), results = document.querySelector("#results");
const modes = {
  Train: { color: "#33E339", speed: 120, cost: 500 },
  Bus: { color: "#A83BE8", speed: 80, cost: 100 },
  Airplane: { color: "#000000", speed: 800, cost: 1000 }
};
let points = [], edges = [], source = null, selected = null, sort = "duration";
try {
  const saved = JSON.parse(localStorage.getItem("lks-map") || "{}");
  points = saved.points || []; edges = saved.edges || [];
} catch (e) {}
function save() {
  try { localStorage.setItem("lks-map", JSON.stringify({points, edges})); } catch (e) {}
}
let scale = 1, tx = 0, ty = 0, mouse = {x: innerWidth/2, y: innerHeight/2};
function clamp(v, min, max) { return Math.max(min, Math.min(max, v)); }
function transform() {
  const w = viewport.clientWidth, h = viewport.clientHeight;
  tx = clamp(tx, w - W * scale, 0);
  ty = clamp(ty, h - H * scale, 0);
  world.style.transform = `translate(${tx}px,${ty}px) scale(${scale})`;
  world.style.setProperty("--inverse", 1 / scale);
}
function fit() {
  scale = Math.max(viewport.clientWidth / W, viewport.clientHeight / H);
  tx = (viewport.clientWidth - W * scale)/2;
  ty = (viewport.clientHeight - H * scale)/2;
  transform();
}
function zoom(factor, x, y) {
  const min = Math.max(viewport.clientWidth / W, viewport.clientHeight / H);
  const next = clamp(scale * factor, min, min * 12);
  tx = x - (x - tx) * next / scale;
  ty = y - (y - ty) * next / scale;
  scale = next; transform(); renderMap(); closePopup();
}
function position(e) {
  const r = viewport.getBoundingClientRect();
  return {x: e.clientX-r.left, y: e.clientY-r.top};
}
function mapPosition(e) {
  const p = position(e);
  return {x: (p.x-tx)/scale, y: (p.y-ty)/scale};
}
function id() { return Date.now().toString(36) + Math.random().toString(36).slice(2); }
function closePopup() { popup.hidden = true; popup.innerHTML = ""; }
function showPopup(title, x, y, content) {
  popup.innerHTML = `<div class="popup-head"><strong>${title}</strong><button type="button" class="close" aria-label="Close">×</button></div>${content}`;
  popup.hidden = false;
  popup.style.left = clamp(x, 4, Math.max(4, viewport.clientWidth-239)) + "px";
  popup.style.top = clamp(y, 4, Math.max(4, viewport.clientHeight-popup.offsetHeight-4)) + "px";
  popup.querySelector(".close").onclick = closePopup;
}
viewport.addEventListener("dblclick", e => {
  if (e.target.closest("#route-panel, #popup, .pin, .edge")) return;
  const p = mapPosition(e), s = position(e);
  showPopup("Add pinpoint", s.x, s.y, `<form id="add-pin"><input name="name" placeholder="Enter location name" required maxlength="60"><button class="submit">Enter</button></form>`);
  const form = popup.querySelector("form"); form.elements.name.focus();
  form.onsubmit = ev => {
    ev.preventDefault();
    const name = form.elements.name.value.trim();
    if (!name) return;
    if (points.some(a => a.name === name)) { form.elements.name.setCustomValidity("Name already exists"); form.elements.name.reportValidity(); return; }
    points.push({id: id(), name, ...p}); closePopup(); update();
  };
  form.elements.name.oninput = () => form.elements.name.setCustomValidity("");
});
viewport.addEventListener("wheel", e => {
  if (!e.ctrlKey || e.target.closest("#route-panel, #popup")) return;
  e.preventDefault(); const p = position(e); mouse = p;
  zoom(e.deltaY < 0 ? 1.2 : 1/1.2, p.x, p.y);
}, {passive:false});
let drag = null;
viewport.addEventListener("pointerdown", e => {
  if (e.target.closest("#route-panel, #popup, .pin, .edge, #hint") || e.button !== 0) return;
  if (selected) { selected = null; renderMap(); }
  const p = position(e); drag = {x:p.x,y:p.y,tx,ty}; viewport.setPointerCapture(e.pointerId);
});
viewport.addEventListener("pointermove", e => {
  const p = position(e); mouse = p;
  if (!drag) return;
  if (Math.hypot(p.x-drag.x,p.y-drag.y)>3) closePopup();
  tx = drag.tx + p.x-drag.x; ty = drag.ty + p.y-drag.y; transform();
});
viewport.addEventListener("pointerup", () => drag = null);
viewport.addEventListener("pointercancel", () => drag = null);
document.addEventListener("keydown", e => {
  if (e.key === "Escape") { closePopup(); source = null; selected = null; renderMap(); }
  if (e.target.matches("input, select, textarea")) return;
  if (e.ctrlKey && ["+", "=", "-", "_"].includes(e.key)) {
    e.preventDefault(); zoom(["+","="].includes(e.key) ? 1.2 : 1/1.2, mouse.x, mouse.y);
  }
  if ((e.key === "Delete" || e.key === "Backspace") && selected) {
    e.preventDefault(); edges = edges.filter(a => a.id !== selected); selected = null; update();
  }
});
function connect(a, b) {
  const pa = points.find(p => p.id === a), pb = points.find(p => p.id === b);
  const midX = (pa.x+pb.x)/2*scale+tx, midY = (pa.y+pb.y)/2*scale+ty;
  showPopup("Connect", midX, midY, `<form><input type="number" name="distance" min="0.01" step="any" placeholder="Enter distance (km)" required>
    <select name="mode" required><option value="">Choose mode</option><option>Train</option><option>Bus</option><option>Airplane</option></select>
    <button class="submit">Enter</button></form>`);
  const form = popup.querySelector("form");
  form.onsubmit = e => {
    e.preventDefault(); const distance = Number(form.elements.distance.value), mode = form.elements.mode.value;
    if (!distance || !modes[mode]) return;
    const exists = edges.find(edge => ((edge.a===a && edge.b===b)||(edge.a===b && edge.b===a)) && edge.mode===mode);
    if (exists) exists.distance = distance;
    else edges.push({id:id(),a,b,mode,distance});
    source = null; selected = null; closePopup(); update();
  };
}
function choose(target) {
  if (!source || source === target) return;
  connect(source, target);
}
const ns = "http://www.w3.org/2000/svg";
function svg(tag, attrs) {
  const el = document.createElementNS(ns, tag);
  for (const [k,v] of Object.entries(attrs)) el.setAttribute(k,v);
  return el;
}
function renderMap() {
  pins.innerHTML = ""; lines.innerHTML = "";
  for (const edge of edges) {
    const a = points.find(p=>p.id===edge.a), b = points.find(p=>p.id===edge.b);
    if (!a || !b) continue;
    const group = edges.filter(e => (e.a===edge.a && e.b===edge.b)||(e.a===edge.b && e.b===edge.a));
    const index = group.indexOf(edge), first = points.find(p=>p.id===group[0].a), last = points.find(p=>p.id===group[0].b);
    const dx = last.x-first.x, dy = last.y-first.y, len = Math.hypot(dx,dy)||1;
    const offset = (index-(group.length-1)/2)*7/scale;
    const ox = -dy/len*offset, oy = dx/len*offset;
    const coords = {x1:a.x+ox,y1:a.y+oy,x2:b.x+ox,y2:b.y+oy};
    const line = svg("line", {...coords, stroke:modes[edge.mode].color, "stroke-width":(selected===edge.id?4:2)/scale, "stroke-dasharray":selected===edge.id ? `${5/scale} ${3/scale}` : "none", class:"edge"});
    const hit = svg("line", {...coords,stroke:"transparent","stroke-width":12/scale,class:"edge"});
    for (const el of [line,hit]) el.onclick = e => {e.stopPropagation(); selected = edge.id; source = null; closePopup(); renderMap();};
    lines.append(line,hit);
    const label = svg("text", {x:(a.x+b.x)/2+ox,y:(a.y+b.y)/2+oy-3/scale,fill:modes[edge.mode].color,"text-anchor":"middle",class:"edge-label",style:`font-size:${11/scale}px;stroke-width:${2/scale}px`});
    label.textContent = edge.distance+" km"; lines.append(label);
  }
  for (const p of points) {
    const pin = document.createElement("div"); pin.className = "pin"+(source===p.id?" connecting":"");
    pin.style.left = p.x+"px"; pin.style.top = p.y+"px";
    const body = document.createElement("div"); body.className = "pin-body";
    const label = document.createElement("div"); label.className = "pin-label";
    const name = document.createElement("span"); name.textContent = p.name;
    name.onclick = () => choose(p.id);
    const link = document.createElement("button"); link.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M8 7h9l-3-3m3 3-3 3M16 17H7l3 3m-3-3 3-3"/></svg>'; link.title = "Connect";
    link.onclick = () => {
      if (source && source !== p.id) choose(p.id);
      else { source = source===p.id ? null : p.id; selected = null; closePopup(); renderMap(); }
    };
    const del = document.createElement("button"); del.className = "delete"; del.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7"/></svg>'; del.title = "Delete pinpoint";
    del.onclick = () => {
      points = points.filter(a=>a.id!==p.id); edges = edges.filter(a=>a.a!==p.id && a.b!==p.id);
      source = null; selected = null; closePopup(); update();
    };
    label.append(name,link,del);
    const icon = svg("svg",{viewBox:"0 0 30 42",class:"pin-icon"});
    icon.append(svg("path",{d:"M15 0C6.7 0 0 6.7 0 15c0 10 15 27 15 27s15-17 15-27C30 6.7 23.3 0 15 0z",fill:"red"}),svg("circle",{cx:15,cy:14,r:6,fill:"white"}));
    icon.onclick = () => choose(p.id);
    body.append(label,icon); pin.append(body); pins.append(pin);
  }
}
function valid() {
  const a = points.find(p=>p.name===from.value), b = points.find(p=>p.name===to.value);
  search.disabled = !a || !b || a.id===b.id;
  return [a,b];
}
function update() {
  save(); renderMap();
  const list = document.querySelector("#locations"); list.innerHTML = "";
  for (const p of points) { const opt = document.createElement("option"); opt.value = p.name; list.append(opt); }
  valid(); results.innerHTML = "";
}
from.oninput = to.oninput = () => { valid(); results.innerHTML = ""; };
const rupiah = n => "Rp"+n.toLocaleString("id-ID");
function duration(hours) {
  const minutes = Math.round(hours*60);
  return `${Math.floor(minutes/60)}h ${minutes%60}m`;
}
function findRoutes(start, end, order = sort) {
  // Uniform-cost search over simple paths, including different modes.
  const queue = [{nodes:[start.id], steps:[], hours:0, cost:0}], found = [];
  while (queue.length && found.length < 10) {
    queue.sort((a,b)=>a[order==="duration"?"hours":"cost"]-b[order==="duration"?"hours":"cost"]);
    const route = queue.shift(), last = route.nodes[route.nodes.length-1];
    if (last === end.id) { found.push(route); continue; }
    for (const e of edges) {
      const next = e.a===last ? e.b : e.b===last ? e.a : null;
      if (!next || route.nodes.includes(next)) continue;
      const m = modes[e.mode];
      queue.push({nodes:[...route.nodes,next],steps:[...route.steps,e],hours:route.hours+e.distance/m.speed,cost:route.cost+e.distance*m.cost});
    }
  }
  return found;
}
function renderRoutes() {
  const [a,b] = valid(); results.innerHTML = "";
  if (search.disabled) return;

  const routes = findRoutes(a,b);
  if (!routes.length) {
    results.textContent = "No route found.";
    return;
  }

  const fastest = findRoutes(a,b,"duration")[0].hours;
  const cheapest = findRoutes(a,b,"cost")[0].cost;

  const count = document.createElement("p");
  count.className = "route-count";
  count.textContent = `${routes.length} route(s) found`;
  results.append(count);

  for (const [i, route] of routes.entries()) {
    const card = document.createElement("div");
    card.className = "route";

    const header = document.createElement("div");
    header.className = "route-header";

    const time = document.createElement("small");
    time.className = "route-duration";
    time.textContent = duration(route.hours);

    header.append(time);
    card.append(header);

    const title = document.createElement("strong");
    title.className = "route-title";
    title.textContent = a.name+" - "+b.name;

    const list = document.createElement("ol");
    route.steps.forEach((e,i) => {
      const name = id => points.find(p=>p.id===id).name;
      const li = document.createElement("li");
      li.textContent = `${name(route.nodes[i])} - ${name(route.nodes[i+1])} (${e.mode}, ${e.distance} km)`;
      list.append(li);
    });

    const cost = document.createElement("strong");
    cost.textContent = rupiah(route.cost);

    card.append(title,list,cost);
    results.append(card);
  }
}
document.querySelector("#route-form").onsubmit = e => { e.preventDefault(); renderRoutes(); };
document.querySelectorAll("[data-sort]").forEach(btn => btn.onclick = () => {
  sort = btn.dataset.sort;
  document.querySelectorAll("[data-sort]").forEach(b=>b.classList.toggle("active",b===btn));
  if (results.children.length) renderRoutes();
});
window.addEventListener("resize", fit);
fit(); update();
