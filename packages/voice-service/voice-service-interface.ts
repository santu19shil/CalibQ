// CalibQ Voice Service Interface
// Provider-independent interface for real-time voice AI conversations

export interface VoiceServiceConfig {
  // API configuration
  apiKey: string;
  // Optional: organization ID for enterprise accounts
  organizationId?: string;
  // Voice model/voice selection
  voice: "alloy" | "echo" | "fable" | "nova" | "shimmer" | "verse";
  // Audio format configuration
  audioFormat: {
    // Input format (candidate -> AI)
    input: {
      sampleRate: 24000;
      channels: "mono";
      encoding: "pcm16";
    };
    // Output format (AI -> candidate)
    output: {
      sampleRate: 24000;
      channels: "mono";
      encoding: "pcm16";
    };
  };
  // Turn detection configuration
  turnDetection: {
    // Use server-side VAD (voice activity detection)
    enabled: boolean;
    // Threshold for voice activity (0-1)
    threshold: number;
    // Minimum speech duration in ms
    prefixPaddingMs: 300;
    // Silence duration before turn ends
    silenceDurationMs: 500;
  };
  // Latency tracking
  latencyTracking: {
    enabled: boolean;
    // Track round-trip latency in ms
    trackLatency: boolean;
    // Log latency metrics
    logLatency: (latencyMs: number) => void;
  };
}

// Voice service events
export interface VoiceServiceEvents {
  // Fired when the AI starts speaking
  onSpeaking?: () => void;
  // Fired when the AI finishes speaking
  onSpoken?: () => void;
  // Fired when user speech is detected
  onUserSpeechStart?: () => void;
  // Fired when user speech ends
  onUserSpeechEnd?: () => void;
  // Fired when connection is established
  onConnect?: () => void;
  // Fired when connection drops
  onDisconnect?: (error?: Error) => void;
  // Fired when an error occurs
  onError?: (error: Error) => void;
  // Fired when transcription is received
  onTranscript?: (transcript: string, isFinal: boolean) => void;
  // Fired when AI response audio is received
  onAudioResponse?: (audioBase64: string) => void;
}

// Voice service state
export enum VoiceServiceState {
  DISCONNECTED = "disconnected",
  CONNECTING = "connecting",
  CONNECTED = "connected",
  REconnectING = "reconnecting",
  ERROR = "error",
}

// Voice service interface
export interface VoiceServiceInterface {
  // Initialize the voice service with configuration
  initialize(config: VoiceServiceConfig): Promise<void>;

  // Connect to the voice service
  connect(): Promise<void>;

  // Disconnect from the voice service
  disconnect(): Promise<void>;

  // Check if the service is connected
  isConnected(): boolean;

  // Send user audio input to the AI
  // Returns the number of bytes sent
  sendAudio(audioChunk: Buffer): Promise<number>;

  // Request the AI to speak a response
  speakResponse(text: string): Promise<void>;

  // Interrupt the AI's current speech
  interrupt(): Promise<void>;

  // Get current service state
  getState(): VoiceServiceState;

  // Add event listener
  on(event: keyof VoiceServiceEvents, listener: VoiceServiceEvents[keyof VoiceServiceEvents]): void;

  // Remove event listener
  off(event: keyof VoiceServiceEvents, listener: VoiceServiceEvents[keyof VoiceServiceEvents]): void;
}

// Factory function to create a voice service
export function createVoiceService(
  provider: "openai" | "google" | "deepgram" | "azure" | "custom",
  config?: Partial<VoiceServiceConfig>
): VoiceServiceInterface {
  switch (provider) {
    case "openai":
      return createOpenAIService(config);
    case "google":
      return createGoogleService(config);
    case "deepgram":
      return createDeepgramService(config);
    case "azure":
      return createAzureService(config);
    case "custom":
      throw new Error("Custom voice service not yet implemented");
    default:
      throw new Error(`Unknown voice provider: ${provider}`);
  }
}