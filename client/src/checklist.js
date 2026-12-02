/** Live checklist rows on a card. */
export function checklistItems(card) {
  const raw = card?.checklist;
  return Array.isArray(raw) ? raw.filter((i) => i && typeof i.text === 'string') : [];
}

export function openChecklistCount(card) {
  return checklistItems(card).filter((i) => !i.done).length;
}

/** Message when the card cannot be marked done while checklist items stay open. */
export function finishBlockedByChecklist(card) {
  const n = openChecklistCount(card);
  if (!n) return null;
  if (n === 1) return 'Нельзя завершить задачу: сначала отметьте подзадачу в списке.';
  const word = n % 10 === 1 && n % 100 !== 11 ? 'подзадача'
    : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 10 || n % 100 >= 20) ? 'подзадачи' : 'подзадач';
  return `Нельзя завершить задачу: осталось ${n} ${word}.`;
}