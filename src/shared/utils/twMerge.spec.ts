import { describe, expect, it } from 'vitest';

import { cnTw } from './twMerge';

describe('cnTw', () => {
  it('treats the control heights as heights', () => {
    expect(cnTw('h-8 h-control')).toBe('h-control');
    expect(cnTw('size-6 size-control-sm')).toBe('size-control-sm');
    expect(cnTw('min-h-10 min-h-control')).toBe('min-h-control');
    expect(cnTw('h-control h-control-sm')).toBe('h-control-sm');
  });

  it('treats the surface radius as a radius', () => {
    // Separate arguments: prettier sorts the classes inside one cnTw string, which would flip the order under test.
    expect(cnTw('rounded-lg', 'rounded-surface')).toBe('rounded-surface');
    expect(cnTw('rounded-surface', 'rounded-full')).toBe('rounded-full');
  });
});
