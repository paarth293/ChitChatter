/**
 * Audio manager for real-time lip sync & SpeechSynthesis playback
 */

export class AudioManager {
  private audioCtx: AudioContext | null = null;
  private analyserNode: AnalyserNode | null = null;
  private sourceNode: MediaElementAudioSourceNode | null = null;
  private currentAudioElement: HTMLAudioElement | null = null;
  private isProcessing: boolean = false;
  private animationFrameId: number | null = null;
  private onMouthOpenCallback?: (value: number) => void;

  constructor(onMouthOpen?: (value: number) => void) {
    this.onMouthOpenCallback = onMouthOpen;
  }

  public setMouthCallback(callback: (value: number) => void) {
    this.onMouthOpenCallback = callback;
  }

  /**
   * Play audio URL (ElevenLabs clip) with real-time amplitude Web Audio API analysis
   */
  public async playAudioUrl(url: string): Promise<void> {
    this.stopCurrentPlayback();

    return new Promise((resolve, reject) => {
      const audio = new Audio();
      audio.crossOrigin = 'anonymous';
      audio.src = url;
      this.currentAudioElement = audio;

      audio.onended = () => {
        this.stopCurrentPlayback();
        resolve();
      };

      audio.onerror = (err) => {
        this.stopCurrentPlayback();
        reject(err);
      };

      audio.play().then(() => {
        this.setupAudioAnalysis(audio);
      }).catch(err => {
        console.warn('Audio play auto-play blocked or failed:', err);
        reject(err);
      });
    });
  }

  /**
   * Setup Web Audio AnalyserNode to measure amplitude 30-60 times/sec
   */
  private setupAudioAnalysis(audioElement: HTMLAudioElement) {
    try {
      if (!this.audioCtx) {
        const AudioContextClass = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
        this.audioCtx = new AudioContextClass();
      }

      if (this.audioCtx.state === 'suspended') {
        this.audioCtx.resume();
      }

      // Create Analyser
      this.analyserNode = this.audioCtx.createAnalyser();
      this.analyserNode.fftSize = 256;

      // Connect HTML5 Audio Element to Analyser -> Destination
      this.sourceNode = this.audioCtx.createMediaElementSource(audioElement);
      this.sourceNode.connect(this.analyserNode);
      this.analyserNode.connect(this.audioCtx.destination);

      this.isProcessing = true;
      this.startAmplitudeLoop();
    } catch (e) {
      console.warn('Web Audio API setup failed, fallback to estimated mouth motion:', e);
      this.startFallbackChatter(audioElement.duration || 3);
    }
  }

  private startAmplitudeLoop() {
    if (!this.analyserNode || !this.isProcessing) return;

    const dataArray = new Uint8Array(this.analyserNode.frequencyBinCount);

    const update = () => {
      if (!this.isProcessing || !this.analyserNode) return;

      this.analyserNode.getByteFrequencyData(dataArray);
      let sum = 0;
      for (let i = 0; i < dataArray.length; i++) {
        sum += dataArray[i];
      }
      const average = sum / dataArray.length;
      // Map volume 0..128 -> 0.0..1.0 for ParamMouthOpenY
      const normalized = Math.min(1.0, Math.max(0.0, (average / 64)));

      if (this.onMouthOpenCallback) {
        this.onMouthOpenCallback(normalized);
      }

      this.animationFrameId = requestAnimationFrame(update);
    };

    update();
  }

  /**
   * Browser SpeechSynthesis fallback playback + natural mouth chatter animation
   */
  public playBrowserTTS(text: string): Promise<void> {
    this.stopCurrentPlayback();

    return new Promise((resolve) => {
      if (!('speechSynthesis' in window)) {
        console.warn('SpeechSynthesis API not supported in this browser.');
        resolve();
        return;
      }

      window.speechSynthesis.cancel(); // cancel any active speech

      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 1.0;
      utterance.pitch = 1.05;

      // Try to select a friendly female voice if available
      const voices = window.speechSynthesis.getVoices();
      const preferredVoice = voices.find(v => 
        v.lang.startsWith('en') && (v.name.includes('Natural') || v.name.includes('Google') || v.name.includes('Samantha') || v.name.includes('Zira'))
      ) || voices.find(v => v.lang.startsWith('en'));

      if (preferredVoice) {
        utterance.voice = preferredVoice;
      }

      // Estimate speech duration based on text length (~15 chars per sec)
      const estimatedSecs = Math.max(1.5, text.length / 15);

      utterance.onstart = () => {
        this.startFallbackChatter(estimatedSecs);
      };

      utterance.onend = () => {
        this.stopCurrentPlayback();
        resolve();
      };

      utterance.onerror = () => {
        this.stopCurrentPlayback();
        resolve();
      };

      window.speechSynthesis.speak(utterance);
    });
  }

  /**
   * Randomized mouth chatter for speech synthesis
   */
  private startFallbackChatter(durationSecs: number) {
    this.isProcessing = true;
    const startTime = Date.now();

    const update = () => {
      if (!this.isProcessing) return;
      const elapsed = (Date.now() - startTime) / 1000;

      if (elapsed >= durationSecs) {
        this.stopCurrentPlayback();
        return;
      }

      // Sine wave mix for organic mouth opening rhythm
      const mouthVal = Math.max(0, Math.sin(elapsed * 15) * 0.4 + Math.sin(elapsed * 25) * 0.3 + 0.3);
      if (this.onMouthOpenCallback) {
        this.onMouthOpenCallback(mouthVal);
      }

      this.animationFrameId = requestAnimationFrame(update);
    };

    update();
  }

  public stopCurrentPlayback() {
    this.isProcessing = false;
    if (this.animationFrameId !== null) {
      cancelAnimationFrame(this.animationFrameId);
      this.animationFrameId = null;
    }

    if (this.currentAudioElement) {
      this.currentAudioElement.pause();
      this.currentAudioElement = null;
    }

    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }

    if (this.onMouthOpenCallback) {
      this.onMouthOpenCallback(0);
    }
  }
}
