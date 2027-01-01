import { refreshAccessToken } from "@/lib/api/client";
import type { Message, Notification } from "@/types/api";

export interface WsMessageEvent {
  type: "message";
  conversation_id: string;
  message: Message;
}

export interface WsNotificationEvent {
  type: "notification";
  notification: Notification;
}

export interface WsTypingEvent {
  type: "typing";
  conversation_id: string;
  is_typing: boolean;
}

export interface WsReadEvent {
  type: "read";
  conversation_id: string;
  message_ids: string[];
}

/** Server liveness probe, and its first word on every line. Answered with a `pong`; never surfaced to listeners. */
export interface WsPingEvent {
  type: "ping";
}

/** Not from the server: the line was gone and is there again. What was said meanwhile has to be asked for. */
export interface WsBackEvent {
  type: "back";
}

export type WsEvent = WsMessageEvent | WsNotificationEvent | WsTypingEvent | WsReadEvent | WsBackEvent;

type Listener = (event: WsEvent) => void;

const MAX_RECONNECT_DELAY_MS = 15000;
/** Close code the /ws endpoint uses when the access-token cookie is rejected. */
const WS_UNAUTHORIZED = 4401;
/** A token lasts 15 minutes. Refused again sooner than this, one more would not help either. */
const RENEW_AGAIN_AFTER_MS = 10 * 60_000;

class WsClient {
  private ws: WebSocket | null = null;
  private listeners = new Set<Listener>();
  private reconnectAttempts = 0;
  private shouldReconnect = false;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private refreshing = false;
  private renewedAt = 0;
  private wasLost = false;

  connect() {
    if (typeof window === "undefined") return;
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    this.shouldReconnect = true;

    const apiUrl = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:8000";
    const wsUrl = `${apiUrl.replace(/^http/, "ws")}/ws`;
    const ws = new WebSocket(wsUrl);
    this.ws = ws;

    ws.onmessage = (event) => {
      // Not when it opens: the server opens a line also to say why it refuses.
      this.reconnectAttempts = 0;
      if (this.wasLost) {
        this.wasLost = false;
        this.tell({ type: "back" });
      }
      try {
        const data = JSON.parse(event.data) as WsEvent | WsPingEvent;

        // The server pings every 30s and reaps sockets silent for 90s.
        // Answering keeps us registered; it isn't an app event, so it never
        // reaches listeners.
        if (data.type === "ping") {
          this.send({ type: "pong" });
          return;
        }

        this.tell(data);
      } catch {
        // ignore malformed frames
      }
    };

    ws.onclose = (event) => {
      if (!this.shouldReconnect) return;
      this.wasLost = true;

      // 4401 = the server rejected our cookie. Access tokens expire after
      // 15 minutes, so this is normal after a laptop sleeps. Reconnecting
      // on a loop would just be rejected forever, so refresh the token
      // once and only then retry.
      if (event.code === WS_UNAUTHORIZED && Date.now() - this.renewedAt > RENEW_AGAIN_AFTER_MS) {
        this.handleUnauthorized();
        return;
      }

      this.retryLater();
    };
  }

  private retryLater() {
    const delay = Math.min(1000 * 2 ** this.reconnectAttempts, MAX_RECONNECT_DELAY_MS);
    this.reconnectAttempts += 1;
    this.reconnectTimer = setTimeout(() => this.connect(), delay);
  }

  /** Refresh the session, then retry once. Gives up if that fails. */
  private async handleUnauthorized() {
    if (this.refreshing) return;
    this.refreshing = true;

    // The same renewal as every other request: a second one of its own used
    // to end the login of people who were only reading.
    const renewal = await refreshAccessToken();
    this.refreshing = false;
    if (!this.shouldReconnect) return;

    if (renewal === "ended") {
      // Genuinely signed out — stop. AuthContext calls connect() again
      // on the next successful login.
      this.shouldReconnect = false;
      return;
    }
    if (renewal === "renewed") {
      this.renewedAt = Date.now();
      this.connect();
      return;
    }
    // "unreachable" is a brief outage: back off and retry.
    this.retryLater();
  }

  private tell(event: WsEvent) {
    this.listeners.forEach((listener) => listener(event));
  }

  disconnect() {
    this.shouldReconnect = false;
    // Whoever logs in next loads everything anyway.
    this.wasLost = false;
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    this.ws?.close();
    this.ws = null;
  }

  on(listener: Listener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  /** Fire-and-forget client→server frame. No-ops unless the socket is open. */
  send(payload: Record<string, unknown>) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }
}

export const wsClient = new WsClient();
