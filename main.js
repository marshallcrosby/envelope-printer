// ============================================================================
// GLOBAL STATE & CONSTANTS
// ============================================================================

let state = {
    projects: [],
    currentProjectId: null,
    currentProject: null,
    customEnvelopeSizes: []
};

const ENVELOPE_PRESETS = {
    '10': { width: 9.5, height: 4.125, name: '#10 Business' },
    '9': { width: 8.875, height: 3.875, name: '#9' },
    '6.75': { width: 6.5, height: 3.625, name: '#6 3/4' },
    'a7': { width: 5.25, height: 7.25, name: 'A7' },
    'a6': { width: 6.5, height: 4.75, name: 'A6' },
    'a2': { width: 5.75, height: 4.375, name: 'A2' },
    '6x9': { width: 6, height: 9, name: '6" × 9"' },
    '9x12': { width: 9, height: 12, name: '9" × 12"' },
    '10x13': { width: 10, height: 13, name: '10" × 13"' }
};

const SCALE_MAP = { 1: 0.8, 2: 0.5, 3: 0.35, 4: 0.25 };
const DPI = 96;
// Shared by the preview and the PDF so they lay out text the same way
const LINE_HEIGHT = 1.4;
const ADDRESS_PADDING_PX = 5;
const DEFAULT_POSITION = { x: 50, y: 50 };
const DEFAULT_TEXT_COLOR = '#000000';

let pendingPositionChange = null;

// ============================================================================
// INITIALIZATION
// ============================================================================

function init() {
    loadFromLocalStorage();
    
    if (state.projects.length === 0) {
        createNewProject();
    } else {
        const projectId = getValidProjectId();
        switchProject(projectId);
    }
    
    renderProjectsList();
}

function getValidProjectId() {
    const savedProjectId = state.currentProjectId;
    const projectExists = state.projects.find(p => p.id === savedProjectId);
    return projectExists ? savedProjectId : state.projects[0].id;
}

// ============================================================================
// PROJECT MANAGEMENT
// ============================================================================
function createNewProject() {
    const project = {
        id: Date.now(),
        name: `Project ${state.projects.length + 1}`,
        envelopes: [],
        settings: getDefaultSettings(),
        csvData: []
    };
    
    state.projects.push(project);
    state.currentProjectId = project.id;
    state.currentProject = project;
    
    renderProjectsList();
    loadProjectSettings();
    renderEnvelopes();
    saveToLocalStorage();
}

function getDefaultSettings() {
    return {
        envelopePreset: '10',
        envelopeWidth: 9.5,
        envelopeHeight: 4.125,
        orientation: 'landscape',
        fontFamily: 'Roboto',
        fontSize: 16,
        alignment: 'left',
        textColor: DEFAULT_TEXT_COLOR,
        ignoreNoAddress: true,
        gridColumns: 3,
        returnAddress: '',
        returnFontSize: 10,
        returnPosition: { x: 10, y: 10 }
    };
}

function switchProject(projectId) {
    state.currentProjectId = projectId;
    state.currentProject = state.projects.find(p => p.id === projectId);
    
    renderProjectsList();
    loadProjectSettings();
    renderEnvelopes();
    saveToLocalStorage();
}

function deleteProject(projectId, event) {
    event.stopPropagation();
    
    if (state.projects.length === 1) {
        alert('Cannot delete the last project!');
        return;
    }
    
    if (!confirm('Are you sure you want to delete this project?')) {
        return;
    }
    
    state.projects = state.projects.filter(p => p.id !== projectId);
    projectHistory.delete(projectId);
    
    if (state.currentProjectId === projectId) {
        switchProject(state.projects[0].id);
    }
    
    renderProjectsList();
    saveToLocalStorage();
}

function handleProjectClick(event, projectId) {
    if (event.target.classList.contains('project-name-input')) return;
    switchProject(projectId);
}

function updateProjectName(projectId, newName) {
    const project = state.projects.find(p => p.id === projectId);
    
    if (project && newName.trim()) {
        project.name = newName.trim();
        updateProjectTitle();
        saveToLocalStorage();
    } else {
        renderProjectsList();
    }
}

// ============================================================================
// UI RENDERING - Projects
// ============================================================================

function renderProjectsList() {
    const list = document.getElementById('projects-list');
    list.innerHTML = state.projects
        .map(project => createProjectListItem(project))
        .join('');
    updateProjectTitle();
}

function updateProjectTitle() {
    const title = document.getElementById('project-title');
    if (title && state.currentProject) {
        title.textContent = state.currentProject.name;
        document.title = `${state.currentProject.name} · Envelope Printer`;
    }
}

function createProjectListItem(project) {
    const isActive = project.id === state.currentProjectId;
    const envelopeCount = project.envelopes.length;
    
    return `
        <li class="project-item ${isActive ? 'active' : ''}" 
            onclick="handleProjectClick(event, ${project.id})">
            <span style="flex: 1; min-width: 0;">
                <input type="text" 
                       class="project-name-input" 
                       value="${escapeHtml(project.name)}" 
                       onclick="event.stopPropagation()" 
                       onchange="updateProjectName(${project.id}, this.value)"
                       onblur="this.scrollLeft = 0" />
                <small title="${envelopeCount} envelopes">${envelopeCount}</small>
            </span>
            <button class="btn btn-danger" title="Delete project" aria-label="Delete project"
                    onclick="deleteProject(${project.id}, event)">×</button>
        </li>
    `;
}

function loadProjectSettings() {
    if (!state.currentProject) return;
    
    const settings = state.currentProject.settings;
    ensureDefaultSettings(settings);
    renderEnvelopeSizeOptions();
    updateFormInputs(settings);
    updateActiveButtons(settings);
    resetSearch();
    resetStatusFilter();
    updateUIState();
}

function ensureDefaultSettings(settings) {
    if (!settings.returnAddress) settings.returnAddress = '';
    if (!settings.returnFontSize) settings.returnFontSize = 10;
    if (!settings.returnPosition) settings.returnPosition = { x: 10, y: 10 };
    if (!settings.textColor) settings.textColor = DEFAULT_TEXT_COLOR;
}

function updateFormInputs(settings) {
    const inputs = {
        'envelope-preset': settings.envelopePreset,
        'envelope-width': settings.envelopeWidth,
        'envelope-height': settings.envelopeHeight,
        'font-family': settings.fontFamily,
        'font-size': settings.fontSize,
        'return-address': settings.returnAddress,
        'return-font-size': settings.returnFontSize
    };
    
    Object.entries(inputs).forEach(([id, value]) => {
        const element = document.getElementById(id);
        if (element) element.value = value;
    });
    
    document.getElementById('ignore-no-address').checked = settings.ignoreNoAddress;
    updateColorControls(settings.textColor);
}

function updateActiveButtons(settings) {
    document.querySelectorAll('.alignment-btn[data-align]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.align === settings.alignment);
    });
    
    document.querySelectorAll('.alignment-btn[data-orientation]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.orientation === (settings.orientation || 'landscape'));
    });
    
    document.querySelectorAll('.column-btn').forEach(btn => {
        btn.classList.toggle('active', parseInt(btn.dataset.cols) === settings.gridColumns);
    });
}

function updateUIState() {
    const container = document.getElementById('envelopes-container');
    container.className = `envelopes-grid cols-${state.currentProject.settings.gridColumns}`;
    updateEnvelopeCounts();
}

// ============================================================================
// CSV PARSING & IMPORT
// ============================================================================
function handleCSVUpload(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = function(e) {
        const text = e.target.result;
        parseCSV(text);
    };
    reader.readAsText(file);
}

function parseCSVLine(line) {
    const result = [];
    let current = '';
    let inQuotes = false;
    
    for (let i = 0; i < line.length; i++) {
        const char = line[i];
        const nextChar = line[i + 1];
        
        if (char === '"') {
            if (inQuotes && nextChar === '"') {
                current += '"';
                i++; // Skip next quote
            } else {
                inQuotes = !inQuotes;
            }
        } else if (char === ',' && !inQuotes) {
            result.push(current.trim());
            current = '';
        } else {
            current += char;
        }
    }
    result.push(current.trim());
    return result;
}

function parseCSV(text) {
    const lines = text.split('\n').filter(line => line.trim());
    if (lines.length === 0) return;
    
    const headers = parseCSVLine(lines[0]).map(h => h.trim().toLowerCase());
    const data = parseCSVRows(lines, headers);
    
    state.currentProject.csvData = data;
    createEnvelopesFromCSV(data);
    updateCSVImportUI(data.length);
    saveToLocalStorage();
}

function parseCSVRows(lines, headers) {
    const data = [];
    const ignoreNoAddress = document.getElementById('ignore-no-address').checked;
    state.currentProject.settings.ignoreNoAddress = ignoreNoAddress;
    
    for (let i = 1; i < lines.length; i++) {
        const values = parseCSVLine(lines[i]);
        const row = createRowObject(headers, values);
        
        if (!ignoreNoAddress || hasValidAddress(row)) {
            data.push(row);
        }
    }
    
    return data;
}

function createRowObject(headers, values) {
    const row = {};
    headers.forEach((header, index) => {
        row[header] = values[index] || '';
    });
    return row;
}

function hasValidAddress(row) {
    const addressFields = [
        'address', 'street', 'line1', 'address line 1', 
        'addr', 'street address', 'address1', 'addressline1'
    ];
    return addressFields.some(field => row[field]?.trim().length > 0);
}

function updateCSVImportUI() {
    updateEnvelopeCounts();
    renderProjectsList();
}

function createEnvelopesFromCSV(data) {
    state.currentProject.envelopes = data.map((row, index) => ({
        id: Date.now() + index,
        address: buildAddressFromRow(row),
        position: { ...DEFAULT_POSITION }
    }));
    
    renderEnvelopes();
}

function buildAddressFromRow(row) {
    const addressLines = [];
    
    // Add name
    const name = getNameFromRow(row);
    if (name) addressLines.push(name);
    
    // Add address line 1
    const addressLine1 = getAddressLine1(row);
    if (addressLine1) addressLines.push(addressLine1);
    
    // Add address line 2
    const addressLine2 = row.line2 || row['address line 2'];
    if (addressLine2) addressLines.push(addressLine2);
    
    // Add city, state, zip
    const cityStateZip = getCityStateZip(row);
    if (cityStateZip) addressLines.push(cityStateZip);
    
    // Fallback: use all non-empty values
    if (addressLines.length === 0) {
        return Object.values(row)
            .filter(v => v?.trim())
            .join('\n');
    }
    
    return addressLines.join('\n');
}

function getNameFromRow(row) {
    if (row.name) return row.name;
    if (row.firstname && row.lastname) return `${row.firstname} ${row.lastname}`;
    if (row['first name'] && row['last name']) return `${row['first name']} ${row['last name']}`;
    return '';
}

function getAddressLine1(row) {
    return row.address || row.street || row.line1 || row['address line 1'] || '';
}

function getCityStateZip(row) {
    // Check for combined column
    const combined = row['city, state zip'] || row['city state zip'] || row['csz'];
    if (combined?.trim()) return combined.trim();
    
    // Build from separate columns
    const parts = [];
    const city = row.city || row.City || '';
    const state = row.state || row.State || '';
    const zip = row.zip || row.zipcode || row['zip code'] || 
                row.Zip || row.ZIP || row.ZipCode || row['Zip Code'] || '';
    
    if (city?.trim()) parts.push(city.trim());
    if (state?.trim()) parts.push(state.trim());
    
    let result = parts.join(', ');
    if (zip?.trim()) result += (result ? ' ' : '') + zip.trim();
    
    return result;
}

// ============================================================================
// ENVELOPE SIZE MANAGEMENT
// ============================================================================
function handleEnvelopePresetChange() {
    const preset = document.getElementById('envelope-preset').value;
    
    if (preset !== 'custom') {
        // Check built-in presets
        if (ENVELOPE_PRESETS[preset]) {
            const size = ENVELOPE_PRESETS[preset];
            document.getElementById('envelope-width').value = size.width;
            document.getElementById('envelope-height').value = size.height;
        } else {
            // Check custom presets
            const customSize = state.customEnvelopeSizes.find(s => s.id === preset);
            if (customSize) {
                document.getElementById('envelope-width').value = customSize.width;
                document.getElementById('envelope-height').value = customSize.height;
            }
        }
    }
    
    updateEnvelopeSize();
    updateSaveCustomSizeButton();
}

function updateSaveCustomSizeButton() {
    const preset = document.getElementById('envelope-preset').value;
    const btn = document.getElementById('save-custom-size-btn');
    
    // Show button only when "custom" is selected
    if (preset === 'custom') {
        btn.style.display = 'block';
    } else {
        btn.style.display = 'none';
    }
}

function updateEnvelopeSize() {
    if (!state.currentProject) return;
    
    state.currentProject.settings.envelopePreset = document.getElementById('envelope-preset').value;
    state.currentProject.settings.envelopeWidth = parseFloat(document.getElementById('envelope-width').value);
    state.currentProject.settings.envelopeHeight = parseFloat(document.getElementById('envelope-height').value);
    
    // Set to custom if dimensions don't match current preset
    const preset = document.getElementById('envelope-preset').value;
    if (preset !== 'custom') {
        const presetSize = ENVELOPE_PRESETS[preset] || state.customEnvelopeSizes.find(s => s.id === preset);
        if (presetSize) {
            const width = parseFloat(document.getElementById('envelope-width').value);
            const height = parseFloat(document.getElementById('envelope-height').value);
            if (width !== presetSize.width || height !== presetSize.height) {
                document.getElementById('envelope-preset').value = 'custom';
                state.currentProject.settings.envelopePreset = 'custom';
            }
        }
    }
    
    updateSaveCustomSizeButton();
    renderEnvelopes();
    saveToLocalStorage();
}

function setOrientation(orientation) {
    if (!state.currentProject) return;
    
    const width = parseFloat(document.getElementById('envelope-width').value);
    const height = parseFloat(document.getElementById('envelope-height').value);
    
    if (orientation === 'landscape' && width < height) {
        // Swap dimensions
        document.getElementById('envelope-width').value = height;
        document.getElementById('envelope-height').value = width;
    } else if (orientation === 'portrait' && width > height) {
        // Swap dimensions
        document.getElementById('envelope-width').value = height;
        document.getElementById('envelope-height').value = width;
    }
    
    state.currentProject.settings.orientation = orientation;
    state.currentProject.settings.envelopeWidth = parseFloat(document.getElementById('envelope-width').value);
    state.currentProject.settings.envelopeHeight = parseFloat(document.getElementById('envelope-height').value);
    
    document.querySelectorAll('.alignment-btn[data-orientation]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.orientation === orientation);
    });
    
    renderEnvelopes();
    saveToLocalStorage();
}

// ============================================================================
// TEXT & DISPLAY SETTINGS
// ============================================================================

function setGridColumns(cols) {
    if (!state.currentProject) return;
    
    state.currentProject.settings.gridColumns = cols;
    
    document.querySelectorAll('.column-btn').forEach(btn => {
        btn.classList.toggle('active', parseInt(btn.dataset.cols) === cols);
    });
    
    renderEnvelopes();
    saveToLocalStorage();
}
function updateTextSettings() {
    if (!state.currentProject) return;
    
    state.currentProject.settings.fontFamily = document.getElementById('font-family').value;
    state.currentProject.settings.fontSize = parseInt(document.getElementById('font-size').value);
    
    renderEnvelopes();
    saveToLocalStorage();
}

function setAlignment(align) {
    if (!state.currentProject) return;
    
    state.currentProject.settings.alignment = align;
    
    document.querySelectorAll('.alignment-btn[data-align]').forEach(btn => {
        btn.classList.toggle('active', btn.dataset.align === align);
    });
    
    renderEnvelopes();
    saveToLocalStorage();
}

function updateReturnAddress() {
    if (!state.currentProject) return;
    
    state.currentProject.settings.returnAddress = document.getElementById('return-address').value;
    state.currentProject.settings.returnFontSize = parseInt(document.getElementById('return-font-size').value) || 10;
    
    renderEnvelopes();
    saveToLocalStorage();
}

// ============================================================================
// ENVELOPE MANAGEMENT
// ============================================================================

function showAddEnvelopeModal() {
    document.getElementById('manual-address').value = '';
    toggleModal('add-envelope-modal', true);
}

function closeAddEnvelopeModal() {
    toggleModal('add-envelope-modal', false);
}

function addManualEnvelope() {
    if (!state.currentProject) return;
    
    const address = document.getElementById('manual-address').value.trim();
    if (!address) {
        alert('Please enter an address');
        return;
    }
    
    const envelope = {
        id: Date.now(),
        address,
        position: { ...DEFAULT_POSITION }
    };
    
    state.currentProject.envelopes.push(envelope);
    updateAfterEnvelopeChange();
    closeAddEnvelopeModal();
}

function deleteEnvelope(envelopeId) {
    if (!state.currentProject || !confirm('Delete this envelope?')) return;
    
    state.currentProject.envelopes = state.currentProject.envelopes.filter(e => e.id !== envelopeId);
    updateAfterEnvelopeChange();
}

function updateAfterEnvelopeChange() {
    renderEnvelopes();
    renderProjectsList();
    saveToLocalStorage();
    updateEnvelopeCounts();
}

// ============================================================================
// CUSTOM ENVELOPE SIZES
// ============================================================================
function showSaveCustomSizeModal() {
    const width = parseFloat(document.getElementById('envelope-width').value);
    const height = parseFloat(document.getElementById('envelope-height').value);
    
    document.getElementById('custom-size-name').value = '';
    document.getElementById('custom-size-preview').textContent = `Dimensions: ${width}" × ${height}"`;
    toggleModal('save-custom-size-modal', true);
}

function closeSaveCustomSizeModal() {
    toggleModal('save-custom-size-modal', false);
}

function saveCustomSize() {
    const name = document.getElementById('custom-size-name').value.trim();
    if (!name) {
        alert('Please enter a name for this preset');
        return;
    }
    
    const width = parseFloat(document.getElementById('envelope-width').value);
    const height = parseFloat(document.getElementById('envelope-height').value);
    
    const customSize = {
        id: 'custom_' + Date.now(),
        name: name,
        width: width,
        height: height
    };
    
    state.customEnvelopeSizes.push(customSize);
    saveToLocalStorage();
    
    // Update the dropdown
    renderEnvelopeSizeOptions();
    
    // Select the newly created preset
    document.getElementById('envelope-preset').value = customSize.id;
    if (state.currentProject) {
        state.currentProject.settings.envelopePreset = customSize.id;
    }
    
    closeSaveCustomSizeModal();
    updateSaveCustomSizeButton();
}

function renderEnvelopeSizeOptions() {
    const select = document.getElementById('envelope-preset');
    const currentValue = select.value;
    
    const options = [
        '<option value="custom">Custom</option>',
        ...buildPresetOptions(),
        ...buildCustomSizeOptions()
    ];
    
    select.innerHTML = options.join('');
    select.value = currentValue;
}

function buildPresetOptions() {
    return Object.entries(ENVELOPE_PRESETS).map(([key, preset]) => 
        `<option value="${key}">${preset.name} (${preset.width}" × ${preset.height}")</option>`
    );
}

function buildCustomSizeOptions() {
    if (state.customEnvelopeSizes.length === 0) return [];
    
    return [
        '<option disabled>──────────</option>',
        ...state.customEnvelopeSizes.map(size => 
            `<option value="${size.id}">${escapeHtml(size.name)} (${size.width}" × ${size.height}")</option>`
        )
    ];
}

// ============================================================================
// ENVELOPE RENDERING
// ============================================================================
function renderEnvelopes() {
    const container = document.getElementById('envelopes-container');
    
    if (!state.currentProject || state.currentProject.envelopes.length === 0) {
        showEmptyState();
        return;
    }
    
    showEnvelopeGrid();
    
    try {
        const settings = state.currentProject.settings;
        const gridCols = settings.gridColumns || 3;
        const scale = SCALE_MAP[gridCols] || 0.3;
        const dimensions = calculateEnvelopeDimensions(settings, scale);
        
        container.className = `envelopes-grid cols-${gridCols}`;
        container.innerHTML = state.currentProject.envelopes
            .map(envelope => createEnvelopeCardHTML(envelope, settings, dimensions, scale))
            .join('');
        
        initDraggable();
        initCardDragDrop();
        applySearchFilter();
    } catch (error) {
        console.error('Error rendering envelopes:', error);
    }
}

function showEmptyState() {
    document.getElementById('envelopes-container').innerHTML = '';
    document.getElementById('view-options').classList.add('hidden');
    document.getElementById('search-empty')?.classList.add('hidden');
    hideSearchSuggestions();
    document.getElementById('preview-info')?.classList.remove('hidden');
}

function showEnvelopeGrid() {
    document.getElementById('view-options').classList.remove('hidden');
    document.getElementById('preview-info')?.classList.add('hidden');
}

function calculateEnvelopeDimensions(settings, scale) {
    return {
        width: settings.envelopeWidth * DPI * scale,
        height: settings.envelopeHeight * DPI * scale
    };
}

function createEnvelopeCardHTML(envelope, settings, dimensions, scale) {
    const escapedAddress = escapeHtml(envelope.address);
    const returnAddressHTML = createReturnAddressHTML(settings, envelope.id, scale);
    const isDisabled = Boolean(envelope.disabled);
    
    return `
        <div class="envelope-card${isDisabled ? ' is-disabled' : ''}" data-envelope-id="${envelope.id}">
            <label class="envelope-toggle" title="Include this envelope in the PDF">
                <input type="checkbox" ${isDisabled ? '' : 'checked'}
                       onchange="setEnvelopeEnabled(${envelope.id}, this.checked)">
                <span class="toggle-switch" aria-hidden="true"></span>
                <span class="toggle-text">
                    <span class="when-on">Print</span>
                    <span class="when-off">Won't print</span>
                </span>
            </label>
            <button class="btn btn-danger" onclick="deleteEnvelope(${envelope.id})" title="Delete envelope" aria-label="Delete envelope">×</button>
            <div class="envelope-preview" 
                 style="width: ${dimensions.width}px; height: ${dimensions.height}px;"
                 data-envelope-id="${envelope.id}">
                ${returnAddressHTML}
                <div class="address-text" 
                     style="
                         font-family: '${settings.fontFamily}', sans-serif;
                         font-size: ${settings.fontSize * scale}px;
                         text-align: ${settings.alignment};
                         padding: ${ADDRESS_PADDING_PX * scale}px;
                         color: ${safeColor(settings.textColor)};
                         left: ${envelope.position.x}%;
                         top: ${envelope.position.y}%;
                         transform: translate(-50%, -50%);
                     "
                     data-envelope-id="${envelope.id}">${escapedAddress}</div>
            </div>
        </div>
    `;
}

function createReturnAddressHTML(settings, envelopeId, scale) {
    if (!settings.returnAddress) return '';
    
    const escapedReturnAddress = escapeHtml(settings.returnAddress);
    
    return `
        <div class="address-text return-address" 
             style="
                 font-family: '${settings.fontFamily}', sans-serif;
                 font-size: ${settings.returnFontSize * scale}px;
                 text-align: left;
                 padding: ${ADDRESS_PADDING_PX * scale}px;
                 color: ${safeColor(settings.textColor)};
                 left: ${settings.returnPosition.x}%;
                 top: ${settings.returnPosition.y}%;
                 transform: translate(0, 0);
             "
             data-is-return="true"
             data-envelope-id="${envelopeId}">${escapedReturnAddress}</div>
    `;
}

function escapeHtml(text) {
    if (!text) return '';
    return text
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#039;');
}

// ============================================================================
// DRAG & DROP - Card Reordering
// ============================================================================
function initCardDragDrop() {
    document.querySelectorAll('.envelope-card').forEach(card => {
        card.setAttribute('draggable', 'true');
        attachCardDragHandlers(card);
    });
}

function attachCardDragHandlers(card) {
    card.addEventListener('dragstart', (e) => handleCardDragStart(e, card));
    card.addEventListener('dragend', () => handleCardDragEnd(card));
    card.addEventListener('dragover', (e) => handleCardDragOver(e, card));
    card.addEventListener('dragleave', () => handleCardDragLeave(card));
    card.addEventListener('drop', (e) => handleCardDrop(e, card));
}

function handleCardDragStart(e, card) {
    card.classList.add('dragging');
    e.dataTransfer.effectAllowed = 'move';
    e.dataTransfer.setData('text/html', card.innerHTML);
}

function handleCardDragEnd(card) {
    card.classList.remove('dragging');
}

function handleCardDragOver(e, targetCard) {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    
    const draggingCard = document.querySelector('.envelope-card.dragging');
    if (draggingCard && draggingCard !== targetCard) {
        targetCard.classList.add('drag-over');
    }
}

function handleCardDragLeave(card) {
    card.classList.remove('drag-over');
}

function handleCardDrop(e, targetCard) {
    e.preventDefault();
    targetCard.classList.remove('drag-over');
    
    const draggingCard = document.querySelector('.envelope-card.dragging');
    if (!draggingCard || draggingCard === targetCard) return;
    
    const draggedId = getEnvelopeIdFromCard(draggingCard);
    const targetId = getEnvelopeIdFromCard(targetCard);
    
    reorderEnvelopes(draggedId, targetId);
}

function getEnvelopeIdFromCard(card) {
    const preview = card.querySelector('.envelope-preview');
    return parseInt(preview.dataset.envelopeId);
}

function reorderEnvelopes(draggedId, targetId) {
    const envelopes = state.currentProject.envelopes;
    const draggedIndex = envelopes.findIndex(e => e.id === draggedId);
    const targetIndex = envelopes.findIndex(e => e.id === targetId);
    
    if (draggedIndex !== -1 && targetIndex !== -1) {
        const [draggedEnvelope] = envelopes.splice(draggedIndex, 1);
        envelopes.splice(targetIndex, 0, draggedEnvelope);
        
        renderEnvelopes();
        saveToLocalStorage();
    }
}

// ============================================================================
// DRAG & DROP - Text Positioning
// ============================================================================

function initDraggable() {
    document.querySelectorAll('.address-text').forEach(element => {
        const dragState = {
            isDragging: false,
            startX: 0,
            startY: 0,
            initialLeft: 0,
            initialTop: 0,
            hasMoved: false,
            isReturnAddress: element.dataset.isReturn === 'true'
        };
        
        element.addEventListener('mousedown', (e) => handleDragStart(e, element, dragState));
        element.addEventListener('dblclick', (e) => handleAddressDoubleClick(e, element));
        document.addEventListener('mousemove', (e) => handleDragMove(e, element, dragState));
        document.addEventListener('mouseup', (e) => handleDragEnd(e, element, dragState));
    });
}

function handleDragStart(e, element, dragState) {
    dragState.isDragging = true;
    dragState.hasMoved = false;
    dragState.startX = e.clientX;
    dragState.startY = e.clientY;
    dragState.initialLeft = parseFloat(element.style.left);
    dragState.initialTop = parseFloat(element.style.top);
    
    element.classList.add('dragging');
    showCenterGuide(element);
    e.preventDefault();
}

function handleDragMove(e, element, dragState) {
    if (!dragState.isDragging) return;
    
    const envelope = element.parentElement;
    const rect = envelope.getBoundingClientRect();
    
    const deltaX = e.clientX - dragState.startX;
    const deltaY = e.clientY - dragState.startY;
    
    if (Math.abs(deltaX) > 2 || Math.abs(deltaY) > 2) {
        dragState.hasMoved = true;
    }
    
    const deltaXPercent = (deltaX / rect.width) * 100;
    const deltaYPercent = (deltaY / rect.height) * 100;
    
    let newLeft = Math.max(0, Math.min(100, dragState.initialLeft + deltaXPercent));
    const newTop = Math.max(0, Math.min(100, dragState.initialTop + deltaYPercent));
    
    // Snap to center if within 3% of 50%
    const snapThreshold = 3;
    if (Math.abs(newLeft - 50) < snapThreshold) {
        newLeft = 50;
    }
    
    element.style.left = `${newLeft}%`;
    element.style.top = `${newTop}%`;
}

function handleDragEnd(e, element, dragState) {
    if (!dragState.isDragging) return;
    
    dragState.isDragging = false;
    element.classList.remove('dragging');
    hideCenterGuide(element);
    
    if (dragState.hasMoved) {
        const newX = parseFloat(element.style.left);
        const newY = parseFloat(element.style.top);
        
        if (dragState.isReturnAddress) {
            handleReturnAddressDrop(newX, newY);
        } else {
            handleRecipientAddressDrop(element, newX, newY);
        }
    }
}

function handleReturnAddressDrop(x, y) {
    if (state.currentProject.envelopes.length > 1) {
        pendingPositionChange = { isReturnAddress: true, x, y };
        showPositionModal();
    } else {
        state.currentProject.settings.returnPosition = { x, y };
        saveToLocalStorage();
    }
}

function handleRecipientAddressDrop(element, x, y) {
    const envelopeId = parseInt(element.dataset.envelopeId);
    const envelope = state.currentProject.envelopes.find(e => e.id === envelopeId);
    
    if (!envelope) return;
    
    if (state.currentProject.envelopes.length > 1) {
        pendingPositionChange = { isReturnAddress: false, envelopeId, x, y };
        showPositionModal();
    } else {
        envelope.position = { x, y };
        saveToLocalStorage();
    }
}

function showCenterGuide(element) {
    const envelope = element.parentElement;
    let guide = envelope.querySelector('.center-guide');
    
    if (!guide) {
        guide = document.createElement('div');
        guide.className = 'center-guide';
        envelope.appendChild(guide);
    }
    
    guide.classList.add('visible');
}

function hideCenterGuide(element) {
    const envelope = element.parentElement;
    const guide = envelope.querySelector('.center-guide');
    
    if (guide) {
        guide.classList.remove('visible');
    }
}

function handleAddressDoubleClick(e, element) {
    e.preventDefault();
    e.stopPropagation();
    
    const isReturnAddress = element.dataset.isReturn === 'true';
    const envelopeId = parseInt(element.dataset.envelopeId);
    
    if (isReturnAddress) {
        openEditAddressModal(state.currentProject.settings.returnAddress, null, true);
    } else {
        const envelope = state.currentProject.envelopes.find(e => e.id === envelopeId);
        if (envelope) {
            openEditAddressModal(envelope.address, envelopeId, false);
        }
    }
}

// ============================================================================
// MODAL - Position Change
// ============================================================================

function showPositionModal() {
    toggleModal('position-modal', true);
}

function closePositionModal(applyToAll) {
    toggleModal('position-modal', false);
    
    if (!pendingPositionChange) return;
    
    if (pendingPositionChange.isReturnAddress) {
        applyReturnAddressPosition(pendingPositionChange.x, pendingPositionChange.y);
    } else {
        applyRecipientAddressPosition(pendingPositionChange, applyToAll);
    }
    
    saveToLocalStorage();
    pendingPositionChange = null;
}

function toggleModal(modalId, show) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.toggle('hidden', !show);
    }
}

function applyReturnAddressPosition(x, y) {
    state.currentProject.settings.returnPosition = { x, y };
    renderEnvelopes();
}

function applyRecipientAddressPosition(change, applyToAll) {
    if (applyToAll) {
        state.currentProject.envelopes.forEach(envelope => {
            envelope.position = { x: change.x, y: change.y };
        });
        renderEnvelopes();
    } else {
        const envelope = state.currentProject.envelopes.find(e => e.id === change.envelopeId);
        if (envelope) {
            envelope.position = { x: change.x, y: change.y };
        }
    }
}

// ============================================================================
// MODAL - Edit Address
// ============================================================================

let editingAddressData = null;

function openEditAddressModal(addressText, envelopeId, isReturnAddress) {
    editingAddressData = { envelopeId, isReturnAddress };
    const textarea = document.getElementById('edit-address-text');
    textarea.value = addressText || '';
    toggleModal('edit-address-modal', true);
    setTimeout(() => textarea.focus(), 100);
}

function closeEditAddressModal() {
    toggleModal('edit-address-modal', false);
    editingAddressData = null;
}

function saveEditedAddress() {
    const textarea = document.getElementById('edit-address-text');
    const newAddress = textarea.value.trim();
    
    if (!newAddress) {
        alert('Address cannot be empty');
        return;
    }
    
    if (editingAddressData.isReturnAddress) {
        state.currentProject.settings.returnAddress = newAddress;
        document.getElementById('return-address').value = newAddress;
    } else {
        const envelope = state.currentProject.envelopes.find(e => e.id === editingAddressData.envelopeId);
        if (envelope) {
            envelope.address = newAddress;
        }
    }
    
    renderEnvelopes();
    saveToLocalStorage();
    closeEditAddressModal();
}

// ============================================================================
// TEXT COLOR
// ============================================================================

// Only allow #rrggbb so a hand-edited backup can't inject CSS
function safeColor(color) {
    return /^#[0-9a-f]{6}$/i.test(color || '') ? color.toLowerCase() : DEFAULT_TEXT_COLOR;
}

// Live preview while the color picker is open (not saved, not an undo step)
function previewTextColor(color) {
    const value = safeColor(color);
    document.querySelectorAll('#envelopes-container .address-text').forEach(element => {
        element.style.color = value;
    });
    updateColorControls(value);
}

function setTextColor(color) {
    if (!state.currentProject) return;
    
    state.currentProject.settings.textColor = safeColor(color);
    previewTextColor(color);
    saveToLocalStorage();
}

function updateColorControls(color) {
    const value = safeColor(color);
    let matchesPreset = false;
    
    document.querySelectorAll('.color-swatch[data-color]').forEach(swatch => {
        const isMatch = swatch.dataset.color === value;
        swatch.classList.toggle('active', isMatch);
        swatch.setAttribute('aria-pressed', isMatch);
        if (isMatch) matchesPreset = true;
    });
    
    const custom = document.querySelector('.color-custom');
    if (custom) {
        custom.classList.toggle('active', !matchesPreset);
        custom.style.setProperty('--swatch', value);
    }
    
    const input = document.getElementById('text-color');
    if (input && input.value !== value) input.value = value;
    
    const label = document.getElementById('text-color-value');
    if (label) label.textContent = value.toUpperCase();
}

// ============================================================================
// UNDO / REDO
// Every saved change to a project is a step. Up to 10 steps per project,
// kept in memory for this browser session.
// ============================================================================

const HISTORY_LIMIT = 10;
const projectHistory = new Map();

function initHistory() {
    document.addEventListener('keydown', handleHistoryShortcut);
    
    const isMac = /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
    const undoKeys = isMac ? '⌘Z' : 'Ctrl+Z';
    const redoKeys = isMac ? '⇧⌘Z' : 'Ctrl+Y';
    document.getElementById('undo-btn')?.setAttribute('title', `Undo (${undoKeys})`);
    document.getElementById('redo-btn')?.setAttribute('title', `Redo (${redoKeys})`);
}

function getHistory(projectId) {
    if (!projectHistory.has(projectId)) {
        projectHistory.set(projectId, { undo: [], redo: [], last: null });
    }
    return projectHistory.get(projectId);
}

// What an undo step covers: the name, envelopes and settings.
// The grid column count is a view choice, so it isn't tracked. Saving,
// renaming or deleting a print group isn't a step either, but applying
// one is, since that changes which envelopes print.
function snapshotProject(project) {
    const { csvData, settings, printGroups, ...rest } = project;
    const { gridColumns, ...trackedSettings } = settings;
    return JSON.stringify({ ...rest, settings: trackedSettings });
}

function restoreProjectSnapshot(snapshot) {
    const project = state.currentProject;
    const saved = JSON.parse(snapshot);
    
    project.name = saved.name;
    project.envelopes = saved.envelopes;
    project.settings = { ...saved.settings, gridColumns: project.settings.gridColumns };
}

// Called on every save: if the project changed, the previous version
// becomes an undo step.
function recordHistory() {
    const project = state.currentProject;
    if (!project) return;
    
    const history = getHistory(project.id);
    const current = snapshotProject(project);
    
    if (history.last !== null && current !== history.last) {
        history.undo.push(history.last);
        if (history.undo.length > HISTORY_LIMIT) history.undo.shift();
        history.redo = [];
    }
    
    history.last = current;
    updateHistoryButtons();
}

function undo() {
    stepHistory('undo', 'redo');
}

function redo() {
    stepHistory('redo', 'undo');
}

function stepHistory(from, to) {
    const project = state.currentProject;
    if (!project) return;
    
    const history = getHistory(project.id);
    const snapshot = history[from].pop();
    if (!snapshot) return;
    
    history[to].push(history.last);
    history.last = snapshot;
    restoreProjectSnapshot(snapshot);
    refreshAfterHistoryChange();
}

function refreshAfterHistoryChange() {
    const settings = state.currentProject.settings;
    ensureDefaultSettings(settings);
    renderEnvelopeSizeOptions();
    updateFormInputs(settings);
    updateActiveButtons(settings);
    updateSaveCustomSizeButton();
    updateUIState();
    renderProjectsList();
    renderEnvelopes();
    saveToLocalStorage(); // matches history.last, so no new step is recorded
}

function updateHistoryButtons() {
    const history = state.currentProject ? getHistory(state.currentProject.id) : null;
    const undoBtn = document.getElementById('undo-btn');
    const redoBtn = document.getElementById('redo-btn');
    
    if (undoBtn) undoBtn.disabled = !history || history.undo.length === 0;
    if (redoBtn) redoBtn.disabled = !history || history.redo.length === 0;
}

function handleHistoryShortcut(event) {
    if (!(event.metaKey || event.ctrlKey) || event.altKey) return;
    
    const key = event.key.toLowerCase();
    const isUndo = key === 'z' && !event.shiftKey;
    const isRedo = (key === 'z' && event.shiftKey) || (key === 'y' && event.ctrlKey && !event.metaKey);
    if (!isUndo && !isRedo) return;
    
    // Let text fields keep their own undo while you're typing in them
    if (isEditingText(event.target)) return;
    if (document.querySelector('.modal-overlay:not(.hidden)')) return;
    
    event.preventDefault();
    if (isUndo) {
        undo();
    } else {
        redo();
    }
}

function isEditingText(element) {
    if (!element) return false;
    if (element.isContentEditable || element.tagName === 'TEXTAREA' || element.tagName === 'SELECT') return true;
    if (element.tagName === 'INPUT') {
        return !['checkbox', 'radio', 'button', 'submit', 'file', 'color', 'range'].includes(element.type);
    }
    return false;
}

// ============================================================================
// ENABLE / DISABLE ENVELOPES
// ============================================================================

function getPrintableEnvelopes() {
    if (!state.currentProject) return [];
    return state.currentProject.envelopes.filter(envelope => !envelope.disabled);
}

function setEnvelopeEnabled(envelopeId, enabled) {
    const envelope = state.currentProject?.envelopes.find(e => e.id === envelopeId);
    if (!envelope) return;
    
    envelope.disabled = !enabled;
    
    const card = document.querySelector(`.envelope-card[data-envelope-id="${envelopeId}"]`);
    card?.classList.toggle('is-disabled', !enabled);
    
    updateEnvelopeCounts();
    applySearchFilter(); // with a status filter on, the card may now be hidden
    saveToLocalStorage();
}

function updateEnvelopeCounts() {
    if (!state.currentProject) return;
    
    const total = state.currentProject.envelopes.length;
    const printable = getPrintableEnvelopes().length;
    
    document.getElementById('csv-info').classList.toggle('hidden', total === 0);
    document.getElementById('record-count').textContent = total;
    document.getElementById('print-count').textContent = printable;
    document.getElementById('pdf-btn').disabled = printable === 0;
    updateStatusFilterCounts(total, printable);
    renderPrintGroups();
}

// ============================================================================
// PRINT GROUPS
// A group is a saved on/off selection, e.g. "everyone but the neighbors".
// Each entry is matched by envelope id, or by address text if the id is gone
// (re-uploading a CSV gives every envelope a new id). Envelopes a group
// doesn't know about are left as they are when it's applied.
// ============================================================================

function getPrintGroups() {
    if (!state.currentProject) return [];
    if (!Array.isArray(state.currentProject.printGroups)) {
        state.currentProject.printGroups = [];
    }
    return state.currentProject.printGroups;
}

function snapshotSelection() {
    return state.currentProject.envelopes.map(envelope => ({
        id: envelope.id,
        address: envelope.address,
        print: !envelope.disabled
    }));
}

function findGroupEntry(group, envelope) {
    return group.entries.find(entry => entry.id === envelope.id)
        || group.entries.find(entry => entry.address === envelope.address);
}

// Whether each envelope would print if this group were applied now
function wouldPrintWithGroup(group, envelope) {
    const entry = findGroupEntry(group, envelope);
    return entry ? entry.print : !envelope.disabled;
}

function groupMatchesCurrent(group) {
    const envelopes = state.currentProject.envelopes;
    let known = 0;
    for (const envelope of envelopes) {
        const entry = findGroupEntry(group, envelope);
        if (!entry) continue;
        known++;
        if (entry.print === Boolean(envelope.disabled)) return false;
    }
    return known > 0;
}

function renderPrintGroups() {
    const list = document.getElementById('print-groups-list');
    if (!list || !state.currentProject) return;
    
    const groups = getPrintGroups();
    const envelopes = state.currentProject.envelopes;
    const hasEnvelopes = envelopes.length > 0;
    
    list.innerHTML = groups.map(group => {
        const isActive = hasEnvelopes && groupMatchesCurrent(group);
        const printCount = envelopes.filter(e => wouldPrintWithGroup(group, e)).length;
        const name = escapeHtml(group.name);
        return `
            <li class="project-item group-item ${isActive ? 'active' : ''}"
                onclick="applyPrintGroup(${group.id})"
                ondblclick="renamePrintGroup(${group.id})"
                title="Click to use this group · double-click to rename">
                <span style="flex: 1; min-width: 0;">
                    <span class="group-name">${name}</span>
                    <small title="${printCount} of ${envelopes.length} will print">${printCount}</small>
                </span>
                <button class="btn btn-danger group-update" title="Replace with current selection"
                        aria-label="Replace ${name} with current selection"
                        onclick="updatePrintGroup(${group.id}, event)">
                    <i class="fa fa-arrows-rotate" aria-hidden="true"></i>
                </button>
                <button class="btn btn-danger" title="Delete group" aria-label="Delete ${name}"
                        onclick="deletePrintGroup(${group.id}, event)">×</button>
            </li>
        `;
    }).join('');
    
    document.getElementById('print-groups-empty')?.classList.toggle('hidden', groups.length > 0);
    ['save-group-btn', 'print-all-btn', 'print-none-btn'].forEach(id => {
        const button = document.getElementById(id);
        if (button) button.disabled = !hasEnvelopes;
    });
}

function showSaveGroupModal() {
    if (!state.currentProject?.envelopes.length) return;
    
    const total = state.currentProject.envelopes.length;
    const printable = getPrintableEnvelopes().length;
    const input = document.getElementById('group-name');
    input.value = `Group ${getPrintGroups().length + 1}`;
    document.getElementById('group-preview').textContent =
        `${printable} of ${total} envelopes will print with this group.`;
    toggleModal('save-group-modal', true);
    setTimeout(() => input.select(), 50);
}

function closeSaveGroupModal() {
    toggleModal('save-group-modal', false);
}

function savePrintGroup() {
    const name = document.getElementById('group-name').value.trim();
    if (!name) {
        alert('Please enter a name for this group');
        return;
    }
    
    getPrintGroups().push({
        id: Date.now(),
        name,
        entries: snapshotSelection()
    });
    
    renderPrintGroups();
    saveToLocalStorage();
    closeSaveGroupModal();
}

function findPrintGroup(groupId) {
    return getPrintGroups().find(group => group.id === groupId);
}

function applyPrintGroup(groupId) {
    const group = findPrintGroup(groupId);
    if (!group) return;
    
    state.currentProject.envelopes.forEach(envelope => {
        const entry = findGroupEntry(group, envelope);
        if (entry) envelope.disabled = !entry.print;
    });
    
    refreshPrintSelection();
}

function updatePrintGroup(groupId, event) {
    event.stopPropagation();
    const group = findPrintGroup(groupId);
    if (!group) return;
    if (!confirm(`Replace “${group.name}” with the envelopes set to print right now?`)) return;
    
    group.entries = snapshotSelection();
    renderPrintGroups();
    saveToLocalStorage();
}

function renamePrintGroup(groupId) {
    const group = findPrintGroup(groupId);
    if (!group) return;
    
    const name = prompt('Rename group', group.name)?.trim();
    if (!name || name === group.name) return;
    
    group.name = name;
    renderPrintGroups();
    saveToLocalStorage();
}

function deletePrintGroup(groupId, event) {
    event.stopPropagation();
    const group = findPrintGroup(groupId);
    if (!group || !confirm(`Delete the group “${group.name}”? Your envelopes won't change.`)) return;
    
    state.currentProject.printGroups = getPrintGroups().filter(g => g.id !== groupId);
    renderPrintGroups();
    saveToLocalStorage();
}

function setAllEnvelopesEnabled(enabled) {
    if (!state.currentProject) return;
    state.currentProject.envelopes.forEach(envelope => {
        envelope.disabled = !enabled;
    });
    refreshPrintSelection();
}

function refreshPrintSelection() {
    document.querySelectorAll('.envelope-card').forEach(card => {
        const envelope = state.currentProject.envelopes
            .find(e => e.id === Number(card.dataset.envelopeId));
        if (!envelope) return;
        card.classList.toggle('is-disabled', Boolean(envelope.disabled));
        const checkbox = card.querySelector('.envelope-toggle input');
        if (checkbox) checkbox.checked = !envelope.disabled;
    });
    
    updateEnvelopeCounts();
    applySearchFilter();
    saveToLocalStorage();
}

// ============================================================================
// SEARCH
// ============================================================================

const MAX_SEARCH_SUGGESTIONS = 8;

const searchState = {
    suggestions: [],
    activeIndex: -1
};

function initSearch() {
    const input = document.getElementById('search-input');
    if (!input) return;
    
    input.addEventListener('input', handleSearchInput);
    input.addEventListener('keydown', handleSearchKeydown);
    input.addEventListener('focus', renderSearchSuggestions);
    input.addEventListener('blur', hideSearchSuggestions);
}

// Lowercase and strip accents so "jose" matches "José"
function normalizeSearchText(text) {
    return (text || '')
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '')
        .toLowerCase();
}

function getSearchTerms(query) {
    return normalizeSearchText(query).split(/\s+/).filter(Boolean);
}

// Every word typed must appear somewhere in the address, in any order
function envelopeMatchesSearch(envelope, terms) {
    if (terms.length === 0) return true;
    const haystack = normalizeSearchText(envelope.address);
    return terms.every(term => haystack.includes(term));
}

function handleSearchInput() {
    searchState.activeIndex = -1;
    applySearchFilter();
    renderSearchSuggestions();
}

// Shows/hides cards in the preview. Search never affects what prints.
function applySearchFilter() {
    const input = document.getElementById('search-input');
    if (!input || !state.currentProject) return;
    
    const terms = getSearchTerms(input.value);
    const envelopes = state.currentProject.envelopes;
    const cards = new Map(
        [...document.querySelectorAll('.envelope-card')]
            .map(card => [Number(card.dataset.envelopeId), card])
    );
    
    let shown = 0;
    envelopes.forEach(envelope => {
        const matches = envelopeMatchesSearch(envelope, terms) && envelopeMatchesStatus(envelope);
        if (matches) shown++;
        cards.get(envelope.id)?.classList.toggle('search-hidden', !matches);
    });
    
    const isFiltering = terms.length > 0 || statusFilter !== 'all';
    document.getElementById('search-count').textContent =
        isFiltering ? `${shown} of ${envelopes.length}` : '';
    
    const emptyMessage = document.getElementById('search-empty');
    const noResults = isFiltering && shown === 0 && envelopes.length > 0;
    emptyMessage.classList.toggle('hidden', !noResults);
    if (noResults) {
        emptyMessage.textContent = getNoResultsMessage(input.value.trim(), terms.length > 0);
    }
}

function getNoResultsMessage(query, hasSearch) {
    if (hasSearch && statusFilter === 'all') {
        return `No envelopes match “${query}”.`;
    }
    if (hasSearch) {
        const group = statusFilter === 'skipped' ? 'envelopes that won’t print' : 'envelopes set to print';
        return `No ${group} match “${query}”.`;
    }
    if (statusFilter === 'skipped') {
        return 'Every envelope is set to print.';
    }
    return 'No envelopes are set to print. Turn one on to include it in the PDF.';
}

// ---------------------------------------------------------------------------
// Print status filter (All / Printing / Not printing). A view choice only:
// it never changes what prints and isn't saved.
// ---------------------------------------------------------------------------

const STATUS_FILTER_LABELS = {
    all: 'All',
    printing: 'Printing',
    skipped: 'Not printing'
};

let statusFilter = 'all';

function envelopeMatchesStatus(envelope) {
    if (statusFilter === 'printing') return !envelope.disabled;
    if (statusFilter === 'skipped') return Boolean(envelope.disabled);
    return true;
}

function setStatusFilter(value) {
    statusFilter = STATUS_FILTER_LABELS[value] ? value : 'all';
    
    const select = document.getElementById('status-filter');
    if (select) {
        select.value = statusFilter;
        select.classList.toggle('is-filtered', statusFilter !== 'all');
    }
    
    applySearchFilter();
}

function resetStatusFilter() {
    statusFilter = 'all';
    const select = document.getElementById('status-filter');
    if (select) {
        select.value = 'all';
        select.classList.remove('is-filtered');
    }
}

function updateStatusFilterCounts(total, printable) {
    const counts = { all: total, printing: printable, skipped: total - printable };
    document.querySelectorAll('#status-filter option').forEach(option => {
        option.textContent = `${STATUS_FILTER_LABELS[option.value]} (${counts[option.value]})`;
    });
}

function renderSearchSuggestions() {
    const input = document.getElementById('search-input');
    const list = document.getElementById('search-suggestions');
    if (!input || !list || !state.currentProject) return;
    
    const terms = getSearchTerms(input.value);
    if (terms.length === 0 || document.activeElement !== input) {
        hideSearchSuggestions();
        return;
    }
    
    const matches = state.currentProject.envelopes.filter(e =>
        envelopeMatchesSearch(e, terms) && envelopeMatchesStatus(e)
    );
    searchState.suggestions = matches.slice(0, MAX_SEARCH_SUGGESTIONS);
    if (searchState.activeIndex >= searchState.suggestions.length) {
        searchState.activeIndex = -1;
    }
    
    if (matches.length === 0) {
        list.innerHTML = '<li class="search-suggestion-note">No matching envelopes</li>';
        showSearchSuggestions();
        return;
    }
    
    const items = searchState.suggestions.map((envelope, index) =>
        createSuggestionHTML(envelope, index, terms)
    );
    
    const remaining = matches.length - searchState.suggestions.length;
    if (remaining > 0) {
        items.push(`<li class="search-suggestion-note more">+${remaining} more shown in the preview</li>`);
    }
    
    list.innerHTML = items.join('');
    showSearchSuggestions();
    updateActiveSuggestion();
}

function createSuggestionHTML(envelope, index, terms) {
    const lines = envelope.address.split('\n').map(line => line.trim()).filter(Boolean);
    const name = lines[0] || '(no name)';
    const detail = lines.slice(1).join(', ');
    
    return `
        <li id="search-option-${index}"
            class="search-suggestion${envelope.disabled ? ' is-disabled' : ''}"
            role="option"
            aria-selected="false"
            onmousedown="event.preventDefault(); selectSearchSuggestion(${index})"
            onmousemove="setActiveSuggestion(${index})">
            <span class="suggestion-name">${highlightSearchMatches(name, terms)}</span>
            ${detail ? `<span class="suggestion-detail">${highlightSearchMatches(detail, terms)}</span>` : ''}
            ${envelope.disabled ? '<span class="suggestion-badge">Won\'t print</span>' : ''}
        </li>
    `;
}

// Wraps matched text in <mark>, escaping everything else
function highlightSearchMatches(text, terms) {
    const normalized = normalizeSearchText(text);
    
    // Accent stripping can change string length for some characters;
    // in that rare case just skip highlighting.
    if (terms.length === 0 || normalized.length !== text.length) {
        return escapeHtml(text);
    }
    
    const marked = new Array(text.length).fill(false);
    terms.forEach(term => {
        let index = normalized.indexOf(term);
        while (index !== -1) {
            marked.fill(true, index, index + term.length);
            index = normalized.indexOf(term, index + term.length);
        }
    });
    
    let html = '';
    let start = 0;
    while (start < text.length) {
        const isMarked = marked[start];
        let end = start;
        while (end < text.length && marked[end] === isMarked) end++;
        
        const chunk = escapeHtml(text.slice(start, end));
        html += isMarked ? `<mark>${chunk}</mark>` : chunk;
        start = end;
    }
    return html;
}

function handleSearchKeydown(event) {
    const input = event.target;
    const list = document.getElementById('search-suggestions');
    const isOpen = !list.classList.contains('hidden');
    const count = searchState.suggestions.length;
    
    switch (event.key) {
        case 'ArrowDown':
        case 'ArrowUp': {
            if (!isOpen) {
                renderSearchSuggestions();
                return;
            }
            if (count === 0) return;
            event.preventDefault();
            const step = event.key === 'ArrowDown' ? 1 : -1;
            const next = searchState.activeIndex + step;
            setActiveSuggestion(next < 0 ? count - 1 : next % count);
            break;
        }
        case 'Enter':
            if (!isOpen) return;
            event.preventDefault();
            if (searchState.activeIndex >= 0) {
                selectSearchSuggestion(searchState.activeIndex);
            } else if (count === 1) {
                selectSearchSuggestion(0);
            } else {
                hideSearchSuggestions();
            }
            break;
        case 'Escape':
            if (isOpen) {
                hideSearchSuggestions();
            } else if (input.value) {
                resetSearch();
                applySearchFilter();
            }
            break;
    }
}

function setActiveSuggestion(index) {
    if (searchState.activeIndex === index) return;
    searchState.activeIndex = index;
    updateActiveSuggestion();
}

function updateActiveSuggestion() {
    const input = document.getElementById('search-input');
    
    document.querySelectorAll('.search-suggestion').forEach((item, index) => {
        const isActive = index === searchState.activeIndex;
        item.classList.toggle('active', isActive);
        item.setAttribute('aria-selected', isActive);
        if (isActive) item.scrollIntoView({ block: 'nearest' });
    });
    
    if (searchState.activeIndex >= 0) {
        input.setAttribute('aria-activedescendant', `search-option-${searchState.activeIndex}`);
    } else {
        input.removeAttribute('aria-activedescendant');
    }
}

function selectSearchSuggestion(index) {
    const envelope = searchState.suggestions[index];
    if (!envelope) return;
    
    const input = document.getElementById('search-input');
    const name = envelope.address.split('\n').map(line => line.trim()).find(Boolean) || '';
    input.value = name;
    searchState.activeIndex = -1;
    
    applySearchFilter();
    hideSearchSuggestions();
    focusEnvelopeCard(envelope.id);
}

function focusEnvelopeCard(envelopeId) {
    const card = document.querySelector(`.envelope-card[data-envelope-id="${envelopeId}"]`);
    if (!card) return;
    
    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    card.classList.remove('search-flash');
    void card.offsetWidth; // restart the animation
    card.classList.add('search-flash');
    setTimeout(() => card.classList.remove('search-flash'), 1600);
}

function showSearchSuggestions() {
    document.getElementById('search-suggestions')?.classList.remove('hidden');
    document.getElementById('search-input')?.setAttribute('aria-expanded', 'true');
}

function hideSearchSuggestions() {
    const input = document.getElementById('search-input');
    document.getElementById('search-suggestions')?.classList.add('hidden');
    input?.setAttribute('aria-expanded', 'false');
    input?.removeAttribute('aria-activedescendant');
    searchState.activeIndex = -1;
}

function resetSearch() {
    const input = document.getElementById('search-input');
    if (input) input.value = '';
    searchState.suggestions = [];
    hideSearchSuggestions();
}

// ============================================================================
// PDF GENERATION
// ============================================================================

async function generatePDF() {
    const envelopesToPrint = getPrintableEnvelopes();
    if (envelopesToPrint.length === 0) return;
    
    const { jsPDF } = window.jspdf;
    const settings = state.currentProject.settings;
    const dimensions = {
        width: settings.envelopeWidth,
        height: settings.envelopeHeight
    };
    
    const orientation = dimensions.width > dimensions.height ? 'landscape' : 'portrait';
    const pdf = new jsPDF({
        orientation,
        unit: 'in',
        format: [dimensions.width, dimensions.height]
    });
    
    envelopesToPrint.forEach((envelope, index) => {
        if (index > 0) {
            pdf.addPage([dimensions.width, dimensions.height], orientation);
        }
        addReturnAddressToPDF(pdf, settings, dimensions);
        addRecipientAddressToPDF(pdf, envelope, settings, dimensions);
    });
    
    pdf.save(`${state.currentProject.name}_envelopes.pdf`);
}

function addReturnAddressToPDF(pdf, settings, dimensions) {
    if (!settings.returnAddress?.trim()) return;
    
    setPDFTextStyle(pdf, settings, settings.returnFontSize);
    
    // The return address is anchored at its top-left corner, like the preview
    const padding = ADDRESS_PADDING_PX / DPI;
    const lines = settings.returnAddress.split('\n');
    
    drawPDFTextBlock(pdf, lines, {
        left: (settings.returnPosition.x / 100) * dimensions.width + padding,
        top: (settings.returnPosition.y / 100) * dimensions.height + padding,
        align: 'left',
        lineHeight: pxToInches(settings.returnFontSize) * LINE_HEIGHT
    });
}

function addRecipientAddressToPDF(pdf, envelope, settings, dimensions) {
    setPDFTextStyle(pdf, settings, settings.fontSize);
    
    // The position is the center of the address block, like the preview
    const lines = envelope.address.split('\n');
    const lineHeight = pxToInches(settings.fontSize) * LINE_HEIGHT;
    const blockWidth = measurePDFBlockWidth(pdf, lines);
    const blockHeight = lines.length * lineHeight;
    const centerX = (envelope.position.x / 100) * dimensions.width;
    const centerY = (envelope.position.y / 100) * dimensions.height;
    
    drawPDFTextBlock(pdf, lines, {
        left: centerX - blockWidth / 2,
        top: centerY - blockHeight / 2,
        width: blockWidth,
        align: settings.alignment,
        lineHeight
    });
}

// Font sizes in the app are CSS pixels (96 per inch); the PDF works in inches/points
function pxToInches(px) {
    return px / DPI;
}

// jsPDF only has Helvetica, Times and Courier built in, so use the closest match
const PDF_FONT_FALLBACKS = {
    'Playfair Display': ['times', 'normal'],
    'Merriweather': ['times', 'normal'],
    'Crimson Text': ['times', 'normal'],
    'Dancing Script': ['times', 'italic'],
    'Pacifico': ['times', 'italic'],
    'Courier Prime': ['courier', 'normal'],
    'Source Code Pro': ['courier', 'normal']
};

function setPDFTextStyle(pdf, settings, fontSizePx) {
    const [family, style] = PDF_FONT_FALLBACKS[settings.fontFamily] || ['helvetica', 'normal'];
    pdf.setFont(family, style);
    pdf.setFontSize(fontSizePx * 72 / DPI);
    pdf.setTextColor(safeColor(settings.textColor));
}

function measurePDFBlockWidth(pdf, lines) {
    return Math.max(0, ...lines.map(line => pdf.getTextWidth(line)));
}

// Lays out lines the way CSS does: each line sits in a box LINE_HEIGHT tall,
// with its text vertically centered in that box.
function drawPDFTextBlock(pdf, lines, { left, top, width = 0, align = 'left', lineHeight }) {
    const x = align === 'center' ? left + width / 2
            : align === 'right' ? left + width
            : left;
    
    lines.forEach((line, index) => {
        const y = top + (index + 0.5) * lineHeight;
        pdf.text(line, x, y, { align, baseline: 'middle' });
    });
}

// ============================================================================
// LOCAL STORAGE
// ============================================================================

function saveToLocalStorage() {
    recordHistory();
    
    try {
        localStorage.setItem('envelopePrinterData', JSON.stringify(state));
    } catch (error) {
        console.error('Error saving to localStorage:', error);
    }
}

function loadFromLocalStorage() {
    try {
        const data = localStorage.getItem('envelopePrinterData');
        if (!data) return;
        
        const parsed = JSON.parse(data);
        state.projects = parsed.projects || [];
        state.customEnvelopeSizes = parsed.customEnvelopeSizes || [];
        state.currentProjectId = parsed.currentProjectId;
        state.currentProject = state.projects.find(p => p.id === state.currentProjectId);
    } catch (error) {
        console.error('Error loading from localStorage:', error);
    }
}

// ============================================================================
// BACKUP & RESTORE
// ============================================================================

function downloadBackup() {
    const dataStr = JSON.stringify(state, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    
    const link = document.createElement('a');
    link.href = url;
    link.download = `envelope-printer-backup-${Date.now()}.json`;
    link.click();
    
    URL.revokeObjectURL(url);
}

function uploadBackup(event) {
    const file = event.target.files[0];
    if (!file) return;
    
    const reader = new FileReader();
    reader.onload = (e) => {
        try {
            const data = JSON.parse(e.target.result);
            
            if (!confirm('This will replace all current projects. Continue?')) {
                return;
            }
            
            restoreBackupData(data);
            alert('Backup restored successfully!');
        } catch (error) {
            alert(`Error reading backup file: ${error.message}`);
        }
    };
    
    reader.readAsText(file);
    event.target.value = '';
}

function restoreBackupData(data) {
    projectHistory.clear();
    Object.assign(state, data);
    state.currentProject = state.projects.find(p => p.id === state.currentProjectId);
    
    if (!state.currentProject && state.projects.length > 0) {
        state.currentProjectId = state.projects[0].id;
        state.currentProject = state.projects[0];
    }
    
    renderProjectsList();
    loadProjectSettings();
    renderEnvelopes();
    saveToLocalStorage();
}

// ============================================================================
// INITIALIZATION
// ============================================================================

document.addEventListener('DOMContentLoaded', () => {
    initializeModals();
    initSearch();
    initHistory();
    init();
});

function initializeModals() {
    const modalIds = ['position-modal', 'add-envelope-modal', 'save-custom-size-modal', 'edit-address-modal', 'save-group-modal'];
    modalIds.forEach(id => {
        const modal = document.getElementById(id);
        modal?.classList.add('hidden');
    });
}