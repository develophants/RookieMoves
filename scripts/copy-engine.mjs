// Copies the Stockfish build the app uses from node_modules into static/engine,
// where the browser loads it as a web worker. Runs before dev and build.
import { copyFile, mkdir } from 'node:fs/promises';

const FILES = ['stockfish-19-lite-single.js', 'stockfish-19-lite-single.wasm'];

await mkdir('static/engine', { recursive: true });
for (const file of FILES) {
	await copyFile(`node_modules/stockfish/bin/${file}`, `static/engine/${file}`);
}
