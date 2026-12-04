import * as THREE from "three";

export class Track {
    constructor(trackMesh, wallMesh){
        this.mesh = trackMesh;
        this.wallMesh = wallMesh;

        this.bounds = new THREE.Box3().setFromObject(this.mesh);
        
        this.size = this.bounds.getSize(new THREE.Vector3());
        
        console.log("Track dimentions:", this.size);
    }

    isPositionOnTrack(position){
        const raycaster = new THREE.Raycaster();

        raycaster.set(
            new THREE.Vector3(
                position.x,
                this.bounds.max.y + 100,
                position.z
            ),
            new THREE.Vector3(0, -1, 0)
        );
        const hits = raycaster.intersectObject(this.mesh,false);
        return hits.length>0;

    }
    findRoadPoint() {
        const raycaster = new THREE.Raycaster();
        const attempts = 10000;

        for (let i = 0; i < attempts; i++) {
            const columns = 100;
            const rows = 100;
            const x = THREE.MathUtils.lerp(
                this.bounds.min.x,
                this.bounds.max.x,
                i % columns / columns
            );

            const z = THREE.MathUtils.lerp(
                this.bounds.min.z,
                this.bounds.max.z,
                Math.floor(i / columns) / rows
            );

            raycaster.set(
                new THREE.Vector3(x, this.bounds.max.y + 100, z),
                new THREE.Vector3(0, -1, 0)
            );
            const hits = raycaster.intersectObject(this.mesh, false);
            if (hits.length > 0) {
                console.log("Found road point:", hits[0].point);
                return hits[0].point;
            }
        }
        console.warn("No road point found after", attempts, "attempts");
    }
    showRoadPoint(point, scene) {
        const marker = new THREE.Mesh(
            new THREE.SphereGeometry(3, 16, 16),
            new THREE.MeshBasicMaterial({ color: 0xff0000 })
        );
        //creating a point slightly higher so that i can see
        marker.position.copy(point);
        marker.position.y += 3;

        scene.add(marker);
        return marker;
        
        
    }

    showRoadSamples(scene) {

        const raycaster = new THREE.Raycaster();

        const columns = 30;
        const rows = 30;

        let found = 0;

        for (let x = 0; x < columns; x++) {
            for (let z = 0; z < rows; z++) {

                const worldX = THREE.MathUtils.lerp(
                    this.bounds.min.x,
                    this.bounds.max.x,
                    x / (columns - 1)
                );

                const worldZ = THREE.MathUtils.lerp(
                    this.bounds.min.z,
                    this.bounds.max.z,
                    z / (rows - 1)
                );

                raycaster.set(
                    new THREE.Vector3(
                        worldX,
                        this.bounds.max.y + 100,
                        worldZ
                    ),
                    new THREE.Vector3(0, -1, 0)
                );

                const hits = raycaster.intersectObject(
                    this.mesh,
                    false
                );

                if (hits.length > 0) {

                    const marker = new THREE.Mesh(
                        new THREE.SphereGeometry(2, 8, 8),
                        new THREE.MeshBasicMaterial({
                            color: 0x00ff00
                        })
                    );

                    marker.position.copy(hits[0].point);
                    marker.position.y += 3;

                    scene.add(marker);
                    found++;
                }
            }
        }

        console.log("Road sample markers:", found);
    }

}