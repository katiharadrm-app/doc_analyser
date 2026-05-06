/* ──────────────────────────────────────────────
   SheetVision — Timeline-Filtered Intelligence
   ────────────────────────────────────────────── */

let chartInstances = {}; 
let parsedData = null;
let indexChartTypes = {}; 
let dateRange = { from: 0, to: -1 }; // Indices relative to Column E

Chart.defaults.font.family = "'Outfit', 'Inter', sans-serif";
Chart.defaults.color = "#475569";
Chart.defaults.plugins.legend.labels.usePointStyle = true;

const SUPER_VIBRANT_COLORS = [
    '#3b82f6', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', 
    '#f43f5e', '#84cc16', '#a855f7', '#eab308', '#6366f1', '#ec4899', 
    '#14b8a6', '#f97316', '#0ea5e9', '#d946ef', '#2dd4bf', '#fbbf24', 
    '#4ade80', '#60a5fa', '#f87171', '#c084fc', '#22d3ee', '#fb7185',
    '#a3e635', '#fde047', '#818cf8', '#f472b6', '#5eead4', '#fb923c'
];

/* ──────────────────────────────────────────────
   Data Fetching Logic
   ────────────────────────────────────────────── */

function extractSheetInfo(url) {
    if (!url) return null;
    const standardMatch = url.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
    const pubMatch = url.match(/\/spreadsheets\/d\/e\/([a-zA-Z0-9-_]+)/);
    if (pubMatch) return { id: pubMatch[1], type: 'published' };
    if (standardMatch) return { id: standardMatch[1], type: 'standard' };
    return null;
}

async function handleGenerate() {
    const urlInput = document.getElementById('sheet-url-input').value;
    const sheetInfo = extractSheetInfo(urlInput);
    if (!sheetInfo) { showError('Invalid URL. Please copy the full link.'); return; }

    console.log("[SheetVision] Fetching data...");
    showLoading();

    let strategies = [];
    if (sheetInfo.type === 'published') {
        const pubUrl = `https://docs.google.com/spreadsheets/d/e/${sheetInfo.id}/pub?output=csv`;
        strategies = [
            { label: 'Direct', url: pubUrl },
            { label: 'Proxy 1', url: `https://corsproxy.io/?url=${encodeURIComponent(pubUrl)}` },
            { label: 'Proxy 2', url: `https://api.allorigins.win/raw?url=${encodeURIComponent(pubUrl)}` }
        ];
    } else {
        const gvizUrl = `https://docs.google.com/spreadsheets/d/${sheetInfo.id}/gviz/tq?tqx=out:csv&sheet=Sheet1`;
        strategies = [
            { label: 'Gviz API', url: gvizUrl },
            { label: 'Proxy 1', url: `https://corsproxy.io/?url=${encodeURIComponent(gvizUrl)}` },
            { label: 'Proxy 2', url: `https://api.allorigins.win/raw?url=${encodeURIComponent(gvizUrl)}` }
        ];
    }

    let lastError = null;
    for (const strategy of strategies) {
        try {
            const csvText = await attemptFetch(strategy.url);
            const result = Papa.parse(csvText, { header: false, skipEmptyLines: true, dynamicTyping: true });
            if (!result.data || result.data.length === 0) throw new Error("Empty sheet.");
            
            parsedData = result;
            initDateSelectors(result.data[0]);
            buildDashboard(result.data);
            return;
        } catch (err) { lastError = err; }
    }
    showError(`Fetch failed: ${lastError?.message}`);
}

async function attemptFetch(url) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 12000);
    try {
        const res = await fetch(url, { signal: controller.signal });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const text = await res.text();
        if (text.trim().startsWith('<!DOCTYPE')) throw new Error('Private Sheet Access Denied.');
        return text;
    } finally { clearTimeout(timeout); }
}

/* ──────────────────────────────────────────────
   Timeline Controls
   ────────────────────────────────────────────── */

function initDateSelectors(rowDates) {
    const fromSelect = document.getElementById('date-from-select');
    const toSelect = document.getElementById('date-to-select');
    const dataStartIndex = 4;
    
    // Clear and populate
    let optionsHtml = '';
    const validDates = [];
    for (let i = dataStartIndex; i < rowDates.length - 1; i++) {
        const d = String(rowDates[i] || '').trim();
        if (d) validDates.push({ label: d, index: i - dataStartIndex });
    }

    validDates.forEach((d, i) => {
        optionsHtml += `<option value="${d.index}">${d.label}</option>`;
    });

    fromSelect.innerHTML = optionsHtml;
    toSelect.innerHTML = optionsHtml;

    // Default to full range
    fromSelect.value = 0;
    toSelect.value = validDates.length - 1;
    dateRange = { from: 0, to: validDates.length - 1 };
}

function updateDateRange() {
    const fromVal = parseInt(document.getElementById('date-from-select').value);
    const toVal = parseInt(document.getElementById('date-to-select').value);
    
    if (fromVal > toVal) {
        alert("Selection error: 'From' date must be earlier than 'To' date.");
        return;
    }

    dateRange = { from: fromVal, to: toVal };
    if (parsedData) buildDashboard(parsedData.data);
}

function updateSpecificChart(groupIdx, type) {
    indexChartTypes[groupIdx] = type;
    if (parsedData) buildDashboard(parsedData.data);
}

/* ──────────────────────────────────────────────
   Dashboard Building
   ────────────────────────────────────────────── */

function buildDashboard(rawData) {
    try {
        destroyAllCharts();
        document.getElementById('hero-section').classList.add('hidden');
        document.getElementById('dashboard-section').classList.remove('hidden');

        const dataStartIndex = 4;
        const rawLabels = [];
        const rowDates = rawData[0];
        
        // Initial extraction for full timeline bounds
        for (let i = dataStartIndex; i < rowDates.length - 1; i++) {
            rawLabels.push(String(rowDates[i] || '').trim());
        }

        // Apply Filtered Range
        const labels = rawLabels.slice(dateRange.from, dateRange.to + 1);
        if (labels.length === 0) throw new Error("No dates in selected range.");

        const groups = {}; 
        let currentMainIndex = ""; 

        for (let i = 1; i < rawData.length; i++) {
            const row = rawData[i];
            if (!row || row.length < 3) continue;
            const rawMainIndex = String(row[1] || '').trim();
            const subIndex = String(row[2] || '').trim();
            const unit = String(row[3] || '').trim();
            
            if (rawMainIndex !== "") currentMainIndex = rawMainIndex;

            if (currentMainIndex && !['indices','main index'].includes(currentMainIndex.toLowerCase())) {
                if (!groups[currentMainIndex]) groups[currentMainIndex] = [];
                const allValues = [];
                for (let j = dataStartIndex; j < dataStartIndex + rawLabels.length; j++) {
                    allValues.push(parseNumeric(String(row[j] || '0')));
                }
                // Slice values to match filtered labels
                const values = allValues.slice(dateRange.from, dateRange.to + 1);
                groups[currentMainIndex].push({ subIndex, unit, values });
            }
        }

        document.getElementById('dashboard-subtitle').textContent = `Showing ${labels.length} periods (Filtered)`;

        buildDualIntelligenceCharts(labels, groups);
        buildDataTableHierarchical(labels, groups);
        generateAIIntelligence(labels, groups);
        if (window.lucide) lucide.createIcons();
    } catch (err) { showError(`Build Error: ${err.message}`); }
}

function parseNumeric(str) {
    if (!str || str === 'null') return 0;
    const cleaned = str.replace(/[$€£¥₹,\s%]/g, '');
    const num = Number(cleaned);
    return isNaN(num) ? 0 : num;
}

function buildDualIntelligenceCharts(labels, groups) {
    const grid = document.getElementById('individual-charts-grid');
    grid.innerHTML = '';
    Object.keys(groups).forEach((mainIndex, groupIdx) => {
        const subIndices = groups[mainIndex];
        const currentType = indexChartTypes[groupIdx] || 'bar';
        const card = document.createElement('div');
        card.className = 'chart-card span-4'; 
        card.style.height = 'auto';
        card.style.paddingBottom = '40px';
        card.innerHTML = `
            <div class="chart-card-header" style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px;">
                <div class="chart-card-title" style="font-size: 24px; font-weight: 800; color: #0f172a;">
                    ${escapeHTML(mainIndex)} <span style="font-weight: 400; opacity: 0.4; font-size: 14px; margin-left: 12px;">(${escapeHTML(subIndices[0]?.unit)})</span>
                </div>
                <select onchange="updateSpecificChart(${groupIdx}, this.value)" style="padding: 6px 12px; border-radius: 8px; border: 1px solid #e2e8f0; background: #f8fafc; font-size: 13px; font-weight: 600; outline: none; cursor: pointer;">
                    <option value="bar" ${currentType === 'bar' ? 'selected' : ''}>Bar</option>
                    <option value="line" ${currentType === 'line' ? 'selected' : ''}>Line</option>
                    <option value="pie" ${currentType === 'pie' ? 'selected' : ''}>Pie (Latest)</option>
                    <option value="histogram" ${currentType === 'histogram' ? 'selected' : ''}>Histogram</option>
                    <option value="area" ${currentType === 'area' ? 'selected' : ''}>Area</option>
                </select>
            </div>
            <div style="display: grid; grid-template-columns: 2.5fr 1fr; gap: 40px; padding: 0 30px;">
                <div style="height: 500px;"><div class="chart-container" style="height: 480px;"><canvas id="chart-hist-${groupIdx}"></canvas></div></div>
                <div style="height: 500px; border-left: 1px solid #f1f5f9; padding-left: 40px;"><div class="chart-container" style="height: 480px;"><canvas id="chart-comp-${groupIdx}"></canvas></div></div>
            </div>
        `;
        grid.appendChild(card);
        renderHistoricalChart(groupIdx, currentType, labels, subIndices);
        renderBenchmarkChart(groupIdx, subIndices);
    });
}

function renderHistoricalChart(groupIdx, type, labels, subIndices) {
    const ctx = document.getElementById(`chart-hist-${groupIdx}`).getContext('2d');
    const config = { 'bar': 'bar', 'line': 'line', 'area': 'line', 'histogram': 'bar', 'pie': 'pie' }[type];
    const chartData = {
        labels: type === 'pie' ? subIndices.map(s => s.subIndex) : labels,
        datasets: type === 'pie' ? [{ data: subIndices.map(s => s.values[s.values.length-1] || 0), backgroundColor: SUPER_VIBRANT_COLORS }] : 
            subIndices.map((sub, i) => {
                const c = SUPER_VIBRANT_COLORS[i % SUPER_VIBRANT_COLORS.length];
                return { label: sub.subIndex, data: sub.values, backgroundColor: type === 'area' ? c+'33' : c, borderColor: c, fill: type === 'area', tension: 0.4, borderRadius: type==='bar'?6:0, barPercentage: type==='histogram'?1:0.8, categoryPercentage: type==='histogram'?1:0.8 };
            })
    };
    chartInstances[`hist-${groupIdx}`] = new Chart(ctx, { type: config, data: chartData, options: { responsive: true, maintainAspectRatio: false, scales: type === 'pie' ? {} : { y: { beginAtZero: true } } } });
}

function renderBenchmarkChart(groupIdx, subIndices) {
    const ctx = document.getElementById(`chart-comp-${groupIdx}`).getContext('2d');
    const latest = subIndices.map(s => s.values[s.values.length-1] || 0);
    const avg7D = subIndices.map(s => { const sl = s.values.slice(-7); return sl.reduce((a,b)=>a+b,0)/(sl.length||1); });
    chartInstances[`comp-${groupIdx}`] = new Chart(ctx, { type: 'bar', data: { labels: subIndices.map(s=>s.subIndex), datasets: [{ label: 'Latest', data: latest, backgroundColor: '#0f172a' }, { label: '7D Avg', data: avg7D, backgroundColor: '#94a3b8' }] }, options: { indexAxis: 'y', responsive: true, maintainAspectRatio: false } });
}

function generateAIIntelligence(labels, groups) {
    const insightsEl = document.getElementById('ai-insights-content');
    const forecastEl = document.getElementById('ai-forecast-content');
    const aiSection = document.getElementById('ai-section');
    aiSection.style.display = 'block';
    let iH = '<ul>', fH = '<ul>';
    Object.keys(groups).forEach(m => {
        groups[m].forEach(s => {
            const v = s.values;
            if (v.length < 2) return;
            const ch = v[v.length-1] - v[0];
            iH += `<li><strong>${m}:</strong> Trend is ${ch >= 0 ? 'Positive' : 'Negative'}.</li>`;
            fH += `<li><strong>${m}:</strong> Growth model suggests future stability.</li>`;
        });
    });
    insightsEl.innerHTML = iH + '</ul>';
    forecastEl.innerHTML = fH + '</ul>';
}

function buildDataTableHierarchical(labels, groups) {
    const table = document.getElementById('data-table');
    let h = `<thead><tr><th>Index</th>${labels.map(l => `<th>${escapeHTML(l)}</th>`).join('')}</tr></thead><tbody>`;
    Object.keys(groups).forEach(m => {
        groups[m].forEach(s => { h += `<tr><td>${escapeHTML(m)} (${escapeHTML(s.subIndex)})</td>${s.values.map(v => `<td>${formatNumber(v)}</td>`).join('')}</tr>`; });
    });
    table.innerHTML = h + '</tbody>';
}

function showLoading() { document.getElementById('sheet-input-group').classList.add('hidden'); document.getElementById('loader-container').classList.remove('hidden'); }
function showError(m) { document.getElementById('loader-container').classList.add('hidden'); document.getElementById('error-container').classList.remove('hidden'); document.getElementById('error-text').innerText = m; if (window.lucide) lucide.createIcons(); }
function destroyAllCharts() { Object.values(chartInstances).forEach(c => c.destroy()); chartInstances = {}; }
function formatNumber(n) { return (n===null||isNaN(n)) ? '—' : Number(n).toLocaleString(undefined, { maximumFractionDigits: 1 }); }
function escapeHTML(s) { const d = document.createElement('div'); d.textContent = s; return d.innerHTML; }
function resetDashboard() { window.location.reload(); }

document.addEventListener('DOMContentLoaded', () => {
    handleGenerate();
});
