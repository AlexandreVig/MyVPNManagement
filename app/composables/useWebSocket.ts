import { ref, onUnmounted } from 'vue';
import { toast } from 'vue-sonner';

interface WebSocketMessage {
  type: string;
  data?: any;
  script?: string;
  pid?: number;
}

type MessageHandler = (message: WebSocketMessage) => void;

class WebSocketManager {
  private ws: WebSocket | null = null;
  private isConnected = ref(false);
  private handlers: Set<MessageHandler> = new Set();
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 10;

  constructor() {
    this.connect();
  }

  private connect() {
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const wsUrl = `${protocol}//${window.location.host}/api/ws`;
    
    console.log('[WebSocket Manager] Connecting to:', wsUrl);
    this.ws = new WebSocket(wsUrl);
    
    this.ws.onopen = () => {
      console.log('[WebSocket Manager] Connected');
      this.isConnected.value = true;
      this.reconnectAttempts = 0;
      toast.success('Connected to server');
    };
    
    this.ws.onmessage = (event) => {
      try {
        const message = JSON.parse(event.data);
        console.log('[WebSocket Manager] Received:', message.type);
        
        // Broadcast to all handlers
        this.handlers.forEach(handler => {
          try {
            handler(message);
          } catch (error) {
            console.error('[WebSocket Manager] Handler error:', error);
          }
        });
      } catch (error) {
        console.error('[WebSocket Manager] Failed to parse message:', error);
      }
    };
    
    this.ws.onerror = (error) => {
      console.error('[WebSocket Manager] Error:', error);
    };
    
    this.ws.onclose = () => {
      console.log('[WebSocket Manager] Disconnected');
      this.isConnected.value = false;
      
      if (this.reconnectAttempts < this.maxReconnectAttempts) {
        const delay = Math.min(1000 * Math.pow(2, this.reconnectAttempts), 30000);
        console.log(`[WebSocket Manager] Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts + 1})`);
        
        this.reconnectTimer = setTimeout(() => {
          this.reconnectAttempts++;
          this.connect();
        }, delay);
      } else {
        toast.error('Failed to connect to server after multiple attempts');
      }
    };
  }

  public send(data: any) {
    if (this.ws && this.isConnected.value) {
      this.ws.send(JSON.stringify(data));
    } else {
      console.warn('[WebSocket Manager] Cannot send, not connected');
      toast.error('Not connected to server');
    }
  }

  public subscribe(handler: MessageHandler): () => void {
    this.handlers.add(handler);
    
    // Return unsubscribe function
    return () => {
      this.handlers.delete(handler);
    };
  }

  public getConnectionState() {
    return this.isConnected;
  }

  public disconnect() {
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }
}

// Singleton instance
let wsManager: WebSocketManager | null = null;

export function useWebSocket() {
  // Create singleton instance if it doesn't exist
  if (!wsManager && typeof window !== 'undefined') {
    wsManager = new WebSocketManager();
  }

  const send = (data: any) => {
    wsManager?.send(data);
  };

  const subscribe = (handler: MessageHandler) => {
    if (!wsManager) return () => {};
    return wsManager.subscribe(handler);
  };

  const isConnected = wsManager?.getConnectionState() || ref(false);

  // Clean up on component unmount
  onUnmounted(() => {
    // Don't disconnect the WebSocket, just clean up this component's subscription
    // The WebSocket stays alive for other components
  });

  return {
    send,
    subscribe,
    isConnected
  };
}
