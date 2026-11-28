/**
 * Abre `reports/serenity-js/index.html` con el navegador por defecto, como
 * archivo local (`file://`), sin levantar un servidor.
 *
 * ```bash
 * npm run report
 * ```
 *
 * El reporte es autocontenido, así que no necesita servidor. Si todavía no
 * hay reporte, avisa y termina con error.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import path from 'node:path';

const reporte = path.resolve(__dirname, '../reports/serenity-js/index.html');

if (!existsSync(reporte)) {
    console.error(`No hay reporte en ${reporte}. Corré primero \`npm test\`.`);
    process.exit(1);
}

const [comando, ...argumentos] =
    process.platform === 'darwin'
        ? ['open', reporte]
        : process.platform === 'win32'
          ? ['cmd', '/c', 'start', '""', reporte]
          : ['xdg-open', reporte];

spawn(comando, argumentos, { stdio: 'ignore', detached: true })
    .on('error', (error) => {
        console.error(`No pude abrir el reporte (${error.message}). Abrilo a mano: ${reporte}`);
        process.exitCode = 1;
    })
    .unref();

console.log(`Reporte: ${reporte}`);
