// map.js: an OpenStreetMap map from Leaflet, with a Three.js layer drawn
// over it. L comes from leaflet.js, which map.html loads before this file.

import * as THREE from "three";

// The map: where it opens, and how close in. Leaflet takes latitude first.
const START = [49.3239, -124.3110];   // Parksville Beach
const START_ZOOM = 15;

const map = L.map("map").setView(START, START_ZOOM);

// The credit line is a condition of using OpenStreetMap's data and tiles.
L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
    maxZoom: 19,
    attribution: "&copy; <a href=\"https://www.openstreetmap.org/" +
        "copyright\">OpenStreetMap</a> contributors",
}).addTo(map);

// The 3D layer. alpha: true makes the canvas see-through wherever
// nothing is drawn, so the map shows underneath.
const canvas = document.querySelector("#scene");
const renderer = new THREE.WebGLRenderer({
    canvas: canvas,
    alpha: true,
    antialias: true,
});
renderer.setPixelRatio(window.devicePixelRatio);

const scene = new THREE.Scene();
// An orthographic camera has no perspective. Its box is set to the
// canvas's size in pixels in fit() below, so one unit in the scene is one
// pixel on screen, and (0, 0) is the middle of the map.
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 1000);
camera.position.z = 100;

// The pin: a cone pointing down with a ball on top, about 40 pixels tall.
// Both share one material, so one colour change recolours the whole pin.
const PIN_COLOUR = "#0b6357";     // accent, from style.css
const RING_COLOUR = "#08453d";    // darker accent, from style.css
const material = new THREE.MeshStandardMaterial({
    color: PIN_COLOUR,
    roughness: 0.4,
});

const tip = new THREE.Mesh(new THREE.ConeGeometry(8, 26, 32), material);
tip.rotation.x = Math.PI;    // turned over, so the point faces down
tip.position.y = 13;         // half its height, so the point is at 0

const ball = new THREE.Mesh(new THREE.SphereGeometry(11, 32, 16), material);
ball.position.y = 32;

const pin = new THREE.Group();
pin.add(tip);
pin.add(ball);

// The ring: a flat ring tipped back so it looks like it lies on the
// ground around the pin's point. transparent: true lets it fade out.
const ring = new THREE.Mesh(
    new THREE.RingGeometry(10, 14, 48),
    new THREE.MeshBasicMaterial({
        color: RING_COLOUR,
        transparent: true,
        side: THREE.DoubleSide,
    }),
);
ring.rotation.x = -1.2;

// "here" holds the pin and the ring, and is moved onto the beach.
const here = new THREE.Group();
here.add(ring);
here.add(pin);
scene.add(here);

scene.add(new THREE.AmbientLight("#ffffff", 1.2));
const sun = new THREE.DirectionalLight("#ffffff", 2.5);
sun.position.set(3, 6, 5);
scene.add(sun);

// The canvas is drawn at its size on the page, and the camera's box is set
// to that size in pixels. This runs again whenever the window changes size.
function fit() {
    const width = canvas.clientWidth;
    const height = canvas.clientHeight;
    renderer.setSize(width, height, false);
    camera.left = -width / 2;
    camera.right = width / 2;
    camera.top = height / 2;
    camera.bottom = -height / 2;
    camera.updateProjectionMatrix();
}
fit();
window.addEventListener("resize", fit);

// A visitor who asked the system for less motion gets a still pin and a
// still ring, half grown, so it still shows.
const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// time is the number of milliseconds since the page opened.
renderer.setAnimationLoop((time) => {
    // Where the beach is on screen, in pixels from the map's top left.
    // Three.js counts from the middle and upwards, so the pin is moved
    // by the difference, and y is flipped.
    const spot = map.latLngToContainerPoint(START);
    here.position.x = spot.x - canvas.clientWidth / 2;
    here.position.y = canvas.clientHeight / 2 - spot.y;

    if (still) {
        ring.scale.setScalar(2);
        ring.material.opacity = 0.6;
    } else {
        // grow goes from 0 to 1 every 2 seconds, then starts again.
        const grow = (time / 2000) % 1;
        ring.scale.setScalar(1 + 2 * grow);     // 1x to 3x its size
        ring.material.opacity = 1 - grow;       // solid to see-through
        // The pin hops gently: up to 6 pixels, and back down to the ground.
        pin.position.y = 6 * Math.abs(Math.sin(time / 400));
    }
    renderer.render(scene, camera);
});

// The distance form. The browser checks the code first (required and
// pattern in map.html), so this only runs for a letter, number, letter.
const form = document.querySelector("#distance-form");
const result = document.querySelector("#distance-result");
let visitor = null;   // the visitor's marker, once there is one
let route = null;     // the driving route's line, once there is one

form.addEventListener("submit", async (event) => {
    event.preventDefault();   // stay on the page: nothing is sent anywhere
    const code = form.postcode.value.toUpperCase();
    result.textContent = "Looking up " + code + "...";

    try {
        // Zippopotam answers with the places that use this code, and
        // where each one is.
        const response = await fetch("https://api.zippopotam.us/ca/" + code);
        if (!response.ok) {
            result.textContent = "I couldn't find " + code +
                ". Check it and try again.";
            return;
        }
        const data = await response.json();
        const place = data.places[0];
        const there = [Number(place.latitude), Number(place.longitude)];

        // One marker and one route at a time: remove the last ones first.
        if (visitor) {
            visitor.remove();
        }
        if (route) {
            route.remove();
            route = null;
        }
        visitor = L.circleMarker(there, {
            radius: 9,
            color: "#08453d",        // darker accent
            fillColor: "#f4f1ea",    // paper
            fillOpacity: 1,
        }).addTo(map);

        // Zoom out until the beach and the visitor both fit on the map.
        map.fitBounds([START, there], { padding: [60, 60], maxZoom: 14 });

        // map.distance gives metres in a straight line.
        const km = Math.round(map.distance(START, there) / 1000);
        const howFar = km < 1 ? "less than 1 km" : "about " + km + " km";
        const crow = place["place name"] + " (" + code + ") is " +
            howFar + " from Parksville Beach, as the crow flies.";
        result.textContent = crow + " Finding a driving route...";

        // The driving route, from OSRM (permission from Dave Croft by
        // email, 1 Dec 2026). OSRM takes longitude first, then latitude.
        try {
            const from = there[1] + "," + there[0];
            const to = START[1] + "," + START[0];
            const answer = await fetch(
                "https://router.project-osrm.org/route/v1/driving/" +
                from + ";" + to + "?overview=full&geometries=geojson");
            if (!answer.ok) {
                throw new Error("No route");
            }
            const trip = (await answer.json()).routes[0];

            // The route comes back as a line Leaflet can draw directly.
            route = L.geoJSON(trip.geometry, {
                style: { color: "#0b6357", weight: 5, opacity: 0.8 },
            }).addTo(map);
            map.fitBounds(route.getBounds(), { padding: [60, 60], maxZoom: 14 });

            // OSRM gives the distance in metres and the time in seconds.
            const roadKm = Math.round(trip.distance / 1000);
            const hours = Math.floor(trip.duration / 3600);
            const minutes = Math.round((trip.duration % 3600) / 60);
            const time = hours > 0 ? hours + " h " + minutes + " min"
                : minutes + " min";
            result.textContent = crow + " By road it's about " + roadKm +
                " km, " + time + ".";
        } catch {
            // No route: the marker and the straight-line distance stay.
            result.textContent = crow +
                " Driving directions aren't available right now.";
        }
    } catch {
        result.textContent = "The lookup didn't work. Check your " +
            "connection and try again.";
    }
});
