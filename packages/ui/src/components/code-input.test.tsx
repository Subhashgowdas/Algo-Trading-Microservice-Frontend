import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { CodeInput, digitsOnly } from './code-input';

afterEach(cleanup);

describe('digitsOnly', () => {
  it('keeps only digits, up to the length', () => {
    expect(digitsOnly('2936si', 6)).toBe('2936');
    expect(digitsOnly('Code: 123 456', 6)).toBe('123456');
    expect(digitsOnly('12345678', 6)).toBe('123456');
    expect(digitsOnly('', 6)).toBe('');
  });
});

describe('CodeInput', () => {
  function input() {
    return screen.getByLabelText<HTMLInputElement>('Code');
  }

  it('drops letters, so the form only ever sees digits', () => {
    const onChange = vi.fn((event: { target: HTMLInputElement }) => event.target.value);
    render(<CodeInput aria-label="Code" onChange={onChange} />);

    fireEvent.change(input(), { target: { value: '2936si' } });

    expect(input().value).toBe('2936');
    expect(onChange).toHaveReturnedWith('2936');
  });

  it('accepts a pasted code with spaces and cuts it to the length', () => {
    render(<CodeInput aria-label="Code" length={4} />);

    fireEvent.change(input(), { target: { value: ' 12 34 56' } });

    expect(input().value).toBe('1234');
  });

  it('shows the numeric keyboard on phones and offers the code from SMS or email', () => {
    render(<CodeInput aria-label="Code" />);

    expect(input().getAttribute('inputmode')).toBe('numeric');
    expect(input().getAttribute('autocomplete')).toBe('one-time-code');
  });
});
