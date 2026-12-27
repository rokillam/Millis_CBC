const CSV_PATH = 'data/cbc_history.csv';

let years = new Array();
let speciesList = new Array();
let metaRows = {
  totals: new Array(),
  speciesCount: new Array(),
  participants: new Array(),
  footHours: new Array(),
  footMiles: new Array(),
  carHours: new Array(),
  carMiles: new Array(),
  totalHours: new Array(),
  totalMiles: new Array(),
  minTemp: new Array(),
  maxTemp: new Array()
};

let historyChart = null;
let decadeChart = null;
let circleChart = null;

const SPECIES_NOTES = {
  "Fish Crow": "Shattered the all-time circle record in 2026 with 731 birds (previous high: 127 in 1980), driven by a massive winter roost/flock movement.",
  "Red-bellied Woodpecker": "Hit a new record high of 79 in 2026! Classic northward range expansion enabled by milder winters and backyard suet feeders.",
  "Common Raven": "Nearly doubled its previous record with 20 birds in 2026; re-colonized eastern MA starting around 2000.",
  "Pileated Woodpecker": "Set a new all-time high of 13 in 2026 (nearly doubling its prior record of 7), reflecting maturing forest habitat.",
  "Common Loon": "Set a new circle record with 4 birds in 2026 (surpassing 3 in 2021).",
  "Yellow-bellied Sapsucker": "Hit a record high of 3 birds in 2026 as milder December temperatures allow more sapsuckers to overwinter.",
  "Bald Eagle": "Tied its all-time record high of 9 birds in 2026; absent for the first 24 years of the count before recovering along the Charles River.",
  "Carolina Wren": "Non-migratory southern species sensitive to deep snow; milder winters have allowed Millis numbers to climb dramatically since the 1990s.",
  "Eastern Bluebird": "Tallied 181 in 2026 (2nd highest ever behind 190 in 2025)—absent from 1972–1988 before nest-box trails sparked a major comeback.",
  "Wild Turkey": "Extirpated in MA by the 1850s; MassWildlife reintroductions in the 1970s–80s sparked rapid suburban expansion by the 1990s.",
  "Evening Grosbeak": "Steep eastern decline: common at feeders in the 1970s–80s (peaking at 328 in 1985), then vanished locally after 1999.",
  "Ring-necked Pheasant": "Non-native gamebird whose numbers tracked state stocking releases and open farmland, declining as farms reverted to woods and housing.",
  "Northern Bobwhite": "Disappeared after 1998 due to loss of early-successional scrub habitat and cessation of stocking.",
  "Herring Gull": "Peaked in the thousands during the 1970s–80s (4,300 in 1986) before plummeting after open regional landfills closed in the 1990s.",
  "Great Black-backed Gull": "Followed the same sharp post-1980s drop as Herring Gull following regional landfill closures.",
  "American Kestrel": "Steady decline and disappearance after 2000 mirrors regional losses of open pastureland and nesting cavities.",
  "American Tree Sparrow": "Dropped to just 9 birds in 2026 (vs. 767 in 1988), mirroring a steep regional winter decline across New England.",
  "House Finch": "Introduced to NY in the 1940s; exploded in Millis during the 1980s (863 in 1985) before stabilizing after eye disease hit eastern flocks.",
  "Northern Cardinal": "Note: Blank cell in 2008 (between 107 in 2007 and 177 in 2009) is a spreadsheet/transcription omission rather than a real disappearance.",
  "Blue Jay": "Note: Blank cell in 1995 (between 867 in 1994 and 702 in 1996) reflects a missing tally/transcription gap.",
  "American Crow": "Peaked at 7,630 in 1989 and 5,500 in 1999 (winter roost flyovers), then dropped sharply after West Nile virus hit eastern corvids in the early 2000s.",
  "Dark-eyed Junco": "Note: In 2020, observers logged 757 birds under 'Dark-eyed Junco (Slate-colored)' before consolidating back into the parent species row."
};

const speciesSelect = document.getElementById('species-select');
const speciesSearch = document.getElementById('species-search');
const toggleBPH = document.getElementById('toggle-bph');
const toggleMovingAvg = document.getElementById('toggle-moving-avg');
const toggleChartType = document.getElementById('toggle-chart-type');
const speciesOverlaySelect = document.getElementById('species-overlay-select');
const circleMetricSelect = document.getElementById('circle-metric-select');
const pillButtons = document.querySelectorAll('.pill-btn');

document.addEventListener('DOMContentLoaded', () => {
  loadCSVData();
  setupEventListeners();
});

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
        'Error loading data/cbc_history.csv — check file path.';
    }
  });
}

function processParsedData(rows) {
  years = new Array();
  speciesList = new Array();
  Object.keys(metaRows).forEach((k) => {
    metaRows[k] = new Array();
  });

  let headerRowIdx = rows.findIndex(
    (r) => r && String(r.at(0) || '').trim().toUpperCase() === 'SPECIES'
  );
  if (headerRowIdx === -1) headerRowIdx = 1;

  const headerRow = rows[headerRowIdx];
  const validColIndices = new Array();

  headerRow.forEach((cell, idx) => {
    if (idx === 0) return;
    const trimmed = String(cell || '').trim();
    if (/^\d{4}$/.test(trimmed)) {
      years.push(parseInt(trimmed, 10));
      validColIndices.push(idx);
    } else if (/^\d{2}$/.test(trimmed)) {
      const twoDigit = parseInt(trimmed, 10);
      years.push(twoDigit >= 70 ? 1900 + twoDigit : 2000 + twoDigit);
      validColIndices.push(idx);
    }
  });

  let pastSpeciesSection = false;

  for (let r = headerRowIdx + 1; r < rows.length; r++) {
    const row = rows[r];
    if (!row || !row.at(0)) continue;

    const rawName = String(row.at(0)).trim();
    if (!rawName) continue;
    const lower = rawName.toLowerCase();

    const numSeries = validColIndices.map((colIdx) => parseNumericOrNull(row[colIdx]));

    if (lower === 'totals') {
      pastSpeciesSection = true;
      metaRows.totals = numSeries.map((v) => v || 0);
    } else if (lower === 'no. species') {
      pastSpeciesSection = true;
      metaRows.speciesCount = numSeries.map((v) => v || 0);
    } else if (lower === 'participants') {
      pastSpeciesSection = true;
      metaRows.participants = numSeries.map((v) => v || 0);
    } else if (lower === 'foot party hours') {
      pastSpeciesSection = true;
      metaRows.footHours = numSeries.map((v) => v || 0);
    } else if (lower === 'foot party distance') {
      pastSpeciesSection = true;
      metaRows.footMiles = numSeries.map((v) => v || 0);
    } else if (lower === 'car party hours') {
      pastSpeciesSection = true;
      metaRows.carHours = numSeries.map((v) => v || 0);
    } else if (lower === 'car party distance') {
      pastSpeciesSection = true;
      metaRows.carMiles = numSeries.map((v) => v || 0);
    } else if (lower === 'total field party-hours') {
      pastSpeciesSection = true;
      metaRows.totalHours = numSeries.map((v) => v || 0);
    } else if (lower === 'total party-miles') {
      pastSpeciesSection = true;
      metaRows.totalMiles = numSeries.map((v) => v || 0);
    } else if (lower.startsWith('min temp')) {
      pastSpeciesSection = true;
      metaRows.minTemp = numSeries;
    } else if (lower.startsWith('max tem')) {
      pastSpeciesSection = true;
      metaRows.maxTemp = numSeries;
    } else if (!pastSpeciesSection) {
      const values = validColIndices.map((colIdx) => parseSpeciesCell(row[colIdx]));
      const hasAnyRecord = values.some((v) => v.num > 0 || v.isCW);
      speciesList.push({
        name: rawName,
        values,
        hasAnyRecord
      });
    }
  }

  if (!metaRows.totalHours.length && metaRows.footHours.length) {
    metaRows.totalHours = years.map(
      (_, i) => Number(((metaRows.footHours[i] || 0) + (metaRows.carHours[i] || 0)).toFixed(2))
    );
  }

  updateCircleKPIs();
  populateSpeciesDropdown(speciesList);

  const defaultSpecies =
    speciesList.find((s) => s.name === 'Red-bellied Woodpecker')?.name ||
    speciesList.at(0)?.name;

  if (defaultSpecies) {
    speciesSelect.value = defaultSpecies;
    updateSpeciesDashboard(defaultSpecies);
  }

  renderCircleTotalsChart();
  renderMoversTable('records2026');
}

function parseSpeciesCell(rawCell) {
  const str = String(rawCell || '').trim();
  if (!str) return { num: 0, isCW: false, raw: '' };
  if (str.toLowerCase() === 'cw') return { num: null, isCW: true, raw: 'CW' };
  const cleaned = Number(str.replace(/,/g, ''));
  return { num: isNaN(cleaned) ? 0 : cleaned, isCW: false, raw: str };
}

function parseNumericOrNull(rawCell) {
  const str = String(rawCell || '').trim();
  if (!str) return null;
  const cleaned = Number(str.replace(/,/g, ''));
  return isNaN(cleaned) ? null : cleaned;
}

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

function updateCircleKPIs() {
  const activeTaxaCount = speciesList.filter((s) => s.hasAnyRecord).length;
  const lastIdx = years.length - 1;

  document.getElementById('kpi-years').textContent = years.length;
  document.getElementById('kpi-species').textContent = activeTaxaCount;

  if (metaRows.totals.length) {
    const latestBirds = metaRows.totals[lastIdx] || 0;
    const latestSp = metaRows.speciesCount[lastIdx] || 0;
    const latestPart = metaRows.participants[lastIdx] || 0;
    document.getElementById('kpi-2026-birds').textContent = latestBirds.toLocaleString();
    document.getElementById('kpi-2026-sub').textContent =
      `${latestSp} species • ${latestPart} participants`;
  }

  if (metaRows.totalHours.length) {
    const hrs = metaRows.totalHours[lastIdx] || 0;
    const mi = metaRows.totalMiles[lastIdx] || 0;
    const minT = metaRows.minTemp[lastIdx];
    const maxT = metaRows.maxTemp[lastIdx];
    document.getElementById('kpi-2026-effort').textContent = `${hrs.toFixed(1)} hrs`;
    const tempStr = minT !== null && maxT !== null ? `${minT}°F – ${maxT}°F • ` : '';
    document.getElementById('kpi-2026-temp').textContent = `${tempStr}${mi.toFixed(1)} mi`;
  }
}

function updateSpeciesDashboard(speciesName) {
  const species = speciesList.find((s) => s.name === speciesName);
  if (!species) return;

  const useBPH = toggleBPH.checked;

  pillButtons.forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.species === speciesName);
  });

  const titleEl = document.getElementById('selected-species-title');
  const sciName = typeof BIRD_MEDIA !== 'undefined' && BIRD_MEDIA[species.name]?.sci;
  titleEl.textContent = species.name;
  if (sciName) {
    const em = document.createElement('em');
    em.className = 'sci-name-subtitle';
    em.textContent = ` (${sciName})`;
    titleEl.appendChild(em);
  }

  updateSpeciesPhoto(species.name);


  const rawCounts = species.values.map((v) => (v.num !== null ? v.num : 0));
  const bphSeries = rawCounts.map((count, i) => {
    const hrs = metaRows.totalHours[i] || 0;
    return hrs > 0 ? Number((count / hrs).toFixed(3)) : 0;
  });

  const activeSeries = useBPH ? bphSeries : rawCounts;
  const cwYears = years.filter((_, idx) => species.values[idx].isCW);

  document.getElementById('stat-high-label').textContent = useBPH ? 'Peak Birds / Party-Hr' : 'All-Time High';
  document.getElementById('stat-latest-label').textContent = useBPH ? '2026 Birds / Party-Hr' : '2026 Count';
  document.getElementById('stat-avg-label').textContent = useBPH ? '53-Count Mean BPH' : '53-Count Mean';
  document.getElementById('history-chart-title').textContent = useBPH
    ? 'Effort-Normalized Abundance: Birds per Party-Hour (1972–2026)'
    : 'Historical Abundance: Raw Count Totals (1972–2026)';
  document.getElementById('decade-chart-title').textContent = useBPH
    ? 'Decade-by-Decade Average (Birds / Party-Hr)'
    : 'Decade-by-Decade Average (Raw Count)';

  const formatMetric = (val) => {
    if (!useBPH) return val >= 100 ? Math.round(val).toLocaleString() : Number(val.toFixed(1)).toLocaleString();
    return val >= 10 ? val.toFixed(1) : val.toFixed(2);
  };

  const maxVal = Math.max(...activeSeries);
  const peakYears = years.filter((_, idx) => activeSeries[idx] === maxVal && maxVal > 0);
  document.getElementById('stat-high').textContent = formatMetric(maxVal);
  document.getElementById('stat-high-year').textContent =
    maxVal > 0
      ? `Year${peakYears.length > 1 ? 's' : ''}: ${peakYears.join(', ')}` +
        (useBPH ? ` (${rawCounts[years.indexOf(peakYears[peakYears.length - 1])]} raw)` : '')
      : 'No count-day birds';

  const latestIdx = years.length - 1;
  const latestObj = species.values[latestIdx];
  const latestVal = activeSeries[latestIdx];
  document.getElementById('stat-latest').textContent = latestObj.isCW ? 'CW' : formatMetric(latestVal);

  const sum = activeSeries.reduce((a, b) => a + b, 0);
  const mean = sum / years.length;
  const sorted = [...activeSeries].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 !== 0 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;

  document.getElementById('stat-avg').textContent = formatMetric(mean);
  document.getElementById('stat-median').textContent = `Median: ${formatMetric(median)}`;

  if (latestObj.isCW) {
    document.getElementById('stat-latest-diff').textContent = 'Seen during Count Week only';
  } else if (mean > 0) {
    const pctDiff = Math.round(((latestVal - mean) / mean) * 100);
    const sign = pctDiff >= 0 ? '+' : '';
    document.getElementById('stat-latest-diff').textContent = `${sign}${pctDiff}% vs. 53-count avg`;
  } else {
    document.getElementById('stat-latest-diff').textContent = '0 historical average';
  }

  const yearsPresent = rawCounts.filter((n) => n > 0).length;
  const freqPct = Math.round((yearsPresent / years.length) * 100);
  document.getElementById('stat-freq').textContent = `${yearsPresent} / ${years.length} yrs`;
  document.getElementById('stat-cw').textContent =
    `Recorded on ${freqPct}% of counts` + (cwYears.length ? ` (+${cwYears.length} CW)` : '');

  const cwNote = document.getElementById('cw-legend-note');
  if (cwYears.length > 0) {
    cwNote.classList.remove('hidden');
    cwNote.textContent = `⭐ Count Week (CW) only in: ${cwYears.join(', ')}`;
  } else {
    cwNote.classList.add('hidden');
  }

  const trendInfo = analyzeTrend(species, rawCounts, bphSeries, yearsPresent, cwYears);
  const badge = document.getElementById('species-trend-badge');
  badge.textContent = trendInfo.label;
  badge.className = `trend-badge ${trendInfo.cssClass}`;
  document.getElementById('species-analysis-text').innerHTML = trendInfo.htmlSummary;

  renderSpeciesHistoryChart(species, activeSeries, rawCounts, useBPH);
  renderDecadeChart(activeSeries, useBPH);
}

function analyzeTrend(species, rawCounts, bphSeries, yearsPresent, cwYears) {
  const earlyRaw = rawCounts.slice(0, 18);
  const modernRaw = rawCounts.slice(36);
  const earlyBPH = bphSeries.slice(0, 18);
  const modernBPH = bphSeries.slice(36);

  const earlyRawAvg = earlyRaw.reduce((a, b) => a + b, 0) / earlyRaw.length;
  const modernRawAvg = modernRaw.reduce((a, b) => a + b, 0) / modernRaw.length;
  const earlyBPHAvg = earlyBPH.reduce((a, b) => a + b, 0) / earlyBPH.length;
  const modernBPHAvg = modernBPH.reduce((a, b) => a + b, 0) / modernBPH.length;

  const meanBPH = bphSeries.reduce((a, b) => a + b, 0) / bphSeries.length;
  const variance = bphSeries.reduce((acc, val) => acc + Math.pow(val - meanBPH, 2), 0) / bphSeries.length;
  const cv = meanBPH > 0 ? Math.sqrt(variance) / meanBPH : 0;

  let label = 'Steady Resident';
  let cssClass = 'steady';

  if (yearsPresent === 0 && cwYears.length === 0) {
    label = 'No Sightings Recorded';
    cssClass = 'steady';
  } else if (yearsPresent <= 6) {
    label = 'Rare / Occasional Visitor';
    cssClass = 'irruptive';
  } else if (modernBPHAvg > earlyBPHAvg * 1.5 && modernRawAvg >= 2) {
    label = '📈 Long-Term Increase (Effort-Adjusted)';
    cssClass = 'increasing';
  } else if (earlyBPHAvg > modernBPHAvg * 1.5 && earlyRawAvg >= 2) {
    label = '📉 Long-Term Decline (Effort-Adjusted)';
    cssClass = 'decreasing';
  } else if (cv >= 1.15) {
    label = '⚡ Irruptive / Fluctuating';
    cssClass = 'irruptive';
  } else {
    label = '⚖️ Steady Presence';
    cssClass = 'steady';
  }

  const firstIdx = rawCounts.findIndex((n) => n > 0);
  const lastIdx = rawCounts.map((n) => n > 0).lastIndexOf(true);
  const firstYear = firstIdx !== -1 ? years[firstIdx] : 'N/A';
  const lastYear = lastIdx !== -1 ? years[lastIdx] : 'N/A';

  const maxRaw = Math.max(...rawCounts);
  const peakRawYears = years.filter((_, i) => rawCounts[i] === maxRaw && maxRaw > 0);
  const maxBPH = Math.max(...bphSeries);
  const peakBPHYear = years[bphSeries.indexOf(maxBPH)];

  const bullets = new Array();
  if (yearsPresent === 0 && cwYears.length === 0) {
    bullets.push(`<strong>Zero records:</strong> ${species.name} is listed on the Millis checklist template but has not been tallied between 1972 and 2026.`);
  } else {
    bullets.push(`<strong>Historical Span:</strong> First tallied on count day in <strong>${firstYear}</strong> and most recently recorded in <strong>${lastYear}</strong> (${yearsPresent} of ${years.length} counts).`);
    bullets.push(`<strong>Effort-Adjusted Era Shift:</strong> Averaged <strong>${earlyBPHAvg.toFixed(2)}</strong> birds/party-hr (${earlyRawAvg.toFixed(1)} raw) in 1972–89 vs. <strong>${modernBPHAvg.toFixed(2)}</strong> birds/party-hr (${modernRawAvg.toFixed(1)} raw) in 2010–26.`);
    if (maxRaw > 0) {
      bullets.push(`<strong>Peak Abundance:</strong> Raw high of <strong>${maxRaw.toLocaleString()}</strong> in <strong>${peakRawYears.join(', ')}</strong>; peak effort-adjusted rate of <strong>${maxBPH.toFixed(2)} birds/party-hr</strong> in <strong>${peakBPHYear}</strong>.`);
    }
    if (cwYears.length > 0) {
      bullets.push(`<strong>Count Week:</strong> Detected during Count Week in <strong>${cwYears.join(', ')}</strong>.`);
    }
  }

  const suspiciousGaps = new Array();
  for (let i = 1; i < rawCounts.length - 1; i++) {
    if (rawCounts[i] === 0 && !species.values[i].isCW && rawCounts[i - 1] >= 40 && rawCounts[i + 1] >= 40) {
      suspiciousGaps.push(`${years[i]} (flanked by ${rawCounts[i - 1].toLocaleString()} in ${years[i - 1]} & ${rawCounts[i + 1].toLocaleString()} in ${years[i + 1]})`);
    }
  }
  if (suspiciousGaps.length > 0) {
    bullets.push(`<strong>⚠️ Possible Data/Tally Gap:</strong> Recorded as blank/0 in <strong>${suspiciousGaps.join('; ')}</strong>—likely a missed tally line or spreadsheet omission rather than an actual absence.`);
  }

  if (SPECIES_NOTES[species.name]) {
    bullets.push(`<strong>Millis Ecological Context:</strong> ${SPECIES_NOTES[species.name]}`);
  }

  return {
    label,
    cssClass,
    htmlSummary: bullets.map((b) => `<div class="analysis-item">${b}</div>`).join('')
  };
}

function renderSpeciesHistoryChart(species, activeSeries, rawCounts, useBPH) {
  const ctx = document.getElementById('speciesHistoryChart').getContext('2d');
  if (historyChart) historyChart.destroy();

  const isBar = toggleChartType.checked;
  const showMA = toggleMovingAvg.checked;
  const overlayMode = speciesOverlaySelect.value;

  const movingAvg = activeSeries.map((_, idx, arr) => {
    const start = Math.max(0, idx - 2);
    const end = Math.min(arr.length - 1, idx + 2);
    const subset = arr.slice(start, end + 1);
    const avg = subset.reduce((a, b) => a + b, 0) / subset.length;
    return Number(avg.toFixed(useBPH ? 3 : 1));
  });

  const pointStyles = species.values.map((v) => (v.isCW ? 'star' : 'circle'));
  const pointRadii = species.values.map((v) => (v.isCW ? 9 : isBar ? 0 : 3.5));
  const pointColors = species.values.map((v) => (v.isCW ? '#d97706' : '#0d9488'));

  const datasets = new Array(
    {
      label: useBPH ? `${species.name} (Birds / Party-Hr)` : `${species.name} (Raw Count)`,
      data: activeSeries,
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
      yAxisID: 'yPrimary',
      order: 2
    }
  );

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
      yAxisID: 'yPrimary',
      order: 1
    });
  }
  if (overlayMode === 'hours') {
    datasets.push({
      label: 'Total Party-Hours',
      data: metaRows.totalHours,
      type: 'line',
      borderColor: '#6366f1',
      backgroundColor: 'transparent',
      borderWidth: 1.8,
      borderDash: new Array(3, 3),
      pointRadius: 2,
      tension: 0.25,
      yAxisID: 'yOverlay',
      order: 3
    });
  } else if (overlayMode === 'temp') {
    datasets.push(
      {
        label: 'Max Temp (°F)',
        data: metaRows.maxTemp,
        type: 'line',
        borderColor: '#e11d48',
        backgroundColor: 'transparent',
        borderWidth: 1.6,
        pointRadius: 2,
        spanGaps: true,
        yAxisID: 'yOverlay',
        order: 3
      },
      {
        label: 'Min Temp (°F)',
        data: metaRows.minTemp,
        type: 'line',
        borderColor: '#2563eb',
        backgroundColor: 'transparent',
        borderWidth: 1.6,
        pointRadius: 2,
        spanGaps: true,
        yAxisID: 'yOverlay',
        order: 4
      }
    );
  }

  const scales = {
    x: {
      grid: { display: false },
      ticks: { maxRotation: 45, minRotation: 0 }
    },
    yPrimary: {
      type: 'linear',
      position: 'left',
      beginAtZero: true,
      title: { display: true, text: useBPH ? 'Birds per Party-Hour' : 'Individual Birds' },
      grid: { color: '#e2e8f0' }
    }
  };

  if (overlayMode !== 'none') {
    scales.yOverlay = {
      type: 'linear',
      position: 'right',
      beginAtZero: overlayMode === 'hours',
      title: {
        display: true,
        text: overlayMode === 'hours' ? 'Total Field Party-Hours' : 'Temperature (°F)'
      },
      grid: { drawOnChartArea: false }
    };
  }

  historyChart = new Chart(ctx, {
    data: { labels: years, datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: { position: 'top', labels: { usePointStyle: true, boxWidth: 10 } },
        tooltip: {
          callbacks: {
            label: function (context) {
              const idx = context.dataIndex;
              if (context.datasetIndex === 0) {
                if (species.values[idx].isCW) return `${species.name}: Count Week (CW)`;
                const hrs = metaRows.totalHours[idx] || 0;
                return useBPH
                  ? `BPH: ${context.parsed.y.toFixed(2)} (${rawCounts[idx]} birds / ${hrs} hrs)`
                  : `Count: ${rawCounts[idx].toLocaleString()} (${(rawCounts[idx] / (hrs || 1)).toFixed(2)} BPH)`;
              }
              return `${context.dataset.label}: ${context.parsed.y}`;
            }
          }
        }
      },
      scales
    }
  });
}
function renderDecadeChart(activeSeries, useBPH) {
  const ctx = document.getElementById('decadeChart').getContext('2d');
  if (decadeChart) decadeChart.destroy();

  const decades = new Array(
    { label: '1970s (72–79)', start: 1970, end: 1979 },
    { label: '1980s (80–89)', start: 1980, end: 1989 },
    { label: '1990s (90–99)', start: 1990, end: 1999 },
    { label: '2000s (00–09)', start: 2000, end: 2009 },
    { label: '2010s (10–19)', start: 2010, end: 2019 },
    { label: '2020s (20–26)', start: 2020, end: 2029 }
  );

  const decadeAverages = decades.map((dec) => {
    const vals = new Array();
    years.forEach((yr, idx) => {
      if (yr >= dec.start && yr <= dec.end) vals.push(activeSeries.at(idx));
    });
    if (!vals.length) return 0;
    const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
    return Number(avg.toFixed(useBPH ? 2 : 1));
  });

  decadeChart = new Chart(ctx, {
    type: 'bar',
    data: {
      labels: decades.map((d) => d.label),
      datasets: new Array(
        {
          label: useBPH ? 'Avg Birds / Party-Hr' : 'Avg Birds / Count',
          data: decadeAverages,
          backgroundColor: new Array('#1e3a8a', '#0284c7', '#0d9488', '#16a34a', '#d97706', '#ea580c'),
          borderRadius: 6
        }
      )
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      plugins: {
        legend: { display: false },
        tooltip: {
          callbacks: {
            label: (ctx) =>
              useBPH ? `Mean: ${ctx.parsed.y.toFixed(2)} birds/party-hr` : `Mean: ${ctx.parsed.y} birds/count`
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

function renderCircleTotalsChart() {
  const ctx = document.getElementById('circleTotalsChart').getContext('2d');
  if (circleChart) circleChart.destroy();

  const view = circleMetricSelect ? circleMetricSelect.value : 'totals';
  let datasets = new Array();
  let scales = { x: { grid: { display: false } } };

  if (view === 'totals') {
    datasets = new Array(
      {
        type: 'line',
        label: 'Total Species Recorded',
        data: metaRows.speciesCount,
        borderColor: '#7c3aed',
        backgroundColor: '#7c3aed',
        borderWidth: 2.5,
        pointRadius: 3,
        tension: 0.25,
        yAxisID: 'yRight'
      },
      {
        type: 'bar',
        label: 'Total Individual Birds',
        data: metaRows.totals,
        backgroundColor: 'rgba(37, 99, 235, 0.28)',
        borderColor: 'rgba(37, 99, 235, 0.6)',
        borderWidth: 1,
        yAxisID: 'yLeft'
      }
    );
    scales.yLeft = { type: 'linear', position: 'left', beginAtZero: true, title: { display: true, text: 'Total Individual Birds' } };
    scales.yRight = { type: 'linear', position: 'right', min: 20, max: 100, title: { display: true, text: 'No. of Species' }, grid: { drawOnChartArea: false } };
  } else if (view === 'bph') {
    const overallBPH = years.map((_, i) =>
      metaRows.totalHours.at(i) > 0 ? Number((metaRows.totals.at(i) / metaRows.totalHours.at(i)).toFixed(1)) : 0
    );
    datasets = new Array(
      {
        type: 'line',
        label: 'Overall Circle Birds / Party-Hour',
        data: overallBPH,
        borderColor: '#0d9488',
        backgroundColor: '#0d9488',
        borderWidth: 2.5,
        pointRadius: 3,
        tension: 0.25,
        yAxisID: 'yLeft'
      },
      {
        type: 'bar',
        label: 'Total Field Party-Hours',
        data: metaRows.totalHours,
        backgroundColor: 'rgba(99, 102, 241, 0.25)',
        borderColor: 'rgba(99, 102, 241, 0.6)',
        borderWidth: 1,
        yAxisID: 'yRight'
      }
    );
    scales.yLeft = { type: 'linear', position: 'left', beginAtZero: true, title: { display: true, text: 'Total Birds per Party-Hour' } };
    scales.yRight = { type: 'linear', position: 'right', beginAtZero: true, title: { display: true, text: 'Total Party-Hours' }, grid: { drawOnChartArea: false } };
  }
  else if (view === 'effort') {
    datasets = new Array(
      {
        type: 'bar',
        label: 'Foot Party-Hours',
        data: metaRows.footHours,
        backgroundColor: 'rgba(13, 148, 136, 0.75)',
        stack: 'hours',
        yAxisID: 'yLeft'
      },
      {
        type: 'bar',
        label: 'Car Party-Hours',
        data: metaRows.carHours,
        backgroundColor: 'rgba(59, 130, 246, 0.65)',
        stack: 'hours',
        yAxisID: 'yLeft'
      },
      {
        type: 'line',
        label: 'Field Participants',
        data: metaRows.participants,
        borderColor: '#d97706',
        backgroundColor: '#d97706',
        borderWidth: 2,
        pointRadius: 2.5,
        yAxisID: 'yRight'
      }
    );
    scales.yLeft = { type: 'linear', position: 'left', stacked: true, beginAtZero: true, title: { display: true, text: 'Party-Hours (Foot + Car)' } };
    scales.yRight = { type: 'linear', position: 'right', beginAtZero: true, title: { display: true, text: 'Participants' }, grid: { drawOnChartArea: false } };
  } else if (view === 'weather') {
    datasets = new Array(
      {
        type: 'line',
        label: 'Max Temp (°F)',
        data: metaRows.maxTemp,
        borderColor: '#e11d48',
        backgroundColor: '#e11d48',
        borderWidth: 2,
        pointRadius: 2.5,
        spanGaps: true,
        yAxisID: 'yLeft'
      },
      {
        type: 'line',
        label: 'Min Temp (°F)',
        data: metaRows.minTemp,
        borderColor: '#2563eb',
        backgroundColor: '#2563eb',
        borderWidth: 2,
        pointRadius: 2.5,
        spanGaps: true,
        yAxisID: 'yLeft'
      },
      {
        type: 'bar',
        label: 'Total Individual Birds',
        data: metaRows.totals,
        backgroundColor: 'rgba(148, 163, 184, 0.25)',
        yAxisID: 'yRight'
      }
    );
    scales.yLeft = { type: 'linear', position: 'left', title: { display: true, text: 'Temperature (°F)' } };
    scales.yRight = { type: 'linear', position: 'right', beginAtZero: true, title: { display: true, text: 'Total Individual Birds' }, grid: { drawOnChartArea: false } };
  }

  circleChart = new Chart(ctx, {
    data: { labels: years, datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: { legend: { position: 'top', labels: { usePointStyle: true } } },
      scales
    }
  });
}

function createEmptyThumb() {
  const placeholder = document.createElement('div');
  placeholder.className = 'table-bird-thumb-empty';
  return placeholder;
}

function getFastThumbUrl(url) {
  if (!url || !url.includes('upload.wikimedia.org')) return url || '';

  const cleanUrl = url.split('?')[0];

  // Case 1: Already a /thumb/ URL -> swap width to standard 250px step
  if (cleanUrl.includes('/thumb/')) {
    return cleanUrl.replace(/\/\d+px-([^/]+)$/, '/250px-$1');
  }

  // Case 2: Direct full-size URL -> convert to standard 250px /thumb/ URL
  const match = cleanUrl.match(/^(https?:\/\/upload\.wikimedia\.org\/wikipedia\/[^/]+)\/([0-9a-f]\/[0-9a-f]{2}\/([^/]+))$/i);
  if (match) {
    const [, base, pathWithFile, filename] = match;
    const thumbFilename = /\.tiff?$/i.test(filename) ? `${filename}.jpg` : filename;
    return `${base}/thumb/${pathWithFile}/250px-${thumbFilename}`;
  }

  return url;
}

function renderMoversTable(filterType) {
  const tbody = document.getElementById('movers-table-body');
  if (!tbody) return;

  const lastIdx = years.length - 1;
  const hrs2026 = metaRows.totalHours.at(lastIdx) || 1;
  const analyzed = speciesList
    .filter((s) => s.hasAnyRecord && !s.name.toLowerCase().includes('sp.'))
    .map((s) => {
      const counts = s.values.map((v) => (v.num !== null ? v.num : 0));
      const bphs = counts.map((c, i) => (metaRows.totalHours.at(i) > 0 ? c / metaRows.totalHours.at(i) : 0));
      const earlyBPH = bphs.slice(0, 18).reduce((a, b) => a + b, 0) / 18;
      const modernBPH = bphs.slice(36).reduce((a, b) => a + b, 0) / (bphs.length - 36);
      const count2026 = counts.at(lastIdx);
      const priorMax = Math.max(...counts.slice(0, lastIdx));
      const maxVal = Math.max(...counts);
      const peakYears = years.filter((_, idx) => counts.at(idx) === maxVal && maxVal > 0);

      const gapYears = new Array();
      for (let i = 1; i < counts.length - 1; i++) {
        if (counts.at(i) === 0 && !s.values.at(i).isCW && counts.at(i - 1) >= 40 && counts.at(i + 1) >= 40) {
          gapYears.push(years.at(i));
        }
      }
      const countYears = new Array();
      const cwYears = new Array();
      s.values.forEach((v, idx) => {
        if (v.num !== null && v.num > 0) countYears.push(years.at(idx));
        else if (v.isCW) cwYears.push(years.at(idx));
      });

      return {
        name: s.name,
        count2026,
        isCW2026: s.values.at(lastIdx).isCW,
        bph2026: count2026 / hrs2026,
        earlyBPH,
        modernBPH,
        diffBPH: modernBPH - earlyBPH,
        maxVal,
        totalDetections: countYears.length + cwYears.length,
        rareYearsLabel: [
          ...countYears.map((y) => `${y}`),
          ...cwYears.map((y) => `${y} (CW)`)
        ].sort().join(', '),
        peakLabel: maxVal > 0 ? `${maxVal.toLocaleString()} (${peakYears.at(-1)})` : 'CW only',
        isNewRecord2026: count2026 > 0 && count2026 > priorMax,
        isTiedRecord2026: count2026 > 0 && count2026 === priorMax,
        gapYears,
        note: SPECIES_NOTES[s.name] || ''
        
      };
    });

  let rows = new Array();
  if (filterType === 'records2026') {
    rows = analyzed
      .filter((d) => d.isNewRecord2026 || d.isTiedRecord2026)
      .sort((a, b) => Number(b.isNewRecord2026) - Number(a.isNewRecord2026) || b.count2026 - a.count2026);
  } else if (filterType === 'gainers') {
    rows = analyzed
      .filter((d) => d.diffBPH > 0.05)
      .sort((a, b) => b.diffBPH - a.diffBPH)
      .slice(0, 12);
  } else if (filterType === 'decliners') {
    rows = analyzed
      .filter((d) => d.diffBPH < -0.05)
      .sort((a, b) => a.diffBPH - b.diffBPH)
      .slice(0, 12);
  } else if (filterType === 'gaps') {
    rows = analyzed.filter(
      (d) => d.gapYears.length > 0 || d.name.includes('Slate-colored') || d.name.includes('Myrtle')
    );
  } else if (filterType === 'rarest') {
    rows = analyzed
      .filter((r) => r.totalDetections > 0 && r.totalDetections <= 3 && !r.name.includes('/'))
      .sort((a, b) => {
        // 1. Fewest years detected first (1 yr -> 2 yrs -> 3 yrs)
        if (a.totalDetections !== b.totalDetections) {
          return a.totalDetections - b.totalDetections;
        }
        // 2. Count Week-only records (peakCount === 0) before counted birds, then lowest all-time peak first
        const peakA = a.peakCount || 0;
        const peakB = b.peakCount || 0;
        if (peakA !== peakB) {
          return peakA - peakB;
        }
        // 3. Tie-breaker: alphabetical by species name
        return a.name.localeCompare(b.name);
      });
    }

  const theadRow = tbody.closest("table")?.querySelector("thead tr");
  if (theadRow) {
    theadRow.innerHTML = filterType === "rarest"
      ? `<th class="thumb-col">Photo</th>
         <th>Species</th>
         <th class="num-col">Detections</th>
         <th class="num-col">Years Seen</th>
         <th class="num-col">All-Time Peak</th>
         <th>Recorded Years &amp; Context</th>`
      : `<th>Species</th>
         <th class="num-col">2026 Count (BPH)</th>
         <th class="num-col">1972–89 Avg</th>
         <th class="num-col">2010–26 Avg</th>
         <th class="num-col">All-Time Peak</th>
         <th>Ecological / Data Note</th>`;
  }




  tbody.innerHTML = '';
  rows.forEach((r) => {
    let badgeText = '';
    if (r.isNewRecord2026) badgeText = 'NEW RECORD — ';
    else if (r.isTiedRecord2026) badgeText = 'Tied Record — ';

        const fallbackNote =
      filterType === 'rarest'
        ? `${r.totalDetections === 1 ? 'Single-year circle record' : `${r.totalDetections} circle years`}: ${r.rareYearsLabel}`
        : r.gapYears.length > 0
          ? `Blank/0 recorded in ${r.gapYears.join(', ')} despite high counts in adjacent years.`
          : 'Effort-adjusted shift between 1972–89 and 2010–26.';

    const col2026 = r.isCW2026 ? 'CW' : `${r.count2026.toLocaleString()} (${r.bph2026.toFixed(2)})`;

    const tr = document.createElement('tr');
    tr.addEventListener('click', () => jumpToSpecies(r.name));

    const allDetYears = r.rareYearsLabel.split(', ');
    const spanLabel = allDetYears.length === 1
      ? allDetYears[0]
      : `${allDetYears[0]} / ${allDetYears[allDetYears.length - 1]}`;

    const mediaInfo = (typeof BIRD_MEDIA !== 'undefined' && BIRD_MEDIA[r.name]) || {};
    const thumbUrl = mediaInfo.img && mediaInfo.img.trim() !== ''
      ? getFastThumbUrl(mediaInfo.img.trim())
      : '';
      
    const cells = filterType === 'rarest'
      ? new Array(
          { img: thumbUrl, alt: r.name, isImg: true },
          { text: r.name, className: 'species-link', isSpan: true },
          { text: `${r.totalDetections} ${r.totalDetections === 1 ? 'yr' : 'yrs'}`, className: 'num-col' },
          { text: spanLabel, className: 'num-col' },
          { text: r.peakLabel, className: 'num-col' },
          { badge: badgeText, text: r.note || `Recorded in: ${r.rareYearsLabel}`, hasBadge: true }
        )
      : new Array(
          { text: r.name, className: 'species-link', isSpan: true },
          { text: col2026, className: 'num-col' },
          { text: `${r.earlyBPH.toFixed(2)} /hr`, className: 'num-col' },
          { text: `${r.modernBPH.toFixed(2)} /hr`, className: 'num-col' },
          { text: r.peakLabel, className: 'num-col' },
          { badge: badgeText, text: r.note || fallbackNote, hasBadge: true }
        );


    cells.forEach((c) => {
      const td = document.createElement('td');
      if (c.isImg) {
        td.className = 'thumb-col';
        if (c.img) {
          const img = document.createElement('img');
          img.src = c.img;
          img.alt = c.alt;
          img.className = 'table-bird-thumb';
          img.loading = 'lazy';
          img.onerror = () => { img.replaceWith(createEmptyThumb()); };
          td.appendChild(img);
        } else {
          td.appendChild(createEmptyThumb());
        }
      } else if (c.isSpan) {
        const span = document.createElement('span');
        span.className = c.className;
        span.textContent = c.text;
        td.appendChild(span);
      } else if (c.hasBadge) {
        if (c.badge) {
          const strong = document.createElement('strong');
          strong.textContent = c.badge;
          td.appendChild(strong);
        }
        td.appendChild(document.createTextNode(c.text));
      } else {
        td.className = c.className;
        td.textContent = c.text;
      }
      tr.appendChild(td);
    });

    tbody.appendChild(tr);
  });
}

function jumpToSpecies(name) {
  setDashboardView('explorer');
  speciesSearch.value = '';
  populateSpeciesDropdown(speciesList);
  speciesSelect.value = name;
  updateSpeciesDashboard(name);
  document.querySelector('.species-spotlight').scrollIntoView({ behavior: 'smooth' });
}

function setupEventListeners() {
  speciesSelect.addEventListener('change', (e) => updateSpeciesDashboard(e.target.value));

  speciesSearch.addEventListener('input', (e) => {
    const query = e.target.value.toLowerCase().trim();
        const filtered = speciesList.filter((s) => {
      const sci = (typeof BIRD_MEDIA !== 'undefined' && BIRD_MEDIA[s.name]?.sci) || '';
      return s.name.toLowerCase().includes(query) || sci.toLowerCase().includes(query);
    });

  });

  new Array(toggleBPH, toggleMovingAvg, toggleChartType, speciesOverlaySelect).forEach((el) => {
    if (el) el.addEventListener('change', () => updateSpeciesDashboard(speciesSelect.value));
  });

  if (circleMetricSelect) {
    circleMetricSelect.addEventListener('change', () => renderCircleTotalsChart());
  }

  pillButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.species;
      speciesSearch.value = '';
      populateSpeciesDropdown(speciesList);
      speciesSelect.value = target;
      updateSpeciesDashboard(target);
    });
  });

  document.querySelectorAll('#anomaly-tabs .tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('#anomaly-tabs .tab-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      renderMoversTable(btn.dataset.filter);
    });
  });
}

function updateSpeciesPhoto(speciesName) {
  const card = document.getElementById('species-photo-card');
  const img = document.getElementById('species-photo-img');
  const credit = document.getElementById('species-photo-credit');
  if (!card || !img || !credit) return;

  const media = typeof BIRD_MEDIA !== 'undefined' ? BIRD_MEDIA[speciesName] : null;

  if (media && media.img && media.img.trim() !== '') {
    img.src = media.img;
    img.alt = media.caption || speciesName;
    credit.textContent = media.credit || '';
    card.classList.remove('hidden');
  } else {
    img.src = '';
    img.alt = '';
    credit.textContent = '';
    card.classList.add('hidden');
  }
    appendDeepEcologicalInsights(speciesName);

}

// =========================================================
// Circle Overview (Homepage) vs. Species Explorer Toggle
// =========================================================
function setDashboardView(view) {
  const isOverview = view === "overview";
  const isExplorer = view === "explorer";
  const isGroups = view === "groups";

  const overviewIntro = document.getElementById("overview-intro");
  const circleWideCard = document.getElementById("circle-wide-card");
  const controlPanel = document.getElementById("species-control-panel");
  const spotlight = document.getElementById("species-spotlight-section");
  const chartsSection = document.getElementById("species-charts-section");
  const groupsSection = document.getElementById("species-groups-section");

  if (overviewIntro) overviewIntro.classList.toggle("hidden", !isOverview);
  if (circleWideCard) circleWideCard.classList.toggle("hidden", !isOverview);
  if (controlPanel) controlPanel.classList.toggle("hidden", !isExplorer);
  if (spotlight) spotlight.classList.toggle("hidden", !isExplorer);
  if (chartsSection) chartsSection.classList.toggle("hidden", !isExplorer);
  if (groupsSection) groupsSection.classList.toggle("hidden", !isGroups);

  document.querySelectorAll(".view-tab-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.view === view);
  });

  if (isGroups) {
    initGroupsView();
  }
  if (!isOverview) {
    window.dispatchEvent(new Event("resize"));
  }
    if (isExplorer) {
    const selectEl = document.getElementById("species-select");
    if (selectEl && selectEl.value) {
      appendDeepEcologicalInsights(selectEl.value);
    }
  }

}




document.addEventListener("DOMContentLoaded", () => {
  setDashboardView("overview");

  document.querySelectorAll(".view-tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => setDashboardView(btn.dataset.view));
  });

  const jumpBtn = document.getElementById("jump-to-explorer-btn");
  if (jumpBtn) {
    jumpBtn.addEventListener("click", () => setDashboardView("explorer"));
  }

  document.querySelectorAll(".pill-btn[data-species]").forEach((btn) => {
    btn.addEventListener("click", () => setDashboardView("explorer"));
  });

  const speciesDropdown = document.getElementById("species-select");
  if (speciesDropdown) {
    speciesDropdown.addEventListener("change", () => setDashboardView("explorer"));
  }

  const moversBody = document.getElementById("movers-table-body");
  if (moversBody) {
    moversBody.addEventListener("click", (e) => {
      if (e.target.closest("tr")) setDashboardView("explorer");
    });
  }
});


// =========================================================
// Species Groupings (Guilds) Engine
// =========================================================
let groupChartInstance = null;
let groupsInitialized = false;

function getSpeciesGuild(name) {
  const n = name.toLowerCase();
  if (/goose|swan|duck|mallard|wigeon|gadwall|pintail|teal|shoveler|canvasback|redhead|scaup|scoter|bufflehead|goldeneye|merganser/.test(n)) return "Waterfowl";
  if (/bobwhite|turkey|grouse|pheasant|pigeon|dove/.test(n)) return "Gamebirds & Pigeons";
  if (/rail|sora|gallinule|coot|killdeer|woodcock|snipe|gull/.test(n)) return "Rails, Shorebirds & Gulls";
  if (/grebe|loon|cormorant|heron/.test(n)) return "Waterbirds & Herons";
  if (/vulture|osprey|hawk|harrier|eagle|goshawk|kestrel|merlin|falcon/.test(n)) return "Hawks, Vultures & Falcons";
  if (/owl/.test(n)) return "Owls";
  if (/kingfisher|sapsucker|woodpecker|flicker/.test(n)) return "Woodpeckers & Kingfishers";
  if (/parakeet|phoebe|shrike/.test(n)) return "Flycatchers, Shrikes & Allies";
  if (/jay|crow|raven/.test(n)) return "Corvids (Jays, Crows & Ravens)";
  if (/chickadee|titmouse|nuthatch|creeper/.test(n)) return "Chickadees, Nuthatches & Creepers";
  if (/lark|kinglet|wren/.test(n)) return "Larks, Kinglets & Wrens";
  if (/starling|catbird|mockingbird|bluebird|thrush|robin|waxwing/.test(n)) return "Starlings, Mimids & Thrushes";
  if (/house sparrow|pipit|grosbeak|finch|redpoll|crossbill|siskin|goldfinch/.test(n)) return "Finches & Allies";
  if (/bunting|sparrow|junco|towhee/.test(n)) return "Sparrows & Towhees";
  if (/meadowlark|oriole|blackbird|cowbird|grackle/.test(n)) return "Blackbirds & Orioles";
  if (/warbler|yellowthroat|tanager|cardinal|dickcissel/.test(n)) return "Warblers, Cardinals & Tanagers";
  return "Other Taxa";
}

function initGroupsView() {
  const groupSelect = document.getElementById("group-select");
  if (!groupSelect || !Array.isArray(speciesList) || speciesList.length === 0) return;

  if (!groupsInitialized) {
    const validSpecies = speciesList.filter((s) => s.hasAnyRecord && !s.name.toLowerCase().includes("sp."));
    const guilds = [...new Set(validSpecies.map((s) => getSpeciesGuild(s.name)))];

    groupSelect.innerHTML = "";
    guilds.forEach((g) => {
      const opt = document.createElement("option");
      opt.value = g;
      opt.textContent = g;
      groupSelect.appendChild(opt);
    });

    groupSelect.addEventListener("change", renderGroupView);
    const bphToggle = document.getElementById("toggle-group-bph");
    if (bphToggle) bphToggle.addEventListener("change", renderGroupView);
    groupsInitialized = true;
  }
  renderGroupView();
}

function renderGroupView() {
  const groupSelect = document.getElementById("group-select");
  const tbody = document.getElementById("group-species-tbody");
  const canvas = document.getElementById("groupHistoryChart");
  if (!groupSelect || !tbody || !canvas) return;

  const chosenGuild = groupSelect.value;
  const useBPH = document.getElementById("toggle-group-bph")?.checked || false;
  const members = speciesList.filter(
    (s) => s.hasAnyRecord && !s.name.toLowerCase().includes("sp.") && getSpeciesGuild(s.name) === chosenGuild
  );

  document.getElementById("group-chart-title").textContent =
    `${chosenGuild} — ${useBPH ? "Birds per Party-Hour" : "Total Birds"} (1972–2026)`;
  document.getElementById("group-breakdown-title").textContent =
    `${chosenGuild} (${members.length} Species Recorded)`;

  const totalsPerYear = years.map((_, yIdx) => {
    const sum = members.reduce((acc, s) => acc + (s.values[yIdx]?.num || 0), 0);
    if (!useBPH) return sum;
    const hrs = metaRows.totalHours.at(yIdx);
    return hrs && hrs > 0 ? +(sum / hrs).toFixed(2) : 0;
  });

  if (groupChartInstance) groupChartInstance.destroy();
  groupChartInstance = new Chart(canvas.getContext("2d"), {
    type: "line",
    data: {
      labels: years,
      datasets: [{
        label: useBPH ? `${chosenGuild} (Birds/Party-Hr)` : `${chosenGuild} (Total Count)`,
        data: totalsPerYear,
        borderColor: "#0f766e",
        backgroundColor: "rgba(15, 118, 110, 0.14)",
        fill: true,
        tension: 0.22,
        pointRadius: 3
      }]
    },
    options: { responsive: true, maintainAspectRatio: false }
  });

  tbody.innerHTML = "";
  const lastIdx = years.length - 1;
  [...members]
    .sort((a, b) => b.values.reduce((x, y) => x + (y.num || 0), 0) - a.values.reduce((x, y) => x + (y.num || 0), 0))
    .forEach((s) => {
      const counts = s.values.map((v) => v.num || 0);
      const sumAll = counts.reduce((a, b) => a + b, 0);
      const maxVal = Math.max(...counts);
      const maxYear = maxVal > 0 ? years[counts.lastIndexOf(maxVal)] : null;
      const yrsPresent = counts.filter((c) => c > 0).length;
      const latestVal = s.values[lastIdx]?.isCW ? "CW" : (s.values[lastIdx]?.num ?? 0);

      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><span class="species-link">${s.name}</span></td>
        <td class="num-col">${latestVal}</td>
        <td class="num-col">${maxVal > 0 ? `${maxVal.toLocaleString()} (${maxYear})` : "CW only"}</td>
        <td class="num-col">${yrsPresent} / ${years.length}</td>
        <td class="num-col">${sumAll.toLocaleString()}</td>
      `;
      tr.addEventListener("click", () => jumpToSpecies(s.name));
      tbody.appendChild(tr);
    });
}

// =========================================================
// Deeper Automated Analysis (Slope, Streaks & Weather)
// =========================================================
function computeTrendSlope(vals) {
  const pts = vals.map((v, i) => ({ x: i, y: v })).filter((p) => p.y !== null && !Number.isNaN(p.y));
  if (pts.length < 10) return 0;
  const n = pts.length;
  const sumX = pts.reduce((a, p) => a + p.x, 0);
  const sumY = pts.reduce((a, p) => a + p.y, 0);
  const sumXY = pts.reduce((a, p) => a + p.x * p.y, 0);
  const sumXX = pts.reduce((a, p) => a + p.x * p.x, 0);
  const denom = n * sumXX - sumX * sumX;
  return denom === 0 ? 0 : (n * sumXY - sumX * sumY) / denom;
}

function appendDeepEcologicalInsights(speciesName) {
  const box = document.getElementById("species-analysis-text");
  if (!box || !Array.isArray(speciesList)) return;

  const sp = speciesList.find((s) => s.name === speciesName);
  if (!sp) return;

  const oldExtra = document.getElementById("deep-analysis-extra");
  if (oldExtra) oldExtra.remove();

  const useBPH = document.getElementById("toggle-bph")?.checked || false;
  const counts = sp.values.map((v) => (v.num !== null ? v.num : 0));
  const series = counts.map((c, i) => {
    if (!useBPH) return c;
    const hrs = metaRows.totalHours.at(i);
    return hrs && hrs > 0 ? +(c / hrs).toFixed(3) : null;
  });

  const insights = [];

  // 1. Linear Trend Slope per Decade
  const slopePerDecade = computeTrendSlope(series) * 10;
  const unit = useBPH ? "birds/party-hr" : "birds";
  const sign = slopePerDecade >= 0 ? "+" : "";
  insights.push(`<strong>Linear Trajectory:</strong> Changing by <strong>${sign}${slopePerDecade.toFixed(2)} ${unit}</strong> per decade across ${years.length} counts.`);

  // 2. Active Consecutive Streak or Absence Span
  let currentStreak = 0;
  for (let i = counts.length - 1; i >= 0; i--) {
    if (counts[i] > 0) currentStreak++;
    else break;
  }
  if (currentStreak >= 5) {
    insights.push(`<strong>Active Streak:</strong> Recorded on count day for <strong>${currentStreak} consecutive counts</strong> (since ${years[years.length - currentStreak]}).`);
  } else if (currentStreak === 0) {
    let lastSeenIdx = -1;
    for (let i = counts.length - 1; i >= 0; i--) {
      if (counts[i] > 0) { lastSeenIdx = i; break; }
    }
    if (lastSeenIdx !== -1) {
      const gap = years.length - 1 - lastSeenIdx;
      insights.push(`<strong>Recent Absence:</strong> Last recorded on count day in <strong>${years[lastSeenIdx]}</strong> (${gap} count${gap === 1 ? "" : "s"} ago).`);
    }
  }

  // 3. Temperature Sensitivity (Mild >= 40F vs Freezing <= 30F)
  const mildCounts = [];
  const freezingCounts = [];
  counts.forEach((c, i) => {
    const maxT = metaRows.maxTemp.at(i);
    if (maxT !== null && !Number.isNaN(maxT) && c > 0) {
      if (maxT >= 40) mildCounts.push(c);
      else if (maxT <= 30) freezingCounts.push(c);
    }
  });
  if (mildCounts.length >= 3 && freezingCounts.length >= 3) {
    const mildAvg = mildCounts.reduce((a, b) => a + b, 0) / mildCounts.length;
    const freezeAvg = freezingCounts.reduce((a, b) => a + b, 0) / freezingCounts.length;
    insights.push(`<strong>Weather Sensitivity:</strong> Averages <strong>${mildAvg.toFixed(1)}</strong> on mild count days (&ge;40&deg;F) vs. <strong>${freezeAvg.toFixed(1)}</strong> on freezing days (&le;30&deg;F).`);
  }

  if (insights.length > 0) {
    const extraDiv = document.createElement("div");
    extraDiv.id = "deep-analysis-extra";
    extraDiv.style.marginTop = "10px";
    extraDiv.style.paddingTop = "10px";
    extraDiv.style.borderTop = "1px solid #e2e8f0";
    extraDiv.innerHTML = insights.map((line) => `<p style="margin: 6px 0;">${line}</p>`).join("");
    box.appendChild(extraDiv);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const selectEl = document.getElementById("species-select");
  const bphEl = document.getElementById("toggle-bph");
  if (selectEl) {
    selectEl.addEventListener("change", () => appendDeepEcologicalInsights(selectEl.value));
  }
  if (bphEl) {
    bphEl.addEventListener("change", () => {
      if (selectEl) appendDeepEcologicalInsights(selectEl.value);
    });
  }
  document.querySelectorAll(".pill-btn[data-species]").forEach((btn) => {
    btn.addEventListener("click", () => appendDeepEcologicalInsights(btn.dataset.species));
  });
  const moversBody = document.getElementById("movers-table-body");
  if (moversBody) {
    moversBody.addEventListener("click", (e) => {
      const tr = e.target.closest("tr");
      if (tr) {
        const spName = tr.querySelector(".species-link")?.textContent;
        if (spName) appendDeepEcologicalInsights(spName);
      }
    });
  }
});
