
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'meshoptimizer';

export class CarModel {
    constructor(scene) {
        this.scene = scene;
        this.loader = new GLTFLoader();
        this.loader.setMeshoptDecoder(MeshoptDecoder);
        this.model = null;
    }

    load() {
        return new Promise((resolve, reject) => {
            this.loader.load(
                '/models/cars/RB18.glb',

                (gltf) => {
                    this.model = gltf.scene;

                    // Enable shadows on the car
                    this.model.traverse((object) => {
                        if (object.isMesh) {
                            object.castShadow = true;
                            object.receiveShadow = true;
                        }
                    });

                    this.scene.add(this.model);
                    console.log('RB18 loaded!');
                  const box = new THREE.Box3().setFromObject(this.model);
                const size = box.getSize(new THREE.Vector3());

                // Make the car approximately 6 units long
                const targetLength = 9;
                const scaleFactor = targetLength / size.z;
                
                this.model.scale.setScalar(scaleFactor);

                console.log("Scale factor:", scaleFactor);
                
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
