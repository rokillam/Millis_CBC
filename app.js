// =========================================================
// Millis Christmas Bird Count (1972–2025) Dashboard Engine
// =========================================================

const CSV_PATH = 'data/millis_cbc.csv';

let years = [];
let speciesList = [];
let totalsRow = [];
let speciesCountRow = [];

let historyChart = null;
let decadeChart = null;
let circleChart = null;

// DOM Elements
const speciesSelect = document.getElementById('species-select');
const speciesSearch = document.getElementById('species-search');
const toggleMovingAvg = document.getElementById('toggle-moving-avg');
const toggleChartType = document.getElementById('toggle-chart-type');
const pillButtons = document.querySelectorAll('.pill-btn');

// Initialize on page load
document.addEventListener('DOMContentLoaded', () => {
  loadCSVData();
  setupEventListeners();
});

// 1. Fetch and Parse the Millis CSV
function loadCSVData() {
  Papa.parse(CSV_PATH, {
    download: true,
    skipEmptyLines: false,
    complete: function (results) {
      processParsedData(results.data);
    },
    error: function (err) {
      console.error('Error loading CSV:', err);
      document.getElementById('selected-species-title').textContent =
        'Error loading data/millis_cbc.csv — check file path.';
    }
  });
}

// 2. Clean Headers, Numbers, and Summary Rows
function processParsedData(rows) {
  const headerRow = rows[1];
  const validColIndices = [];

  headerRow.forEach((cell, idx) => {
    if (idx === 0) return;
    const trimmed = String(cell || '').trim();
    if (/^\d{2}$/.test(trimmed)) {
      const twoDigit = parseInt(trimmed, 10);
      const fullYear = twoDigit >= 70 ? 1900 + twoDigit : 2000 + twoDigit;
      years.push(fullYear);
      validColIndices.push(idx);
    }
  });

  for (let r = 2; r < rows.length; r++) {
    const row = rows[r];
    if (!row || !row[0]) continue;

    const name = String(row[0]).trim();
    if (!name) continue;

    const values = validColIndices.map((colIdx) => parseCellValue(row[colIdx]));

    if (name.toLowerCase() === 'totals') {
      totalsRow = values.map((v) => v.num || 0);
    } else if (name.toLowerCase() === 'no. species') {
      speciesCountRow = values.map((v) => v.num || 0);
    } else {
      const hasAnyRecord = values.some((v) => v.num > 0 || v.isCW);
      speciesList.push({
        name,
        values,
        hasAnyRecord
      });
    }
  }

  updateCircleKPIs();
  populateSpeciesDropdown(speciesList);

  const defaultSpecies =
    speciesList.find((s) => s.name === 'Red-bellied Woodpecker')?.name ||
    speciesList[0]?.name;

  if (defaultSpecies) {
    speciesSelect.value = defaultSpecies;
    updateSpeciesDashboard(defaultSpecies);
  }

  renderCircleTotalsChart();
}

function parseCellValue(rawCell) {
  const str = String(rawCell || '').trim();
  if (!str) {
    return { num: 0, isCW: false, raw: '' };
  }
  if (str.toLowerCase() === 'cw') {
    return { num: null, isCW: true, raw: 'CW' };
  }
  const cleaned = Number(str.replace(/,/g, ''));
  return {
    num: isNaN(cleaned) ? 0 : cleaned,
    isCW: false,
    raw: str
  };
}

// 3. Populate Searchable Dropdown
function populateSpeciesDropdown(list) {
  const currentVal = speciesSelect.value;
  speciesSelect.innerHTML = '';

  list.forEach((sp) => {
    const opt = document.createElement('option');
    opt.value = sp.name;
    opt.textContent = sp.hasAnyRecord ? sp.name : `${sp.name} (0 recorded)`;
    speciesSelect.appendChild(opt);
  });

  if (list.some((s) => s.name === currentVal)) {
    speciesSelect.value = currentVal;
  }
}

// 4. Update Top Banner KPIs
function updateCircleKPIs() {
  const activeTaxaCount = speciesList.filter((s) => s.hasAnyRecord).length;
  document.getElementById('kpi-years').textContent = years.length;
  document.getElementById('kpi-species').textContent = activeTaxaCount;

  if (speciesCountRow.length) {
    const maxSp = Math.max(...speciesCountRow);
    const maxSpYear = years[speciesCountRow.indexOf(maxSp)];
    document.getElementById('kpi-max-species').textContent = maxSp;
    document.querySelector('#kpi-max-species + .kpi-sub').textContent = `Recorded in ${maxSpYear}`;
  }

  if (totalsRow.length) {
    const maxBirds = Math.max(...totalsRow);
    const maxBirdsYear = years[totalsRow.indexOf(maxBirds)];
    document.getElementById('kpi-max-birds').textContent = maxBirds.toLocaleString();
    document.querySelector('#kpi-max-birds + .kpi-sub').textContent = `Recorded in ${maxBirdsYear}`;
  }
}

// 5. Update All Stats, Narrative & Charts for Selected Species
function updateSpeciesDashboard(speciesName) {
  const species = speciesList.find((s) => s.name === speciesName);
  if (!species) return;

  pillButtons.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.species === speciesName);
  });

  document.getElementById('selected-species-title').textContent = species.name;

  const numericCounts = species.values.map((v) => (v.num !== null ? v.num : 0));
  const cwYears = years.filter((_, idx) => species.values[idx].isCW);

  // All-Time High
  const maxVal = Math.max(...numericCounts);
  const peakYears = years.filter((_, idx) => numericCounts[idx] === maxVal && maxVal > 0);
  document.getElementById('stat-high').textContent = maxVal.toLocaleString();
  document.getElementById('stat-high-year').textContent =
    maxVal > 0 ? `Year${peakYears.length > 1 ? 's' : ''}: ${peakYears.join(', ')}` : 'No count-day birds';

  // Latest Year (2025)
  const latestIdx = years.length - 1;
  const latestObj = species.values[latestIdx];
  const latestDisplay = latestObj.isCW ? 'CW' : (latestObj.num || 0).toLocaleString();
  document.getElementById('stat-latest').textContent = latestDisplay;

  // Mean & Median
  const sum = numericCounts.reduce((a, b) => a + b, 0);
  const mean = sum / years.length;
  const sorted = [...numericCounts].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median =
    sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;

  document.getElementById('stat-avg').textContent =
    mean >= 10 ? Math.round(mean).toLocaleString() : mean.toFixed(1);
  document.getElementById('stat-median').textContent = `Median: ${median.toLocaleString()}`;

  // Comparison to historical average
  if (latestObj.isCW) {
    document.getElementById('stat-latest-diff').textContent = 'Seen during Count Week only';
  } else if (mean > 0) {
    const pctDiff = Math.round(((latestObj.num - mean) / mean) * 100);
    const sign = pctDiff >= 0 ? '+' : '';
    document.getElementById('stat-latest-diff').textContent = `${sign}${pctDiff}% vs. 52-count avg`;
  } else {
    document.getElementById('stat-latest-diff').textContent = '0 historical average';
  }

  // Frequency
  const yearsPresent = numericCounts.filter((n) => n > 0).length;
  const freqPct = Math.round((yearsPresent / years.length) * 100);
  document.getElementById('stat-freq').textContent = `${yearsPresent} / ${years.length} yrs`;
  document.getElementById('stat-cw').textContent =
    `Recorded on ${freqPct}% of counts` + (cwYears.length ? ` (+${cwYears.length} CW)` : '');

  // Count Week legend badge
  const cwNote = document.getElementById('cw-legend-note');
  if (cwYears.length > 0) {
    cwNote.classList.remove('hidden');
    cwNote.textContent = `⭐ Count Week (CW) only in: ${cwYears.join(', ')}`;
  } else {
    cwNote.classList.add('hidden');
  }

  // Trend Classification & Narrative
  const trendInfo = analyzeTrend(species, numericCounts, mean, yearsPresent, maxVal, peakYears, cwYears);
  const badge = document.getElementById('species-trend-badge');
  badge.textContent = trendInfo.label;
  badge.className = `trend-badge ${trendInfo.cssClass}`;

  document.getElementById('species-analysis-text').innerHTML = trendInfo.htmlSummary;

  // Render Charts
  renderSpeciesHistoryChart(species, numericCounts);
  renderDecadeChart(numericCounts);
}
// 6. Automated Statistical Trend Classifier
function analyzeTrend(species, counts, mean, yearsPresent, maxVal, peakYears, cwYears) {
  const earlySlice = counts.slice(0, 18); // 1972–1989
  const modernSlice = counts.slice(36);   // 2010–2025

  const earlyAvg = earlySlice.reduce((a, b) => a + b, 0) / earlySlice.length;
  const modernAvg = modernSlice.reduce((a, b) => a + b, 0) / modernSlice.length;

  const variance = counts.reduce((acc, val) => acc + Math.pow(val - mean, 2), 0) / counts.length;
  const stdDev = Math.sqrt(variance);
  const cv = mean > 0 ? stdDev / mean : 0;

  let label = 'Steady Resident';
  let cssClass = 'steady';

  if (yearsPresent === 0 && cwYears.length === 0) {
    label = 'No Sightings Recorded';
    cssClass = 'steady';
  } else if (yearsPresent <= 6) {
    label = 'Rare / Occasional Visitor';
    cssClass = 'irruptive';
  } else if (modernAvg > earlyAvg * 1.6 && modernAvg >= 2) {
    label = '📈 Long-Term Increase';
    cssClass = 'increasing';
  } else if (earlyAvg > modernAvg * 1.6 && earlyAvg >= 2) {
    label = '📉 Long-Term Decline';
    cssClass = 'decreasing';
  } else if (cv >= 1.15) {
    label = '⚡ Irruptive / Fluctuating';
    cssClass = 'irruptive';
  } else {
    label = '⚖️ Steady Presence';
    cssClass = 'steady';
  }

  const firstIdx = counts.findIndex((n) => n > 0);
  const lastIdx = counts.map((n) => n > 0).lastIndexOf(true);
  const firstYear = firstIdx !== -1 ? years[firstIdx] : 'N/A';
  const lastYear = lastIdx !== -1 ? years[lastIdx] : 'N/A';

  const bullets = [];
  if (yearsPresent === 0 && cwYears.length === 0) {
    bullets.push(`<strong>Zero records:</strong> ${species.name} is listed on the Millis checklist template but has not been tallied between 1972 and 2025.`);
  } else {
    bullets.push(`<strong>Historical Span:</strong> First tallied on count day in <strong>${firstYear}</strong> and most recently recorded in <strong>${lastYear}</strong> (${yearsPresent} of ${years.length} counts).`);
    bullets.push(`<strong>Era Comparison:</strong> Averaged <strong>${earlyAvg.toFixed(1)}</strong> birds/count in the 1970s–80s compared to <strong>${modernAvg.toFixed(1)}</strong> birds/count since 2010.`);
    if (maxVal > 0) {
      bullets.push(`<strong>Peak Abundance:</strong> Reached an all-time high of <strong>${maxVal.toLocaleString()}</strong> individuals in <strong>${peakYears.join(', ')}</strong>.`);
    }
    if (cwYears.length > 0) {
      bullets.push(`<strong>Count Week:</strong> Detected during Count Week (within 3 days of count day) in <strong>${cwYears.join(', ')}</strong>.`);
    }
  }

  const htmlSummary = bullets.map((b) => `<div class="analysis-item">${b}</div>`).join('');
  return { label, cssClass, htmlSummary };
}

// 7. Render Main Historical Timeline Chart
function renderSpeciesHistoryChart(species, numericCounts) {
  const ctx = document.getElementById('speciesHistoryChart').getContext('2d');
  if (historyChart) historyChart.destroy();

  const isBar = toggleChartType.checked;
  const showMA = toggleMovingAvg.checked;

  const movingAvg = numericCounts.map((_, idx, arr) => {
    const start = Math.max(0, idx - 2);
    const end = Math.min(arr.length - 1, idx + 2);
    const subset = arr.slice(start, end + 1);
    const avg = subset.reduce((a, b) => a + b, 0) / subset.length;
    return Number(avg.toFixed(1));
  });

  const pointStyles = species.values.map((v) => (v.isCW ? 'star' : 'circle'));
  const pointRadii = species.values.map((v) => (v.isCW ? 9 : isBar ? 0 : 3.5));
  const pointColors = species.values.map((v) => (v.isCW ? '#d97706' : '#0d9488'));

  const datasets = [
    {
      label: `${species.name} Count`,
      data: numericCounts,
      type: isBar ? 'bar' : 'line',
      borderColor: '#0d9488',
      backgroundColor: isBar ? 'rgba(13, 148, 136, 0.75)' : 'rgba(13, 148, 136, 0.14)',
      borderWidth: isBar ? 1 : 2.5,
      fill: !isBar,
      tension: 0.25,
      pointStyle: pointStyles,
      pointRadius: pointRadii,
      pointHoverRadius: 7,
      pointBackgroundColor: pointColors,
      pointBorderColor: pointColors,
      order: 2
    }
  ];

  if (showMA) {
    datasets.push({
      label: '5-Year Moving Average',
      data: movingAvg,
      type: 'line',
      borderColor: '#d97706',
      backgroundColor: 'transparent',
      borderWidth: 2.5,
      borderDash: new Array(6, 6),
      pointRadius: 0,
      pointHoverRadius: 4,
      tension: 0.35,
      order: 1
    });
  }

  historyChart = new Chart(ctx, {
    data: {
      labels: years,
      datasets
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: {
        mode: 'index',
        intersect: false
      },
      plugins: {
        legend: {
          position: 'top',
          labels: { usePointStyle: true, boxWidth: 10 }
        },
        tooltip: {
          callbacks: {
            label: function (context) {
              const idx = context.dataIndex;
              if (context.datasetIndex === 0 && species.values[idx].isCW) {
                return `${species.name}: Count Week (CW)`;
              }
              return `${context.dataset.label}: ${context.parsed.y.toLocaleString()}`;
            }
          }
        }
      },
      scales: {
        x: {
          grid: { display: false },
          ticks: { maxRotation: 45, minRotation: 0 }
        },
        y: {
          beginAtZero: true,
          grid: { color: '#e2e8f0' },
          ticks: { precision: 0 }
        }
      }
    }
  });
}

// 8. Render Decade-by-Decade Average Bar Chart
function renderDecadeChart(numericCounts) {
  const ctx = document.getElementById('decadeChart').getContext('2d');
  if (decadeChart) decadeChart.destroy();

  const decades = [
    { label: '1970s (72–79)', start: 1970, end: 1979 },
    { label: '1980s (80–89)', start: 1980, end: 1989 },
    { label: '1990s (90–99)', start: 1990, end: 1999 },
    { label: '2000s (00–09)', start: 2000, end: 2009 },
    { label: '2010s (10–19)', start: 2010, end: 2019 },
    { label: '2020s (20–25)', start: 2020, end: 2029 }
  ];

  const decadeAverages = decades.map((dec) => {
    const vals = [];
    years.forEach((yr, idx) => {
      if (yr >= dec.start && yr <= dec.end) {
        vals.push(numericCounts[idx]);
      }
    });
    if (!vals.length) return 0;
    const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
    return Number(avg.toFixed(1));
  });

  decadeChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: decades.map((d) => d.label),
      datasets: [
        {
          label: 'Avg Birds per Count',
          data: decadeAverages,
          backgroundColor: [
            '#1e3a8a',
            '#0284c7',
            '#0d9488',
            '#16a34a',
            '#d97706',
            '#ea580c'
          ],
          borderRadius: 6
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) => `Mean: ${ctx.parsed.y} birds/count`
          }
        }
      },
      scales: {
        x: { grid: { display: false } },
        y: { beginAtZero: true, grid: { color: '#e2e8f0' } }
      }
    }
  });
}

// 9. Render Circle-Wide Totals & Species Richness Multi-Axis Chart
function renderCircleTotalsChart() {
  const ctx = document.getElementById('circleTotalsChart').getContext('2d');
  if (circleChart) circleChart.destroy();

  circleChart = new Chart(ctx, {
    data: {
      labels: years,
      datasets: [
        {
          type: 'line',
          label: 'Total Species Recorded',
          data: speciesCountRow,
          borderColor: '#7c3aed',
          backgroundColor: '#7c3aed',
          borderWidth: 2.5,
          pointRadius: 3,
          tension: 0.25,
          yAxisID: 'ySpecies',
          order: 1
        },
        {
          type: 'bar',
          label: 'Total Individual Birds',
          data: totalsRow,
          backgroundColor: 'rgba(37, 99, 235, 0.28)',
          borderColor: 'rgba(37, 99, 235, 0.6)',
          borderWidth: 1,
          yAxisID: 'yTotals',
          order: 2
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: {
        mode: 'index',
        intersect: false
      },
      plugins: {
        legend: {
          position: 'top',
          labels: { usePointStyle: true }
        }
      },
      scales: {
        x: { grid: { display: false } },
        yTotals: {
          type: 'linear',
          position: 'left',
          beginAtZero: true,
          title: { display: true, text: 'Total Individual Birds' },
          grid: { color: '#e2e8f0' }
        },
        ySpecies: {
          type: 'linear',
          position: 'right',
          beginAtZero: false,
          min: 20,
          max: 100,
          title: { display: true, text: 'No. of Species' },
          grid: { drawOnChartArea: false }
        }
      }
    }
  });
}

// 10. UI Event Listeners
function setupEventListeners() {
  speciesSelect.addEventListener('change', (e) => {
    updateSpeciesDashboard(e.target.value);
  });

  speciesSearch.addEventListener('input', (e) => {
    const query = e.target.value.toLowerCase().trim();
    const filtered = speciesList.filter((s) => s.name.toLowerCase().includes(query));
    populateSpeciesDropdown(filtered);
    if (filtered.length > 0) {
      speciesSelect.value = filtered[0].name;
      updateSpeciesDashboard(filtered[0].name);
    }
  });

  toggleMovingAvg.addEventListener('change', () => {
    updateSpeciesDashboard(speciesSelect.value);
  });

  toggleChartType.addEventListener('change', () => {
    updateSpeciesDashboard(speciesSelect.value);
  });

  pillButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.species;
      speciesSearch.value = '';
populateSpeciesDropdown(speciesList);
speciesSelect.value = target;
updateSpeciesDashboard(target);
});
});
}