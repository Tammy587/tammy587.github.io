// home.js: the 3D mountain beside my name on the home page (from A1).
// Moved out of index.html unchanged, because A2 keeps scripts in .js files.

import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";

const box = document.getElementById("scene");

// CHANGE ME - background colour (paper, from my palette)
const scene = new THREE.Scene();
scene.background = new THREE.Color("#f4f1ea");

// CHANGE ME - camera position (x, y, z). Lower + closer = look UP at the peak.
const camera = new THREE.PerspectiveCamera(
    50, box.clientWidth / box.clientHeight, 0.1, 100);
camera.position.set(2.2, 1, 3);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(box.clientWidth, box.clientHeight);
box.appendChild(renderer.domElement);

// The mountain. ConeGeometry(radius, height, radialSegments).
// CHANGE ME - radialSegments low = faceted low-poly look.
// CHANGE ME - colour is the main object (accent green from my palette).
const mountain = new THREE.Mesh(
    new THREE.ConeGeometry(1.2, 2, 5),
    new THREE.MeshStandardMaterial({ color: "#0b6357", flatShading: true }));
mountain.position.y = 0.5;   // sit it on top of the ground

// CHANGE ME - snow cap colour (white, the light colour from my palette).
// Wider than the mountain here so it sits OVER the green, and a child of the
// mountain so it spins with it.
const snow = new THREE.Mesh(
    new THREE.ConeGeometry(0.65, 1, 5),
    new THREE.MeshStandardMaterial({ color: "#ffffff", flatShading: true }));
snow.position.y = 0.55;
mountain.add(snow);

scene.add(mountain);

// The ground the mountain stands on.
// CHANGE ME - colour is the accent (muted green from my palette).
const ground = new THREE.Mesh(
    new THREE.CircleGeometry(2.4, 32),
    new THREE.MeshStandardMaterial({ color: "#5f6b63" }));
ground.rotation.x = -Math.PI / 2;   // lay it flat
ground.position.y = -0.5;
scene.add(ground);

// Lights (white, from my palette).
scene.add(new THREE.AmbientLight("#ffffff", 1));
const sun = new THREE.DirectionalLight("#ffffff", 2.5);
sun.position.set(3, 5, 4);
scene.add(sun);

// Drag to look around.
const controls = new OrbitControls(camera, renderer.domElement);
// CHANGE ME - aim the camera up toward the peak, not the ground.
controls.target.set(0, 0.8, 0);
controls.update();

// Redraw at the right size whenever #scene changes size (window resize,
// phone rotated). The shape stays the same because the CSS keeps it 4:3.
new ResizeObserver(() => {
    camera.aspect = box.clientWidth / box.clientHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(box.clientWidth, box.clientHeight);
}).observe(box);

renderer.setAnimationLoop(() => {
    // CHANGE ME - spin speed. Bigger = faster.
    mountain.rotation.y += 0.005;
    controls.update();
    renderer.render(scene, camera);
});
