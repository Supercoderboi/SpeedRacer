
//yo dont mind the comments, im trynna learn three.js and im kinda bad at it so im leaving the comments for future purposes, enjoy! :D

import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import './style.css';

import { Track } from './track.js';
import { START_POSITION } from './config.js';
import { CameraController } from './cameraController.js';
import { VehiclePhysics } from './vehicle/VehiclePhysics.js';
import { CarModel } from './vehicle/carModel.js';

import RAPIER from '@dimforge/rapier3d-compat';


// Initialise Rapier
await RAPIER.init();

const physicsWorld = new RAPIER.World({
    x: 0,
    y: -9.81,
    z: 0
});

physicsWorld.timestep = 1 / 60;


// Scene, so im making the scene and giving it sum colour

const scene = new THREE.Scene();
// scene.background = new THREE.Color(0x87CEEB);
scene.background = new THREE.Color(0x000000);

let freecam = false;
const freecamSpeed = 100;
const freecamKeys = {};

const euler = new THREE.Euler(0, 0, 0, 'YXZ');


// Camera

const camera = new THREE.PerspectiveCamera(
    80, // fov
    window.innerWidth / window.innerHeight, // aspect ratio
    0.1, // near plane
    5000 // far plane
);


// Renderer

const renderer = new THREE.WebGLRenderer({
    antialias: true,
    logarithmicDepthBuffer: true
});

renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;

document.querySelector('#app').appendChild(renderer.domElement);


// Lighting, honestly have no clue whas going on, js reading docs and poking around

const ambient = new THREE.HemisphereLight(
    0xffffff, // sky color
    0x303030, // ground color i dont think its working lol
    2 // intensity
);

scene.add(ambient);

const SON = new THREE.DirectionalLight(0xffffff, 3);
SON.position.set(100, 200, 100);
scene.add(SON); // geddit, the meme lol


// Controls

const controls = new OrbitControls(camera, renderer.domElement);

controls.enableDamping = true;
controls.dampingFactor = 0.05;

// Allow much closer zooming
controls.minDistance = 0.0001;
controls.maxDistance = 10000;

// Allow unrestricted zooming
controls.zoomSpeed = 1.5;


// Game state

let wallMesh = null;
let track = null;

let car = null;
let physics = null;

let circuitReady = false;



// Camera controller

const firstPersonCamera = new CameraController(camera);
controls.enabled = false;


// Physics collider creation


function addCircuitColliders(sourceMeshes) {

    scene.updateMatrixWorld(true);

    const excludedMeshes = new Set([
        // 'Untitled_181',
        // 'Untitled_14',
        // 'Untitled_180',
        // 'Untitled_13',
        // 'Untitled_114',
        // 'Untitled_115',
        // 'Untitled_116',
        // 'Untitled_135',
        // 'Untitled_134',
        // 'Untitled_149',
        // 'Untitled_172',
        // 'Untitled_179',
        // 'Untitled_189',
        // 'Untitled_190',
        // 'Untitled_1',
        // 'Untitled_7',
        // 'Untitled_28',
        // 'Untitled_184',
        // 'Untitled_148',
        // 'Untitled_27',
        // 'Untitled_31',

        // 'Untitled_39',
        // 'Untitled_79',
        // 'Untitled_81',
        // 'Untitled_99',
        // 'Untitled_118',
        // 'Untitled_136',
        // 'Untitled_938',
        // 'Untitled_151',
        // 'Untitled_164',
        // 'Untitled_174',
        // 'Untitled_176',
        // 'Untitled_181',
        // 'Untitled_182',

        
        // 'Untitled_190',
        // 'Untitled_191',
        // 'Untitled_193',

    ]);

    // One static physics body for the entire circuit
    const groundBody = physicsWorld.createRigidBody(
        RAPIER.RigidBodyDesc.fixed()
    );

    let colliderCount = 0;
    let triangleCount = 0;

    sourceMeshes.forEach((object, id) => {

        // Skip excluded meshes and invalid geometry
        if (
            excludedMeshes.has(object.name) ||
            !object.isMesh ||
            !object.geometry ||
            !object.geometry.attributes.position
        ) {
            return;
        }

        const geometry = object.geometry;
        const position = geometry.attributes.position;
        const index = geometry.index;

        const vertexCount = position.count;

        const indexCount = index
            ? index.count
            : vertexCount;

        const usableIndexCount =
            Math.floor(indexCount / 3) * 3;

        if (usableIndexCount === 0) return;

        // Convert the mesh vertices into world coordinates
        const vertices = new Float32Array(vertexCount * 3);

        const vertex = new THREE.Vector3();

        for (let i = 0; i < vertexCount; i++) {

            vertex.fromBufferAttribute(position, i);

            vertex.applyMatrix4(object.matrixWorld);

            vertices[i * 3] = vertex.x;
            vertices[i * 3 + 1] = vertex.y;
            vertices[i * 3 + 2] = vertex.z;
        }

        // Copy triangle indices
        const indices = new Uint32Array(usableIndexCount);

        for (let i = 0; i < usableIndexCount; i++) {
            indices[i] = index ? index.getX(i) : i;
        }

        // Create an individual collider
        const colliderDesc = RAPIER.ColliderDesc.trimesh(
            vertices,
            indices
        )
            .setFriction(1.2)
            .setRestitution(0);

        physicsWorld.createCollider(
            colliderDesc,
            groundBody
        );

        colliderCount++;
        triangleCount += usableIndexCount / 3;

        if (id === 29) {
            console.log("ROAD COLLIDER CREATED", {
                vertices: vertexCount,
                triangles: usableIndexCount / 3
            });
        }
    });

    console.log("CIRCUIT COLLIDERS READY", {
        colliders: colliderCount,
        triangles: triangleCount,
        excluded: [...excludedMeshes]
    });
}


const excludedTransparencyMeshes = new Set([
    'Untitled_190',
    'Untitled_185',
    'Untitled_186',
    'Untitled_187',
    'Untitled_34',
    'Untitled_35',
    'Untitled_28',
    'Untitled_181',
        'Untitled_14',
        'Untitled_180',
        'Untitled_13',
        'Untitled_114',
        'Untitled_115',
        'Untitled_116',
        'Untitled_135',
        'Untitled_134',
        'Untitled_149',
        'Untitled_172',
        'Untitled_179',
        'Untitled_189',
        'Untitled_190',
        'Untitled_1',
        'Untitled_7',
        'Untitled_28',
        'Untitled_184',
        'Untitled_148',
        'Untitled_27',
        'Untitled_31',
        'Untitled_32',
        'Untitled_39',
        'Untitled_79',
        'Untitled_81',
        'Untitled_99',
        'Untitled_118',
        'Untitled_136',
        'Untitled_938',
        'Untitled_151',
        'Untitled_164',
        'Untitled_174',
        'Untitled_176',
        'Untitled_181',
        'Untitled_182',
        'Untitled_185',
        'Untitled_186',
        'Untitled_187',
        'Untitled_188',
        'Untitled_189',
        'Untitled_190',
        'Untitled_191',
        'Untitled_193',
])
// Start physics once both the car and circuit have loaded

function tryStartPhysics() {

    if (!car || !circuitReady || physics) return;

    physics = new VehiclePhysics(
        physicsWorld,
        RAPIER,
        car
    );

    firstPersonCamera.update(car);

    console.log('RB22 physics initialised!');
}

let circuit;
// Loading the Marina Bay circuit

const loader = new GLTFLoader();

loader.load(

    '/models/marina_bay_circuit.glb',

    (gltf) => {

        circuit = gltf.scene;
        scene.add(circuit);

        // Update world transforms before generating colliders
        circuit.updateMatrixWorld(true);


        // Calculate the model's bounds

        const bounds = new THREE.Box3().setFromObject(circuit);
        const center = bounds.getCenter(new THREE.Vector3());
        const sphere = bounds.getBoundingSphere(new THREE.Sphere());

        const distance = sphere.radius * 1.1;

        camera.position.set(
            center.x + distance,
            center.y + distance * 0.7,
            center.z + distance
        );

        camera.near = 0.1;
        camera.far = sphere.radius * 3;
        camera.updateProjectionMatrix();

        controls.target.copy(center);
        controls.update();


        // Add debugging helpers

        // const grid = new THREE.GridHelper(500, 50);
        // scene.add(grid);

        // const axes = new THREE.AxesHelper(100);
        // scene.add(axes);


        // Collect every mesh

        const meshes = [];
        let trackMesh = null;

        circuit.traverse((object) => {

            if (object.isMesh) {

                const id = meshes.length;
                meshes.push(object);

                if (id === 29) {

                    trackMesh = object;

                    console.log("TRACK GEOMETRY:", trackMesh.geometry);

                    console.log(
                        "Total vertices:",
                        trackMesh.geometry.attributes.position.count
                    );

                    console.log(
                        "Total triangles:",
                        trackMesh.geometry.index
                            ? trackMesh.geometry.index.count / 3
                            : trackMesh.geometry.attributes.position.count / 3
                    );
                }
            }
        });

        console.log("Track mesh:", trackMesh);

        const wallBounds = new THREE.Box3().setFromObject(meshes[14]);
        console.log(wallBounds.getSize(new THREE.Vector3()));


        //  Mesh highlighting function

        let highlightedMesh = null;
        let originalMaterial = null;

        window.inspectMesh = (id) => {

            if (highlightedMesh) {
                highlightedMesh.material = originalMaterial;
            }

            const mesh = meshes[id];

            if (!mesh) {
                console.log("Invalid mesh ID!");
                return;
            }

            highlightedMesh = mesh;
            originalMaterial = mesh.material;

            mesh.material = new THREE.MeshBasicMaterial({
                color: 0xff00ff,
                side: THREE.DoubleSide
            });

            const meshBounds = new THREE.Box3().setFromObject(mesh);
            const size = meshBounds.getSize(new THREE.Vector3());
            const meshCenter = meshBounds.getCenter(new THREE.Vector3());

            console.log("Selected mesh:", id);
            console.log("Name:", mesh.name);
            console.log("Dimensions:", size);
            console.log("Centre:", meshCenter);
        };


        console.log("SpeedRacer circuit initialised!");
        console.log("Total meshes:", meshes.length);

        document.querySelector('#loading').textContent =
            'MARINA BAY LOADED';

        document.querySelector('#loading').classList.add('hidden');


        // Identify the road and wall meshes

        track = new Track(meshes[29], meshes[14]);
        wallMesh = meshes[14];


        // Temporary solid-colour road overlay

        // const roadOverlay = new THREE.Mesh(
        //     meshes[29].geometry,
        //     new THREE.MeshBasicMaterial({
        //         color: 0x0000,
        //         side: THREE.DoubleSide
        //     })
        // );

        // roadOverlay.position.copy(meshes[29].position);
        // roadOverlay.rotation.copy(meshes[29].rotation);
        // roadOverlay.scale.copy(meshes[29].scale);
        // roadOverlay.position.y += 0.15;

        // scene.add(roadOverlay);


        // Log all material properties

        gltf.scene.traverse((child) => {

            if (!child.isMesh) return;

            const materials = Array.isArray(child.material)
                ? child.material
                : [child.material];

            materials.forEach((mat) => {

                console.log({
                    mesh: child.name,
                    material: mat.name,
                    transparent: mat.transparent,
                    opacity: mat.opacity,
                    alphaTest: mat.alphaTest,
                    depthWrite: mat.depthWrite,
                    depthTest: mat.depthTest,
                    blending: mat.blending,
                    side: mat.side
                });
            });
        });


        // Fix material transparency and depth writing

        circuit.traverse((obj) => {
            if(!obj.isMesh) return;

            //ignore da selected meshes
            if(excludedTransparencyMeshes.has(obj.name)){
                console.log("Skipping transparency fix:", obj.name);
                return;
            }

            const materials = Array.isArray(obj.material)?obj.material:[obj.material];

            materials.forEach((mat) =>{
                if(mat.opacity < 1) return;

                mat.depthWrite = true;

                if(mat.map) {
                    mat.transparent = false;
                    mat.alphaTest = 0.5;
                }else {
                    mat.transparent = false;
                    mat.alphaTest = 0;
                }

                mat.needsUpdate = true;
            })
        })


        // Inspect track materials

        const trackMaterials = Array.isArray(meshes[29].material)
            ? meshes[29].material
            : [meshes[29].material];

        trackMaterials.forEach((mat) => {

            console.log("TRACK MATERIAL:", {
                name: mat.name,
                transparent: mat.transparent,
                opacity: mat.opacity,
                alphaTest: mat.alphaTest,
                depthWrite: mat.depthWrite,
                map: mat.map?.name,
                alphaMap: mat.alphaMap?.name
            });
        });


        // Apply track material fixes

        trackMaterials.forEach((mat) => {

            mat.alphaTest = 0;
            mat.transparent = false;
            mat.depthWrite = true;
            mat.needsUpdate = true;
        });


        const asphalt = meshes[29];

        const asphaltMaterials = Array.isArray(asphalt.material)
            ? asphalt.material
            : [asphalt.material];

        asphaltMaterials.forEach((mat) => {

            mat.transparent = false;
            mat.alphaTest = 0;
            mat.depthWrite = true;
            mat.needsUpdate = true;
        });


        // Create Rapier colliders for entire circuit, ima regret dis :Cry:

        addCircuitColliders(meshes);

        // Test whether Rapier can detect the road at the starting position
// Refresh Rapier's collision query data
physicsWorld.step()

console.log("Collider count:", physicsWorld.colliders.len());
console.log("Rigid body count:", physicsWorld.bodies.len());

// Test the road
const testRay = new RAPIER.Ray(
    {
        x: START_POSITION.x,
        y: START_POSITION.y + 50,
        z: START_POSITION.z
    },
    {
        x: 0,
        y: -1,
        z: 0
    }
);

const hit = physicsWorld.castRay(testRay, 100, true);

console.log("ROAD COLLISION TEST:", hit);

if (hit) {
    console.log("Distance:", hit.timeOfImpact);
}


// Test multiple points around the starting position

const offsets = [
    [0, 0],
    [2, 0],
    [-2, 0],
    [0, 2],
    [0, -2],
    [5, 5],
    [-5, -5],
    [10, 0],
    [-10, 0]
];

console.log("=== ROAD COLLISION GRID ===");

offsets.forEach(([x, z]) => {

    const ray = new RAPIER.Ray(
        {
            x: START_POSITION.x + x,
            y: START_POSITION.y + 50,
            z: START_POSITION.z + z
        },
        { x: 0, y: -1, z: 0 }
    );

    const hit = physicsWorld.castRay(ray, 100, true);

    console.log(
        `Offset (${x}, ${z}):`,
        hit ? `HIT at ${hit.timeOfImpact}` : "MISS"
    );
});

        circuitReady = true;

        console.log(
            track.isPositionOnTrack(
                new THREE.Vector3(275, 46, 117)
            )
        );


        // const roadPoint = track.findRoadPoint();
        // track.showRoadPoint(roadPoint, scene);
        // track.showRoadSamples(scene);

        // -597.588274506168, y: 47.53101468220781, z: 280.366363862494


        // Start physics if the car has already loaded
        tryStartPhysics();

        

    },


    (progress) => {

        if (progress.total > 0) {

            const percent = Math.round(
                progress.loaded / progress.total * 100
            );

            document.querySelector('#loading').textContent =
                `LOADING CIRCUIT... ${percent}%`;
        }
    },


    (error) => {

        console.error('Error loading circuit:', error);

        document.querySelector('#loading').textContent =
            'ERROR LOADING CIRCUIT';
    }

);


// Testing code

// const startMarker = new THREE.Mesh(
//     new THREE.BoxGeometry(8, 2, 15),
//     new THREE.MeshBasicMaterial({ color: 0x00ff00 })
// );

// startMarker.position.copy(START_POSITION);
// startMarker.position.y += 3;
// scene.add(startMarker);


// Load the Red Bull

const carLoader = new CarModel(scene);

carLoader.load().then((model) => {

    car = model;

    // Position the car
    car.position.copy(START_POSITION);
    car.rotation.y = 0;

    // Align the bottom of the car with the track
    const box = new THREE.Box3().setFromObject(car);

    car.position.y += START_POSITION.y - box.min.y + 0.2;

    // Update camera
    firstPersonCamera.update(car);

    console.log('RB22 ready for racing!');

    carReady = true;

    // Start physics if the circuit has already loaded
    tryStartPhysics();

}).catch((error) => {

    console.error('Car loading failed:', error);

});


// New animation loop

const clock = new THREE.Clock();

function animate() {

    requestAnimationFrame(animate);

    const dt = clock.getDelta();

    if (car && physics) {

        // Physics should keep running even in freecam
        physics.update(car, dt);

        if (!freecam) {
            firstPersonCamera.update(car);
        }
    }


    // Freecam movement

    if (freecam) {

        const direction = new THREE.Vector3();
        camera.getWorldDirection(direction);

        const right = new THREE.Vector3()
            .crossVectors(direction, camera.up)
            .normalize();

        if (freecamKeys['KeyW']) {
            camera.position.addScaledVector(direction, freecamSpeed * dt);
        }

        if (freecamKeys['KeyS']) {
            camera.position.addScaledVector(direction, -freecamSpeed * dt);
        }

        if (freecamKeys['KeyA']) {
            camera.position.addScaledVector(right, -freecamSpeed * dt);
        }

        if (freecamKeys['KeyD']) {
            camera.position.addScaledVector(right, freecamSpeed * dt);
        }

        if (freecamKeys['Space']) {
            camera.position.y += freecamSpeed * dt;
        }

        if (freecamKeys['ShiftLeft']) {
            camera.position.y -= freecamSpeed * dt;
        }

        controls.update();
    }


    renderer.render(scene, camera);
}

animate();


// Okay, so old game loop

// function animate() {
//     requestAnimationFrame(animate);

//     // Accelerate
//     if (keys['w']) {
//         carSpeed.current = Math.min(
//             carSpeed.current + carSpeed.acceleration,
//             carSpeed.max
//         );
//     }

//     // Brake / reverse
//     if (keys.s) {
//         carSpeed.current = Math.max(
//             carSpeed.current - carSpeed.braking,
//             -1
//         );
//     }

//     // Steering
//     if (keys['a']) {
//         car.rotation.y += 0.025;
//     }

//     if (keys['d']) {
//         car.rotation.y -= 0.025;
//     }

//     // Move in the direction the car faces
//     const forward = new THREE.Vector3(0, 0, 1)
//         .applyQuaternion(car.quaternion);

//     car.position.addScaledVector(forward, carSpeed.current);

//     // Update cockpit camera
//     firstPersonCamera.update(car);

//     renderer.render(scene, camera);
// }


// Raycaster for selecting positions on the circuit

const mouse = new THREE.Vector2();
const raycaster = new THREE.Raycaster();

renderer.domElement.addEventListener('click', (event) => {

    // Make sure the circuit has loaded
    // if (!track) return;

    // Convert mouse position to Three.js coordinates
    const rect = renderer.domElement.getBoundingClientRect();

    mouse.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
    mouse.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;

    raycaster.setFromCamera(mouse, camera);

    // Only select the asphalt
    const hits = raycaster.intersectObject(track.mesh, false);

    if (hits.length > 0) {

        const point = hits[0].point;

        const camDirection = new THREE.Vector3();
        camera.getWorldDirection(camDirection);

        const isOnTrack = track.isPositionOnTrack(point);

        console.log("Is on track:", isOnTrack);

        console.log("START POSITION:", {
            x: point.x,
            y: point.y,
            z: point.z,

            cameraDirection: {
                x: camDirection.x,
                y: camDirection.y,
                z: camDirection.z
            }
        });
    }
});


// Freecam toggle

window.addEventListener('keydown', (e) => {

    if (e.code === 'KeyC' && !e.repeat) {

        freecam = !freecam;

        if (freecam) {

            controls.enabled = true;

            controls.target.copy(
                camera.position.clone().add(
                    camera.getWorldDirection(
                        new THREE.Vector3()
                    ).multiplyScalar(20)
                )
            );

            controls.update();

        } else {

            controls.enabled = false;
        }
    }

    freecamKeys[e.code] = true;
});

window.addEventListener('keyup', (e) => {
    freecamKeys[e.code] = false;
});

window.addEventListener('blur', () => {
    for (const key in freecamKeys) {
        freecamKeys[key] = false;
    }
});


// Resize handling

window.addEventListener('resize', () => {

    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();

    renderer.setSize(
        window.innerWidth,
        window.innerHeight
    );
});

