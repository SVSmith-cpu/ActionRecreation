import { Database, RefreshCw } from 'lucide-react';

export function ConnectionError({ message }: { message: string }) {
  return (
    <div className="min-h-screen bg-forest-50 flex items-center justify-center px-6">
      <div className="max-w-sm w-full rounded-2xl bg-white p-6 shadow-lg ring-1 ring-slate-900/5 text-center space-y-3">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-rose-50">
          <Database className="text-rose-500" size={22} />
        </div>
        <h1 className="text-lg font-bold text-slate-900">Нет связи с базой данных</h1>
        <p className="text-sm text-slate-500">{message}. Перезапустите предпросмотр — если сообщение останется, проект нужно открыть заново, чтобы настройки подключения восстановились.</p>
        <button
          onClick={() => window.location.reload()}
          className="inline-flex items-center gap-2 rounded-xl bg-forest-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-forest-700 transition-colors"
        >
          <RefreshCw size={15} /> Обновить страницу
        </button>
      </div>
    </div>
  );
}
