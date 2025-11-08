// ============================================
// UI.JS - All panel logic and interactions
// ============================================


// Access global state from main.js
const supabase = window.supabase;
let currentPanel = null;

// ============================================
// UTILITY FUNCTIONS
// ============================================

window.closePanel = function(panelId) {
  document.getElementById(panelId).classList.remove('open');
  currentPanel = null;
};

function openPanel(panelId) {
  // Close color palette when opening side panels
  document.getElementById('color-palette-panel').classList.remove('show');
  
  // Close other panels
  document.querySelectorAll('.side-panel').forEach(p => p.classList.remove('open'));
  
  // Open requested panel
  document.getElementById(panelId).classList.add('open');
  currentPanel = panelId;
}

function showToast(message, type = 'success') {
  const toast = document.createElement('div');
  toast.className = `toast toast-${type}`;
  toast.textContent = message;
  document.body.appendChild(toast);
  
  setTimeout(() => toast.classList.add('show'), 100);
  setTimeout(() => {
    toast.classList.remove('show');
    setTimeout(() => toast.remove(), 300);
  }, 3000);
}

function formatDate(dateString) {
  const date = new Date(dateString);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function formatBytes(bytes) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i];
}

// ============================================
// AUTH LOGIC
// ============================================

const authModal = document.getElementById('auth-modal');
const roleSelect = document.getElementById('auth-role');
const showroomFields = document.getElementById('showroom-fields');
const authMessage = document.getElementById('auth-message');

roleSelect.addEventListener('change', () => {
  showroomFields.style.display = roleSelect.value === 'showroom' ? 'block' : 'none';
});

document.getElementById('close-auth').onclick = () => {
  authModal.classList.remove('show');
  setupUIForGuest();
};

document.getElementById('login-btn').onclick = async () => {
  const email = document.getElementById('auth-email').value.trim();
  const password = document.getElementById('auth-password').value;
  
  if (!email || !password) {
    authMessage.className = 'auth-message auth-error';
    authMessage.textContent = 'Please enter email and password';
    return;
  }

  try {
    authMessage.className = 'auth-message';
    authMessage.textContent = 'Logging in...';
    
    await window.login(email, password);
    
    authModal.classList.remove('show');
    setupUIForUser();
    showToast('✅ Logged in successfully!');
    location.reload();
  } catch (err) {
    authMessage.className = 'auth-message auth-error';
    authMessage.textContent = err.message;
  }
};

document.getElementById('signup-btn').onclick = async () => {
  const email = document.getElementById('auth-email').value.trim();
  const password = document.getElementById('auth-password').value;
  const role = roleSelect.value;
  const showroomName = document.getElementById('auth-showroom-name').value.trim();
  const brand = document.getElementById('auth-brand').value.trim();
  
  if (!email || !password) {
    authMessage.className = 'auth-message auth-error';
    authMessage.textContent = 'Please enter email and password';
    return;
  }

  if (role === 'showroom' && (!showroomName || !brand)) {
    authMessage.className = 'auth-message auth-error';
    authMessage.textContent = 'Please enter showroom name and brand';
    return;
  }

  try {
    authMessage.className = 'auth-message';
    authMessage.textContent = 'Creating account...';
    
    await window.signup(email, password, role, showroomName, brand);
    
    authMessage.className = 'auth-message auth-success';
    authMessage.textContent = '✅ Account created! Check your email to confirm, then login.';
    
    document.getElementById('auth-password').value = '';
  } catch (err) {
    authMessage.className = 'auth-message auth-error';
    authMessage.textContent = err.message;
  }
};

document.getElementById('logout-btn').onclick = async () => {
  await window.logout();
};

// ============================================
// NAVIGATION
// ============================================

document.getElementById('nav-gallery').onclick = () => {
  openPanel('gallery-panel');
  loadGallery();
};

document.getElementById('nav-dashboard').onclick = () => {
  openPanel('dashboard-panel');
  loadDashboard();
};

document.getElementById('nav-showroom').onclick = () => {
  openPanel('showroom-panel');
  loadShowroom();
};

document.getElementById('nav-admin').onclick = () => {
  openPanel('admin-panel');
  loadAdminCars();
};

// ============================================
// ADMIN PANEL
// ============================================

const uploadZone = document.getElementById('upload-zone');
const fileInput = document.getElementById('file-input');
const fileInfo = document.getElementById('file-info');
const uploadBtn = document.getElementById('upload-btn');
const carForm = document.getElementById('car-form');

let selectedFile = null;

uploadZone.onclick = () => fileInput.click();

fileInput.onchange = (e) => {
  selectedFile = e.target.files[0];
  if (selectedFile) {
    document.getElementById('file-name').textContent = selectedFile.name;
    document.getElementById('file-size').textContent = formatBytes(selectedFile.size);
    fileInfo.classList.add('show');
    uploadBtn.disabled = false;
  }
};

// Drag & drop
uploadZone.ondragover = (e) => {
  e.preventDefault();
  uploadZone.classList.add('drag-over');
};

uploadZone.ondragleave = () => {
  uploadZone.classList.remove('drag-over');
};

uploadZone.ondrop = (e) => {
  e.preventDefault();
  uploadZone.classList.remove('drag-over');
  
  const file = e.dataTransfer.files[0];
  if (file && (file.name.endsWith('.glb') || file.name.endsWith('.gltf'))) {
    selectedFile = file;
    fileInput.files = e.dataTransfer.files;
    document.getElementById('file-name').textContent = file.name;
    document.getElementById('file-size').textContent = formatBytes(file.size);
    fileInfo.classList.add('show');
    uploadBtn.disabled = false;
  } else {
    showToast('Please drop a .glb or .gltf file', 'error');
  }
};

carForm.onsubmit = async (e) => {
  e.preventDefault();
  
  if (!selectedFile) {
    showToast('Please select a file', 'error');
    return;
  }

  const metadata = {
    name: document.getElementById('car-name').value,
    brand: document.getElementById('car-brand').value,
    year: parseInt(document.getElementById('car-year').value) || null,
    category: document.getElementById('car-category').value,
    price: parseFloat(document.getElementById('car-price').value) || null
  };

  try {
    uploadBtn.textContent = 'Uploading...';
    uploadBtn.disabled = true;
    
    const car = await window.uploadCar(selectedFile, metadata);
    
    showToast(`✅ ${metadata.name} uploaded successfully!`);
    
    // Reset form
    carForm.reset();
    fileInfo.classList.remove('show');
    selectedFile = null;
    uploadBtn.textContent = 'Upload Car';
    
    // Reload admin list
    loadAdminCars();
  } catch (err) {
    showToast('❌ ' + err.message, 'error');
    uploadBtn.textContent = 'Upload Car';
    uploadBtn.disabled = false;
  }
};

async function loadAdminCars() {
  const listEl = document.getElementById('admin-car-list');
  
  try {
    const cars = await window.getCars();
    
    if (cars.length === 0) {
      listEl.innerHTML = '<div class="empty-state"><div class="empty-icon">📭</div><div class="empty-text">No cars uploaded yet</div></div>';
      return;
    }

    listEl.innerHTML = cars.map(car => `
      <div class="custom-card">
        <div class="custom-header">
          <div class="custom-name">${car.name}</div>
          <div class="custom-date">${formatDate(car.created_at)}</div>
        </div>
        <div style="font-size: 0.85rem; color: #888; margin-bottom: 0.5rem;">
          ${car.brand || 'Unknown'} • ${car.category}
        </div>
        <div class="custom-actions">
          <button class="custom-btn" onclick="viewCarFromAdmin('${car.id}')">👁️ View</button>
          <button class="custom-btn" onclick="deleteCarFromAdmin('${car.id}')" style="color: #ff4444;">🗑️ Delete</button>
        </div>
      </div>
    `).join('');
  } catch (err) {
    listEl.innerHTML = `<div class="empty-state"><div class="empty-text" style="color: #ff4444;">${err.message}</div></div>`;
  }
}

window.viewCarFromAdmin = async function(carId) {
  window.closePanel('admin-panel');
  await window.loadCarModel(carId);
  showToast('✅ Car loaded!');
};

window.deleteCarFromAdmin = async function(carId) {
  if (!confirm('Delete this car? This cannot be undone.')) return;
  
  try {
    await window.deleteCar(carId);
    showToast('✅ Car deleted');
    loadAdminCars();
  } catch (err) {
    showToast('❌ ' + err.message, 'error');
  }
};

// ============================================
// GALLERY
// ============================================

let allCars = [];
let allBrands = [];

async function loadGallery() {
  try {
    allCars = await window.getCars();
    
    // Extract unique brands
    allBrands = [...new Set(allCars.map(c => c.brand).filter(Boolean))];
    
    // Populate brand filter
    const brandFilter = document.getElementById('brand-filter');
    brandFilter.innerHTML = '<option value="">All Brands</option>' +
      allBrands.map(b => `<option value="${b}">${b}</option>`).join('');
    
    renderGallery();
  } catch (err) {
    document.getElementById('car-grid').innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">❌</div>
        <div class="empty-text">${err.message}</div>
      </div>
    `;
  }
}

function renderGallery() {
  const search = document.getElementById('search-input').value.toLowerCase();
  const category = document.getElementById('category-filter').value;
  const brand = document.getElementById('brand-filter').value;
  
  let filtered = allCars;
  
  if (search) {
    filtered = filtered.filter(c => 
      c.name.toLowerCase().includes(search) ||
      (c.brand && c.brand.toLowerCase().includes(search))
    );
  }
  
  if (category) {
    filtered = filtered.filter(c => c.category === category);
  }
  
  if (brand) {
    filtered = filtered.filter(c => c.brand === brand);
  }
  
  const gridEl = document.getElementById('car-grid');
  
  if (filtered.length === 0) {
    gridEl.innerHTML = '<div class="empty-state"><div class="empty-icon">🔍</div><div class="empty-text">No cars found</div></div>';
    return;
  }

  gridEl.innerHTML = filtered.map(car => `
    <div class="car-card">
      <div class="car-thumbnail">🚗</div>
      <div class="car-info">
        <div class="car-name">${car.name}</div>
        <div class="car-meta">
          <span>${car.brand || 'Unknown'} • ${car.year || 'N/A'}</span>
          <span class="car-badge badge-${car.category === 'new' ? 'new' : 'used'}">
            ${car.category}
          </span>
        </div>
      </div>
      <div class="car-actions">
        <button class="car-action-btn" onclick="viewCar('${car.id}')">👁️ View</button>
        ${window.userRole === 'showroom' ? `
          <button class="car-action-btn" onclick="addCarToShowroom('${car.id}')">➕ Add</button>
        ` : ''}
      </div>
    </div>
  `).join('');
}

document.getElementById('search-input').oninput = renderGallery;
document.getElementById('category-filter').onchange = renderGallery;
document.getElementById('brand-filter').onchange = renderGallery;

window.viewCar = async function(carId) {
  window.closePanel(currentPanel);
  await window.loadCarModel(carId);
  showToast('✅ Car loaded!');
};

window.addCarToShowroom = async function(carId) {
  try {
    await window.addToShowroom(carId);
    showToast('✅ Added to your showroom!');
  } catch (err) {
    showToast('❌ ' + err.message, 'error');
  }
};

// ============================================
// USER DASHBOARD
// ============================================

async function loadDashboard() {
  const listEl = document.getElementById('customizations-list');
  
  try {
    const customizations = await window.getMyCustomizations();
    
    if (customizations.length === 0) {
      listEl.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">💾</div>
          <div class="empty-text">No saved customizations yet<br><small>Load a car and save your custom paint!</small></div>
        </div>
      `;
      return;
    }

    listEl.innerHTML = customizations.map(custom => `
      <div class="custom-card">
        <div class="custom-header">
          <div class="custom-name">${custom.name}</div>
          <div class="custom-date">${formatDate(custom.created_at)}</div>
        </div>
        <div style="font-size: 0.85rem; color: #888; margin-bottom: 0.75rem;">
          ${custom.cars?.name || 'Unknown Car'}
        </div>
        <div class="custom-preview">
          ${custom.config.carColor ? `<div class="color-chip" style="background: ${custom.config.carColor};" title="Body: ${custom.config.carColor}"></div>` : ''}
        </div>
        <div class="custom-actions">
          <button class="custom-btn" onclick="loadCustomization('${custom.id}', '${custom.car}')">🎨 Apply</button>
          <button class="custom-btn" onclick="deleteCustomization('${custom.id}')" style="color: #ff4444;">🗑️ Delete</button>
        </div>
      </div>
    `).join('');
  } catch (err) {
    listEl.innerHTML = `<div class="empty-state"><div class="empty-text" style="color: #ff4444;">${err.message}</div></div>`;
  }
}

window.loadCustomization = async function(customId, carId) {
  try {
    const { data, error } = await supabase
      .from('customizations')
      .select('*, cars(*)')
      .eq('id', customId)
      .single();
    
    if (error) throw error;
    
    await window.loadCarModel(carId);
    
    Object.assign(window.state, data.config);
    window.applyCarColor();
    window.applyGlassParams();
    window.rebuildGUI();
    
    window.closePanel(currentPanel);
    showToast(`✅ Applied: ${data.name}`);
  } catch (err) {
    showToast('❌ ' + err.message, 'error');
  }
};

window.deleteCustomization = async function(customId) {
  if (!confirm('Delete this customization?')) return;
  
  try {
    const { error } = await supabase
      .from('customizations')
      .delete()
      .eq('id', customId);
    
    if (error) throw error;
    
    showToast('✅ Customization deleted');
    loadDashboard();
  } catch (err) {
    showToast('❌ ' + err.message, 'error');
  }
};

// ============================================
// SHOWROOM
// ============================================

async function loadShowroom() {
  const gridEl = document.getElementById('showroom-grid');
  
  try {
    const cars = await window.getMyShowroom();
    
    if (cars.length === 0) {
      gridEl.innerHTML = `
        <div class="empty-state">
          <div class="empty-icon">🏢</div>
          <div class="empty-text">Your showroom is empty<br><small>Browse the gallery to add cars</small></div>
        </div>
      `;
      return;
    }

    gridEl.innerHTML = cars.map(car => `
      <div class="car-card">
        <div class="car-thumbnail">🚗</div>
        <div class="car-info">
          <div class="car-name">${car.name}</div>
          <div class="car-meta">
            <span>${car.brand || 'Unknown'}</span>
            <span class="car-badge badge-${car.category === 'new' ? 'new' : 'used'}">${car.category}</span>
          </div>
        </div>
        <div class="car-actions">
          <button class="car-action-btn" onclick="viewCar('${car.id}')">👁️ View</button>
          <button class="car-action-btn danger" onclick="removeCarFromShowroom('${car.id}')">➖ Remove</button>
        </div>
      </div>
    `).join('');
  } catch (err) {
    gridEl.innerHTML = `<div class="empty-state"><div class="empty-text" style="color: #ff4444;">${err.message}</div></div>`;
  }
}

window.removeCarFromShowroom = async function(carId) {
  if (!confirm('Remove this car from your showroom?')) return;
  
  try {
    await window.removeFromShowroom(carId);
    showToast('✅ Removed from showroom');
    loadShowroom();
  } catch (err) {
    showToast('❌ ' + err.message, 'error');
  }
};

document.getElementById('add-to-showroom-btn').onclick = () => {
  window.closePanel('showroom-panel');
  openPanel('gallery-panel');
  loadGallery();
};

// ============================================
// REAL-TIME UPDATES
// ============================================

function setupRealtime() {
  if (!window.supabase) {
    console.warn('⚠️ Supabase not available, skipping realtime setup');
    return;
  }

  const carsChannel = window.supabase
    .channel('cars-channel')
    .on('postgres_changes', {
      event: 'INSERT',
      schema: 'public',
      table: 'cars'
    }, (payload) => {
      showToast(`🚗 New car added: ${payload.new.name}`);
      
      if (currentPanel === 'gallery-panel') {
        loadGallery();
      }
    })
    .subscribe();
  
  console.log('✅ Realtime updates enabled');
}

// ============================================
// SETUP UI BASED ON USER ROLE
// ============================================

function setupUIForGuest() {
  document.getElementById('top-nav').style.display = 'flex';
  document.getElementById('nav-gallery').style.display = 'block';
  document.getElementById('logout-btn').textContent = 'Login';
  document.getElementById('logout-btn').onclick = () => {
    authModal.classList.add('show');
  };
}

function setupUIForUser() {
  const topNav = document.getElementById('top-nav');
  const userBadge = document.getElementById('user-badge');
  
  topNav.style.display = 'flex';
  
  if (window.currentUser) {
    userBadge.textContent = window.userRole;
    userBadge.className = `user-badge badge-${window.userRole}`;
    
    if (window.userRole === 'admin') {
      document.getElementById('nav-admin').style.display = 'block';
      document.getElementById('nav-dashboard').style.display = 'block';
    } else if (window.userRole === 'showroom') {
      document.getElementById('nav-showroom').style.display = 'block';
    } else if (window.userRole === 'user') {
      document.getElementById('nav-dashboard').style.display = 'block';
    }
    
    setupRealtime();
  } else {
    setupUIForGuest();
  }
}

// ============================================
// INIT
// ============================================

window.addEventListener('DOMContentLoaded', () => {
  setTimeout(() => {
    if (window.currentUser) {
      setupUIForUser();
    } else {
      authModal.classList.add('show');
    }
    
    document.getElementById('loading-screen').classList.add('hidden');
  }, 1000);
});

console.log('✅ UI.js loaded');