import { SmartLabApi } from './api';
import { createHttpApi } from './http-api';
import { createMockApi } from './mock-api';

/**
 * Pick the backend with environment variables (put them in a `.env` file, see `.env.example`):
 *   EXPO_PUBLIC_API_URL=https://your-server.example.com   -> real server
 *   (unset)                                                -> in-memory mock server
 */
const apiUrl = process.env.EXPO_PUBLIC_API_URL;

export const usingMockApi = !apiUrl;

export const api: SmartLabApi = apiUrl ? createHttpApi(apiUrl) : createMockApi();

export * from './errors';
export * from './types';
