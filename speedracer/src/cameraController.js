import * as THREE from 'three';

export class CameraController {
    constructor(camera){
        this.camera = camera;

        this.offset = new THREE.Vector3(0, 2.2, 0.08);
        this.lookOffset = new THREE.Vector3(0, 1.8, -20);
    }

    update(car){
        const cameraOffset = this.offset.clone().applyQuaternion(car.quaternion);
        this.camera.position.copy(car.position).add(cameraOffset);
        
        const forward = new THREE.Vector3(0, 0, -1).applyQuaternion(car.quaternion);
        const lookTarget = car.position.clone().add(new THREE.Vector3(0, 1.8, 0)).addScaledVector(forward, 20);
        this.camera.lookAt(lookTarget);
    }
}