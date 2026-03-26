#!/usr/bin/env node
import { execSync } from 'node:child_process';

const run = (cmd) => execSync(cmd, { stdio: 'inherit', shell: '/bin/bash' });

run('npm run build');
run('node --check dist/index.js');
run('node --check dist/extension/index.js');
run('test -f dist/types.js');
run('test -f dist/tools/comfy-generate.js');
