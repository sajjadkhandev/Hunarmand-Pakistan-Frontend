import api from './api';

export const fetchPaymentMethods = async () => {
  return await api.get('/payments/methods');
};

export const initiatePayment = async (payload) => {
  return await api.post('/payments/initiate', payload);
};

export const fetchMyPayments = async () => {
  return await api.get('/payments/my');
};

export const verifyPaymentAdmin = async (paymentId, status) => {
  return await api.patch(`/payments/${paymentId}/verify`, { status });
};
