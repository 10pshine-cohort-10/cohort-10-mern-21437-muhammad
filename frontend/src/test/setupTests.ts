import '@testing-library/jest-dom';
import { TextEncoder, TextDecoder } from 'node:util';

// react-router needs these and jsdom doesn't ship them
Object.assign(globalThis, { TextEncoder, TextDecoder });

afterEach(() => {
  localStorage.clear();
  jest.restoreAllMocks();
});
