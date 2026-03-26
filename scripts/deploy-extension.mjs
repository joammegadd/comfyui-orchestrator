#!/usr/bin/env node
import { execSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const run = (cmd) => execSync(cmd, { stdio: 'inherit', shell: '/bin/bash' });

run('npm run build');

const extDir = join(process.env.HOME, '.openclaw/extensions/comfyui-orchestrator');
mkdirSync(extDir, { recursive: true });

rmSync(join(extDir, 'dist'), { recursive: true, force: true });
cpSync('dist', join(extDir, 'dist'), { recursive: true });

const extensionIndexSource = 'dist/extension/index.js';
const extensionIndexTarget = join(extDir, 'index.js');
let extensionIndexContent = readFileSync(extensionIndexSource, 'utf8');

extensionIndexContent = extensionIndexContent
  .replaceAll('from "../index.js"', 'from "./dist/index.js"')
  .replaceAll("from '../index.js'", "from './dist/index.js'")
  .replaceAll('from "../types.js"', 'from "./dist/types.js"')
  .replaceAll("from '../types.js'", "from './dist/types.js'");

writeFileSync(extensionIndexTarget, extensionIndexContent, 'utf8');

if (existsSync('openclaw.plugin.json')) {
  cpSync('openclaw.plugin.json', join(extDir, 'openclaw.plugin.json'));
}

cpSync('package.json', join(extDir, 'package.json'));
