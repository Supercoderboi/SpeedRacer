
import * as THREE from 'three';

//Okay.. so ima rewrite the entire code to intergrate rapier cus it can do a lotta stufffff
export class VehiclePhysics {
    constructor(world,RAPIER, car) {
        this.world = world;
        this.RAPIER = RAPIER;

        this.fixedDt = 1 / 60;
        this.accumulator = 0;

        this.maxSpeed = 85;
        this.maxReverseSpeed = 12;
        this.acceleration = 28;
        this.braking = 65;
        this.retardation = 20;
        this.drag = 5;

        this.steeringRate = 1.6;

        this.keys = {};

        //finding da car dimbentions and centre

        car.updateMatrixWorld(true);

        const bounds = new THREE.Box3().setFromObject(car);
        const size  = bounds.getSize(new THREE.Vector3());
        const center = bounds.getCenter(new THREE.Vector3());

        const half = size.multiplyScalar(0.5);

        //collider ooffset to the cars origin

        const offset = center.sub(car.position).applyQuaternion(car.quaternion.clone().invert());

        //dynamic chasis

        const bodyDesc = RAPIER.RigidBodyDesc.dynamic().setTranslation(
            car.position.x,
            car.position.y,
            car.position.z
        ).setRotation({
            x: car.quaternion.x,
            y: car.quaternion.y,
            z: car.quaternion.z,
            w: car.quaternion.w
        }).setLinearDamping(0.15).setAngularDamping(2);

        this.body = this.world.createRigidBody(bodyDesc);

        //approx the car with a box collider
        this.chasisHalf = new THREE.Vector3(
            Math.max(half.x * 0.85, 0.5),
            Math.max(half.y, 0.25),
            Math.max(half.z * 0.85, 1)
        );

        this.chasisOffset = offset.clone();


        // const colliderDesc = RAPIER.ColliderDesc.cuboid(
        //     this.chasisHalf.x,
        //     this.chasisHalf.y,
        //     this.chasisHalf.z
        // ).setTranslation(
        //     this.chasisOffset.x,
        //     this.chasisOffset.y,
        //     this.chasisOffset.z
        // ).setMass(770).setFriction(1).setRestitution(0);

        const colliderDesc = RAPIER.ColliderDesc.cuboid(
            this.chasisHalf.x,
            this.chasisHalf.y,
            this.chasisHalf.z
        )
        .setTranslation(
            this.chasisOffset.x,
            this.chasisOffset.y,
            this.chasisOffset.z
        )
        .setMass(770)
        .setFriction(0)
        .setRestitution(0);

        this.world.createCollider(colliderDesc, this.body);

        



        //i believe that i could make suspension fr this shii, (writing dis the say before ma math exam XD)

        //suspension mounting pos
        const wheelX = half.x*0.72;
        const wheelZ = half.z*0.72;
        const wheelY = this.chasisOffset.y - this.chasisHalf.y + 0.05;

        this.wheels = [
            new THREE.Vector3(-wheelX, wheelY, -wheelZ),
            new THREE.Vector3(wheelX, wheelY, -wheelZ),
            new THREE.Vector3(-wheelX,wheelY,wheelZ),
            new THREE.Vector3(wheelX,wheelY,wheelZ)
        ];

        //suspension tuning (this shii is js like physical, there wont be any visual changes)
        this.restLength = 0.65;
        this.maxSuspensionLength = 1.1;

        this.springStrength = 8000;
        this.springDamping = 1400;
        this.maxSpringForce = 5000;

        //tyre grip
        this.grip = 5;
        this.groundedWheels =0;


        //hokay, controls now

        window.addEventListener('keydown', (e)=>{
            const key = e.key.toLowerCase();

            if(['w','a','s','d'].includes(key)){
                e.preventDefault();
                this.keys[key] = true;
            }
        });

        window.addEventListener('keyup', (e)=>{
            this.keys[e.key.toLowerCase()] =false;
        })

        window.addEventListener('blur', ()=>{
            this.keys = {};
        })

    }

    
updateSuspension(dt) {
    const rotation = this.body.rotation();

    const quaternion = new THREE.Quaternion(
        rotation.x,
        rotation.y,
        rotation.z,
        rotation.w
    );

    const down = new THREE.Vector3(0, -1, 0)
        .applyQuaternion(quaternion);

    const bodyPosition = this.body.translation();
    const linearVelocity = this.body.linvel();
    const angularVelocity = this.body.angvel();

    const linear = new THREE.Vector3(
        linearVelocity.x,
        linearVelocity.y,
        linearVelocity.z
    );

    const angular = new THREE.Vector3(
        angularVelocity.x,
        angularVelocity.y,
        angularVelocity.z
    );

    this.groundedWheels = 0;

    for (const wheel of this.wheels) {
        const worldWheel = wheel.clone()
            .applyQuaternion(quaternion)
            .add(new THREE.Vector3(
                bodyPosition.x,
                bodyPosition.y,
                bodyPosition.z
            ));

        const ray = new this.RAPIER.Ray(
            {
                x: worldWheel.x,
                y: worldWheel.y,
                z: worldWheel.z
            },
            {
                x: down.x,
                y: down.y,
                z: down.z
            }
        );

        const hit = this.world.castRayAndGetNormal(
            ray,
            this.maxSuspensionLength,
            true,
            undefined,
            undefined,
            undefined,
            this.body
        );

        if (!hit) continue;

        const distance = hit.timeOfImpact;

        if (distance > this.restLength) continue;

        this.groundedWheels++;

        const compression = this.restLength - distance;

        // Calculate velocity at the wheel mounting point.
        const radius = worldWheel.clone().sub(
            new THREE.Vector3(
                bodyPosition.x,
                bodyPosition.y,
                bodyPosition.z
            )
        );

        const pointVelocity = linear.clone().add(
            angular.clone().cross(radius)
        );

        const suspensionVelocity = pointVelocity.dot(down);

        // Spring + damper.
        let springForce =
            compression * this.springStrength +
            suspensionVelocity * this.springDamping;

        springForce = THREE.MathUtils.clamp(
            springForce,
            0,
            this.maxSpringForce
        );

        const impulse = {
            x: -down.x * springForce * dt,
            y: -down.y * springForce * dt,
            z: -down.z * springForce * dt
        };

        this.body.applyImpulseAtPoint(
            impulse,
            {
                x: worldWheel.x,
                y: worldWheel.y,
                z: worldWheel.z
            },
            true
        );
    }
}


    applyControls(dt) {
        const velocity = this.body.linvel();
       
        const rotation = this.body.rotation();

        const quaternion = new THREE.Quaternion(
            rotation.x,
            rotation.y,
            rotation.z,
            rotation.w
        )

        const forward = new THREE.Vector3(0,0,1).applyQuaternion(quaternion);
        const forwardSpeed = velocity.x * forward.x + velocity.y * forward.y +velocity.z * forward.z;
        const mass = this.body.mass();

        //accel and reverse

        if(this.keys.w) {
            if(forwardSpeed < -0.5){
                //brake while reversing
                this.body.applyImpulse({
                    x: forward.x * mass * this.braking * dt,
                    y: 0,
                    z: forward.z * mass * this.braking * dt
                }, true);
            }else if(forwardSpeed < this.maxSpeed){
                this.body.applyImpulse({
                    x:forward.x * mass*this.acceleration * dt,
                    y:0,
                    z: forward.z * mass * this.acceleration * dt
                }, true);
            }
        }else if(this.keys.s) {
            if(forwardSpeed > 0.5) {
                //braking bad lol forwards
                this.body.applyImpulse({
                    x:-forward.x * mass * this.braking*dt,
                    y:0,
                    z:-forward.z * mass * this.braking * dt 
                },true);
            }else if(forwardSpeed > -this.maxReverseSpeed){
                //reverse
                this.body.applyImpulse({
                    x: -forward.x * mass * this.retardation * dt,
                    y: 0,
                    z: -forward.z * mass * this.retardation * dt  
                },true);
            }
        }else {
            //rolling resistence
            const horizontal = new THREE.Vector3(
                velocity.x, 0, velocity.z
            );

            if (horizontal.lengthSq() > 0.01) {
                horizontal.normalize().multiplyScalar(
                    -mass * this.drag * dt
                );

                this.body.applyImpulse({
                    x: horizontal.x,
                    y: 0,
                    z: horizontal.z
                }, true);
            }
        }

        // Steering and tyre grip

        const steer =
            (this.keys.a ? 1 : 0) -
            (this.keys.d ? 1 : 0);

        // Car's right direction
        const right = new THREE.Vector3(1, 0, 0)
            .applyQuaternion(quaternion);

        // Current sideways velocity
        const lateralSpeed = velocity.x * right.x +
                            velocity.y * right.y +
                            velocity.z * right.z;

        // Apply tyre grip to reduce sideways sliding
        const grip = 8;

        this.body.applyImpulse({
            x: -right.x * lateralSpeed * mass * grip * dt,
            y: -right.y * lateralSpeed * mass * grip * dt,
            z: -right.z * lateralSpeed * mass * grip * dt
        }, true);


        // Steering depends on speed
        const speed = Math.abs(forwardSpeed);

        // Maximum steering response
        const targetYawRate = steer * Math.min(speed * 0.12, 1.8);

        // Gradually change the car's turning rate
        const angularVelocity = this.body.angvel();

        const steeringResponse = Math.min(6 * dt, 1);

        this.body.setAngvel({
            x: angularVelocity.x,
            y: THREE.MathUtils.lerp(
                angularVelocity.y,
                targetYawRate,
                steeringResponse
            ),
            z: angularVelocity.z
        }, true);
    }
    update(car, deltaTime) {
        // fixed da timestep for more stable physics
        this.accumulator += Math.min(deltaTime, 0.1);

        while (this.accumulator >= this.fixedDt) {
            this.updateSuspension(this.fixedDt);
            this.applyControls(this.fixedDt);
            this.world.step();

            this.accumulator -= this.fixedDt;
        }

        // copy the physics body's transform to the Three.js model
        const position = this.body.translation();
        const rotation = this.body.rotation();

        car.position.set(position.x, position.y, position.z);
        car.quaternion.set(
            rotation.x,
            rotation.y,
            rotation.z,
            rotation.w
        );

        // Calculate actual forward speed.
        const velocity = this.body.linvel();

        const forward = new THREE.Vector3(0, 0, 1)
            .applyQuaternion(car.quaternion);

        const forwardSpeed =
            velocity.x * forward.x +
            velocity.y * forward.y +
            velocity.z * forward.z;

        // Animate the wheels.
        car.userData.updateWheels?.(
            forwardSpeed,
            deltaTime
        );
    }

}



/*

old code fr my reference and ccopy pasting
export class VehiclePhysics {
    constructor(track,RAPIER, wallMesh) {
        this.world = world;
        this.RAPIER = RAPIER;

        this.fixedDt = 1/60;
        this.accumulator = 0;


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
*/