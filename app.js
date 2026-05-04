// Initialize PDF.js
const pdfjsLib = window['pdfjs-dist/build/pdf'];
pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';

// DOM Elements
const elements = {
    toggleDataBtn: document.getElementById('toggle-data'),
    toggleDashboardBtn: document.getElementById('toggle-dashboard'),
    viewData: document.getElementById('view-data'),
    viewDashboard: document.getElementById('view-dashboard'),
    
    fileInput: document.getElementById('pdf-file'),
    fileName: document.getElementById('file-name'),
    extractBtn: document.getElementById('extract-btn'),
    btnText: document.querySelector('.btn-text'),
    loader: document.getElementById('loader'),
    
    globalSearch: document.getElementById('global-search'),
    rowFrom: document.getElementById('row-from'),
    rowTo: document.getElementById('row-to'),
    filterMenuContainer: document.getElementById('filter-menu-container'),
    applyFiltersBtn: document.getElementById('apply-filters-btn'),
    resetFiltersBtn: document.getElementById('reset-filters-btn'),
    toggleColumnsBtn: document.getElementById('toggle-columns-btn'),
    columnsMenu: document.getElementById('columns-menu'),
    columnsList: document.getElementById('columns-list'),
    
    tableHead: document.getElementById('table-head'),
    tableBody: document.getElementById('table-body'),
    recordCount: document.getElementById('record-count'),
    
    dashboardGrid: document.getElementById('dashboard-grid'),
    emptyDashboard: document.getElementById('empty-dashboard'),
    
    headerModal: document.getElementById('header-modal'),
    setHeaderBtn: document.getElementById('set-header-btn'),
    closeHeaderModal: document.getElementById('close-header-modal'),
    headerPreviewBody: document.getElementById('header-preview-body'),
    
    btnLocal: document.getElementById('btn-local'),
    btnRemote: document.getElementById('btn-remote'),
    methodLocal: document.getElementById('method-local'),
    methodRemote: document.getElementById('method-remote'),
    sheetUrl: document.getElementById('sheet-url'),
    googleSheetName: document.getElementById('google-sheet-name'),
    googleSheetSelect: document.getElementById('google-sheet-select'),
    googleSheetDropdownContainer: document.getElementById('google-sheet-dropdown-container'),
    googleSheetInputContainer: document.getElementById('google-sheet-input-container'),
    openApiSettingsBtn: document.getElementById('open-api-settings'),
    
    apiSettingsModal: document.getElementById('api-settings-modal'),
    closeApiSettingsBtn: document.getElementById('close-api-settings'),
    apiKeyInput: document.getElementById('api-key-input'),
    saveApiKeyBtn: document.getElementById('save-api-key-btn'),
    
    sheetModal: document.getElementById('sheet-modal'),
    closeSheetModal: document.getElementById('close-sheet-modal'),
    sheetSelect: document.getElementById('sheet-select'),
    confirmSheetBtn: document.getElementById('confirm-sheet-btn'),
    
    chartBuilderModal: document.getElementById('chart-builder-modal'),
    createChartBtn: document.getElementById('create-chart-btn'),
    closeChartModal: document.getElementById('close-chart-modal'),
    saveChartBtn: document.getElementById('save-chart-btn'),
    
    chartTitleInput: document.getElementById('chart-title-input'),
    chartTypeSelect: document.getElementById('chart-type-select'),
    chartModeSelect: document.getElementById('chart-mode-select'),
    chartColumnOptions: document.getElementById('chart-column-options'),
    chartRowOptions: document.getElementById('chart-row-options'),
    
    chartGroupCol: document.getElementById('chart-group-col'),
    chartMetricSelect: document.getElementById('chart-metric-select'),
    
    chartRowIndex: document.getElementById('chart-row-index'),
    chartRowPreview: document.getElementById('chart-row-preview'),
    chartRowColsList: document.getElementById('chart-row-cols-list')
};

// Application State
let appState = {
    googleApiKey: localStorage.getItem('tender_google_api_key') || '',
    rawHeaders: [],
    rawData: [], // Array of objects
    filteredData: [],
    chartInstances: [],
    activeFilters: {},
    columnTypes: {},
    hiddenColumns: new Set(),
    allTableRows: [],
    currentSourceType: '',
    currentWorkbook: null,
    inputMethod: 'local',
    userCharts: [] // Custom charts created by user
};

// Event Listeners
elements.toggleDataBtn.addEventListener('click', () => switchView('data'));
elements.toggleDashboardBtn.addEventListener('click', () => switchView('dashboard'));
elements.fileInput.addEventListener('click', (e) => { e.target.value = null; });
elements.fileInput.addEventListener('change', handleFileSelection);
elements.sheetUrl.addEventListener('input', () => {
    elements.extractBtn.disabled = !elements.sheetUrl.value.trim();
    attemptFetchGoogleSheets();
});

if (elements.openApiSettingsBtn) {
    elements.openApiSettingsBtn.addEventListener('click', (e) => {
        e.preventDefault();
        elements.apiKeyInput.value = appState.googleApiKey;
        elements.apiSettingsModal.classList.add('active');
    });
}
if (elements.closeApiSettingsBtn) {
    elements.closeApiSettingsBtn.addEventListener('click', () => elements.apiSettingsModal.classList.remove('active'));
}
if (elements.saveApiKeyBtn) {
    elements.saveApiKeyBtn.addEventListener('click', () => {
        appState.googleApiKey = elements.apiKeyInput.value.trim();
        localStorage.setItem('tender_google_api_key', appState.googleApiKey);
        elements.apiSettingsModal.classList.remove('active');
        attemptFetchGoogleSheets();
    });
}

function extractSheetId(url) {
    const matches = url.match(/[-\w]{25,}/);
    return matches ? matches[0] : null;
}

async function attemptFetchGoogleSheets() {
    const url = elements.sheetUrl.value.trim();
    if (!url || !appState.googleApiKey) {
        elements.googleSheetDropdownContainer.style.display = 'none';
        elements.googleSheetInputContainer.style.display = 'block';
        return;
    }
    
    const sheetId = extractSheetId(url);
    if (!sheetId) return;
    
    try {
        const response = await fetch(`https://sheets.googleapis.com/v4/spreadsheets/${sheetId}?fields=sheets.properties.title&key=${appState.googleApiKey}`);
        if (!response.ok) throw new Error("API Fetch failed");
        
        const data = await response.json();
        
        elements.googleSheetSelect.innerHTML = '';
        data.sheets.forEach(sheet => {
            const opt = document.createElement('option');
            opt.value = sheet.properties.title;
            opt.textContent = sheet.properties.title;
            elements.googleSheetSelect.appendChild(opt);
        });
        
        elements.googleSheetDropdownContainer.style.display = 'block';
        elements.googleSheetInputContainer.style.display = 'none';
        
    } catch (err) {
        console.error("Failed to fetch sheet names", err);
        elements.googleSheetDropdownContainer.style.display = 'none';
        elements.googleSheetInputContainer.style.display = 'block';
    }
}

elements.btnLocal.addEventListener('click', () => switchInputMethod('local'));
elements.btnRemote.addEventListener('click', () => switchInputMethod('remote'));

elements.extractBtn.addEventListener('click', processFile);
elements.globalSearch.addEventListener('input', applyFilters);
elements.rowFrom.addEventListener('input', applyFilters);
elements.rowTo.addEventListener('input', applyFilters);
elements.applyFiltersBtn.addEventListener('click', applyFilters);
elements.resetFiltersBtn.addEventListener('click', resetFilters);
elements.toggleColumnsBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const menu = elements.columnsMenu;
    const btn = elements.toggleColumnsBtn;
    
    if (menu.classList.contains('active')) {
        menu.classList.remove('active');
    } else {
        const rect = btn.getBoundingClientRect();
        menu.style.top = `${rect.bottom + window.scrollY + 5}px`;
        menu.style.left = `${rect.left + window.scrollX - 100}px`; // Shift left slightly to align better
        menu.classList.add('active');
    }
});

elements.setHeaderBtn.addEventListener('click', openHeaderModal);
elements.closeHeaderModal.addEventListener('click', () => elements.headerModal.classList.remove('active'));

if (elements.closeSheetModal) elements.closeSheetModal.addEventListener('click', () => {
    elements.sheetModal.classList.remove('active');
    appState.currentWorkbook = null;
});

if (elements.confirmSheetBtn) elements.confirmSheetBtn.addEventListener('click', () => {
    elements.sheetModal.classList.remove('active');
    const selectedSheet = elements.sheetSelect.value;
    if (appState.currentWorkbook && selectedSheet) {
        loadExcelSheet(appState.currentWorkbook, selectedSheet);
    }
});

if (elements.createChartBtn) elements.createChartBtn.addEventListener('click', openChartBuilder);
if (elements.closeChartModal) elements.closeChartModal.addEventListener('click', () => elements.chartBuilderModal.classList.remove('active'));
if (elements.saveChartBtn) elements.saveChartBtn.addEventListener('click', saveChart);

if (elements.chartModeSelect) {
    elements.chartModeSelect.addEventListener('change', (e) => {
        if (e.target.value === 'column') {
            elements.chartColumnOptions.style.display = 'block';
            elements.chartRowOptions.style.display = 'none';
        } else {
            elements.chartColumnOptions.style.display = 'none';
            elements.chartRowOptions.style.display = 'block';
        }
    });
}

if (elements.chartRowIndex) {
    elements.chartRowIndex.addEventListener('input', () => {
        const idx = parseInt(elements.chartRowIndex.value);
        if (idx > 0 && idx <= appState.filteredData.length) {
            const row = appState.filteredData[idx - 1];
            const preview = Object.values(row).slice(0, 3).join(', ') + '...';
            elements.chartRowPreview.textContent = preview;
        } else {
            elements.chartRowPreview.textContent = 'Invalid Row';
        }
    });
}

function switchInputMethod(method) {
    appState.inputMethod = method;
    elements.btnLocal.classList.toggle('active', method === 'local');
    elements.btnRemote.classList.toggle('active', method === 'remote');
    elements.methodLocal.classList.toggle('active', method === 'local');
    elements.methodRemote.classList.toggle('active', method === 'remote');
    
    if (method === 'local') {
        elements.extractBtn.disabled = !elements.fileInput.files.length;
    } else {
        elements.extractBtn.disabled = !elements.sheetUrl.value.trim();
    }
}

// Modal Functions
function openHeaderModal() {
    if (appState.allTableRows.length === 0) {
        alert("Please extract data first.");
        return;
    }
    
    elements.headerPreviewBody.innerHTML = '';
    // Show the first 15 rows for header selection
    const previewCount = Math.min(15, appState.allTableRows.length);
    
    for (let i = 0; i < previewCount; i++) {
        const tr = document.createElement('tr');
        const rowData = appState.allTableRows[i];
        
        rowData.forEach(cell => {
            const td = document.createElement('td');
            td.textContent = cell.text || "-";
            tr.appendChild(td);
        });
        
        tr.addEventListener('click', () => {
            applyHeaderSelection(i);
            elements.headerModal.classList.remove('active');
        });
        
        elements.headerPreviewBody.appendChild(tr);
    }
    
    elements.headerModal.classList.add('active');
}

function applyHeaderSelection(index) {
    const headerRow = appState.allTableRows[index];
    appState.rawHeaders = headerRow.map(h => h.text);
    
    if (appState.currentSourceType === 'pdf') {
        const colAnchors = headerRow.map(h => h.x);
        appState.rawData = [];
        
        for (let i = index + 1; i < appState.allTableRows.length; i++) {
            const rawRow = appState.allTableRows[i];
            // Skip repeats
            if (rawRow.length === headerRow.length && rawRow[0].text === headerRow[0].text) continue;
            
            let record = {};
            appState.rawHeaders.forEach(h => record[h] = "-");
            
            rawRow.forEach(item => {
                let closestColIdx = 0;
                let minDistance = Math.abs(item.x - colAnchors[0]);
                for (let c = 1; c < colAnchors.length; c++) {
                    let dist = Math.abs(item.x - colAnchors[c]);
                    if (dist < minDistance) {
                        minDistance = dist;
                        closestColIdx = c;
                    }
                }
                const headerName = appState.rawHeaders[closestColIdx];
                if (record[headerName] === "-") record[headerName] = item.text;
                else record[headerName] += " " + item.text;
            });
            appState.rawData.push(record);
        }
    } else {
        // Excel
        appState.rawData = [];
        for (let i = index + 1; i < appState.allTableRows.length; i++) {
            const rawRow = appState.allTableRows[i];
            let record = {};
            appState.rawHeaders.forEach((header, colIdx) => {
                const cell = rawRow[colIdx];
                record[header] = cell ? cell.text : "-";
            });
            appState.rawData.push(record);
        }
    }
    
    appState.filteredData = [...appState.rawData];
    appState.activeFilters = {};
    
    setupColumnVisibilityMenu();
    inferColumnTypes();
    generateDefaultCharts();
    renderTable();
}

function generateDefaultCharts() {
    appState.userCharts = [];
    
    if (appState.rawData.length === 0) return;

    // Find potential categorical columns (text or number with few unique values)
    const columnStats = {};
    appState.rawHeaders.forEach(header => {
        const uniqueValues = new Set();
        appState.rawData.forEach(row => {
            let val = row[header];
            if (val && val !== "-") uniqueValues.add(val.toString().trim());
        });
        columnStats[header] = {
            uniqueCount: uniqueValues.size,
            type: appState.columnTypes[header]
        };
    });

    // Filter to columns that are likely categories (e.g., between 2 and 20 unique values)
    let candidateCols = appState.rawHeaders.filter(h => {
        const stats = columnStats[h];
        return stats.uniqueCount >= 2 && stats.uniqueCount <= 20;
    });

    // Sort candidates by lowest unique count to prefer highly categorical data
    candidateCols.sort((a, b) => columnStats[a].uniqueCount - columnStats[b].uniqueCount);

    // Create up to 4 default charts intelligently
    const chartTypes = ['doughnut', 'bar', 'pie', 'horizontalBar'];
    
    for (let i = 0; i < Math.min(candidateCols.length, 4); i++) {
        const col = candidateCols[i];
        const type = chartTypes[i % chartTypes.length];
        
        appState.userCharts.push({
            id: Date.now() + i,
            title: `${col} Distribution`,
            type: type,
            mode: 'column',
            groupCol: col,
            metric: 'count'
        });
    }

    // If no good candidates, fallback to first few text columns
    if (appState.userCharts.length === 0) {
        const textCols = appState.rawHeaders.filter(h => appState.columnTypes[h] === 'text');
        for (let i = 0; i < Math.min(textCols.length, 2); i++) {
            appState.userCharts.push({
                id: Date.now() + i,
                title: `${textCols[i]} Breakdown`,
                type: 'bar',
                mode: 'column',
                groupCol: textCols[i],
                metric: 'count'
            });
        }
    }
}

// View Switching
function switchView(view) {
    if (view === 'data') {
        elements.toggleDataBtn.classList.add('active');
        elements.toggleDashboardBtn.classList.remove('active');
        elements.viewData.classList.add('active');
        elements.viewDashboard.classList.remove('active');
    } else {
        elements.toggleDashboardBtn.classList.add('active');
        elements.toggleDataBtn.classList.remove('active');
        elements.viewDashboard.classList.add('active');
        elements.viewData.classList.remove('active');
        
        // Render dashboard when switching to it, if we have data
        if (appState.filteredData.length > 0) {
            renderDashboard();
        }
    }
}

// Resize Logic
function setupResizer(resizer, th) {
    let startX, startWidth;

    resizer.addEventListener('mousedown', (e) => {
        startX = e.pageX;
        startWidth = th.offsetWidth;
        document.addEventListener('mousemove', onMouseMove);
        document.addEventListener('mouseup', onMouseUp);
        resizer.classList.add('resizing');
        e.preventDefault();
    });

    function onMouseMove(e) {
        const width = startWidth + (e.pageX - startX);
        if (width > 50) {
            th.style.width = `${width}px`;
            th.style.minWidth = `${width}px`;
        }
    }

    function onMouseUp() {
        document.removeEventListener('mousemove', onMouseMove);
        document.removeEventListener('mouseup', onMouseUp);
        resizer.classList.remove('resizing');
    }
}

// File Selection
function handleFileSelection(e) {
    const file = e.target.files[0];
    if (!file) {
        elements.fileName.textContent = "Choose a PDF or Excel file...";
        elements.extractBtn.disabled = true;
        return;
    }

    const fileName = file.name.toLowerCase();
    const isPdf = file.type === "application/pdf" || fileName.endsWith(".pdf");
    const isExcel = file.type === "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" || 
                    file.type === "application/vnd.ms-excel" || 
                    fileName.endsWith(".xlsx") || 
                    fileName.endsWith(".xls");

    if (isPdf || isExcel) {
        elements.fileName.textContent = file.name;
        elements.extractBtn.disabled = false;
        // Store type for processing
        elements.fileInput.dataset.currentType = isPdf ? "pdf" : "excel";
    } else {
        elements.fileName.textContent = "Choose a PDF or Excel file...";
        elements.extractBtn.disabled = true;
    }
}

// Processing Logic
async function processFile() {
    if (appState.inputMethod === 'remote') {
        const url = elements.sheetUrl.value.trim();
        if (!url) return;
        
        setLoading(true);
        try {
            const sheetId = extractSheetId(url);
            if (!sheetId) throw new Error("Could not find a valid Google Sheet ID in the link. Please check the URL.");
            
            // Use JSONP to completely bypass CORS without relying on any proxies
            const data = await new Promise((resolve, reject) => {
                const callbackName = 'gvizCallback_' + Date.now();
                
                // Set timeout in case the sheet is not public or network fails
                const timeoutId = setTimeout(() => {
                    delete window[callbackName];
                    reject(new Error("Request timed out. Please ensure the sheet is shared as 'Anyone with the link can view'."));
                }, 10000);

                window[callbackName] = function(response) {
                    clearTimeout(timeoutId);
                    delete window[callbackName];
                    resolve(response);
                };

                // Determine which sheet name to use
                let targetSheetName = "";
                if (elements.googleSheetDropdownContainer.style.display === 'block') {
                    targetSheetName = elements.googleSheetSelect.value;
                } else {
                    targetSheetName = elements.googleSheetName.value.trim();
                }

                const sheetQuery = targetSheetName ? `&sheet=${encodeURIComponent(targetSheetName)}` : '';

                const script = document.createElement('script');
                // The tqx=out:json;responseHandler:xxx parameter forces Google to return JSONP
                // Added timestamp query param to bypass browser caching
                script.src = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:json;responseHandler:${callbackName}${sheetQuery}&_=${Date.now()}`;
                script.onerror = () => {
                    clearTimeout(timeoutId);
                    delete window[callbackName];
                    reject(new Error("Failed to load data. The sheet might be private or deleted."));
                };
                
                document.body.appendChild(script);
                script.onload = () => script.remove();
            });

            if (data.status === 'error') {
                throw new Error(data.errors[0].detailed_message || data.errors[0].message || "Error from Google Sheets");
            }

            const table = data.table;
            if (!table || !table.cols || !table.rows) {
                throw new Error("Invalid data format received from Google Sheets.");
            }

            // Construct headers row
            const headerRow = table.cols.map(col => ({ text: col.label || "" }));
            
            // Construct data rows
            const dataRows = table.rows.map(row => {
                return row.c.map(cell => {
                    if (!cell) return { text: "-" };
                    // Use formatted value 'f' if available, otherwise raw value 'v'
                    const val = cell.f !== undefined ? cell.f : (cell.v !== null && cell.v !== undefined ? cell.v.toString() : "-");
                    return { text: val };
                });
            });

            // Combine into the standard format expected by the app
            appState.currentSourceType = 'excel';
            // We include the header row as the first row so the user can use 'Set Header' if needed
            appState.allTableRows = [headerRow, ...dataRows];
            
            applyHeaderSelection(0);
            switchView('data');
            
        } catch (error) {
            console.error("Remote fetch error detail:", error);
            alert("Error: " + error.message);
        } finally {
            setLoading(false);
        }
        return;
    }

    const file = elements.fileInput.files[0];
    if (!file) return;

    const fileType = elements.fileInput.dataset.currentType;
    setLoading(true);
    
    try {
        const fileReader = new FileReader();
        fileReader.onload = async function() {
            if (fileType === "pdf") {
                const typedarray = new Uint8Array(this.result);
                await extractDataFromPdf(typedarray);
            } else {
                // Pass ArrayBuffer directly to XLSX
                await extractDataFromExcel(this.result);
            }
        };
        fileReader.readAsArrayBuffer(file);
    } catch (error) {
        console.error("Extraction error:", error);
        alert("Failed to process file. Please check the console for details.");
        setLoading(false);
    }
}

function setLoading(isLoading) {
    elements.extractBtn.disabled = isLoading;
    elements.btnText.style.display = isLoading ? 'none' : 'block';
    elements.loader.style.display = isLoading ? 'block' : 'none';
}

// PDF Extraction
async function extractDataFromPdf(pdfData) {
    try {
        const loadingTask = pdfjsLib.getDocument(pdfData);
        const pdf = await loadingTask.promise;
        
        let allItems = [];
        
        // Loop through all pages
        for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
            const page = await pdf.getPage(pageNum);
            const textContent = await page.getTextContent();
            
            textContent.items.forEach(item => {
                if (item.str.trim() !== '') {
                    allItems.push({
                        text: item.str.trim(),
                        x: item.transform[4],
                        y: item.transform[5],
                        page: pageNum
                    });
                }
            });
        }
        
        parseGridData(allItems);
        
    } catch (error) {
        console.error("PDF Parsing error:", error);
        alert("Could not parse the PDF file.");
    } finally {
        setLoading(false);
    }
}

// Excel Extraction
async function extractDataFromExcel(excelData) {
    try {
        if (typeof XLSX === 'undefined') {
            throw new Error("XLSX library not loaded. Please check your internet connection.");
        }

        const workbook = XLSX.read(excelData, { type: 'buffer', cellDates: true });
        
        if (workbook.SheetNames.length > 1) {
            appState.currentWorkbook = workbook;
            elements.sheetSelect.innerHTML = '';
            workbook.SheetNames.forEach(name => {
                const opt = document.createElement('option');
                opt.value = name;
                opt.textContent = name;
                elements.sheetSelect.appendChild(opt);
            });
            elements.sheetModal.classList.add('active');
            setLoading(false); // Stop loading since we wait for user
            return;
        }

        loadExcelSheet(workbook, workbook.SheetNames[0]);
        
    } catch (error) {
        console.error("Excel Parsing error:", error);
        alert("Could not parse the Excel file: " + error.message);
        setLoading(false);
    }
}

function loadExcelSheet(workbook, sheetName) {
    setLoading(true);
    try {
        const worksheet = workbook.Sheets[sheetName];
        
        const jsonData = XLSX.utils.sheet_to_json(worksheet, { 
            header: 1, // Get raw arrays
            defval: "-"
        });
        
        if (jsonData.length === 0) {
            alert("The selected sheet is empty or no structured data was found.");
            return;
        }

        appState.currentSourceType = 'excel';
        appState.allTableRows = jsonData.map(row => 
            row.map(cell => ({ text: cell !== null && cell !== undefined ? cell.toString() : "-" }))
        );
        
        applyHeaderSelection(0);
        switchView('data');
    } catch(err) {
         console.error("Excel Parsing error:", err);
         alert("Could not parse the Excel sheet.");
    } finally {
        setLoading(false);
    }
}

// Intelligent Grid Parsing
function parseGridData(items) {
    if (items.length === 0) {
        alert("No text found in the PDF.");
        return;
    }

    // Sort by Page, then Y (top to bottom), then X (left to right)
    // Note: PDF Y coordinates go bottom-up, so higher Y is higher on page
    items.sort((a, b) => {
        if (a.page !== b.page) return a.page - b.page;
        if (Math.abs(a.y - b.y) > 5) return b.y - a.y; // Higher Y first
        return a.x - b.x;
    });

    // Group into rows based on Y proximity
    let rows = [];
    let currentRow = [];
    let lastY = items[0].y;
    let lastPage = items[0].page;

    items.forEach(item => {
        if (item.page !== lastPage || Math.abs(item.y - lastY) > 5) {
            if (currentRow.length > 0) {
                // Sort row by X coordinate
                currentRow.sort((a, b) => a.x - b.x);
                rows.push(currentRow);
            }
            currentRow = [item];
            lastY = item.y;
            lastPage = item.page;
        } else {
            currentRow.push(item);
        }
    });
    
    if (currentRow.length > 0) {
        currentRow.sort((a, b) => a.x - b.x);
        rows.push(currentRow);
    }

    // Filter out obvious non-table rows (e.g. titles, page numbers)
    let tableRows = rows.filter(row => row.length > 1);
    
    if (tableRows.length < 2) {
        alert("Could not detect a valid table structure in this PDF.");
        return;
    }

    appState.currentSourceType = 'pdf';
    appState.allTableRows = tableRows;
    
    // Auto-select first detected row as header initially
    applyHeaderSelection(0);
    switchView('data');
}

// Column Type Inference
function inferColumnTypes() {
    appState.columnTypes = {};
    appState.rawHeaders.forEach(header => {
        let isDate = false;
        let isNumber = false;
        let hasData = false;
        
        // Check column name as hint
        if (header.toLowerCase().includes("date")) {
            isDate = true;
            hasData = true;
        }

        // Sample data
        if (!isDate) {
            let numCount = 0;
            let validCount = 0;
            for (let i = 0; i < Math.min(appState.rawData.length, 20); i++) {
                let val = appState.rawData[i][header];
                if (val && val !== "-") {
                    validCount++;
                    let cleanVal = val.toString().replace(/[$,]/g, '').trim();
                    if (!isNaN(parseFloat(cleanVal)) && isFinite(cleanVal)) {
                        numCount++;
                    } else {
                        const d = new Date(val);
                        if (!isNaN(d.getTime()) && val.toString().length > 5) {
                            isDate = true;
                        }
                    }
                }
            }
            if (!isDate && validCount > 0 && numCount / validCount > 0.8) {
                isNumber = true;
            }
            hasData = validCount > 0;
        }

        if (isDate) {
            appState.columnTypes[header] = 'date';
        } else if (isNumber) {
            appState.columnTypes[header] = 'number';
        } else {
            appState.columnTypes[header] = 'text';
        }
        
        resetFilterState(header);
    });
}

function resetFilterState(header) {
    let uniqueValues = new Set();
    appState.rawData.forEach(row => {
        const val = row[header] ? row[header].toString().trim() : "-";
        if (val !== "-" && val !== "") uniqueValues.add(val);
    });
    
    appState.activeFilters[header] = {
        type: appState.columnTypes[header],
        condition: 'none',
        conditionVal1: '',
        conditionVal2: '',
        selectedValues: Array.from(uniqueValues),
        allSelected: true
    };
    return appState.activeFilters[header];
}

function resetFilters() {
    elements.globalSearch.value = '';
    elements.rowFrom.value = '';
    elements.rowTo.value = '';
    appState.rawHeaders.forEach(h => resetFilterState(h));
    applyFilters();
}

// Table Rendering & Filter Popups
function renderTable() {
    elements.tableHead.innerHTML = '';
    elements.tableBody.innerHTML = '';
    
    elements.recordCount.textContent = `${appState.filteredData.length} Records Found`;
    
    if (appState.filteredData.length === 0 && appState.rawData.length > 0) {
        const tr = document.createElement('tr');
        tr.innerHTML = `<td colspan="${appState.rawHeaders.length}" style="text-align: center; padding: 2rem;">No matching data found.</td>`;
        elements.tableBody.appendChild(tr);
    } else if (appState.rawData.length === 0) {
        const tr = document.createElement('tr');
        tr.innerHTML = `<td colspan="100%" style="text-align: center; padding: 3rem; color: var(--text-dim);">Upload a PDF to see extracted data.</td>`;
        elements.tableBody.appendChild(tr);
        return; 
    }

    // Render Headers with Filter Buttons
    const trHead = document.createElement('tr');
    appState.rawHeaders.forEach(header => {
        if (appState.hiddenColumns.has(header)) return;
        const th = document.createElement('th');
        
        const contentDiv = document.createElement('div');
        contentDiv.className = 'header-content';
        
        const textSpan = document.createElement('span');
        textSpan.textContent = header;
        
        const filterBtn = document.createElement('button');
        filterBtn.className = 'header-filter-btn';
        filterBtn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon></svg>`;
        
        const filterState = appState.activeFilters[header];
        if (filterState && (!filterState.allSelected || filterState.condition !== 'none')) {
            filterBtn.classList.add('active-filter');
        }

        filterBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            openFilterMenu(header, th);
        });

        contentDiv.appendChild(textSpan);
        contentDiv.appendChild(filterBtn);
        th.appendChild(contentDiv);
        
        const resizer = document.createElement('div');
        resizer.className = 'resizer';
        th.appendChild(resizer);
        setupResizer(resizer, th);

        trHead.appendChild(th);
    });
    elements.tableHead.appendChild(trHead);

    // Render Data
    appState.filteredData.forEach(row => {
        const tr = document.createElement('tr');
        appState.rawHeaders.forEach(header => {
            if (appState.hiddenColumns.has(header)) return;
            const td = document.createElement('td');
            let val = row[header];
            
            if (appState.columnTypes[header] === 'date') {
                td.textContent = formatDate(val);
            } else {
                td.textContent = val;
            }
            
            tr.appendChild(td);
        });
        elements.tableBody.appendChild(tr);
    });
}

function openFilterMenu(header, thElement) {
    const container = elements.filterMenuContainer;
    container.innerHTML = ''; 
    
    const menu = document.createElement('div');
    menu.className = 'filter-popup';
    
    const rect = thElement.getBoundingClientRect();
    const scrollX = window.scrollX;
    const scrollY = window.scrollY;
    menu.style.top = `${rect.bottom + scrollY + 5}px`;
    menu.style.left = `${rect.left + scrollX}px`;

    menu.addEventListener('click', e => e.stopPropagation());
    
    const filterState = appState.activeFilters[header] || resetFilterState(header);
    const type = filterState.type;

    const conditionSection = document.createElement('div');
    conditionSection.className = 'filter-popup-section';
    conditionSection.innerHTML = `<span class="filter-popup-title">${type} Filters</span>`;
    
    const select = document.createElement('select');
    select.className = 'condition-select';
    
    let options = [];
    if (type === 'text') {
        options = [
            {v: 'none', t: 'Choose Condition...'},
            {v: 'equals', t: 'Equals'},
            {v: 'contains', t: 'Contains'},
            {v: 'beginsWith', t: 'Begins With'},
            {v: 'endsWith', t: 'Ends With'}
        ];
    } else if (type === 'number') {
        options = [
            {v: 'none', t: 'Choose Condition...'},
            {v: 'equals', t: 'Equals'},
            {v: 'greaterThan', t: 'Greater Than'},
            {v: 'lessThan', t: 'Less Than'},
            {v: 'between', t: 'Between'},
            {v: 'top10', t: 'Top 10'}
        ];
    } else if (type === 'date') {
        options = [
            {v: 'none', t: 'Choose Condition...'},
            {v: 'equals', t: 'Equals (Date)'},
            {v: 'before', t: 'Before'},
            {v: 'after', t: 'After'},
            {v: 'between', t: 'Between'},
            {v: 'today', t: 'Today'},
            {v: 'thisMonth', t: 'This Month'}
        ];
    }
    
    options.forEach(o => {
        const opt = document.createElement('option');
        opt.value = o.v;
        opt.textContent = o.t;
        if (filterState.condition === o.v) opt.selected = true;
        select.appendChild(opt);
    });
    
    conditionSection.appendChild(select);
    
    const inputContainer = document.createElement('div');
    
    const renderInputs = () => {
        inputContainer.innerHTML = '';
        const c = select.value;
        if (c === 'none' || c === 'today' || c === 'thisMonth' || c === 'top10') return;
        
        const inputType = type === 'date' ? 'date' : type === 'number' ? 'number' : 'text';
        
        if (c === 'between') {
            inputContainer.className = 'date-range-container';
            const i1 = document.createElement('input');
            i1.type = inputType; i1.className = 'condition-input'; i1.placeholder = 'From';
            i1.value = filterState.conditionVal1;
            const i2 = document.createElement('input');
            i2.type = inputType; i2.className = 'condition-input'; i2.placeholder = 'To';
            i2.value = filterState.conditionVal2;
            inputContainer.appendChild(i1);
            inputContainer.appendChild(i2);
            
            i1.addEventListener('input', e => filterState.conditionVal1 = e.target.value);
            i2.addEventListener('input', e => filterState.conditionVal2 = e.target.value);
        } else {
            inputContainer.className = '';
            const i = document.createElement('input');
            i.type = inputType; i.className = 'condition-input'; i.placeholder = 'Value...';
            i.value = filterState.conditionVal1;
            inputContainer.appendChild(i);
            
            i.addEventListener('input', e => filterState.conditionVal1 = e.target.value);
        }
    };
    
    select.addEventListener('change', (e) => {
        filterState.condition = e.target.value;
        renderInputs();
    });
    renderInputs();
    
    conditionSection.appendChild(inputContainer);
    
    const listSection = document.createElement('div');
    listSection.className = 'filter-popup-section';
    listSection.style.marginTop = '0.5rem';
    
    const searchInput = document.createElement('input');
    searchInput.type = 'text';
    searchInput.className = 'value-search';
    searchInput.placeholder = 'Search values...';
    
    const listContainer = document.createElement('div');
    listContainer.className = 'value-list';
    
    let uniqueValues = new Set();
    appState.rawData.forEach(row => {
        const val = row[header] ? row[header].toString().trim() : "-";
        if (val !== "-" && val !== "") uniqueValues.add(val);
    });
    let sortedValues = Array.from(uniqueValues).sort();
    
    const renderList = (searchTerm = '') => {
        listContainer.innerHTML = '';
        
        const allItem = document.createElement('div');
        allItem.className = 'value-item';
        allItem.innerHTML = `<input type="checkbox" ${filterState.allSelected ? 'checked' : ''}> <label>(Select All)</label>`;
        const allCheck = allItem.querySelector('input');
        
        allCheck.addEventListener('change', e => {
            filterState.allSelected = e.target.checked;
            filterState.selectedValues = e.target.checked ? [...sortedValues] : [];
            Array.from(listContainer.querySelectorAll('input:not(:first-child)')).forEach(chk => chk.checked = e.target.checked);
        });
        listContainer.appendChild(allItem);
        
        const filteredList = sortedValues.filter(v => v.toLowerCase().includes(searchTerm.toLowerCase()));
        
        filteredList.forEach(val => {
            const item = document.createElement('div');
            item.className = 'value-item';
            const isChecked = filterState.selectedValues.includes(val);
            item.innerHTML = `<input type="checkbox" value="${val}" ${isChecked ? 'checked' : ''}> <label>${val}</label>`;
            
            const check = item.querySelector('input');
            check.addEventListener('change', e => {
                if (e.target.checked) {
                    if (!filterState.selectedValues.includes(val)) filterState.selectedValues.push(val);
                } else {
                    filterState.selectedValues = filterState.selectedValues.filter(v => v !== val);
                    filterState.allSelected = false;
                    allCheck.checked = false;
                }
            });
            listContainer.appendChild(item);
        });
    };
    
    searchInput.addEventListener('input', e => renderList(e.target.value));
    renderList();
    
    listSection.appendChild(searchInput);
    listSection.appendChild(listContainer);
    
    const actions = document.createElement('div');
    actions.className = 'filter-popup-actions';
    
    const applyBtn = document.createElement('button');
    applyBtn.className = 'filter-btn-sm filter-btn-apply';
    applyBtn.textContent = 'Apply';
    applyBtn.addEventListener('click', () => {
        container.innerHTML = ''; 
        applyFilters();
    });
    
    const clearBtn = document.createElement('button');
    clearBtn.className = 'filter-btn-sm filter-btn-clear';
    clearBtn.textContent = 'Clear';
    clearBtn.addEventListener('click', () => {
        resetFilterState(header);
        container.innerHTML = '';
        applyFilters();
    });
    
    actions.appendChild(clearBtn);
    actions.appendChild(applyBtn);

    menu.appendChild(conditionSection);
    menu.appendChild(listSection);
    menu.appendChild(actions);
    
    container.appendChild(menu);
}

document.addEventListener('click', (e) => {
    if (elements.filterMenuContainer) elements.filterMenuContainer.innerHTML = '';
    if (elements.columnsMenu && !elements.columnsMenu.contains(e.target) && e.target !== elements.toggleColumnsBtn && !elements.toggleColumnsBtn.contains(e.target)) {
        elements.columnsMenu.classList.remove('active');
    }
});

function setupColumnVisibilityMenu() {
    elements.columnsList.innerHTML = '';
    appState.rawHeaders.forEach(header => {
        const item = document.createElement('div');
        item.className = 'column-toggle-item';
        
        const isHidden = appState.hiddenColumns.has(header);
        item.innerHTML = `<input type="checkbox" value="${header}" ${isHidden ? '' : 'checked'}> <label>${header}</label>`;
        
        const checkbox = item.querySelector('input');
        checkbox.addEventListener('change', (e) => {
            if (e.target.checked) {
                appState.hiddenColumns.delete(header);
            } else {
                appState.hiddenColumns.add(header);
            }
            renderTable();
        });
        
        elements.columnsList.appendChild(item);
    });
}

function formatDate(val) {
    if (!val || val === "-") return val;
    const date = new Date(val);
    if (!isNaN(date.getTime()) && val.toString().length > 5) {
        return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
    }
    return val;
}

function parseVal(val, type) {
    if (!val || val === "-") return null;
    if (type === 'number') {
        let cleanVal = val.toString().replace(/[$,]/g, '').trim();
        return parseFloat(cleanVal);
    }
    if (type === 'date') {
        return new Date(val).getTime();
    }
    return val.toString().toLowerCase();
}

function applyFilters() {
    const btn = elements.applyFiltersBtn;
    if (btn) {
        btn.style.transform = "scale(0.95)";
        setTimeout(() => btn.style.transform = "scale(1)", 100);
    }

    const searchTerm = elements.globalSearch.value.toLowerCase();
    const fromRow = parseInt(elements.rowFrom.value) || 1;
    const toRow = parseInt(elements.rowTo.value) || Infinity;
    
    let top10Thresholds = {};
    appState.rawHeaders.forEach(header => {
        const filter = appState.activeFilters[header];
        if (filter && filter.condition === 'top10') {
            let nums = appState.rawData.map(r => parseVal(r[header], 'number')).filter(n => n !== null && !isNaN(n));
            nums.sort((a, b) => b - a);
            top10Thresholds[header] = nums.length > 9 ? nums[9] : (nums[nums.length - 1] || -Infinity);
        }
    });
    
    appState.filteredData = appState.rawData.filter((row, index) => {
        const rowNum = index + 1;
        if (rowNum < fromRow || rowNum > toRow) return false;

        if (searchTerm) {
            const rowText = Object.values(row).join(" ").toLowerCase();
            if (!rowText.includes(searchTerm)) return false;
        }

        for (const [header, filter] of Object.entries(appState.activeFilters)) {
            const rawVal = row[header] ? row[header].toString().trim() : "-";
            
            if (!filter.allSelected && !filter.selectedValues.includes(rawVal)) {
                return false;
            }
            
            if (filter.condition !== 'none' && rawVal !== "-") {
                const parsedCell = parseVal(rawVal, filter.type);
                if (parsedCell === null) return false;

                const cVal1 = parseVal(filter.conditionVal1, filter.type);
                const cVal2 = parseVal(filter.conditionVal2, filter.type);
                
                if (filter.type === 'text') {
                    if (!cVal1) continue;
                    if (filter.condition === 'equals' && parsedCell !== cVal1) return false;
                    if (filter.condition === 'contains' && !parsedCell.includes(cVal1)) return false;
                    if (filter.condition === 'beginsWith' && !parsedCell.startsWith(cVal1)) return false;
                    if (filter.condition === 'endsWith' && !parsedCell.endsWith(cVal1)) return false;
                } 
                else if (filter.type === 'number') {
                    if (filter.condition === 'top10') {
                        if (parsedCell < top10Thresholds[header]) return false;
                    } else {
                        if (cVal1 === null || isNaN(cVal1)) continue;
                        if (filter.condition === 'equals' && parsedCell !== cVal1) return false;
                        if (filter.condition === 'greaterThan' && parsedCell <= cVal1) return false;
                        if (filter.condition === 'lessThan' && parsedCell >= cVal1) return false;
                        if (filter.condition === 'between') {
                            if (cVal2 === null || isNaN(cVal2)) continue;
                            if (parsedCell < Math.min(cVal1, cVal2) || parsedCell > Math.max(cVal1, cVal2)) return false;
                        }
                    }
                }
                else if (filter.type === 'date') {
                    if (filter.condition === 'today') {
                        const today = new Date().setHours(0,0,0,0);
                        const cellDate = new Date(rawVal).setHours(0,0,0,0);
                        if (today !== cellDate) return false;
                    } else if (filter.condition === 'thisMonth') {
                        const d = new Date(rawVal);
                        const now = new Date();
                        if (d.getMonth() !== now.getMonth() || d.getFullYear() !== now.getFullYear()) return false;
                    } else {
                        if (!cVal1 || isNaN(cVal1)) continue;
                        if (filter.condition === 'equals' && new Date(parsedCell).setHours(0,0,0,0) !== new Date(cVal1).setHours(0,0,0,0)) return false;
                        if (filter.condition === 'before' && parsedCell >= cVal1) return false;
                        if (filter.condition === 'after' && parsedCell <= cVal1) return false;
                        if (filter.condition === 'between') {
                            if (!cVal2 || isNaN(cVal2)) continue;
                            const min = Math.min(cVal1, cVal2);
                            const max = Math.max(cVal1, cVal2);
                            if (parsedCell < min || parsedCell > max + 86400000) return false;
                        }
                    }
                }
            }
        }
        
        if (searchTerm) {
            let matchesSearch = false;
            for (const key of appState.rawHeaders) {
                if (row[key] && row[key].toString().toLowerCase().includes(searchTerm)) {
                    matchesSearch = true;
                    break;
                }
            }
            if (!matchesSearch) return false;
        }
        
        return true;
    });
    
    renderTable();
    if (appState.rawData.length > 0) renderDashboard();
}

// Dashboard Rendering
function renderDashboard() {
    elements.dashboardGrid.innerHTML = '';
    appState.chartInstances.forEach(chart => chart.destroy());
    appState.chartInstances = [];
    
    if (appState.userCharts.length === 0) {
        elements.dashboardGrid.innerHTML = `<div class="empty-dashboard glass"><p>Click "Create New Chart" to add visualizations to your dashboard.</p></div>`;
        return;
    }

    appState.userCharts.forEach((chartConfig, index) => {
        createCustomChartCard(chartConfig, index);
    });
}

function createCustomChartCard(config, index) {
    const card = document.createElement('div');
    card.className = 'chart-card glass';
    
    const headerDiv = document.createElement('div');
    headerDiv.className = 'chart-header';
    
    const title = document.createElement('h3');
    title.textContent = config.title;
    
    const actions = document.createElement('div');
    actions.className = 'chart-actions';
    
    const deleteBtn = document.createElement('button');
    deleteBtn.className = 'chart-btn';
    deleteBtn.innerHTML = '🗑️';
    deleteBtn.title = "Delete Chart";
    
    actions.appendChild(deleteBtn);
    headerDiv.appendChild(title);
    headerDiv.appendChild(actions);
    
    const canvasContainer = document.createElement('div');
    canvasContainer.className = 'chart-container';
    const canvas = document.createElement('canvas');
    canvasContainer.appendChild(canvas);
    
    card.appendChild(headerDiv);
    card.appendChild(canvasContainer);
    elements.dashboardGrid.appendChild(card);
    
    deleteBtn.addEventListener('click', () => {
        appState.userCharts = appState.userCharts.filter(c => c.id !== config.id);
        renderDashboard();
    });

    renderChartInstance(canvas, config);
}

function renderChartInstance(canvas, config) {
    let labels = [];
    let data = [];
    
    if (config.mode === 'column') {
        const counts = {};
        appState.filteredData.forEach(row => {
            let val = row[config.groupCol];
            if (val !== "-" && val !== undefined && val.toString().trim() !== "") {
                counts[val] = (counts[val] || 0) + 1;
            }
        });
        labels = Object.keys(counts);
        data = Object.values(counts);
    } else if (config.mode === 'row') {
        const row = appState.filteredData[config.rowIndex];
        if (row) {
            labels = config.plotCols;
            data = config.plotCols.map(col => {
                let val = row[col];
                let num = parseFloat(val);
                return isNaN(num) ? 0 : num;
            });
        }
    }
    
    const isHorizontal = config.type === 'horizontalBar';
    const actualType = isHorizontal ? 'bar' : config.type;
    const isPie = actualType === 'pie' || actualType === 'doughnut';
    
    const colors = ['#8b5cf6', '#38bdf8', '#ec4899', '#10b981', '#f59e0b', '#ef4444', '#6366f1', '#f472b6', '#84cc16', '#06b6d4', '#8b5cf6', '#d946ef'];
    
    const ctx = canvas.getContext('2d');
    
    const dataset = {
        label: config.mode === 'column' ? 'Count' : 'Value',
        data: data,
        borderWidth: 2
    };

    if (isPie) {
        dataset.backgroundColor = colors;
        dataset.borderColor = '#1e293b';
    } else {
        dataset.backgroundColor = actualType === 'area' ? 'rgba(139, 92, 246, 0.2)' : 'rgba(139, 92, 246, 0.7)';
        dataset.borderColor = 'rgba(139, 92, 246, 1)';
        if (actualType === 'area') {
            dataset.fill = true;
        }
    }

    const chartInstance = new Chart(ctx, {
        type: actualType === 'area' ? 'line' : actualType,
        data: {
            labels: labels,
            datasets: [dataset]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            indexAxis: isHorizontal ? 'y' : 'x',
            plugins: {
                legend: {
                    display: isPie,
                    position: 'right',
                    labels: { color: '#f8fafc', font: { family: 'Outfit', size: 10 } }
                }
            },
            scales: isPie ? {} : {
                y: { 
                    grid: { color: 'rgba(255, 255, 255, 0.1)' }, 
                    ticks: { color: '#94a3b8' },
                    beginAtZero: true
                },
                x: { 
                    grid: { display: false }, 
                    ticks: { color: '#94a3b8' } 
                }
            }
        }
    });

    appState.chartInstances.push(chartInstance);
}

function openChartBuilder() {
    if (appState.filteredData.length === 0) {
        alert("Please extract and filter data first.");
        return;
    }

    elements.chartGroupCol.innerHTML = '';
    elements.chartRowColsList.innerHTML = '';

    appState.rawHeaders.forEach(header => {
        const opt = document.createElement('option');
        opt.value = header;
        opt.textContent = header;
        elements.chartGroupCol.appendChild(opt);

        const cbDiv = document.createElement('div');
        cbDiv.className = 'checkbox-item';
        cbDiv.innerHTML = `
            <input type="checkbox" id="plot-col-${header.replace(/[^a-zA-Z0-9]/g, '-')}" value="${header}">
            <label for="plot-col-${header.replace(/[^a-zA-Z0-9]/g, '-')}">${header}</label>
        `;
        elements.chartRowColsList.appendChild(cbDiv);
    });

    elements.chartTitleInput.value = '';
    elements.chartRowIndex.max = appState.filteredData.length;
    
    const evt = new Event('input');
    elements.chartRowIndex.dispatchEvent(evt);

    elements.chartBuilderModal.classList.add('active');
}

function saveChart() {
    const config = {
        id: Date.now(),
        title: elements.chartTitleInput.value.trim(),
        type: elements.chartTypeSelect.value,
        mode: elements.chartModeSelect.value
    };

    if (config.mode === 'column') {
        config.groupCol = elements.chartGroupCol.value;
        config.metric = elements.chartMetricSelect.value;
        if (!config.title) config.title = `${config.groupCol} Distribution`;
    } else {
        config.rowIndex = parseInt(elements.chartRowIndex.value) - 1;
        const checkboxes = elements.chartRowColsList.querySelectorAll('input:checked');
        config.plotCols = Array.from(checkboxes).map(cb => cb.value);
        
        if (config.plotCols.length === 0) {
            alert("Please select at least one column to plot.");
            return;
        }
        if (!config.title) config.title = `Row ${config.rowIndex + 1} Profile`;
    }

    appState.userCharts.push(config);
    elements.chartBuilderModal.classList.remove('active');
    
    renderDashboard();
}
