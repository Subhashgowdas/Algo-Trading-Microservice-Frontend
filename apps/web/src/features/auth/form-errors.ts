import type { FieldValues, Path, UseFormReturn } from 'react-hook-form';

import type { ActionResult } from '@/lib/action-result';

/**
 * Puts a failed Server Action result on the form: field errors under their fields, the rest as
 * the form message. Returns the form message (or null on success).
 */
export function applyActionResult<T extends FieldValues>(
  form: UseFormReturn<T>,
  result: ActionResult<unknown> | undefined,
): string | null {
  if (!result || result.ok) return null;
  const fields = Object.keys(form.getValues());
  let unmatched = false;
  for (const [name, message] of Object.entries(result.fieldErrors ?? {})) {
    if (fields.includes(name)) form.setError(name as Path<T>, { message });
    else unmatched = true;
  }
  const onlyFieldErrors = result.fieldErrors && !unmatched && result.code === undefined;
  return onlyFieldErrors ? null : withRetry(result);
}

function withRetry(result: Extract<ActionResult<unknown>, { ok: false }>): string {
  if (result.retryAfterSeconds && result.retryAfterSeconds > 0) {
    const minutes = Math.ceil(result.retryAfterSeconds / 60);
    return `${result.error} (try again in about ${minutes} minute${minutes === 1 ? '' : 's'})`;
  }
  return result.error;
}
