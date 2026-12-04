import * as THREE from 'three';

export class CameraController {
    constructor(camera){
        this.camera = camera;


        this.offset = new THREE.Vector3(0, 0.3, -0.2);
        this.lookOffset = new THREE.Vector3(0, 0, -20);
    }

    update(car){
        const cameraOffset = this.offset.clone().applyQuaternion(car.quaternion);
        this.camera.position.copy(car.position).add(cameraOffset);
        
        const forward = new THREE.Vector3(0, -0.5, 1).applyQuaternion(car.quaternion);
        const lookTarget = car.position.clone().add(new THREE.Vector3(0, 0.85, 0)).addScaledVector(forward, 50);
        this.camera.lookAt(lookTarget);
    }
}