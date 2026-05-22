'use client';

import { useRef, useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';

interface MessageComposerProps {
  channelName: string;
  postAction: (formData: FormData) => Promise<void>;
}

const HINTS = [
  '@pmo /adr 12 — embed ADR-012',
  '@qa /task VPC-001 — embed task',
  '/violation V-789 — link violation',
  '/kpi test_coverage — show KPI',
];

export function MessageComposer({
  channelName,
  postAction,
}: MessageComposerProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const [pending, startTransition] = useTransition();
  const [hint, setHint] = useState<string | null>(null);

  function handleChange(e: React.ChangeEvent<HTMLInputElement>) {
    const text = e.target.value;
    if (text.includes('/')) {
      const lastSlash = text.lastIndexOf('/');
      const tail = text.slice(lastSlash);
      const match = HINTS.find((h) =>
        h.startsWith(tail.split(' ')[0])
      );
      setHint(match ?? null);
    } else {
      setHint(null);
    }
  }

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const fd = new FormData(form);
    startTransition(async () => {
      await postAction(fd);
      form.reset();
      setHint(null);
    });
  }

  return (
    <div className="border-t bg-background p-4">
      {hint && (
        <p className="mb-2 text-xs text-muted-foreground">💡 {hint}</p>
      )}
      <form ref={formRef} onSubmit={handleSubmit} className="flex gap-2">
        <Input
          name="content"
          placeholder={`Message #${channelName}…`}
          autoComplete="off"
          disabled={pending}
          onChange={handleChange}
          className="flex-1"
          required
        />
        <Button type="submit" disabled={pending}>
          {pending ? 'Sending…' : 'Send'}
        </Button>
      </form>
      <p className="mt-2 text-xs text-muted-foreground">
        Tips: use <code>@pmo</code> or <code>@qa</code> to mention agents.
        Embed with <code>/adr</code>, <code>/task</code>, <code>/violation</code>, <code>/kpi</code>.
      </p>
    </div>
  );
}
