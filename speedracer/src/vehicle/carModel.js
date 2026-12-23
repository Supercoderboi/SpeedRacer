
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'meshoptimizer';

// Wheel centres measured from the original GLB geometry.
const WHEEL_CENTERS = [
    new THREE.Vector3(-0.775, 1.704, -0.321),
    new THREE.Vector3( 0.775, 1.704, -0.321),
    new THREE.Vector3(-0.736, -1.698, -0.325),
    new THREE.Vector3( 0.736, -1.698, -0.325)
];


function splitWheelMesh(source, wheelCenters) {
    source.updateMatrix();

    // Convert the original geometry into the parent's coordinate space.
    const geometry = source.geometry.clone();
    geometry.applyMatrix4(source.matrix);

    const position = geometry.attributes.position;
    const index = geometry.index;

    // Transform wheel centres into the same coordinate space.
    const centers = wheelCenters.map(center =>
        center.clone().applyMatrix4(source.matrix)
    );

    const buckets = centers.map(() => []);

    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    const center = new THREE.Vector3();

    const triangleCount = index
        ? index.count / 3
        : position.count / 3;

    for (let i = 0; i < triangleCount; i++) {
        const ia = index ? index.getX(i * 3) : i * 3;
        const ib = index ? index.getX(i * 3 + 1) : i * 3 + 1;
        const ic = index ? index.getX(i * 3 + 2) : i * 3 + 2;

        a.fromBufferAttribute(position, ia);
        b.fromBufferAttribute(position, ib);
        c.fromBufferAttribute(position, ic);

        center.copy(a).add(b).add(c).multiplyScalar(1 / 3);

        let closest = 0;
        let minDistance = Infinity;

        for (let w = 0; w < centers.length; w++) {
            const distance = center.distanceToSquared(centers[w]);

            if (distance < minDistance) {
                minDistance = distance;
                closest = w;
            }
        }

        buckets[closest].push(ia, ib, ic);
    }

    return buckets.map((indices, wheelIndex) => {
        const newGeometry = new THREE.BufferGeometry();
        const pivot = centers[wheelIndex];

        for (const [name, attribute] of Object.entries(
            geometry.attributes
        )) {
            const itemSize = attribute.itemSize;
            const sourceArray = attribute.array;

            const newArray = new sourceArray.constructor(
                indices.length * itemSize
            );

            indices.forEach((vertexIndex, i) => {
                for (let j = 0; j < itemSize; j++) {
                    let value = sourceArray[
                        vertexIndex * itemSize + j
                    ];

                    if (name === 'position' && j < 3) {
                        value -= pivot.getComponent(j);
                    }

                    newArray[i * itemSize + j] = value;
                }
            });

            newGeometry.setAttribute(
                name,
                new THREE.BufferAttribute(
                    newArray,
                    itemSize,
                    attribute.normalized
                )
            );
        }

        newGeometry.computeBoundingSphere();

        const mesh = new THREE.Mesh(
            newGeometry,
            source.material
        );

        mesh.name = `${source.name}_wheel_${wheelIndex}`;
        mesh.castShadow = true;
        mesh.receiveShadow = true;

        return mesh;
    });
}


export class CarModel {
    constructor(scene) {
        this.scene = scene;
        this.loader = new GLTFLoader();
        this.loader.setMeshoptDecoder(MeshoptDecoder);
        this.model = null;
        this.wheelPivots = [];
    }

    load() {
        return new Promise((resolve, reject) => {
            this.loader.load(
                '/models/cars/RB22.glb',

                (gltf) => {
                    this.model = gltf.scene;

                    this.model.traverse((object) => {
                        if (object.isMesh) {
                            object.castShadow = true;
                            object.receiveShadow = true;
                        }
                    });

                    this.scene.add(this.model);

                    console.log('RB22 loaded!');

                    const box = new THREE.Box3().setFromObject(
                        this.model
                    );

                    const size = box.getSize(new THREE.Vector3());

                    const targetLength = 6;
                    const scaleFactor = targetLength / size.z;

                    this.model.scale.setScalar(scaleFactor);

                    console.log('Scale factor:', scaleFactor);

                    // Find the original wheel meshes.
                    let tyreSource = null;
                    let rimSource = null;

                    this.model.traverse((object) => {
                        if (object.name === 'mesh_9') {
                            rimSource = object;
                        }

                        if (object.name === 'mesh_10') {
                            tyreSource = object;
                        }
                    });

                    if (!tyreSource || !rimSource) {
                        reject(new Error('Wheel meshes not found'));
                        return;
                    }

                    const tyreParts = splitWheelMesh(
                        tyreSource,
                        WHEEL_CENTERS
                    );

                    const rimParts = splitWheelMesh(
                        rimSource,
                        WHEEL_CENTERS
                    );

                    tyreSource.updateMatrix();
rimSource.updateMatrix();

console.log('TYRE MATRIX:', tyreSource.matrix.elements);
console.log('RIM MATRIX:', rimSource.matrix.elements);

console.log('TYRE ROTATION:', tyreSource.rotation);
console.log('RIM ROTATION:', rimSource.rotation);

                    const parent = tyreSource.parent;

                    // Create four independent wheel pivots.
                    for (let i = 0; i < 4; i++) {
                        const pivot = new THREE.Group();

                        pivot.name = `wheel_pivot_${i}`;
                        const localToParent = new THREE.Matrix4().copy(tyreSource.matrix);

                        const pivotPosition = WHEEL_CENTERS[i]
                            .clone()
                            .applyMatrix4(tyreSource.matrix);

                        pivot.position.copy(pivotPosition);



                        pivot.add(tyreParts[i]);
                        pivot.add(rimParts[i]);

                        parent.add(pivot);

                        this.wheelPivots.push(pivot);
                    }

                    // Remove the original combined meshes.
                    parent.remove(tyreSource);
                    parent.remove(rimSource);

                    // Approximate tyre radius in scaled model units.
                    const wheelRadius = 0.354 * scaleFactor;

                    // Expose wheel animation to VehiclePhysics.
                    this.model.userData.updateWheels = (
                        speed,
                        dt
                    ) => {
                        const rotationAmount =
                            (speed / wheelRadius) * dt;

                        for (const pivot of this.wheelPivots) {
                            pivot.rotateOnAxis(
                                new THREE.Vector3(1, 0, 0),
                                rotationAmount
                            );
                        }
                    };

                    console.log('Four wheel pivots created!');

                    resolve(this.model);
                },

                undefined,

                (error) => {
                    console.error('Car loading failed:', error);
                    reject(error);
                }
            );
        });
    }
}
