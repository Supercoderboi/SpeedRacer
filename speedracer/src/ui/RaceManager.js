import * as THREE from 'three';

export class RaceManager {
    constructor({
        startLinePosition,
        startLineNormal,
        lineWidth = 14,
        totalLaps = 3
    }) {
        this.startLinePosition = startLinePosition.clone();

        this.startLineNormal = startLineNormal.clone().normalize();

        // Direction across the track.
        this.lateral = new THREE.Vector3(
            this.startLineNormal.z,
            0,
            -this.startLineNormal.x
        ).normalize();

        this.lineWidth = lineWidth;
        this.totalLaps = totalLaps;

        this.state = 'ready';
        this.countdown = 3;

        this.elapsed = 0;
        this.lapStart = 0;

        this.currentLap = 1;
        this.lastLap = null;
        this.bestLap = null;

        this.previousDistance = null;

        this.elements = {
            status: document.getElementById('race-status'),
            lap: document.getElementById('current-lap'),
            time: document.getElementById('lap-time'),
            last: document.getElementById('last-lap'),
            best: document.getElementById('best-lap')
        };

        this.updateHUD();
    }

    formatTime(seconds) {
        if (seconds === null) return '--:--.---';

        const minutes = Math.floor(seconds / 60);
        const remaining = seconds % 60;

        return `${String(minutes).padStart(2, '0')}:` +
            remaining.toFixed(3).padStart(6, '0');
    }

    startCountdown() {
        this.state = 'countdown';
        this.countdown = 3;
        this.countdownElapsed = 0;
        this.previousDistance = null;

        this.elements.status.textContent = '3';
    }

    getSignedDistance(position) {
        return position.clone()
            .sub(this.startLinePosition)
            .dot(this.startLineNormal);
    }

    crossedStartLine(previousPosition, currentPosition) {
        const previousDistance = this.getSignedDistance(previousPosition);
        const currentDistance = this.getSignedDistance(currentPosition);
        console.log({
    previousDistance,
    currentDistance,
    state: this.state
});
        // Only detect crossing in the forward direction.
        if (!(previousDistance < 0 && currentDistance >= 0)) {
            return false;
        }

        // Find where the car crossed the plane.
        const t = previousDistance /
            (previousDistance - currentDistance);

        const crossingPoint = previousPosition.clone().lerp(
            currentPosition,
            t
        );

        

        const lateralDistance = Math.abs(
            crossingPoint.clone()
                .sub(this.startLinePosition)
                .dot(this.lateral)
        );

        return lateralDistance <= this.lineWidth / 2;
    }

    handleLineCrossing() {
        if (this.state === 'armed') {
            this.state = 'running';
            this.elapsed = 0;
            this.lapStart = 0;
            this.currentLap = 1;

            this.elements.status.textContent = 'LAP 1';
            this.updateHUD();
            return;
        }

        if (this.state !== 'running') return;

        const lapTime = this.elapsed - this.lapStart;

        this.lastLap = lapTime;

        if (this.bestLap === null || lapTime < this.bestLap) {
            this.bestLap = lapTime;
        }

        if (this.currentLap >= this.totalLaps) {
            this.state = 'finished';
            this.elements.status.textContent = 'FINISHED';
        } else {
            this.currentLap++;
            this.lapStart = this.elapsed;
            this.elements.status.textContent = `LAP ${this.currentLap}`;
        }

        this.updateHUD();
    }

    update(carPosition, deltaTime) {
        if (this.state === 'countdown') {
            this.countdownElapsed += deltaTime;

            const remaining = Math.ceil(
                3 - this.countdownElapsed
            );

            if (remaining > 0) {
                this.elements.status.textContent = remaining;
            } else {
                this.state = 'armed';
                this.elements.status.textContent = 'GO!';
            }
        }

        if (this.state === 'armed' || this.state === 'running') {
            if (this.previousPosition) {
                if (this.crossedStartLine(
                    this.previousPosition,
                    carPosition
                )) {
                    this.handleLineCrossing();
                }
            }
        }

        if (this.state === 'running') {
            this.elapsed += deltaTime;

            this.elements.time.textContent = this.formatTime(
                this.elapsed - this.lapStart
            );
        }

        this.previousPosition = carPosition.clone();

        this.updateHUD();
    }

    updateHUD() {
        this.elements.lap.textContent =
            `${this.currentLap} / ${this.totalLaps}`;

        this.elements.last.textContent =
            this.formatTime(this.lastLap);

        this.elements.best.textContent =
            this.formatTime(this.bestLap);
    }
}