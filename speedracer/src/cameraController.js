
import * as THREE from 'three';

export class CameraController {
    constructor(camera) {
        this.camera = camera;

        // Position inside the cockpit
        this.offset = new THREE.Vector3(0, 0.9, 0.4);
    }

    update(car) {
        const cameraOffset = this.offset.clone().applyQuaternion(car.quaternion);

        this.camera.position.copy(car.position).add(cameraOffset);
        // Get the car's forward direction
        const forward = new THREE.Vector3(0, 0, 1).applyQuaternion(car.quaternion);
        const target = this.camera.position.clone().addScaledVector(forward, 50);

        this.camera.lookAt(target);
    }
}


//bro ima go insaneeeeee