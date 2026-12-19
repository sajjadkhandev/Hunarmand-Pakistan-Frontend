/**
 * Real-Time Chat Service
 * Handles conversation threads, message exchange, and Socket.IO real-time channels
 */

import api from './api';
import { io } from 'socket.io-client';

let socket = null;

export const getSocketUrl = () => {
  const apiUrl =
    import.meta.env.VITE_API_URL ||
    (import.meta.env.PROD
      ? 'https://hunarmand-pakistan-backend.onrender.com/api'
      : 'http://localhost:5000/api');

  return apiUrl.replace(/\/api\/?$/, '');
};

// Initialize or retrieve existing Socket connection
export const getSocket = () => {
  if (!socket) {
    const SOCKET_URL = getSocketUrl();

    socket = io(SOCKET_URL, {
      transports: ['websocket', 'polling'],
      withCredentials: true,
      autoConnect: true,
      reconnection: true,
      reconnectionAttempts: Infinity,
      reconnectionDelay: 1000,
    });
  } else if (!socket.connected) {
    socket.connect();
  }
  return socket;
};

export const disconnectSocket = () => {
  if (socket) {
    socket.disconnect();
    socket = null;
  }
};

// API Endpoints
export const getOrCreateConversation = async (recipientId, serviceRequestId = null) => {
  return await api.post('/chat/conversations', {
    recipientId,
    serviceRequestId,
  });
};

export const fetchMyConversations = async () => {
  return await api.get('/chat/conversations');
};

export const fetchUnreadCount = async () => {
  return await api.get('/chat/unread-count');
};

export const fetchMessages = async (conversationId) => {
  return await api.get(`/chat/conversations/${conversationId}/messages`);
};

export const sendMessage = async (conversationId, text) => {
  return await api.post('/chat/messages', {
    conversationId,
    text,
  });
};

export const markMessagesAsRead = async (conversationId) => {
  return await api.patch(`/chat/conversations/${conversationId}/read`);
};

export default {
  getSocketUrl,
  getSocket,
  disconnectSocket,
  getOrCreateConversation,
  fetchMyConversations,
  fetchUnreadCount,
  fetchMessages,
  sendMessage,
  markMessagesAsRead,
};
