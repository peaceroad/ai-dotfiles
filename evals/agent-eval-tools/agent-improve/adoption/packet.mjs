import { createHash } from 'node:crypto';

export const digest = text => createHash('sha256').update(text).digest('hex');

export function question(plan, families, run) {
  const batch = plan.packets[run.batch - 1];
  const ids = run.repeat === 1 ? batch : batch.toReversed();
  const entries = ids.map(id => {
    const family = families.find(f => f.variants.some(v => v.id === id));
    const { record } = family.variants.find(v => v.id === id);
    return [id + '　' + family.topic, family.request, JSON.stringify({ ...family.common, ...record })].join('\n');
  });
  return [plan.question, ...entries].join('\n\n') + '\n';
}

export function delivery(plan, families, run) {
  return plan.conditions[run.arm] + '\n\n' + question(plan, families, run);
}
