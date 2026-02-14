import { useState, useRef, useEffect } from 'react';
import { HandTrackingService, HandPositions } from '../services/handTracking';
import { AudioSynthesisService } from '../services/audioSynthesis';
import { ThreeVisualization } from './ThreeVisualization';
import { Hand } from 'lucide-react';

export function VirtualTheremin() {
  const [isStarted, setIsStarted] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [frequency, setFrequency] = useState(440);
  const [volume, setVolume] = useState(0);
  const [handPositions, setHandPositions] = useState<HandPositions>({
    leftHandY: null,
    rightHandX: null
  });

  const videoRef = useRef<HTMLVideoElement>(null);
  const handTrackingRef = useRef<HandTrackingService | null>(null);
  const audioSynthesisRef = useRef<AudioSynthesisService | null>(null);
  const smoothedPositionsRef = useRef<HandPositions>({
    leftHandY: null,
    rightHandX: null
  });
  const animationFrameRef = useRef<number | null>(null);

  const smoothPosition = (current: number | null, target: number | null, smoothingFactor = 0.15): number | null => {
    if (target === null) return current;
    if (current === null) return target;
    return current + (target - current) * smoothingFactor;
  };

  const startExperience = async () => {
    setIsLoading(true);
    setError(null);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 1280, height: 720 }
      });

      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }

      handTrackingRef.current = new HandTrackingService();
      await handTrackingRef.current.initialize(videoRef.current!);

      audioSynthesisRef.current = new AudioSynthesisService();
      await audioSynthesisRef.current.initialize();

      const targetPositionsRef = { current: { leftHandY: null, rightHandX: null } as HandPositions };

      handTrackingRef.current.startTracking((positions: HandPositions) => {
        targetPositionsRef.current = positions;

        if (audioSynthesisRef.current) {
          audioSynthesisRef.current.setVolume(positions.leftHandY);
          audioSynthesisRef.current.setPitch(positions.rightHandX);

          setFrequency(audioSynthesisRef.current.getCurrentFrequency());
          setVolume(audioSynthesisRef.current.getCurrentVolume());
        }
      });

      const updateSmoothedPositions = () => {
        smoothedPositionsRef.current = {
          leftHandY: smoothPosition(
            smoothedPositionsRef.current.leftHandY,
            targetPositionsRef.current.leftHandY,
            0.2
          ),
          rightHandX: smoothPosition(
            smoothedPositionsRef.current.rightHandX,
            targetPositionsRef.current.rightHandX,
            0.2
          )
        };

        setHandPositions({ ...smoothedPositionsRef.current });
        animationFrameRef.current = requestAnimationFrame(updateSmoothedPositions);
      };

      updateSmoothedPositions();
      setIsStarted(true);
    } catch (err) {
      console.error('Error starting theremin:', err);
      setError('Failed to start. Please allow camera access and try again.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      if (handTrackingRef.current) {
        handTrackingRef.current.destroy();
      }
      if (audioSynthesisRef.current) {
        audioSynthesisRef.current.destroy();
      }
      if (videoRef.current?.srcObject) {
        const tracks = (videoRef.current.srcObject as MediaStream).getTracks();
        tracks.forEach(track => track.stop());
      }
    };
  }, []);

  return (
    <div className="relative w-full h-screen overflow-hidden bg-[#0a0a0a]">
      <ThreeVisualization frequency={frequency} volume={volume} />

      <video
        ref={videoRef}
        className="absolute top-4 right-4 w-64 h-48 rounded-lg border-2 border-gray-700 object-cover transform -scale-x-100"
        playsInline
        muted
      />

      {isStarted && (
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          <div className="relative w-[600px] h-[400px]">
            <div className="absolute inset-0 flex gap-8">
              <div className="flex-1 relative border-2 border-cyan-500/30 rounded-lg bg-cyan-500/5 backdrop-blur-sm overflow-hidden">
                <div className="absolute top-2 left-2 text-cyan-400 text-xs font-light">VOLUME</div>
                <div className="absolute bottom-2 left-2 text-cyan-400/50 text-[10px]">QUIET</div>
                <div className="absolute top-2 left-2 text-cyan-400/50 text-[10px] mt-4">LOUD</div>

                <div className="absolute inset-0 flex flex-col justify-between p-2">
                  {[...Array(8)].map((_, i) => (
                    <div key={i} className="h-px bg-cyan-500/20" />
                  ))}
                </div>

                {handPositions.leftHandY !== null && (
                  <div
                    className="absolute left-1/2 transform -translate-x-1/2"
                    style={{ bottom: `${handPositions.leftHandY * 100}%` }}
                  >
                    <div className="relative">
                      <div className="w-12 h-12 rounded-full bg-cyan-400/20 border-2 border-cyan-400 flex items-center justify-center animate-pulse">
                        <Hand className="w-6 h-6 text-cyan-400" />
                      </div>
                      <div className="absolute inset-0 rounded-full bg-cyan-400/30 blur-xl animate-pulse" />
                    </div>
                  </div>
                )}
              </div>

              <div className="flex-1 relative border-2 border-blue-500/30 rounded-lg bg-blue-500/5 backdrop-blur-sm overflow-hidden">
                <div className="absolute top-2 left-2 text-blue-400 text-xs font-light">PITCH</div>
                <div className="absolute top-2 left-2 text-blue-400/50 text-[10px] mt-4">LOW</div>
                <div className="absolute top-2 right-2 text-blue-400/50 text-[10px] mt-4">HIGH</div>

                <div className="absolute inset-0 flex justify-between p-2">
                  {[...Array(8)].map((_, i) => (
                    <div key={i} className="w-px bg-blue-500/20" />
                  ))}
                </div>

                {handPositions.rightHandX !== null && (
                  <div
                    className="absolute top-1/2 transform -translate-y-1/2"
                    style={{ left: `${handPositions.rightHandX * 100}%` }}
                  >
                    <div className="relative">
                      <div className="w-12 h-12 rounded-full bg-blue-400/20 border-2 border-blue-400 flex items-center justify-center animate-pulse">
                        <Hand className="w-6 h-6 text-blue-400" />
                      </div>
                      <div className="absolute inset-0 rounded-full bg-blue-400/30 blur-xl animate-pulse" />
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {!isStarted && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/80 backdrop-blur-sm z-50">
          <div className="text-center space-y-6 px-6 max-w-md">
            <div className="flex justify-center">
              <div className="w-20 h-20 rounded-full bg-gradient-to-br from-cyan-400 to-blue-500 flex items-center justify-center">
                <Hand className="w-10 h-10 text-white" />
              </div>
            </div>

            <h1 className="text-4xl font-light text-white tracking-wide">
              Virtual Theremin
            </h1>

            <p className="text-gray-300 text-sm leading-relaxed">
              Use your hands to create music in real-time:
              <br />
              <span className="text-cyan-400">Left hand (vertical)</span> controls volume
              <br />
              <span className="text-blue-400">Right hand (horizontal)</span> controls pitch
            </p>

            <button
              onClick={startExperience}
              disabled={isLoading}
              className="px-8 py-4 bg-gradient-to-r from-cyan-500 to-blue-500 text-white font-medium rounded-lg
                       hover:from-cyan-400 hover:to-blue-400 transition-all duration-300
                       disabled:opacity-50 disabled:cursor-not-allowed shadow-lg hover:shadow-cyan-500/50"
            >
              {isLoading ? 'Initializing...' : 'START AUDIO EXPERIENCE'}
            </button>

            {error && (
              <p className="text-red-400 text-sm">{error}</p>
            )}
          </div>
        </div>
      )}

      {isStarted && (
        <div className="absolute bottom-8 left-8 space-y-4">
          <div className="bg-black/60 backdrop-blur-sm rounded-lg p-4 border border-gray-700">
            <div className="space-y-3">
              <div className="flex items-center space-x-3">
                <div className="w-3 h-3 rounded-full bg-cyan-400" />
                <span className="text-gray-300 text-sm font-light">Left Hand (Volume)</span>
              </div>
              <div className="w-48 h-2 bg-gray-700 rounded-full overflow-hidden">
                <div
                  className="h-full bg-gradient-to-r from-cyan-400 to-cyan-500 transition-all duration-150"
                  style={{ width: `${volume * 100}%` }}
                />
              </div>
            </div>
          </div>

          <div className="bg-black/60 backdrop-blur-sm rounded-lg p-4 border border-gray-700">
            <div className="space-y-3">
              <div className="flex items-center space-x-3">
                <div className="w-3 h-3 rounded-full bg-blue-400" />
                <span className="text-gray-300 text-sm font-light">Right Hand (Pitch)</span>
              </div>
              <div className="text-2xl font-light text-white">
                {Math.round(frequency)} Hz
              </div>
            </div>
          </div>
        </div>
      )}

      {isStarted && (
        <div className="absolute top-4 left-4 bg-black/60 backdrop-blur-sm rounded-lg p-4 border border-gray-700">
          <h2 className="text-white font-light text-lg mb-2">Guide</h2>
          <div className="text-gray-300 text-xs space-y-1">
            <p>🎵 Move hands within camera view</p>
            <p>↕️ Left hand up/down = Louder/Quieter</p>
            <p>↔️ Right hand left/right = Lower/Higher pitch</p>
          </div>
        </div>
      )}
    </div>
  );
}
