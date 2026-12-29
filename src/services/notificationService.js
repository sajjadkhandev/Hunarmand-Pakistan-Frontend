import api from './api';

export const registerPushToken = async (token, platform = 'web') => {
  return await api.post('/notifications/token', { token, platform });
};

export const removePushToken = async (token) => {
  return await api.delete('/notifications/token', { data: { token } });
};

export const requestSystemNotificationPermission = async () => {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted') return 'granted';
  if (Notification.permission === 'denied') return 'denied';
  try {
    return await Notification.requestPermission();
  } catch {
    return 'denied';
  }
};

export const showSystemNotification = async (title, body, url = '/messages') => {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  try {
    if ('serviceWorker' in navigator) {
      const reg = await navigator.serviceWorker.getRegistration();
      if (reg && typeof reg.showNotification === 'function') {
        await reg.showNotification(title, {
          body,
          icon: '/icons/icon-192.png',
          badge: '/icons/icon-192.png',
          data: { url },
          vibrate: [150, 80, 150],
        });
        return;
      }
    }
    new Notification(title, { body, icon: '/icons/icon-192.png' });
  } catch {
    // Ignore restricted environment notification errors
  }
};
