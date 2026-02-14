import { HandLandmarker, FilesetResolver, HandLandmarkerResult } from '@mediapipe/tasks-vision';

export interface HandPositions {
  leftHandY: number | null;
  rightHandX: number | null;
}

export class HandTrackingService {
  private handLandmarker: HandLandmarker | null = null;
  private videoElement: HTMLVideoElement | null = null;
  private animationFrameId: number | null = null;
  private onUpdateCallback: ((positions: HandPositions) => void) | null = null;

  async initialize(videoElement: HTMLVideoElement): Promise<void> {
    this.videoElement = videoElement;

    const vision = await FilesetResolver.forVisionTasks(
      'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.0/wasm'
    );

    this.handLandmarker = await HandLandmarker.createFromOptions(vision, {
      baseOptions: {
        modelAssetPath: 'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task',
        delegate: 'GPU'
      },
      runningMode: 'VIDEO',
      numHands: 2,
      minHandDetectionConfidence: 0.5,
      minHandPresenceConfidence: 0.5,
      minTrackingConfidence: 0.5
    });
  }

  startTracking(onUpdate: (positions: HandPositions) => void): void {
    this.onUpdateCallback = onUpdate;
    this.detectHands();
  }

  private detectHands = (): void => {
    if (!this.handLandmarker || !this.videoElement) return;

    const startTimeMs = performance.now();
    const results: HandLandmarkerResult = this.handLandmarker.detectForVideo(
      this.videoElement,
      startTimeMs
    );

    const positions = this.extractHandPositions(results);
    if (this.onUpdateCallback) {
      this.onUpdateCallback(positions);
    }

    this.animationFrameId = requestAnimationFrame(this.detectHands);
  };

  private extractHandPositions(results: HandLandmarkerResult): HandPositions {
    const positions: HandPositions = {
      leftHandY: null,
      rightHandX: null
    };

    if (!results.landmarks || results.landmarks.length === 0) {
      return positions;
    }

    for (let i = 0; i < results.landmarks.length; i++) {
      const landmarks = results.landmarks[i];
      const handedness = results.handedness[i];

      if (!landmarks || landmarks.length === 0 || !handedness || handedness.length === 0) {
        continue;
      }

      const wrist = landmarks[0];
      const label = handedness[0].categoryName;

      if (label === 'Left') {
        positions.leftHandY = 1 - wrist.y;
      } else if (label === 'Right') {
        positions.rightHandX = wrist.x;
      }
    }

    return positions;
  }

  stopTracking(): void {
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }
  }

  destroy(): void {
    this.stopTracking();
    if (this.handLandmarker) {
      this.handLandmarker.close();
      this.handLandmarker = null;
    }
  }
}
