import { useEffect, useRef, useState, useCallback } from "react";
import { deviceApi } from "../utils/deviceApi.js";
import { RingBuffer } from "../utils/ringBuffer.js";
import { deepMerge } from "../utils/deepMerge.js";

const BUFFER_SECONDS = 12;
const BUFFER_CAPACITY = 800 * BUFFER_SECONDS;

// Connects straight to the ESP32 on the LAN — /ws for the live sample
// stream, REST for config. Pass `deviceIp` as null/empty to stay idle
// (used while the app is in Test mode, so it doesn't try to dial a device
// that may not exist).
export function useDeviceSource(deviceIp) {
  const [status, setStatus] = useState({ source: "idle", mode: "live", rate: 800, ip: null, rssi: null });
  const [config, setConfigState] = useState(null);
  const [connected, setConnected] = useState(false);

  const buffersRef = useRef({});
  const subscribersRef = useRef(new Set());
  const wsRef = useRef(null);
  const reconnectTimer = useRef(null);

  const getBuffer = useCallback((channelId) => {
    if (!buffersRef.current[channelId]) buffersRef.current[channelId] = new RingBuffer(BUFFER_CAPACITY);
    return buffersRef.current[channelId];
  }, []);

  const subscribe = useCallback((cb) => {
    subscribersRef.current.add(cb);
    return () => subscribersRef.current.delete(cb);
  }, []);

  useEffect(() => {
    if (!deviceIp) {
      setConnected(false);
      setStatus((s) => ({ ...s, source: "idle" }));
      return undefined;
    }

    let cancelled = false;

    function connect() {
      if (cancelled) return;
      const ws = new WebSocket(deviceApi.wsUrl(deviceIp));
      wsRef.current = ws;

      ws.onopen = () => {
        setConnected(true);
        setStatus((s) => ({ ...s, source: "device" }));
      };
      ws.onclose = () => {
        setConnected(false);
        setStatus((s) => ({ ...s, source: "idle" }));
        if (!cancelled) reconnectTimer.current = setTimeout(connect, 1500);
      };
      ws.onerror = () => ws.close();

      ws.onmessage = (evt) => {
        let msg;
        try {
          msg = JSON.parse(evt.data);
        } catch {
          return;
        }
        if (msg.type === "samples") {
          getBuffer(msg.ch).push(msg.data, msg.t0, msg.dt);
          for (const cb of subscribersRef.current) cb({ channel: msg.ch, samples: msg.data, t0: msg.t0, dt: msg.dt });
        } else if (msg.type === "status") {
          setStatus((s) => ({ ...s, ip: msg.ip, rssi: msg.rssi, rate: msg.rate || s.rate }));
        }
      };
    }

    connect();
    deviceApi.getConfig(deviceIp).then(setConfigState).catch(() => {});

    return () => {
      cancelled = true;
      clearTimeout(reconnectTimer.current);
      wsRef.current?.close();
    };
  }, [deviceIp, getBuffer]);

  const updateConfig = useCallback(
    (patch) => {
      setConfigState((prev) => (prev ? deepMerge(prev, patch) : prev)); // optimistic
      if (deviceIp) deviceApi.updateConfig(deviceIp, patch).catch(() => {});
    },
    [deviceIp]
  );

  return { status, config, connected, getBuffer, subscribe, updateConfig };
}
