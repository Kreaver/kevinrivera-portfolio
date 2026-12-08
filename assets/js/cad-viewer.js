// Lazy 3D viewer for .cad-viewer blocks. three.js is loaded from jsDelivr only when a viewer opens.
// "three" and "three/addons/" are mapped to jsDelivr by the importmap in index.html.
const THREE_URL = 'three';
const ORBIT_URL = 'three/addons/controls/OrbitControls.js';
const GLTF_URL  = 'three/addons/loaders/GLTFLoader.js';
let libs = null;
async function loadLibs() {
  if (!libs) libs = Promise.all([import(THREE_URL), import(ORBIT_URL), import(GLTF_URL)]);
  return libs;
}
export async function initCadViewer(root) {
  if (root.dataset.ready) { root._resume && root._resume(); return; }
  root.dataset.ready = '1';
  const stage = root.querySelector('.cad-stage');
  const status = root.querySelector('.cad-status');
  status.textContent = 'Loading 3D viewer…';
  let THREE, OrbitControls, GLTFLoader;
  try {
    const [t, o, g] = await loadLibs();
    THREE = t; OrbitControls = o.OrbitControls; GLTFLoader = g.GLTFLoader;
  } catch (e) { status.textContent = 'The 3D viewer could not load. Check your connection and try again.'; root.dataset.ready = ''; return; }
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  stage.appendChild(renderer.domElement);
  renderer.domElement.addEventListener('contextmenu', e => e.preventDefault());
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0xf4f3ef);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a90a0, 1.6));
  const key = new THREE.DirectionalLight(0xffffff, 1.8); key.position.set(1, 2, 1.5); scene.add(key);
  const fill = new THREE.DirectionalLight(0xffffff, 0.6); fill.position.set(-1.5, 0.5, -1); scene.add(fill);
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 10000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.autoRotate = true; controls.autoRotateSpeed = 1.2;
  controls.addEventListener('start', () => { controls.autoRotate = false; });
  const material = new THREE.MeshStandardMaterial({ color: 0xc8ccd8, roughness: 0.55, metalness: 0.05 });
  const loader = new GLTFLoader();
  const cache = {};
  let current = null, home = null;
  function size() {
    const w = stage.clientWidth, h = stage.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  new ResizeObserver(size).observe(stage); size();
  function frame(obj) {
    const box = new THREE.Box3().setFromObject(obj);
    const s = box.getSize(new THREE.Vector3()), c = box.getCenter(new THREE.Vector3());
    obj.position.sub(c);
    const r = s.length() / 2;
    const d = r / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2)) * 1.1;
    camera.near = d / 100; camera.far = d * 100; camera.updateProjectionMatrix();
    home = new THREE.Vector3(d * 0.55, d * 0.35, d * 0.75);
    camera.position.copy(home); controls.target.set(0, 0, 0); controls.update();
  }
  async function show(src) {
    status.textContent = 'Loading model…'; status.hidden = false;
    try {
      if (!cache[src]) {
        const gltf = await loader.loadAsync(src);
        const g = gltf.scene;
        g.traverse(m => { if (m.isMesh) { m.material = material; m.geometry.computeVertexNormals(); } });
        const wrap = new THREE.Group(); g.rotation.x = -Math.PI / 2; wrap.add(g);
        cache[src] = wrap;
      }
      if (current) scene.remove(current);
      current = cache[src]; current.position.set(0, 0, 0); scene.add(current);
      frame(current); controls.autoRotate = true; status.hidden = true;
    } catch (e) { status.textContent = 'This model could not load.'; }
  }
  const tabs = root.querySelectorAll('.cad-tab');
  tabs.forEach(t => t.addEventListener('click', () => {
    tabs.forEach(x => x.classList.toggle('active', x === t));
    root.querySelector('.cad-note').textContent = t.dataset.note || '';
    show(t.dataset.src);
  }));
  root.querySelector('.cad-reset').addEventListener('click', () => {
    if (!home) return; camera.position.copy(home); controls.target.set(0, 0, 0); controls.autoRotate = true; controls.update();
  });
  let running = false;
  function loop() { if (!running) return; if (!stage.offsetParent) { running = false; return; } controls.update(); renderer.render(scene, camera); requestAnimationFrame(loop); }
  root._resume = () => { size(); if (!running) { running = true; requestAnimationFrame(loop); } };
  const first = root.querySelector('.cad-tab.active') || tabs[0];
  root.querySelector('.cad-note').textContent = first.dataset.note || '';
  await show(first.dataset.src);
  root._resume();
}
window.initCadViewer = initCadViewer;
