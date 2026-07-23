const ids = ["temp", "grind", "time", "dose", "water"];
let chart;

function grindLabel(v) {
  if (v <= 2) return "very fine";
  if (v <= 4) return "fine";
  if (v <= 6) return "medium";
  if (v <= 8) return "coarse";
  return "very coarse";
}

function formatTime(s) {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${m}:${sec.toString().padStart(2, "0")}`;
}

// Newton's law of cooling for water temp, and an exponential-approach-to-
// saturation model for extraction yield (faster with finer grind + hotter water).
function computeAt(T0, grind, t) {
  const ambient = 22;
  const kCool = 0.0045;
  const T = ambient + (T0 - ambient) * Math.exp(-kCool * t);

  const EYmax = 26; // max practically extractable %, industry figure
  const grindFactor = (11 - grind) / 10;
  const tempFactor = Math.pow(T0 / 93, 2.2);
  const kExtract = 0.0009 * grindFactor * tempFactor;
  const EY = EYmax * (1 - Math.exp(-kExtract * t));

  return { T, EY };
}

function update() {
  const T0 = +document.getElementById("temp").value;
  const grind = +document.getElementById("grind").value;
  const time = +document.getElementById("time").value;
  const dose = +document.getElementById("dose").value;
  const waterVol = +document.getElementById("water").value;

  document.getElementById("temp-out").textContent = `${T0}°C`;
  document.getElementById("grind-out").textContent = `${grind} · ${grindLabel(grind)}`;
  document.getElementById("time-out").textContent = formatTime(time);
  document.getElementById("dose-out").textContent = `${dose} g`;
  document.getElementById("water-out").textContent = `${waterVol} ml`;

  const { T: finalT, EY } = computeAt(T0, grind, time);
  const TDS = (EY * dose) / waterVol;

  document.getElementById("ey-val").textContent = `${EY.toFixed(1)}%`;
  document.getElementById("tds-val").textContent = `${TDS.toFixed(2)}%`;
  document.getElementById("finaltemp-val").textContent = `${finalT.toFixed(0)}°C`;

  let verdict = "Balanced";
  if (EY < 18 && TDS < 1.15) verdict = "Weak & sour";
  else if (EY < 18) verdict = "Under-extracted";
  else if (EY > 22 && TDS > 1.35) verdict = "Strong & bitter";
  else if (EY > 22) verdict = "Over-extracted";
  else if (TDS < 1.15) verdict = "Weak";
  else if (TDS > 1.35) verdict = "Too strong";
  document.getElementById("verdict-val").textContent = verdict;

  const labels = [];
  const data = [];
  const step = Math.max(10, Math.round(time / 24));
  for (let t = 0; t <= time; t += step) {
    labels.push(t);
    data.push(computeAt(T0, grind, t).EY.toFixed(2));
  }
  if (chart) {
    chart.data.labels = labels;
    chart.data.datasets[0].data = data;
    chart.update("none");
  }

  drawControlChart(EY, TDS);
}

function drawControlChart(EY, TDS) {
  const svg = document.getElementById("controlChart");
  const pad = { l: 50, r: 20, t: 20, b: 40 };
  const w = 500 - pad.l - pad.r;
  const h = 380 - pad.t - pad.b;
  const xMin = 14, xMax = 26, yMin = 0.8, yMax = 1.6;
  const x = (v) => pad.l + ((v - xMin) / (xMax - xMin)) * w;
  const y = (v) => pad.t + h - ((v - yMin) / (yMax - yMin)) * h;

  const gridline = "#3a2a1c";
  const muted = "#b8a794";
  const idealFill = "#2d3d26";
  const idealStroke = "#7fa66b";

  let s = "";
  s += `<rect x="${x(18)}" y="${y(1.35)}" width="${x(22) - x(18)}" height="${y(1.15) - y(1.35)}" fill="${idealFill}" stroke="${idealStroke}" stroke-width="1"/>`;
  for (let gx = 16; gx <= 24; gx += 2) {
    s += `<line x1="${x(gx)}" y1="${pad.t}" x2="${x(gx)}" y2="${pad.t + h}" stroke="${gridline}" stroke-width="1"/>`;
  }
  for (let gy = 0.9; gy <= 1.5; gy += 0.15) {
    s += `<line x1="${pad.l}" y1="${y(gy)}" x2="${pad.l + w}" y2="${y(gy)}" stroke="${gridline}" stroke-width="1"/>`;
  }
  s += `<line x1="${pad.l}" y1="${pad.t + h}" x2="${pad.l + w}" y2="${pad.t + h}" stroke="${muted}" stroke-width="1"/>`;
  s += `<line x1="${pad.l}" y1="${pad.t}" x2="${pad.l}" y2="${pad.t + h}" stroke="${muted}" stroke-width="1"/>`;
  [16, 18, 20, 22, 24].forEach((gx) => {
    s += `<text x="${x(gx)}" y="${pad.t + h + 18}" font-size="11" fill="${muted}" text-anchor="middle">${gx}%</text>`;
  });
  [0.9, 1.05, 1.2, 1.35, 1.5].forEach((gy) => {
    s += `<text x="${pad.l - 8}" y="${y(gy) + 4}" font-size="11" fill="${muted}" text-anchor="end">${gy.toFixed(2)}</text>`;
  });
  s += `<text x="${pad.l + w / 2}" y="370" font-size="12" fill="${muted}" text-anchor="middle">Extraction yield</text>`;
  s += `<text x="14" y="${pad.t + h / 2}" font-size="12" fill="${muted}" text-anchor="middle" transform="rotate(-90 14 ${pad.t + h / 2})">TDS strength</text>`;
  s += `<text x="${x(20)}" y="${y(1.25) + 4}" font-size="12" fill="${idealStroke}" text-anchor="middle" font-weight="500">Ideal</text>`;

  const cx = x(Math.max(xMin, Math.min(xMax, EY)));
  const cy = y(Math.max(yMin, Math.min(yMax, TDS)));
  s += `<circle cx="${cx}" cy="${cy}" r="8" fill="#c25b4a" stroke="#1c120b" stroke-width="2"/>`;

  svg.innerHTML = s;
}

function init() {
  const ctx = document.getElementById("curveChart");
  chart = new Chart(ctx, {
    type: "line",
    data: {
      labels: [],
      datasets: [
        {
          label: "Extraction %",
          data: [],
          borderColor: "#d4a24e",
          backgroundColor: "rgba(212,162,78,0.12)",
          fill: true,
          tension: 0.3,
          pointRadius: 0,
          borderWidth: 2,
        },
      ],
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: { legend: { display: false } },
      scales: {
        x: {
          title: { display: true, text: "Time (s)", color: "#b8a794" },
          grid: { display: false },
          ticks: { color: "#b8a794" },
        },
        y: {
          title: { display: true, text: "Extraction yield (%)", color: "#b8a794" },
          min: 0,
          max: 26,
          grid: { color: "#3a2a1c" },
          ticks: { color: "#b8a794" },
        },
      },
    },
  });

  ids.forEach((id) => document.getElementById(id).addEventListener("input", update));
  update();
}

init();
