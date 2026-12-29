// CalibQ OpenAI Realtime Service Implementation
// Provider-specific implementation for OpenAI Realtime API

import { VoiceServiceInterface, VoiceServiceConfig, VoiceServiceEvents, VoiceServiceState } from "./voice-service-interface";

// OpenAI Realtime API configuration
const DEFAULT_CONFIG: Partial<VoiceServiceConfig> = {
  voice: "alloy",
  audioFormat: {
    input: {
      sampleRate: 24000,
      channels: "mono",
      encoding: "pcm16",
    },
    output: {
      sampleRate: 24000,
      channels: "mono",
      encoding: "pcm16",
    },
  },
  turnDetection: {
    enabled: true,
    threshold: 0.5,
    prefixPaddingMs: 300,
    silenceDurationMs: 500,
  },
  latencyTracking: {
    enabled: true,
    trackLatency: true,
    logLatency: () => {},
  },
};

class OpenAIRealtimeService implements VoiceServiceInterface {
  private config: Partial<VoiceServiceConfig>;
  private state: VoiceServiceState = VoiceServiceState.DISCONNECTED;
  private ws: WebSocket | null = null;
  private voice: string = "alloy";
  private inputAudioFormat: { sampleRate: number; channels: string; encoding: string } = {
    sampleRate: 24000,
    channels: "mono",
    encoding: "pcm16",
  };
  private outputAudioFormat: { sampleRate: number; channels: string; encoding: string } = {
    sampleRate: 24000,
    channels: "mono",
    encoding: "pcm16",
  };
  private turnDetection: {
    enabled: boolean;
    threshold: number;
    prefixPaddingMs: number;
    silenceDurationMs: number;
  } = {
    enabled: true,
    threshold: 0.5,
    prefixPaddingMs: 300,
    silenceDurationMs: 500,
  };
  private eventListeners: Map<string, Array<(...args: any[]) => void>> = new Map();
  private audioBuffer: Buffer = Buffer.alloc(0);
  private responseInProgress = false;
  private latencySamples: number[] = [];
  private lastAudioTime = 0;
  private lastInputTime = 0;

  constructor(config: Partial<VoiceServiceConfig> = {}) {
    // Merge config with defaults
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.voice = this.config.voice || "alloy";
    this.inputAudioFormat = this.config.audioFormat?.input || this.inputAudioFormat;
    this.outputAudioFormat = this.config.audioFormat?.output || this.outputAudioFormat;
    this.turnDetection = { ...this.turnDetection, ...this.config.turnDetection };
  }

  // Initialize the service
  async initialize(): Promise<void> {
    // Configuration is set in constructor
    console.log("OpenAI Realtime service initialized");
  }

  private configureSession(): void {
    this.ws?.send(JSON.stringify({
      type: "session.update",
      session: {
        modalities: ["text", "audio"],
        input_audio_format: this.inputAudioFormat.encoding,
        output_audio_format: this.outputAudioFormat.encoding,
      },
    }));
  }

  private logLatency(latencyMs: number, _event: string): void {
    this.config.latencyTracking?.logLatency(latencyMs);
  }

  // Connect to the OpenAI Realtime API
  async connect(): Promise<void> {
    if (this.state === VoiceServiceState.CONNECTED) {
      return;
    }

    this.state = VoiceServiceState.CONNECTING;
    this.emit("connecting");

    try {
      // Build WebSocket URL with query parameters
      const wsUrl = `wss://api.openai.com/v1/realtime?model=gpt-realtime&voice=${this.voice}`;

      this.ws = new WebSocket(wsUrl);

      // Set up WebSocket event handlers
      this.ws.onopen = () => {
        this.state = VoiceServiceState.CONNECTED;
        this.emit("connect");
        this.configureSession();
      };

      this.ws.onmessage = (event) => this.handleMessage(event.data as string);

      this.ws.onclose = () => {
        this.state = VoiceServiceState.DISCONNECTED;
        this.emit("disconnect");
        // Attempt reconnection
        if (this.config.latencyTracking?.enabled) {
          this.logLatency(0, "disconnect");
        }
        setTimeout(() => {
          if (this.state !== VoiceServiceState.DISCONNECTED) {
            this.state = VoiceServiceState.REconnectING;
            this.emit("reconnecting");
            this.connect();
          }
        }, 1000);
      };

      this.ws.onerror = (error) => {
        this.state = VoiceServiceState.ERROR;
        this.emit("error", error);
      };
    } catch (error) {
      this.state = VoiceServiceState.ERROR;
      this.emit("error", error as Error);
    }
  }

  // Disconnect from the service
  async disconnect(): Promise<void> {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.state = VoiceServiceState.DISCONNECTED;
    this.emit("disconnect");
  }

  // Check if connected
  isConnected(): boolean {
    return this.state === VoiceServiceState.CONNECTED && this.ws?.readyState === WebSocket.OPEN;
  }

  // Send user audio input to the AI
  async sendAudio(audioChunk: Buffer): Promise<number> {
    if (!this.isConnected()) {
      throw new Error("Voice service not connected");
    }

    // Encode audio as base64
    const audioBase64 = audioChunk.toString("base64");

    // Send input audio buffer append event
    const event = {
      type: "input_audio_buffer.append",
      audio: audioBase64,
    };

    this.ws?.send(JSON.stringify(event));

    // Track latency
    const now = Date.now();
    if (this.config.latencyTracking?.enabled) {
      this.latencySamples.push(now - this.lastInputTime);
      if (this.latencySamples.length > 100) {
        this.latencySamples.shift();
      }
      this.lastInputTime = now;
    }

    return audioChunk.length;
  }

  // Request the AI to speak a response
  async speakResponse(text: string): Promise<void> {
    if (!this.isConnected()) {
      throw new Error("Voice service not connected");
    }

    this.responseInProgress = true;
    this.emit("speaking");

    // Create a response event
    const event = {
      type: "response.create",
      response: {
        modalities: ["text", "audio"],
        instructions: text,
        voice: this.voice,
        // Turn detection settings
        turn_detection: this.turnDetectionEnabled()
          ? {
              type: "server_vad",
              threshold: this.turnDetection.threshold,
              prefix_padding_ms: this.turnDetection.prefixPaddingMs,
              silence_duration_ms: this.turnDetection.silenceDurationMs,
            }
          : undefined,
      },
    };

      this.ws?.send(JSON.stringify(event));

    // Response audio and transcript events are handled by the WebSocket listener.
  }

  // Interrupt the AI's current speech
  async interrupt(): Promise<void> {
    if (!this.isConnected()) {
      throw new Error("Voice service not connected");
    }

    // Send empty input to truncate the response
    this.ws?.send(JSON.stringify({
      type: "input_audio_buffer.commit",
    }));

    // Send response cancellation
    this.ws?.send(JSON.stringify({
      type: "response.cancel",
    }));

    this.responseInProgress = false;
    this.emit("spoken");
  }

  // Get current service state
  getState(): VoiceServiceState {
    return this.state;
  }

  // Add event listener
  on(event: string, listener: (...args: any[]) => void): void {
    if (!this.eventListeners.has(event)) {
      this.eventListeners.set(event, []);
    }
    this.eventListeners.get(event)!.push(listener);
  }

  // Remove event listener
  off(event: string, listener: (...args: any[]) => void): void {
    const listeners = this.eventListeners.get(event);
    if (listeners) {
      this.eventListeners.set(event, listeners.filter(l => l !== listener));
    }
  }

  // Emit an event to all listeners
  private emit(event: string, ...args: any[]): void {
    const listeners = this.eventListeners.get(event);
    if (listeners) {
      listeners.forEach(listener => listener(...args));
    }
  }

  // Handle WebSocket messages
  private handleMessage(data: string): void {
    try {
      const message = JSON.parse(data);
      this.processMessage(message);
    } catch (e) {
      console.error("Failed to parse WebSocket message:", e);
    }
  }

  // Process a received message
  private processMessage(message: any): void {
    const type = message.type;

    switch (type) {
      case "session.updated": {
        // Session configuration acknowledged
        break;
      }

      case "response.text.delta": {
        // Partial text response
        const transcript = message.delta;
        this.emit("onTranscript", transcript, false);
        break;
      }

      case "response.text.done": {
        // Final text response
        const transcript = message.transcript;
        this.emit("onTranscript", transcript, true);
        this.responseInProgress = false;
        this.emit("spoken");
        break;
      }

      case "response.audio.delta": {
        // Audio response chunk
        const audioBase64 = message.audio;
        this.emit("onAudioResponse", audioBase64);
        this.trackLatency();
        break;
      }

      case "response.done": {
        // Response complete
        this.responseInProgress = false;
        this.emit("spoken");
        break;
      }

      case "error": {
        const error = new Error(message.message || "Unknown error");
        this.emit("error", error);
        break;
      }

      case "input_audio_buffer.speech_started": {
        // User speech detected
        this.emit("onUserSpeechStart");
        break;
      }

      case "input_audio_buffer.speech_stopped": {
        // User speech ended
        this.emit("onUserSpeechEnd");
        break;
      }

      default:
        // console.log("Unhandled message type:", type);
        break;
    }
  }

  // Check if turn detection is enabled
  private turnDetectionEnabled(): boolean {
    return this.turnDetection.enabled;
  }

  // Track latency
  private trackLatency(): void {
    if (this.config.latencyTracking?.enabled) {
      const now = Date.now();
      const latency = now - this.lastInputTime;
      this.latencySamples.push(latency);
      if (this.latencySamples.length > 100) {
        this.latencySamples.shift();
      }
      this.lastInputTime = now;
      this.config.latencyTracking?.logLatency(
        this.latencySamples.reduce((a, b) => a + b, 0) / this.latencySamples.length
      );
    }
  }
}

// Create OpenAI service instance
let openAIServiceInstance: OpenAIRealtimeService | null = null;

export function createOpenAIService(config: Partial<VoiceServiceConfig> = {}): OpenAIRealtimeService {
  openAIServiceInstance = new OpenAIRealtimeService(config);
  return openAIServiceInstance;
}

// Get the singleton OpenAI service instance
export function getOpenAIService(): OpenAIRealtimeService | null {
  return openAIServiceInstance;
}

// Export the factory function as the main interface export
export default createOpenAIService;

// Export types for use by other modules
export type {
  VoiceServiceInterface,
  VoiceServiceConfig,
  VoiceServiceEvents,
  VoiceServiceState,
};
