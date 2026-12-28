#!/usr/bin/env node
import { runIplocateUpdateCli } from './iplocate-update'

void runIplocateUpdateCli(process.argv.slice(2)).then((code) => {
  process.exitCode = code
})
