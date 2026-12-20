// ===== DATA GRAPH (20 NODE & 25 EDGE) =====
const nodes = [
  { id: "kos elvan", x: 0.82, y: 0.14 },
  { id: "simpang lia", x: 0.72, y: 0.34 },
  { id: "kos lia sari", x: 0.62, y: 0.34 },
  { id: "simpang gateball", x: 0.73, y: 0.50 },
  { id: "kost mulya", x: 0.88, y: 0.60 },
  { id: "gateball", x: 0.63, y: 0.50 },
  { id: "tiga", x: 0.54, y: 0.49 },
  { id: "depan gedung biru", x: 0.60, y: 0.68 },
  { id: "biru gerbang", x: 0.54, y: 0.80 },
  { id: "gedung biru", x: 0.52, y: 0.64 },
  { id: "simpul", x: 0.45, y: 0.64 },
  { id: "gedung ukm", x: 0.43, y: 0.51 },
  { id: "gedung abu", x: 0.35, y: 0.48 },
  { id: "ukm", x: 0.31, y: 0.55 },
  { id: "pintu pinggir", x: 0.36, y: 0.57 },
  { id: "gedung baru", x: 0.36, y: 0.69 },
  { id: "tengah", x: 0.24, y: 0.60 },
  { id: "gerbang depan mesjid", x: 0.28, y: 0.82 },
  { id: "pondok gusgas", x: 0.11, y: 0.68 },
  { id: "gusgas", x: 0.19, y: 0.67 }
];

// Tipe sisi: "all" (semua), "walk" (khusus pejalan kaki), "outer" (jalur luar kendaraan)
const edges = [
  { u: "kos elvan", v: "simpang lia", w: 316, type: "all" },
  { u: "simpang lia", v: "kos lia sari", w: 18, type: "all" },
  { u: "simpang lia", v: "simpang gateball", w: 95, type: "all" },
  { u: "simpang gateball", v: "kost mulya", w: 175, type: "all" },
  { u: "simpang gateball", v: "gateball", w: 34, type: "walk" },
  { u: "simpang gateball", v: "depan gedung biru", w: 124, type: "outer" },
  { u: "depan gedung biru", v: "biru gerbang", w: 48, type: "outer" },
  { u: "biru gerbang", v: "gerbang depan mesjid", w: 135, type: "outer" },
  { u: "gateball", v: "tiga", w: 34, type: "walk" },
  { u: "tiga", v: "depan gedung biru", w: 34, type: "walk" },
  { u: "depan gedung biru", v: "gedung biru", w: 20, type: "walk" },
  { u: "gedung biru", v: "simpul", w: 25, type: "walk" },
  { u: "simpul", v: "gedung baru", w: 135, type: "walk" },
  { u: "simpul", v: "gedung ukm", w: 45, type: "walk" },
  { u: "tiga", v: "gedung ukm", w: 46, type: "walk" },
  { u: "gedung ukm", v: "gedung abu", w: 28, type: "walk" },
  { u: "gedung abu", v: "ukm", w: 26, type: "walk" },
  { u: "ukm", v: "pintu pinggir", w: 22, type: "walk" },
  { u: "pintu pinggir", v: "gedung ukm", w: 45, type: "walk" },
  { u: "pintu pinggir", v: "gedung baru", w: 30, type: "walk" },
  { u: "ukm", v: "tengah", w: 51, type: "walk" },
  { u: "tengah", v: "gerbang depan mesjid", w: 128, type: "walk" },
  { u: "pondok gusgas", v: "gerbang depan mesjid", w: 128, type: "all" },
  { u: "pondok gusgas", v: "gusgas", w: 59, type: "all" },
  { u: "tengah", v: "pintu pinggir", w: 40, type: "walk" }
];

const PARKING_NODES = {
  car: ["depan gedung biru"],
  motor: ["gateball", "gerbang depan mesjid"]
};

// State visualisasi & animasi 3D
let activePathEdges = [];
let activeNodesHighlight = new Set();
let activeStart = null;
let activeEnd = null;
let routeProgress = 1;
let routeAnimId = null;
let orderedRoutePoints = [];

// ===== ELEMEN DOM =====
const canvas = document.getElementById("graphCanvas");
const ctx = canvas.getContext("2d");
const mapStage = document.querySelector(".map-stage");
const startSelect = document.getElementById("startNode");
const endSelect = document.getElementById("endNode");
const modeSelect = document.getElementById("travelMode");
const infoBox = document.getElementById("infoBox");
const outputPanel = document.getElementById("outputPanel");
const outputTitle = document.getElementById("outputTitle");
const outputContent = document.getElementById("outputContent");

function initSelects() {
  const names = nodes.map(n => n.id).sort();
  names.forEach(name => {
    startSelect.add(new Option(name, name));
    endSelect.add(new Option(name, name));
  });
  startSelect.value = "kos elvan";
  endSelect.value = "gedung biru";
}

function getAllowedEdges(mode) {
  if (mode === "walk") return edges;
  return edges.filter(e => e.type === "all" || e.type === "outer");
}

function buildAdj(edgeList) {
  const adj = {};
  nodes.forEach(n => (adj[n.id] = []));
  edgeList.forEach(e => {
    adj[e.u].push({ node: e.v, w: e.w, type: e.type });
    adj[e.v].push({ node: e.u, w: e.w, type: e.type });
  });
  return adj;
}

// ===== DIJKSTRA =====
function dijkstra(start, goal, edgeList) {
  const adj = buildAdj(edgeList);
  const dist = {};
  const prev = {};
  const unvisited = new Set(nodes.map(n => n.id));

  nodes.forEach(n => (dist[n.id] = Infinity));
  dist[start] = 0;

  while (unvisited.size > 0) {
    let curr = null;
    for (const id of unvisited) {
      if (curr === null || dist[id] < dist[curr]) curr = id;
    }
    if (curr === null || dist[curr] === Infinity || curr === goal) break;
    unvisited.delete(curr);

    for (const neighbor of adj[curr]) {
      const alt = dist[curr] + neighbor.w;
      if (alt < dist[neighbor.node]) {
        dist[neighbor.node] = alt;
        prev[neighbor.node] = curr;
      }
    }
  }

  if (dist[goal] === Infinity) return null;
  const path = [];
  for (let u = goal; u !== undefined; u = prev[u]) path.unshift(u);
  return { path, distance: dist[goal] };
}

function markPath(path) {
  for (let i = 0; i < path.length; i++) {
    activeNodesHighlight.add(path[i]);
    if (i < path.length - 1) {
      activePathEdges.push([path[i], path[i + 1]]);
    }
  }
}

function startRouteAnimation(pathNodes) {
  if (routeAnimId) cancelAnimationFrame(routeAnimId);

  orderedRoutePoints = pathNodes;
  routeProgress = 0;

  if (mapStage) mapStage.classList.add("tilt-3d");

  const duration = 1600;
  const startTime = performance.now();

  function animate(now) {
    const elapsed = now - startTime;
    const t = Math.min(elapsed / duration, 1);
    routeProgress = 1 - Math.pow(1 - t, 3);
    drawGraph();

    if (t < 1) {
      routeAnimId = requestAnimationFrame(animate);
    } else {
      routeAnimId = null;
    }
  }
  routeAnimId = requestAnimationFrame(animate);
}

function runShortestPath() {
  const start = startSelect.value;
  const end = endSelect.value;
  const mode = modeSelect.value;

  activeStart = start;
  activeEnd = end;
  activePathEdges = [];
  activeNodesHighlight.clear();
  orderedRoutePoints = [];

  if (start === end) {
    if (mapStage) mapStage.classList.remove("tilt-3d");
    infoBox.innerHTML = `Titik awal dan tujuan sama: <strong>${start}</strong> (0 meter).`;
    drawGraph();
    return;
  }

  if (mode === "walk") {
    const res = dijkstra(start, end, getAllowedEdges("walk"));
    if (!res) {
      infoBox.innerHTML = "Rute tidak ditemukan.";
      drawGraph();
      return;
    }
    markPath(res.path);
    startRouteAnimation(res.path);
    infoBox.innerHTML =
      `<strong>Rute Jalan Kaki</strong><br>` +
      `Jarak total: <strong>${res.distance} m</strong><br>` +
      `Jalur: ${res.path.join(" → ")}`;
  } else {
    const vehicleEdges = getAllowedEdges(mode);
    const walkEdges = getAllowedEdges("walk");
    const parkOptions = PARKING_NODES[mode];

    let best = null;
    for (const park of parkOptions) {
      const leg1 = dijkstra(start, park, vehicleEdges);
      const leg2 = dijkstra(park, end, walkEdges);
      if (leg1 && leg2) {
        const total = leg1.distance + leg2.distance;
        if (!best || total < best.total) {
          best = { park, leg1, leg2, total };
        }
      }
    }

    if (!best) {
      if (mapStage) mapStage.classList.remove("tilt-3d");
      infoBox.innerHTML =
        `Akses kendaraan dari <strong>${start}</strong> dibatasi. Gunakan mode <strong>Jalan Kaki</strong>.`;
      drawGraph();
      return;
    }

    markPath(best.leg1.path);
    markPath(best.leg2.path);
    const fullPath = [...best.leg1.path, ...best.leg2.path.slice(1)];
    startRouteAnimation(fullPath);

    infoBox.innerHTML =
      `<strong>Rute ${mode === "car" ? "Mobil" : "Motor"}</strong> (via jalur luar)<br>` +
      `Parkir di: <strong>${best.park}</strong><br>` +
      `Berkendara: <strong>${best.leg1.distance} m</strong> | Jalan kaki: <strong>${best.leg2.distance} m</strong><br>` +
      `Total: <strong>${best.total} m</strong><br>` +
      `Jalur kendaraan: ${best.leg1.path.join(" → ")}<br>` +
      `Lanjut jalan kaki: ${best.leg2.path.join(" → ")}`;
  }
}

// ===== KRUSKAL MST =====
function runMST() {
  if (mapStage) mapStage.classList.remove("tilt-3d");
  if (routeAnimId) cancelAnimationFrame(routeAnimId);
  orderedRoutePoints = [];
  routeProgress = 1;

  const sorted = [...edges].sort((a, b) => a.w - b.w);
  const parent = {};
  nodes.forEach(n => (parent[n.id] = n.id));
  const find = x => (parent[x] === x ? x : (parent[x] = find(parent[x])));
  const union = (a, b) => {
    parent[find(a)] = find(b);
  };

  activePathEdges = [];
  activeNodesHighlight.clear();
  let totalWeight = 0;
  const mstList = [];

  for (const e of sorted) {
    if (find(e.u) !== find(e.v)) {
      union(e.u, e.v);
      activePathEdges.push([e.u, e.v]);
      activeNodesHighlight.add(e.u);
      activeNodesHighlight.add(e.v);
      totalWeight += e.w;
      mstList.push(`${e.u} ↔ ${e.v} (${e.w} m)`);
    }
  }

  infoBox.innerHTML = `<strong>MST (Kruskal)</strong>: ${mstList.length} sisi, total bobot <strong>${totalWeight} m</strong>.`;
  showOutput("Minimum Spanning Tree (Kruskal)", `<p>Total bobot minimum: <strong>${totalWeight} m</strong></p><ol>${mstList.map(i => `<li>${i}</li>`).join("")}</ol>`);
  drawGraph();
}

// ===== BFS & DFS =====
function runBFS() {
  const start = startSelect.value;
  const adj = buildAdj(edges);
  const visited = new Set([start]);
  const queue = [start];
  const order = [];

  while (queue.length > 0) {
    const u = queue.shift();
    order.push(u);
    for (const nb of adj[u]) {
      if (!visited.has(nb.node)) {
        visited.add(nb.node);
        queue.push(nb.node);
      }
    }
  }

  showOutput(`BFS dari "${start}"`, `<p>${order.join(" → ")}</p>`);
}

function runDFS() {
  const start = startSelect.value;
  const adj = buildAdj(edges);
  const visited = new Set();
  const order = [];

  function dfs(u) {
    visited.add(u);
    order.push(u);
    for (const nb of adj[u]) {
      if (!visited.has(nb.node)) dfs(nb.node);
    }
  }
  dfs(start);

  showOutput(`DFS dari "${start}"`, `<p>${order.join(" → ")}</p>`);
}

// ===== DERAJAT & EULER =====
function runEuler() {
  const adj = buildAdj(edges);
  const oddNodes = [];
  let rows = "";

  nodes.forEach(n => {
    const deg = adj[n.id].length;
    if (deg % 2 !== 0) oddNodes.push(n.id);
    rows += `<li><strong>${n.id}</strong>: derajat ${deg} (${deg % 2 === 0 ? "Genap" : "Ganjil"})</li>`;
  });

  let conclusion = "Bukan Graph Euler";
  if (oddNodes.length === 0) conclusion = "Memiliki Sirkuit Euler (0 titik berderajat ganjil)";
  else if (oddNodes.length === 2) conclusion = "Memiliki Lintasan Euler (2 titik berderajat ganjil)";

  showOutput(
    "Derajat & Verifikasi Euler",
    `<p><strong>Kesimpulan:</strong> ${conclusion} (${oddNodes.length} titik ganjil).</p><ul>${rows}</ul>`
  );
}

// ===== MATRIKS KETETANGGAAN =====
function runMatrix() {
  const names = nodes.map(n => n.id);
  const idx = {};
  names.forEach((n, i) => (idx[n] = i));

  const mat = Array.from({ length: names.length }, () => Array(names.length).fill(0));
  edges.forEach(e => {
    mat[idx[e.u]][idx[e.v]] = e.w;
    mat[idx[e.v]][idx[e.u]] = e.w;
  });

  let html = `<table class="matrix-table"><thead><tr><th>Titik</th>`;
  names.forEach(n => (html += `<th>${n.split(" ")[0]}</th>`));
  html += `</tr></thead><tbody>`;
  names.forEach((n, r) => {
    html += `<tr><th>${n}</th>`;
    mat[r].forEach(val => (html += `<td>${val}</td>`));
    html += `</tr>`;
  });
  html += `</tbody></table>`;

  showOutput("Matriks Ketetanggaan (20 × 20)", html);
}

function showOutput(title, html) {
  outputTitle.textContent = title;
  outputContent.innerHTML = html;
  outputPanel.classList.remove("hidden");
}

// ===== GAMBAR KANVAS & ANIMASI RUTE BIRU 3D =====
function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  canvas.width = rect.width * window.devicePixelRatio;
  canvas.height = rect.height * window.devicePixelRatio;
  ctx.setTransform(window.devicePixelRatio, 0, 0, window.devicePixelRatio, 0, 0);
  drawGraph();
}

function isEdgeActive(u, v) {
  return activePathEdges.some(([a, b]) => (a === u && b === v) || (a === v && b === u));
}

function drawGraph() {
  const w = canvas.getBoundingClientRect().width;
  const h = canvas.getBoundingClientRect().height;
  ctx.clearRect(0, 0, w, h);

  const map = {};
  nodes.forEach(n => {
    map[n.id] = { x: n.x * w, y: n.y * h };
  });

  // 1. Sisi dasar (edges)
  edges.forEach(e => {
    const a = map[e.u];
    const b = map[e.v];

    ctx.save();
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);

    if (isEdgeActive(e.u, e.v) && orderedRoutePoints.length === 0) {
      ctx.strokeStyle = "#2563eb";
      ctx.lineWidth = 3.5;
    } else if (e.type === "walk") {
      ctx.strokeStyle = "rgba(217, 119, 6, 0.7)";
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.8;
    } else {
      ctx.strokeStyle = "rgba(24, 24, 27, 0.22)";
      ctx.lineWidth = 2.2;
    }
    ctx.stroke();

    const mx = (a.x + b.x) / 2;
    const my = (a.y + b.y) / 2;
    ctx.fillStyle = "#52525b";
    ctx.font = "600 9.5px system-ui";
    ctx.fillText(`${e.w}m`, mx + 3, my - 3);
    ctx.restore();
  });

  // 2. Animasi garis biru 3D untuk Rute Terpendek
  if (orderedRoutePoints.length >= 2) {
    const segCount = orderedRoutePoints.length - 1;
    const totalDraw = segCount * routeProgress;
    const fullSegs = Math.floor(totalDraw);
    const partial = totalDraw - fullSegs;

    let headX = map[orderedRoutePoints[0]].x;
    let headY = map[orderedRoutePoints[0]].y;

    // Bayangan 3D di bawah garis biru
    ctx.save();
    ctx.beginPath();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "rgba(37, 99, 235, 0.2)";
    ctx.lineWidth = 10;
    ctx.moveTo(headX, headY + 6);
    for (let i = 0; i < fullSegs; i++) {
      const p = map[orderedRoutePoints[i + 1]];
      ctx.lineTo(p.x, p.y + 6);
      headX = p.x;
      headY = p.y;
    }
    if (fullSegs < segCount) {
      const p1 = map[orderedRoutePoints[fullSegs]];
      const p2 = map[orderedRoutePoints[fullSegs + 1]];
      headX = p1.x + (p2.x - p1.x) * partial;
      headY = p1.y + (p2.y - p1.y) * partial;
      ctx.lineTo(headX, headY + 6);
    }
    ctx.stroke();
    ctx.restore();

    // Garis biru utama
    ctx.save();
    ctx.beginPath();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";
    ctx.strokeStyle = "#2563eb";
    ctx.lineWidth = 4.5;
    ctx.moveTo(map[orderedRoutePoints[0]].x, map[orderedRoutePoints[0]].y);
    for (let i = 0; i < fullSegs; i++) {
      const p = map[orderedRoutePoints[i + 1]];
      ctx.lineTo(p.x, p.y);
    }
    if (fullSegs < segCount) {
      ctx.lineTo(headX, headY);
    }
    ctx.stroke();
    ctx.restore();

    // Marker 3D melayang
    ctx.save();
    ctx.beginPath();
    ctx.ellipse(headX, headY + 7, 7, 3.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = "rgba(0, 0, 0, 0.25)";
    ctx.fill();

    ctx.beginPath();
    ctx.arc(headX, headY - 4, 7, 0, Math.PI * 2);
    ctx.fillStyle = "#2563eb";
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();
    ctx.restore();
  }

  // 3. Titik (nodes)
  nodes.forEach(n => {
    const p = map[n.id];
    ctx.save();
    ctx.beginPath();
    ctx.arc(p.x, p.y, 6.5, 0, Math.PI * 2);

    if (n.id === activeStart) ctx.fillStyle = "#16a34a";
    else if (n.id === activeEnd) ctx.fillStyle = "#dc2626";
    else if (activeNodesHighlight.has(n.id)) ctx.fillStyle = "#2563eb";
    else ctx.fillStyle = "#18181b";

    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = "#ffffff";
    ctx.stroke();

    ctx.fillStyle = "#18181b";
    ctx.font = "600 10px system-ui";
    ctx.fillText(n.id, p.x + 9, p.y + 3);
    ctx.restore();
  });
}

// ===== EVENT LISTENERS =====
document.getElementById("btnShortest").addEventListener("click", runShortestPath);
document.getElementById("btnMST").addEventListener("click", runMST);
document.getElementById("btnBFS").addEventListener("click", runBFS);
document.getElementById("btnDFS").addEventListener("click", runDFS);
document.getElementById("btnEuler").addEventListener("click", runEuler);
document.getElementById("btnMatrix").addEventListener("click", runMatrix);
document.getElementById("btnCloseOutput").addEventListener("click", () => outputPanel.classList.add("hidden"));
window.addEventListener("resize", resizeCanvas);

// ===== INIT & SPLASH SCREEN =====
initSelects();
resizeCanvas();

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(() => {});
}

window.addEventListener("load", () => {
  const splash = document.getElementById("splash-screen");
  if (!splash) return;
  setTimeout(() => {
    splash.classList.add("hide");
    setTimeout(() => splash.remove(), 500);
  }, 2200);
});
