// @vitest-environment happy-dom

import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import { PetalProgress } from './PetalProgress';

const litFlags = (lit: number) => {
  const { container } = render(<PetalProgress lit={lit} />);

  return Array.from(container.querySelectorAll('path'), path => path.getAttribute('data-lit'));
};

describe('PetalProgress', () => {
  it('lights petals clockwise from the top', () => {
    expect(litFlags(2)).toEqual(['false', 'false', 'false', 'true', 'true', 'false']);
  });

  it('lights every petal at six', () => {
    expect(litFlags(6)).toEqual(Array.from({ length: 6 }, () => 'true'));
  });

  it('lights none at zero', () => {
    expect(litFlags(0)).toEqual(Array.from({ length: 6 }, () => 'false'));
  });
});
