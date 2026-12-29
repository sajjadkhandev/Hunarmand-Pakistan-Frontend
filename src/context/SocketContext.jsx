/**
 * Global Socket.IO Context & Real-Time Notification Provider
 * Maintains authenticated WebSocket presence, unread message count,
 * live sound alerts, and non-intrusive toast notifications across the app
 */

import React, { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import { useAuth } from './AuthContext';
import { getSocket, disconnectSocket, fetchUnreadCount } from '../services/chatService';
import { showSystemNotification, requestSystemNotificationPermission } from '../services/notificationService';

const SocketContext = createContext(null);

// Subtle chime via Web Audio API
export const playNotificationChime = () => {
  try {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (!AudioContext) return;
    const ctx = new AudioContext();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();

    osc.type = 'sine';
    osc.frequency.setValueAtTime(587.33, ctx.currentTime); // D5
    osc.frequency.setValueAtTime(880, ctx.currentTime + 0.08); // A5

    gain.gain.setValueAtTime(0.1, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.25);

    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.25);
  } catch {
    // Audio restricted before user interaction
  }
};

export const SocketProvider = ({ children }) => {
  const { user, isAuthenticated } = useAuth();
  const [socketInstance, setSocketInstance] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [onlineUserIds, setOnlineUserIds] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [toasts, setToasts] = useState([]);
  const activeConversationIdRef = useRef(null);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const pushToast = useCallback(
    (toast) => {
      const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      setToasts((prev) => [...prev.slice(-2), { id, ...toast }]);
      setTimeout(() => {
        dismissToast(id);
      }, 4500);
    },
    [dismissToast]
  );

  const refreshUnreadCount = useCallback(async () => {
    if (!isAuthenticated) {
      setUnreadCount(0);
      return;
    }
    try {
      const res = await fetchUnreadCount();
      if (typeof res?.unreadCount === 'number') {
        setUnreadCount(res.unreadCount);
      }
    } catch {
      // Ignore silent background sync errors
    }
  }, [isAuthenticated]);

  const setActiveConversationId = useCallback((convId) => {
    activeConversationIdRef.current = convId;
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !user?._id) {
      disconnectSocket();
      setSocketInstance(null);
      setIsConnected(false);
      setOnlineUserIds([]);
      setUnreadCount(0);
      return;
    }

    const socket = getSocket();
    setSocketInstance(socket);
    refreshUnreadCount();

    const handleConnect = () => {
      setIsConnected(true);
      socket.emit('join_user', user._id);
      socket.emit('get_online_users');
    };

    const handleDisconnect = () => {
      setIsConnected(false);
    };

    const handleOnlineSnapshot = (ids) => {
      if (Array.isArray(ids)) {
        setOnlineUserIds(ids);
      }
    };

    const handleStatusChange = ({ userId, isOnline }) => {
      if (!userId) return;
      setOnlineUserIds((prev) => {
        const set = new Set(prev);
        if (isOnline) set.add(userId);
        else set.delete(userId);
        return Array.from(set);
      });
    };

    const handleNewMessageNotification = (payload) => {
      const { conversationId, message, sender } = payload || {};
      const isViewingThisConv =
        window.location.pathname === '/messages' &&
        activeConversationIdRef.current === conversationId;

      if (!isViewingThisConv) {
        setUnreadCount((prev) => prev + 1);
        if (soundEnabled) playNotificationChime();
        pushToast({
          type: 'message',
          title: sender?.name || 'New Message',
          body: message?.text || 'Aapko naya paighaam mila hai.',
          link: `/messages?conversationId=${conversationId}`,
        });
        if (document.hidden) {
          showSystemNotification(
            `${sender?.name || 'New Message'} — Hunarmand.pk`,
            message?.text || 'Aapko naya paighaam mila hai.',
            `/messages?conversationId=${conversationId}`
          );
        }
      }
    };

    const handleNewServiceRequest = ({ request }) => {
      if (soundEnabled) playNotificationChime();
      pushToast({
        type: 'request',
        title: 'Nayi Service Request!',
        body: `${request?.customerId?.name || 'Customer'} ne "${request?.serviceType || 'Service'}" ki booking bheji hai.`,
        link: '/worker/dashboard',
      });
      if (document.hidden) {
        showSystemNotification(
          'Nayi Service Request — Hunarmand.pk',
          `${request?.customerId?.name || 'Customer'} ne "${request?.serviceType || 'Service'}" ki booking bheji hai.`,
          '/worker/dashboard'
        );
      }
    };

    const handleRequestStatusUpdated = ({ request, updatedBy }) => {
      if (soundEnabled) playNotificationChime();
      pushToast({
        type: 'status',
        title: `Booking ${(request?.status || '').replace('_', ' ').toUpperCase()}`,
        body: `${updatedBy || 'System'} ne "${request?.serviceType || 'Service'}" ka status update kiya.`,
        link: user?.role === 'worker' ? '/worker/dashboard' : '/customer/dashboard',
      });
      if (document.hidden) {
        showSystemNotification(
          `Booking ${(request?.status || '').replace('_', ' ').toUpperCase()}`,
          `${updatedBy || 'System'} ne "${request?.serviceType || 'Service'}" ka status update kiya.`,
          user?.role === 'worker' ? '/worker/dashboard' : '/customer/dashboard'
        );
      }
    };

    if (socket.connected) {
      handleConnect();
    }

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('online_users_snapshot', handleOnlineSnapshot);
    socket.on('user_status_changed', handleStatusChange);
    socket.on('new_message_notification', handleNewMessageNotification);
    socket.on('new_service_request', handleNewServiceRequest);
    socket.on('request_status_updated', handleRequestStatusUpdated);

    return () => {
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('online_users_snapshot', handleOnlineSnapshot);
      socket.off('user_status_changed', handleStatusChange);
      socket.off('new_message_notification', handleNewMessageNotification);
      socket.off('new_service_request', handleNewServiceRequest);
      socket.off('request_status_updated', handleRequestStatusUpdated);
    };
  }, [isAuthenticated, user?._id, user?.role, soundEnabled, refreshUnreadCount, pushToast]);

  const isUserOnline = useCallback(
    (userId) => Boolean(userId && onlineUserIds.includes(userId.toString())),
    [onlineUserIds]
  );

  return (
    <SocketContext.Provider
      value={{
        socket: socketInstance,
        isConnected,
        onlineUserIds,
        isUserOnline,
        unreadCount,
        setUnreadCount,
        refreshUnreadCount,
        setActiveConversationId,
        soundEnabled,
        setSoundEnabled,
        toasts,
        dismissToast,
        enableNotifications: requestSystemNotificationPermission,
      }}
    >
      {children}
    </SocketContext.Provider>
  );
};

export const useSocket = () => {
  const ctx = useContext(SocketContext);
  if (!ctx) {
    throw new Error('useSocket must be used within a SocketProvider');
  }
  return ctx;
};
