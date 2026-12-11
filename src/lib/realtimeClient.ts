// Ultra-lightweight native WebSocket realtime client for Cloudflare Workers + Durable Objects
// - Zero-cost 'ping'/'pong' heartbeat (handled by DO WebSocket AutoResponse while hibernated!)
// - Automatic reconnect with exponential backoff
// - Drop-in event emitter interface (.on / .emit / .disconnect)

export interface RealtimeClient {
  id: string;
  connected: boolean;
  on: (event: string, handler: (...args: any[]) => void) => void;
  emit: (event: string, data?: unknown) => void;
  disconnect: () => void;
}

export function createRealtimeClient(getUrl: (isReconnect: boolean) => string): RealtimeClient {
  const listeners = new Map<string, Set<(...args: any[]) => void>>();
  let ws: WebSocket | null = null;
  let closedByUser = false;
  let reconnectTimer: number | null = null;
  let pingTimer: number | null = null;
  let reconnectDelay = 1200;
  let hasOpenedOnce = false;

  const client: RealtimeClient = {
    id: '',
    connected: false,
    on(event, handler) {
      let set = listeners.get(event);
      if (!set) {
        set = new Set();
        listeners.set(event, set);
      }
      set.add(handler);
    },
    emit(event, data) {
      if (ws && ws.readyState === WebSocket.OPEN) {
        try {
          ws.send(JSON.stringify({ e: event, d: data }));
        } catch {
          // ignore
        }
      }
    },
    disconnect() {
      closedByUser = true;
      client.connected = false;
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
        reconnectTimer = null;
      }
      if (pingTimer !== null) {
        window.clearInterval(pingTimer);
        pingTimer = null;
      }
      if (ws) {
        try {
          ws.close(1000, 'client_disconnect');
        } catch {
          // ignore
        }
        ws = null;
      }
    },
  };

  const fire = (event: string, ...args: any[]) => {
    const set = listeners.get(event);
    if (!set) return;
    for (const fn of set) {
      try {
        fn(...args);
      } catch {
        // isolate handler error
      }
    }
  };

  const scheduleReconnect = () => {
    if (closedByUser) return;
    if (reconnectTimer !== null) return;
    reconnectTimer = window.setTimeout(() => {
      reconnectTimer = null;
      connect();
    }, reconnectDelay);
    reconnectDelay = Math.min(5000, Math.round(reconnectDelay * 1.5));
  };

  const connect = () => {
    if (closedByUser) return;
    const url = getUrl(hasOpenedOnce);
    try {
      ws = new WebSocket(url);
    } catch {
      fire('connect_error');
      scheduleReconnect();
      return;
    }

    let gotWelcome = false;

    ws.onopen = () => {
      reconnectDelay = 1200;
      if (pingTimer !== null) window.clearInterval(pingTimer);
      // Bare 'ping' triggers zero-cost Cloudflare DO setWebSocketAutoResponse!
      pingTimer = window.setInterval(() => {
        if (ws && ws.readyState === WebSocket.OPEN) {
          ws.send('ping');
        }
      }, 25000);
    };

    ws.onmessage = (ev) => {
      if (typeof ev.data !== 'string') return;
      if (ev.data === 'pong') return;
      let msg: { e?: string; d?: any };
      try {
        msg = JSON.parse(ev.data);
      } catch {
        return;
      }
      if (msg.e === 'welcome' && msg.d?.id) {
        gotWelcome = true;
        hasOpenedOnce = true;
        client.id = msg.d.id;
        client.connected = true;
        fire('connect');
        return;
      }
      if (msg.e) {
        fire(msg.e, msg.d);
      }
    };

    ws.onerror = () => {
      if (!gotWelcome && !hasOpenedOnce) {
        fire('connect_error');
      }
    };

    ws.onclose = () => {
      client.connected = false;
      if (pingTimer !== null) {
        window.clearInterval(pingTimer);
        pingTimer = null;
      }
      fire('disconnect');
      if (!closedByUser) {
        scheduleReconnect();
      }
    };
  };

  // Defer initial connection by a microtask so caller can register .on() handlers first
  window.setTimeout(connect, 0);

  return client;
}
