import { useSyncExternalStore } from 'react';
import { authState, removeSavedAccount, savedAccounts, switchAccount } from '../auth.js';
import Avatar from './Avatar.jsx';

function label(account) {
  return account.name || account.email || 'Аккаунт';
}

/** Recent accounts on this device — one tap to switch when the session is still valid. */
export default function SavedAccounts({ excludeCurrent = false, onSwitch, onError, disabled }) {
  const { user } = useSyncExternalStore(authState.subscribe, authState.get);
  const accounts = useSyncExternalStore(savedAccounts.subscribe, savedAccounts.get);
  const list = excludeCurrent && user?.id ? accounts.filter((a) => a.id !== user.id) : accounts;
  if (!list.length) return null;

  async function pick(account) {
    if (!account.token) {
      onError?.('Сессия устарела — войдите через Google, Яндекс или почту.');
      return;
    }
    if (onError) onError(null);
    try {
      if (await switchAccount(account.id)) onSwitch?.();
    } catch (err) {
      onError?.(err.message);
    }
  }

  return (
    <div className="saved-accounts">
      <p className="muted saved-accounts-hint">
        {excludeCurrent ? 'Переключиться на другой аккаунт:' : 'Быстрый вход:'}
      </p>
      {list.map((a) => (
        <div key={a.id} className="manage-row account-row saved-account-row">
          <button type="button"
            className={`saved-account-btn${a.token ? '' : ' saved-account-btn-stale'}`}
            disabled={disabled}
            title={a.token ? label(a) : 'Нет сохранённой сессии — после входа здесь снова будет быстрый вход'}
            onClick={() => pick(a)}>
            <Avatar user={a} size={32} />
            <span className="saved-account-text">
              <span className="saved-account-name">{label(a)}</span>
              {a.email && a.name && <span className="saved-account-email muted">{a.email}</span>}
            </span>
          </button>
          {!excludeCurrent && (
            <button type="button" className="btn btn-small" disabled={disabled}
              title="Убрать из списка на этом устройстве"
              onClick={() => removeSavedAccount(a.id)}>
              Убрать
            </button>
          )}
        </div>
      ))}
    </div>
  );
}