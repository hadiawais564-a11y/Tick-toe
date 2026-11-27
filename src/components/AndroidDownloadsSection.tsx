import {Download, PackageCheck, Smartphone} from 'lucide-react';

export function AndroidDownloadsSection() {
  const isInsideAndroidApp =
    typeof window !== 'undefined' &&
    window.location.hostname === 'appassets.androidplatform.net';

  return (
    <section
      id="android-app"
      className="rounded-2xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-5 sm:p-6"
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-900 dark:text-slate-100">
            Android Mobile Packages
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
            Signed native Android builds compiled from this app, stored in the{' '}
            <code className="font-mono text-xs text-slate-800 dark:text-slate-200">
              src/
            </code>{' '}
            folder.
          </p>
        </div>
        <Smartphone
          className="w-5 h-5 text-slate-500 dark:text-slate-400 shrink-0 mt-0.5"
          aria-hidden="true"
        />
      </div>

      <div className="mt-4 text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center gap-x-2 gap-y-1">
        <span className="font-mono">com.tictactoe.arena</span>
        <span aria-hidden="true">·</span>
        <span>Target SDK 34 (Android 14)</span>
        <span aria-hidden="true">·</span>
        <span>Version 1.0.0</span>
      </div>

      {isInsideAndroidApp ? (
        <div className="mt-5 rounded-xl bg-slate-50 dark:bg-slate-800/60 border border-slate-200 dark:border-slate-700 p-4 text-sm text-slate-700 dark:text-slate-300">
          You are running the installed Android application. Both{' '}
          <span className="font-mono text-xs">src/tic-tac-toe-arena.apk</span> and{' '}
          <span className="font-mono text-xs">src/tic-tac-toe-arena.aab</span> are
          available in the project source folder.
        </div>
      ) : (
        <div className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-3">
          <a
            href="/downloads/tic-tac-toe-arena.apk"
            download="tic-tac-toe-arena.apk"
            className="flex items-center justify-between gap-3 px-4 py-3 min-h-[48px] rounded-xl bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 hover:bg-slate-800 dark:hover:bg-white transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:focus-visible:outline-slate-100"
          >
            <div className="min-w-0">
              <div className="text-sm font-semibold whitespace-nowrap">
                Download .APK
              </div>
              <div className="text-xs text-slate-300 dark:text-slate-600 truncate">
                Direct mobile install & testing
              </div>
            </div>
            <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
          </a>

          <a
            href="/downloads/tic-tac-toe-arena.aab"
            download="tic-tac-toe-arena.aab"
            className="flex items-center justify-between gap-3 px-4 py-3 min-h-[48px] rounded-xl bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700 hover:bg-slate-200/70 dark:hover:bg-slate-700/70 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-slate-900 dark:focus-visible:outline-slate-100"
          >
            <div className="min-w-0">
              <div className="text-sm font-semibold whitespace-nowrap">
                Download .AAB
              </div>
              <div className="text-xs text-slate-500 dark:text-slate-400 truncate">
                Google Play Console bundle
              </div>
            </div>
            <PackageCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
          </a>
        </div>
      )}

      <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-800 space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
        <p>
          <span className="font-semibold text-slate-800 dark:text-slate-200">
            Mobile Testing (.APK):
          </span>{' '}
          Download <span className="font-mono">src/tic-tac-toe-arena.apk</span> on
          Android and allow installation from your browser or file manager.
        </p>
        <p>
          <span className="font-semibold text-slate-800 dark:text-slate-200">
            Play Console (.AAB):
          </span>{' '}
          Upload <span className="font-mono">src/tic-tac-toe-arena.aab</span> in
          Google Play Console under Production or Internal Testing releases.
        </p>
      </div>
    </section>
  );
}
