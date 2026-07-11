#!/usr/bin/env node
/**
 * Nitro's HybridObjectRegistry is a single global map (verified against the
 * installed react-native-nitro-modules source): registering two HybridObjects
 * under the same name, or two nitro.json files with the same cxxNamespace /
 * iosModuleName / androidNamespace / androidCxxLibName, throws once both
 * packages are linked into the same app. This script scans every package's
 * nitro.json + *.nitro.ts specs up front so the collision is caught at
 * lint time instead of at native link time.
 */
const fs = require('node:fs');
const path = require('node:path');
const fg = require('fast-glob');

const repoRoot = path.resolve(__dirname, '..', '..', '..');

function recordAndReportDuplicates(entries, label) {
  const seen = new Map();
  let hasDuplicate = false;
  for (const { value, source } of entries) {
    if (value === undefined || value === null || value === '') continue;
    const key = Array.isArray(value) ? value.join('.') : String(value);
    if (seen.has(key)) {
      console.error(`✗ Duplicate ${label} "${key}": ${seen.get(key)} and ${source}`);
      hasDuplicate = true;
    } else {
      seen.set(key, source);
    }
  }
  return hasDuplicate;
}

async function main() {
  const nitroJsonPaths = await fg('packages/*/nitro.json', { cwd: repoRoot, absolute: true });
  const cxxNamespaces = [];
  const iosModuleNames = [];
  const androidNamespaces = [];
  const androidCxxLibNames = [];

  for (const nitroJsonPath of nitroJsonPaths) {
    const pkgDir = path.relative(repoRoot, path.dirname(nitroJsonPath));
    const config = JSON.parse(fs.readFileSync(nitroJsonPath, 'utf8'));
    cxxNamespaces.push({ value: config.cxxNamespace, source: pkgDir });
    iosModuleNames.push({ value: config.ios?.iosModuleName, source: pkgDir });
    androidNamespaces.push({ value: config.android?.androidNamespace, source: pkgDir });
    androidCxxLibNames.push({ value: config.android?.androidCxxLibName, source: pkgDir });
  }

  const specPaths = await fg('packages/*/src/specs/**/*.nitro.ts', { cwd: repoRoot, absolute: true });
  const hybridObjectNames = [];
  const hybridObjectPattern = /interface\s+(\w+)\s+extends\s+HybridObject\b/g;
  for (const specPath of specPaths) {
    const pkgDir = path.relative(repoRoot, path.dirname(path.dirname(path.dirname(specPath))));
    const contents = fs.readFileSync(specPath, 'utf8');
    for (const match of contents.matchAll(hybridObjectPattern)) {
      hybridObjectNames.push({ value: match[1], source: `${pkgDir} (${path.basename(specPath)})` });
    }
  }

  const hasDuplicate = [
    recordAndReportDuplicates(cxxNamespaces, 'cxxNamespace'),
    recordAndReportDuplicates(iosModuleNames, 'ios.iosModuleName'),
    recordAndReportDuplicates(androidNamespaces, 'android.androidNamespace'),
    recordAndReportDuplicates(androidCxxLibNames, 'android.androidCxxLibName'),
    recordAndReportDuplicates(hybridObjectNames, 'HybridObject name'),
  ].some(Boolean);

  if (hasDuplicate) {
    console.error('\nNitro identifier uniqueness check failed.');
    process.exit(1);
  }

  console.log(
    `✓ Nitro identifiers are unique across ${nitroJsonPaths.length} package(s), ${hybridObjectNames.length} HybridObject(s).`,
  );
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
