import { useState, useCallback, useRef, useEffect } from 'react';
import { analysisSize, detectPitch } from '@/lib/tuner/pitch-detector';
import { frequencyToNote } from '@/lib/tuner/notes';
import {
  ANALYSIS_INTERVAL_MS,
  createPitchTracker,
  type PitchTracker,
} from '@/lib/tuner/pitch-tracker';
import { pageAudioSession, type Release } from '@/lib/audio/audio-session';

export interface TunerResult {
  note: string;
  octave: number;
  frequency: number;
  cents: number;
  timestamp: number;
}

export interface TunerState {
  isListening: boolean;
  hasPermission: boolean | null;
  error: string | null;
  currentPitch: TunerResult | null;
}

interface UseTunerOptions {
  minDecibels?: number;
  maxDecibels?: number;
  smoothingTimeConstant?: number;
}

export function useTuner(options: UseTunerOptions = {}) {
  const {
    minDecibels = -100,
    maxDecibels = -10,
    smoothingTimeConstant = 0.85,
  } = options;

  const [state, setState] = useState<TunerState>({
    isListening: false,
    hasPermission: null,
    error: null,
    currentPitch: null,
  });

  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const referenceA4Ref = useRef<number>(440);

  const trackerRef = useRef<PitchTracker | null>(null);
  const bufferRef = useRef<Float32Array<ArrayBuffer> | null>(null);
  const lastAnalysisRef = useRef<number>(-Infinity);
  /** Microphone claims on the page's audio session, given back on stop. */
  const microphoneClaimsRef = useRef<Release[]>([]);

  // Runs on every animation frame and analyses every ANALYSIS_INTERVAL_MS
  // (the slack keeps it at every third frame on a 60 Hz display). The
  // detection itself lives in src/lib/tuner/pitch-detector.ts.
  const analyse = useCallback((now: number) => {
    const analyser = analyserRef.current;
    const tracker = trackerRef.current;
    const buffer = bufferRef.current;
    if (!analyser || !tracker || !buffer) return;
    animationFrameRef.current = requestAnimationFrame(analyse);

    if (now - lastAnalysisRef.current < ANALYSIS_INTERVAL_MS - 4) return;
    lastAnalysisRef.current = now;

    analyser.getFloatTimeDomainData(buffer);
    const sampleRate = audioContextRef.current?.sampleRate || 44100;
    const detection = detectPitch(buffer, sampleRate);
    const shown = tracker.update(detection, now);

    setState((prev) => {
      if (!shown) return prev.currentPitch === null ? prev : { ...prev, currentPitch: null };
      if (prev.currentPitch && prev.currentPitch.frequency === shown.frequency) return prev;
      const { note, octave, cents } = frequencyToNote(shown.frequency, referenceA4Ref.current);
      return {
        ...prev,
        currentPitch: {
          note,
          octave,
          frequency: shown.frequency,
          cents,
          timestamp: Date.now(),
        },
      };
    });
  }, []);

  const startListening = useCallback(async () => {
    let releaseMicrophone: Release | null = null;
    try {
      setState((prev) => ({ ...prev, error: null }));

      // Check if getUserMedia is supported
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Microphone not supported in this browser');
      }

      // The microphone wins: the page's audio session leaves playback before
      // the microphone opens (src/lib/audio/audio-session.ts).
      releaseMicrophone = pageAudioSession.microphone();
      microphoneClaimsRef.current.push(releaseMicrophone);

      // Request microphone permission
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
      });

      mediaStreamRef.current = stream;

      // Create audio context
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioContextClass) {
        throw new Error('AudioContext not supported');
      }

      const audioContext = new AudioContextClass();
      audioContextRef.current = audioContext;

      // Resume audio context (required on iOS after user gesture)
      if (audioContext.state === 'suspended') {
        await audioContext.resume();
      }

      // Create analyser: it keeps the most recent fftSize samples, enough for
      // the detector's window (8192 at 44.1 and 48 kHz).
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = analysisSize(audioContext.sampleRate);
      analyser.minDecibels = minDecibels;
      analyser.maxDecibels = maxDecibels;
      analyser.smoothingTimeConstant = smoothingTimeConstant;
      analyserRef.current = analyser;
      bufferRef.current = new Float32Array(analyser.fftSize);
      trackerRef.current = createPitchTracker();
      lastAnalysisRef.current = -Infinity;

      // Connect microphone to analyser
      const source = audioContext.createMediaStreamSource(stream);
      source.connect(analyser);

      setState((prev) => ({
        ...prev,
        isListening: true,
        hasPermission: true,
      }));

      // Start pitch detection
      animationFrameRef.current = requestAnimationFrame(analyse);
    } catch (error) {
      releaseMicrophone?.();
      console.error('Microphone error:', error);

      let errorMessage = 'Failed to access microphone';
      if (error instanceof Error) {
        if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
          errorMessage = 'Microphone permission denied';
        } else if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
          errorMessage = 'No microphone found';
        } else if (error.name === 'NotReadableError' || error.name === 'TrackStartError') {
          errorMessage = 'Microphone is in use by another app';
        } else if (error.name === 'OverconstrainedError') {
          errorMessage = 'Microphone constraints not satisfied';
        } else if (error.name === 'NotSupportedError') {
          errorMessage = 'HTTPS required for microphone access';
        } else {
          errorMessage = error.message;
        }
      }

      setState((prev) => ({
        ...prev,
        error: errorMessage,
        hasPermission: false,
      }));
    }
  }, [minDecibels, maxDecibels, smoothingTimeConstant, analyse]);

  const stopListening = useCallback(() => {
    // Cancel animation frame
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }

    // Stop media stream
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }

    // Close audio context
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }

    analyserRef.current = null;
    bufferRef.current = null;
    trackerRef.current = null;

    microphoneClaimsRef.current.splice(0).forEach((release) => release());

    setState((prev) => ({
      ...prev,
      isListening: false,
      currentPitch: null,
    }));
  }, []);

  const setReferenceFrequency = useCallback((frequency: number) => {
    referenceA4Ref.current = frequency;
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      stopListening();
    };
  }, [stopListening]);

  return {
    ...state,
    startListening,
    stopListening,
    setReferenceFrequency,
  };
}
