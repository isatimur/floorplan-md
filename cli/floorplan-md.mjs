#!/usr/bin/env node
// Entry point for `npx floorplan-md`. A thin wrapper: the engine lives inside the
// skill folder, so a skill installed on its own carries the same CLI.
import { main } from '../skills/floorplan-md/scripts/floorplan-md.mjs';

main();
