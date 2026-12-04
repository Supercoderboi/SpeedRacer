
import * as THREE from 'three';

export class VehiclePhysics {
    constructor(track, wallMesh) {
        this.track = track;
        this.wallMesh = wallMesh;

        // vehicle physics
        this.speed = 0;
        this.maxSpeed = 85;
        this.maxReverseSpeed = 12;

        this.acceleration = 28;
        this.braking = 65;
        this.retardation = 20;
        this.drag = 5;

        this.steeringRate = 1.6;

        this.keys = {};

        this.raycaster = new THREE.Raycaster();

        // approximate wheel positions
        this.corners = [
            new THREE.Vector3(-1.1, 0.5, -2.3),
            new THREE.Vector3( 1.1, 0.5, -2.3),
            new THREE.Vector3(-1.1, 0.5,  2.3),
            new THREE.Vector3( 1.1, 0.5,  2.3)
        ];

        window.addEventListener('keydown', (e) => {
            const key = e.key.toLowerCase();

            if (['w', 'a', 's', 'd', ' '].includes(key)) {
                e.preventDefault();
                this.keys[key] = true;
            }
        });

        window.addEventListener('keyup', (e) => {
            this.keys[e.key.toLowerCase()] = false;
        });

        window.addEventListener('blur', () => {
            this.keys = {};
        });
    }

    approachZero(value, amt) {
        if (value > 0) return Math.max(0, value - amt);
        if (value < 0) return Math.min(0, value + amt);
        return 0;
    }

    isOnRoad(car) {
        if (!this.track) return true;

        for (const corner of this.corners) {
            const worldCorner = corner.clone()
                .applyQuaternion(car.quaternion)
                .add(car.position);

            if (!this.track.isPositionOnTrack(worldCorner)) {
                return false;
            }
        }

        return true;
    }

    wouldHitWall(car, displacement) {
        if (!this.wallMesh || displacement.lengthSq() === 0) {
            return false;
        }

        const direction = displacement.clone().normalize();
        const distance = displacement.length();

        for (const corner of this.corners) {
            const origin = corner.clone()
                .applyQuaternion(car.quaternion)
                .add(car.position);

            this.raycaster.set(origin, direction);
            this.raycaster.far = distance + 0.5;

            const hits = this.raycaster.intersectObject(
                this.wallMesh,
                true
            );

            if (hits.length > 0) {
                return true;
            }
        }

        return false;
    }

    update(car, deltaTime) {
        // Avoiding huge physics steps if the browser freezes
        const dt = Math.min(deltaTime, 0.05);

        const throttle = this.keys.w;
        const brake = this.keys.s;

        // ACCELERATION AND BRAKING
        if (brake) {
            if (this.speed > 0) {
                // S brakes while moving forwards
                this.speed = Math.max(
                    0,
                    this.speed - this.braking * dt
                );
            } else {
                // S reverses once stopped
                this.speed = Math.max(
                    -this.maxReverseSpeed,
                    this.speed - this.retardation * dt
                );
            }
        } else if (throttle) {
            if (this.speed < 0) {
                // W brakes while reversing
                this.speed = Math.min(
                    0,
                    this.speed + this.braking * dt
                );
            } else {
                this.speed = Math.min(
                    this.maxSpeed,
                    this.speed + this.acceleration * dt
                );
            }
        } else {
            // Natural rolling resistance
            this.speed = this.approachZero(
                this.speed,
                this.drag * dt
            );
        }

        // OFF-ROAD PHYSICS
        const onRoad = this.isOnRoad(car);

        if (!onRoad) {
            this.speed *= Math.exp(-2.5 * dt);
        }

        // STEERING
        const steer =
            (this.keys.d ? 1 : 0) -
            (this.keys.a ? 1 : 0);

        const speedRatio = Math.min(
            Math.abs(this.speed) / this.maxSpeed,
            1
        );

        const steeringStrength = 0.15 + speedRatio * 0.85;
        const direction = this.speed < 0 ? -1 : 1;

        car.rotation.y -=
            steer *
            this.steeringRate *
            steeringStrength *
            direction *
            dt;

        // MOVEMENT
        const forward = new THREE.Vector3(0, 0, 1)
            .applyQuaternion(car.quaternion);

        const displacement = forward.multiplyScalar(
            this.speed * dt
        );

        // WALL COLLISION
        if (this.wouldHitWall(car, displacement)) {
            this.speed = 0;
            return;
        }

        car.position.add(displacement);
    }
}
