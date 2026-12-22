import { Platform } from 'react-native';

const configured = process.env.EXPO_PUBLIC_API_BASE_URL?.trim();
// For physical devices, configure the development machine LAN address in .env.
export const API_BASE_URL = (configured || (Platform.OS === 'android'
  ? 'http://10.0.2.2:5049/api'
  : 'https://localhost:7187/api')).replace(/\/+$/, '');
