import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';

import { Button } from './button';

afterEach(cleanup);

describe('Button', () => {
  it('is a non-submitting button by default', () => {
    render(<Button>Save</Button>);
    expect(screen.getByRole('button', { name: 'Save' }).getAttribute('type')).toBe('button');
  });

  it('blocks clicks and reports busy while loading', () => {
    render(<Button loading>Place order</Button>);
    const button = screen.getByRole('button', { name: /Place order/ });
    expect(button.hasAttribute('disabled')).toBe(true);
    expect(button.getAttribute('aria-busy')).toBe('true');
  });

  it('renders its child with button styles when asChild', () => {
    render(
      <Button asChild variant="link">
        <a href="/app">Home</a>
      </Button>,
    );
    expect(screen.getByRole('link', { name: 'Home' }).className).toContain('text-accent');
  });
});
