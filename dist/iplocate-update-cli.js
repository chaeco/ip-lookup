#!/usr/bin/env node
import { runIplocateUpdateCli } from './iplocate-update.js';
import 'node:crypto';
import 'node:fs';
import 'node:path';
import 'node:stream/promises';
import 'axios';
import 'mmdb-lib';

void runIplocateUpdateCli(process.argv.slice(2)).then((code) => {
    process.exitCode = code;
});
//# sourceMappingURL=iplocate-update-cli.js.map
