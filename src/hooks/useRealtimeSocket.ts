import { useEffect, useRef, useState, useCallback } from 'react';
import { useAuth } from '../context/AuthContext';

export function useRealtimeSocket() {
  const { firebaseUser, getIdToken } = useAuth();
  const socketRef = useRef<WebSocket | null>(null);
  const [onlineUserIds, setOnlineUserIds] = useState<string[]>([]);
  const [typingByRoom, setTypingByRoom] = useState<Record<string, string | null>>({});

  useEffect(() => {
    if (!firebaseUser) {
      socketRef.current?.close();
      socketRef.current = null;
      setOnlineUserIds([]);
      return;
    }

    let cancelled = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | undefined;

    const connect = async () => {
      const token = await getIdToken();
      if (!token || cancelled) return;

      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${proto}//${window.location.host}/ws`);
      socketRef.current = ws;

      ws.onopen = () => {
        ws.send(JSON.stringify({ type: 'auth', token }));
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'presence:list' && Array.isArray(data.onlineUserIds)) {
            setOnlineUserIds(data.onlineUserIds);
          } else if (data.type === 'chat:typing' && typeof data.roomId === 'string') {
            setTypingByRoom((prev) => ({
              ...prev,
              [data.roomId]: data.isTyping ? data.uid : null,
            }));
          }
        } catch {
          // Ignore malformed events
        }
      };

      ws.onclose = () => {
        if (!cancelled) {
          reconnectTimer = setTimeout(() => {
            void connect();
          }, 3000);
        }
      };
    };

    void connect();

    return () => {
      cancelled = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      socketRef.current?.close();
      socketRef.current = null;
    };
  }, [firebaseUser, getIdToken]);

  const joinRoom = useCallback((roomId: string) => {
    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({ type: 'room:join', roomId }));
    }
  }, []);

  const leaveRoom = useCallback((roomId: string) => {
    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({ type: 'room:leave', roomId }));
    }
  }, []);

  const sendTyping = useCallback((roomId: string, isTyping: boolean) => {
    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({ type: 'chat:typing', roomId, isTyping }));
    }
  }, []);

  const pingUser = useCallback((targetUid: string, kind: string) => {
    if (socketRef.current?.readyState === WebSocket.OPEN) {
      socketRef.current.send(JSON.stringify({ type: 'notify:ping', targetUid, kind }));
    }
  }, []);

  return {
    onlineUserIds,
    typingByRoom,
    joinRoom,
    leaveRoom,
    sendTyping,
    pingUser,
  };
}
