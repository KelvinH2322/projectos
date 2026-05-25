'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import type { SaveResult } from '@/app/p/[slug]/settings/manifest/actions';

interface Props {
  initialText: string;
  saveAction: (formData: FormData) => Promise<SaveResult>;
}

export function ManifestEditor({ initialText, saveAction }: Props) {
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<string[] | null>(null);
  const [saved, setSaved] = useState(false);

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setErrors(null);
    setSaved(false);
    const fd = new FormData(e.currentTarget);
    startTransition(async () => {
      const result = await saveAction(fd);
      if (!result.ok) {
        setErrors(result.errors ?? ['Unknown error']);
      } else {
        setSaved(true);
      }
    });
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-3">
      <textarea
        name="manifest"
        defaultValue={initialText}
        rows={28}
        spellCheck={false}
        className="w-full rounded-lg border bg-card p-4 font-mono text-xs leading-relaxed shadow-sm focus:outline-none focus:ring-2 focus:ring-ring"
      />

      {errors && (
        <div className="rounded border border-red-500/40 bg-red-500/5 p-3 text-sm">
          <p className="font-medium text-red-700 dark:text-red-300">
            ⚠️ Validation errors ({errors.length}):
          </p>
          <ul className="mt-1.5 list-disc pl-5 text-xs text-red-700 dark:text-red-300">
            {errors.slice(0, 6).map((err, i) => (
              <li key={i}>{err}</li>
            ))}
            {errors.length > 6 && <li>… and {errors.length - 6} more</li>}
          </ul>
        </div>
      )}

      {saved && (
        <div className="rounded border border-green-500/40 bg-green-500/5 p-3 text-sm text-green-700 dark:text-green-300">
          ✓ Manifest saved.
        </div>
      )}

      <div className="flex items-center gap-2">
        <Button type="submit" disabled={pending}>
          {pending ? 'Validating + saving…' : 'Save manifest'}
        </Button>
        <p className="text-xs text-muted-foreground">
          Validated against Zod schema before save (audit fix #2 enforcement).
        </p>
      </div>
    </form>
  );
}
