interface WorkspaceLoadingProps {
  label: string;
  compact?: boolean;
}

export function WorkspaceLoading({
  label,
  compact = false,
}: WorkspaceLoadingProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      aria-busy="true"
      className={
        compact
          ? 'mx-auto w-full max-w-lg px-4 pt-4'
          : 'mx-auto flex min-h-dvh w-full max-w-lg flex-col px-4 pt-4'
      }
    >
      <span className="sr-only">{label}</span>
      <div className="loading-progress h-1 overflow-hidden rounded-full bg-stone-200 dark:bg-stone-800">
        <span className="loading-progress-bar block h-full rounded-full bg-teal-700 dark:bg-teal-300" />
      </div>
      <div aria-hidden="true" className="mt-5 animate-pulse space-y-3">
        <div className="h-4 w-2/5 rounded bg-stone-200 dark:bg-stone-800" />
        <div className="h-20 rounded-2xl bg-stone-200 dark:bg-stone-800" />
        <div className="h-20 rounded-2xl bg-stone-200 dark:bg-stone-800" />
        <div className="h-20 rounded-2xl bg-stone-200 dark:bg-stone-800" />
      </div>
    </div>
  );
}
