/**
 * Opens `reports/serenity-js/index.html` in the default browser, as a local
 * file (`file://`), without starting a server.
 *
 * ```bash
 * npm run report
 * ```
 *
 * The report is self-contained, so it needs no server. If there is no report
 * yet, it says so and exits with an error.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';

const report = path.resolve(__dirname, '../reports/serenity-js/index.html');

if (!existsSync(report)) {
    console.error(`No report at ${report}. Run \`npm test\` first.`);
    process.exit(1);
}

const [command, ...args] =
    process.platform === 'darwin'
        ? ['open', report]
        : process.platform === 'win32'
          ? ['cmd', '/c', 'start', '""', report]
          : ['xdg-open', report];

spawn(command, args, { stdio: 'ignore', detached: true })
    .on('error', (error) => {
        console.error(`Could not open the report (${error.message}). Open it by hand: ${report}`);
        process.exitCode = 1;
    })
    .unref();

console.log(`Report: ${report}`);
