import { supabase } from './supabase.js';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { RectAreaLightUniformsLib } from 'three/addons/lights/RectAreaLightUniformsLib.js';
import { VRButton } from 'three/addons/webxr/VRButton.js';
import { supabase } from './supabase.js';
import GUI from 'lil-gui';

// SUPABASE
window.supabase = supabase;

window.supabase = supabase;
window.currentUser = null;
window.userRole = null;

// COLORS
const LEGAL_COLORS = {
  classic: [
    { name: 'Racing Red', hex: '#ff0000' },
    { name: 'Pearl White', hex: '#f8f8ff' },
    { name: 'Jet Black', hex: '#0a0a0a' },
    { name: 'Silver', hex: '#c0c0c0' },
  ],
  metallic: [
    { name: 'Titanium', hex: '#52595d' },
    { name: 'Bronze', hex: '#cd7f32' },
    { name: 'Champagne', hex: '#f7e7ce' },
    { name: 'Gunmetal', hex: '#2a3439' },
  ],
  premium: [
    { name: 'Racing Green', hex: '#004225' },
    { name: 'Deep Blue', hex: '#000080' },
    { name: 'Burgundy', hex: '#800020' },
    { name: 'Purple', hex: '#2d0050' },
  ],
  modern: [
    { name: 'Nardo Gray', hex: '#818589' },
    { name: 'Miami Blue', hex: '#00a7e1' },
    { name: 'Lime Green', hex: '#32cd32' },
    { name: 'Orange', hex: '#ff4500' },
  ]
};

// AUTH
(async () => {
  const { data: { session } } = await supabase.auth.getSession();
  if (session) {
    window.currentUser = session.user;
    const { data: profile } = await supabase.from('profiles').select('role').eq('id', session.user.id).single();
    window.userRole = profile?.role || 'user';
    console.log('✅ Logged in:', window.currentUser.email, '| Role:', window.userRole);
  }
})();

window.signup = async function(email, password, role = 'user', showroomName = null, brand = null) {
  const { data, error } = await supabase.auth.signUp({ email, password });
  if (error) throw error;
  await new Promise(r => setTimeout(r, 1000));
  const { error: e } = await supabase.from('profiles').update({ role, showroom_name: showroomName, brand }).eq('id', data.user.id);
  if (e) await supabase.from('profiles').insert({ id: data.user.id, role, showroom_name: showroomName, brand });
  return data.user;
};

window.login = async function(email, password) {
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw error;
  window.currentUser = data.user;
  const { data: profile } = await supabase.from('profiles').select('role').eq('id', data.user.id).single();
  window.userRole = profile?.role || 'user';
  return data.user;
};

window.logout = async function() {
  await supabase.auth.signOut();
  location.reload();
};

window.getCars = async function(filters = {}) {
  let q = supabase.from('cars').select('*');
  if (filters.category) q = q.eq('category', filters.category);
  if (filters.search) q = q.ilike('name', `%${filters.search}%`);
  const { data, error } = await q.order('created_at', { ascending: false });
  if (error) throw error;
  return data;
};

window.uploadCar = async function(file, metadata) {
  const path = `models/${Date.now()}_${file.name}`;
  const { error: e1 } = await supabase.storage.from('cars').upload(path, file);
  if (e1) throw e1;
  const { data: { publicUrl } } = supabase.storage.from('cars').getPublicUrl(path);
  const { data, error: e2 } = await supabase.from('cars').insert({ ...metadata, model_url: publicUrl, created_by: window.currentUser.id }).select().single();
  if (e2) throw e2;
  return data;
};

window.deleteCar = async function(id) {
  const { error } = await supabase.from('cars').delete().eq('id', id);
  if (error) throw error;
};

window.saveCustomization = async function(carId, config, name) {
  const { data, error } = await supabase.from('customizations').insert({ user_id: window.currentUser.id, car_id: carId, config, name }).select().single();
  if (error) throw error;
  return data;
};

window.getMyCustomizations = async function() {
  if (!window.currentUser) return [];
  const { data, error } = await supabase.from('customizations').select('*, cars(name)').eq('user_id', window.currentUser.id).order('created_at', { ascending: false });
  if (error) throw error;
  return data;
};

// SCENE
const scene = new THREE.Scene();
scene.background = new THREE.Color(0xbfd1e5);

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.set(0, 1.6, 5);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;

// STATE
let state = {
  background: 'Studio',
  autoRotate: true,
  envIntensity: 1.0,
  dirLight: 1.2,
  garageLight: 7.0,
  currentCarId: null,
  carColor: '#ff0000',
  metalness: 0.7,
  roughness: 0.35,
  clearcoat: 0.9,
  clearcoatRoughness: 0.05,
  presetName: 'My Custom'
};

let gui = null;
let car = null;
let carBodyMaterials = [];

// LIGHTS
scene.add(new THREE.AmbientLight(0xffffff, 0.4));
const dirLight = new THREE.DirectionalLight(0xffffff, state.dirLight);
dirLight.position.set(5, 10, 7);
dirLight.castShadow = true;
scene.add(dirLight);

// ENV
const pmremGen = new THREE.PMREMGenerator(renderer);
let envStudio = null;
new RGBELoader().load('https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/1k/studio_small_03_1k.hdr', hdr => {
  envStudio = pmremGen.fromEquirectangular(hdr).texture;
  hdr.dispose();
  scene.environment = envStudio;
});

const shadowCatcher = new THREE.Mesh(new THREE.PlaneGeometry(30, 30), new THREE.ShadowMaterial({ opacity: 0.25 }));
shadowCatcher.rotation.x = -Math.PI / 2;
shadowCatcher.receiveShadow = true;
scene.add(shadowCatcher);

// GARAGE
RectAreaLightUniformsLib.init();
let garageGroup = new THREE.Group();
garageGroup.visible = false;
const floor = new THREE.Mesh(new THREE.PlaneGeometry(20, 30), new THREE.MeshStandardMaterial({ color: 0x303030, roughness: 0.95 }));
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
garageGroup.add(floor);
const room = new THREE.Mesh(new THREE.BoxGeometry(20, 8, 30), new THREE.MeshStandardMaterial({ color: 0x2b2b2b, roughness: 0.98, side: THREE.BackSide }));
room.position.y = 4;
garageGroup.add(room);
let garageAreaLights = [];
[-10, 0, 10].forEach(z => {
  const light = new THREE.RectAreaLight(0xffffff, state.garageLight, 4, 1);
  light.position.set(0, 7.5, z);
  light.rotation.x = -Math.PI / 2;
  garageGroup.add(light);
  garageAreaLights.push(light);
});
scene.add(garageGroup);

// LOAD CAR
window.loadCarModel = async function(carId) {
  const { data: carData, error } = await supabase.from('cars').select('*').eq('id', carId).single();
  if (error || !carData) return;

  state.currentCarId = carId;
  if (car) scene.remove(car);
  carBodyMaterials = [];

  const loader = new GLTFLoader();
  return new Promise((resolve, reject) => {
    loader.load(carData.model_url, gltf => {
      car = gltf.scene;
      car.scale.set(0.5, 0.5, 0.5);
      car.traverse(obj => {
        if (obj.isMesh) {
          obj.castShadow = true;
          obj.receiveShadow = true;
          const name = (obj.material?.name || '').toLowerCase();
          if (!name.includes('glass') && !name.includes('window') && !name.includes('tire') && !name.includes('wheel') && !name.includes('brake')) {
            if (Array.isArray(obj.material)) obj.material.forEach(m => { if (!carBodyMaterials.includes(m)) carBodyMaterials.push(m); });
            else if (obj.material && !carBodyMaterials.includes(obj.material)) carBodyMaterials.push(obj.material);
          }
        }
      });
      scene.add(car);
      applyCarColor();
      buildGUI();
      resolve(gltf);
    }, undefined, reject);
  });
};

function ensurePhysical(mat) {
  if (!mat || mat.isMeshPhysicalMaterial) return mat;
  const p = new THREE.MeshPhysicalMaterial();
  p.name = mat.name || '';
  if (mat.color) p.color.copy(mat.color);
  if (typeof mat.metalness === 'number') p.metalness = mat.metalness;
  if (typeof mat.roughness === 'number') p.roughness = mat.roughness;
  p.map = mat.map;
  p.normalMap = mat.normalMap;
  return p;
}

function applyCarColor() {
  if (!car) return;
  carBodyMaterials.forEach(mat => {
    const m = ensurePhysical(mat);
    if (!m) return;
    m.color.set(state.carColor);
    m.metalness = state.metalness;
    m.roughness = state.roughness;
    m.clearcoat = state.clearcoat;
    m.clearcoatRoughness = state.clearcoatRoughness;
    m.envMapIntensity = state.envIntensity;
    m.needsUpdate = true;
    car.traverse(obj => {
      if (obj.isMesh) {
        if (obj.material === mat) obj.material = m;
        else if (Array.isArray(obj.material)) obj.material = obj.material.map(mm => mm === mat ? m : mm);
      }
    });
  });
}

function setAllEnvIntensity(val) {
  carBodyMaterials.forEach(m => {
    if (m && 'envMapIntensity' in m) {
      m.envMapIntensity = val;
      m.needsUpdate = true;
    }
  });
}

// GUI
// ============================================
// GUI - ALL SECTIONS VISIBLE (NO DROPDOWNS)
// ============================================

// ============================================
// GUI - PAINT, SAVE, ENVIRONMENT STACKED
// ============================================

// ============================================
// GUI - SIMPLE: COLORS, SAVE, BACKGROUND ONLY
// ============================================

function buildGUI() {
  if (gui) gui.destroy();
  
  gui = new GUI({ 
    title: '🚗 Car Customizer',
    width: 300,
    closeFolders: false
  });

  // ========== 1. PAINT COLOR (NO FOLDER, JUST TITLE + COLORS) ==========
  
  // Add title as plain HTML
  const paintTitle = document.createElement('div');
  paintTitle.textContent = '🎨 PAINT COLOR';
  paintTitle.style.cssText = `
    padding: 8px 10px;
    font-size: 0.9rem;
    font-weight: 700;
    color: #fff;
    background: #1a1a1a;
    border-bottom: 1px solid #333;
    margin-bottom: 10px;
  `;
  gui.$children.appendChild(paintTitle);
  
  // Color palette container
  const paletteHTML = document.createElement('div');
  paletteHTML.style.cssText = 'padding: 0 10px 15px 10px;';
  
  // Add each color category
  Object.keys(LEGAL_COLORS).forEach(category => {
    const categoryDiv = document.createElement('div');
    categoryDiv.style.marginBottom = '12px';
    
    // Category title
    const title = document.createElement('div');
    title.textContent = category.toUpperCase();
    title.style.cssText = `
      font-size: 0.7rem;
      color: #888;
      margin-bottom: 5px;
      font-weight: 600;
      letter-spacing: 0.5px;
    `;
    categoryDiv.appendChild(title);
    
    // Color grid
    const grid = document.createElement('div');
    grid.style.cssText = `
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 5px;
    `;
    
    LEGAL_COLORS[category].forEach(colorObj => {
      const swatch = document.createElement('div');
      swatch.style.cssText = `
        width: 100%;
        height: 35px;
        border-radius: 4px;
        background: ${colorObj.hex};
        cursor: pointer;
        border: 2px solid transparent;
        transition: all 0.2s;
      `;
      swatch.title = colorObj.name;
      
      swatch.onmouseenter = () => {
        swatch.style.transform = 'scale(1.05)';
        swatch.style.borderColor = '#0070f3';
      };
      
      swatch.onmouseleave = () => {
        if (state.carColor !== colorObj.hex) {
          swatch.style.transform = 'scale(1)';
          swatch.style.borderColor = 'transparent';
        }
      };
      
      swatch.onclick = () => {
        state.carColor = colorObj.hex;
        applyCarColor();
        
        // Visual feedback - highlight selected
        document.querySelectorAll('[data-color-swatch]').forEach(s => {
          s.style.borderColor = 'transparent';
          s.style.transform = 'scale(1)';
          s.style.boxShadow = 'none';
        });
        swatch.style.borderColor = '#00ff88';
        swatch.style.boxShadow = '0 0 10px rgba(0,255,136,0.5)';
      };
      
      swatch.setAttribute('data-color-swatch', '');
      grid.appendChild(swatch);
    });
    
    categoryDiv.appendChild(grid);
    paletteHTML.appendChild(categoryDiv);
  });
  
  gui.$children.appendChild(paletteHTML);
  
  // ========== 2. SAVE CONFIG ==========
  if (window.currentUser && state.currentCarId) {
    const saveTitle = document.createElement('div');
    saveTitle.textContent = '💾 SAVE CONFIG';
    saveTitle.style.cssText = `
      padding: 8px 10px;
      font-size: 0.9rem;
      font-weight: 700;
      color: #fff;
      background: #1a1a1a;
      border-bottom: 1px solid #333;
      border-top: 1px solid #333;
      margin-top: 10px;
      margin-bottom: 10px;
    `;
    gui.$children.appendChild(saveTitle);
    
    const saveContainer = document.createElement('div');
    saveContainer.style.cssText = 'padding: 0 10px 15px 10px;';
    
    // Name input
    const nameLabel = document.createElement('div');
    nameLabel.textContent = 'Config Name';
    nameLabel.style.cssText = 'font-size: 0.75rem; color: #888; margin-bottom: 5px;';
    saveContainer.appendChild(nameLabel);
    
    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.value = state.presetName;
    nameInput.style.cssText = `
      width: 100%;
      padding: 8px;
      background: #1a1a1a;
      border: 1px solid #333;
      border-radius: 4px;
      color: #fff;
      margin-bottom: 10px;
      font-size: 0.85rem;
    `;
    nameInput.oninput = (e) => { state.presetName = e.target.value; };
    saveContainer.appendChild(nameInput);
    
    // Save button
    const saveBtn = document.createElement('button');
    saveBtn.textContent = '💾 Save Now';
    saveBtn.style.cssText = `
      width: 100%;
      padding: 10px;
      background: #0070f3;
      border: none;
      border-radius: 4px;
      color: #fff;
      font-weight: 600;
      cursor: pointer;
      transition: all 0.2s;
    `;
    saveBtn.onmouseenter = () => { saveBtn.style.background = '#0051cc'; };
    saveBtn.onmouseleave = () => { saveBtn.style.background = '#0070f3'; };
    saveBtn.onclick = async () => {
      try {
        await window.saveCustomization(state.currentCarId, {
          carColor: state.carColor,
          metalness: state.metalness,
          roughness: state.roughness,
          clearcoat: state.clearcoat,
          clearcoatRoughness: state.clearcoatRoughness,
          background: state.background,
          envIntensity: state.envIntensity
        }, state.presetName);
        alert('✅ Saved!');
      } catch (err) {
        alert('❌ ' + err.message);
      }
    };
    saveContainer.appendChild(saveBtn);
    
    gui.$children.appendChild(saveContainer);
  }

  // ========== 3. ENVIRONMENT (ONLY BACKGROUND DROPDOWN) ==========
  const envTitle = document.createElement('div');
  envTitle.textContent = '🌍 ENVIRONMENT';
  envTitle.style.cssText = `
    padding: 8px 10px;
    font-size: 0.9rem;
    font-weight: 700;
    color: #fff;
    background: #1a1a1a;
    border-bottom: 1px solid #333;
    border-top: 1px solid #333;
    margin-top: 10px;
    margin-bottom: 10px;
  `;
  gui.$children.appendChild(envTitle);
  
  const envContainer = document.createElement('div');
  envContainer.style.cssText = 'padding: 0 10px 15px 10px;';
  
  const bgLabel = document.createElement('div');
  bgLabel.textContent = 'Background';
  bgLabel.style.cssText = 'font-size: 0.75rem; color: #888; margin-bottom: 5px;';
  envContainer.appendChild(bgLabel);
  
  const bgSelect = document.createElement('select');
  bgSelect.style.cssText = `
    width: 100%;
    padding: 8px;
    background: #1a1a1a;
    border: 1px solid #333;
    border-radius: 4px;
    color: #fff;
    font-size: 0.85rem;
    cursor: pointer;
  `;
  bgSelect.innerHTML = `
    <option value="Studio">Studio</option>
    <option value="Garage">Garage</option>
  `;
  bgSelect.value = state.background;
  bgSelect.onchange = (e) => {
    state.background = e.target.value;
    if (e.target.value === 'Garage') {
      garageGroup.visible = true;
      shadowCatcher.visible = false;
      scene.background = new THREE.Color(0x111111);
    } else {
      garageGroup.visible = false;
      shadowCatcher.visible = true;
      scene.background = new THREE.Color(0xbfd1e5);
      if (envStudio) scene.environment = envStudio;
    }
  };
  envContainer.appendChild(bgSelect);
  
  gui.$children.appendChild(envContainer);
}


// VR
renderer.xr.enabled = true;
document.body.appendChild(VRButton.createButton(renderer));

// LOOP
renderer.setAnimationLoop(() => {
  controls.update();
  if (car && state.autoRotate) car.rotation.y += 0.002;
  renderer.render(scene, camera);
});

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

window.addEventListener('load', () => {
  setTimeout(() => document.getElementById('loading-screen').classList.add('hidden'), 1000);
});

// EXPOSE
window.state = state;
window.applyCarColor = applyCarColor;
window.rebuildGUI = buildGUI;

console.log('✅ 3D Car Platform Ready!');