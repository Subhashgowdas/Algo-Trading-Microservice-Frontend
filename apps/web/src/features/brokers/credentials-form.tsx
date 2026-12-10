'use client';

import type { BrokerAccountView, BrokerSummary } from '@algotrade/api-client';
import { Alert } from '@algotrade/ui/alert';
import { Button } from '@algotrade/ui/button';
import { FormField } from '@algotrade/ui/form-field';
import { Input } from '@algotrade/ui/input';
import { zodResolver } from '@hookform/resolvers/zod';
import { useMemo, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';

import { bff, errorMessage } from '@/lib/bff';

type Values = Record<string, string>;

/** The form is built from the broker's own field list (GET /brokers), so a new broker needs no UI change. */
function schemaFor(broker: BrokerSummary) {
  const shape: Record<string, z.ZodType<string, string>> = {};
  for (const field of broker.credentialFields ?? []) {
    if (!field.name) continue;
    let rule = z.string().trim();
    if (field.required) rule = rule.min(1, `Enter your ${field.label ?? field.name}.`);
    if (field.maxLength) rule = rule.max(field.maxLength, `At most ${field.maxLength} characters.`);
    shape[field.name] = rule;
  }
  return z.object(shape);
}

export function CredentialsForm({
  broker,
  account,
  onSaved,
  onCancel,
}: {
  broker: BrokerSummary;
  account?: BrokerAccountView | undefined;
  onSaved: (account: BrokerAccountView) => void;
  onCancel?: (() => void) | undefined;
}) {
  const fields = (broker.credentialFields ?? []).filter((f) => f.name);
  const schema = useMemo(() => schemaFor(broker), [broker]);
  const [formError, setFormError] = useState<string | null>(null);
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: Object.fromEntries(fields.map((f): [string, string] => [f.name ?? '', ''])),
    mode: 'onSubmit', // no errors while the user is still moving between fields
    reValidateMode: 'onChange',
  });
  const { errors, isSubmitting } = form.formState;

  const onSubmit = form.handleSubmit(async (values) => {
    setFormError(null);
    try {
      const saved = await bff<BrokerAccountView>(
        `broker-accounts/${encodeURIComponent(broker.brokerCode ?? '')}/credentials`,
        { method: 'PUT', body: { fields: values } },
      );
      form.reset();
      onSaved(saved);
    } catch (error) {
      setFormError(errorMessage(error));
    }
  });

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4" autoComplete="off">
      {formError ? <Alert tone="error">{formError}</Alert> : null}
      {fields.map((field) => {
        const name = field.name ?? '';
        const current = account?.maskedFields?.[name];
        return (
          <FormField
            key={name}
            label={field.label ?? name}
            error={errors[name]?.message}
            hint={current ? `Saved: ${current}. Enter it again to change it.` : undefined}
          >
            <Input
              type={field.secret ? 'password' : 'text'}
              autoComplete="off"
              spellCheck={false}
              maxLength={field.maxLength}
              className="font-mono"
              {...form.register(name)}
            />
          </FormField>
        );
      })}
      <p className="text-xs text-fg-subtle">
        Encrypted with AES-256 before it is stored. Secrets are never shown again.
      </p>
      <div className="flex gap-2">
        <Button type="submit" loading={isSubmitting}>
          Save credentials
        </Button>
        {onCancel ? (
          <Button type="button" variant="ghost" onClick={onCancel} disabled={isSubmitting}>
            Cancel
          </Button>
        ) : null}
      </div>
    </form>
  );
}
