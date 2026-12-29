import api from './api';

export const uploadImageToCloud = async (imageData, folder = 'hunarmand_pakistan') => {
  return await api.post('/uploads/image', { imageData, folder });
};
