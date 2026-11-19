'use strict';

const FIXED_GENERATED_DIRECTORIES = new Set([
  'node_modules',
  '__pycache__',
  '.pytest_cache',
  '.mypy_cache',
  '.ruff_cache',
  '.tox',
  '.nox',
  'htmlcov',
  'pip-wheel-metadata',
  '.public-build-staging',
  '.public-build-previous',
  '.public-build-lock',
  '.public-build-quarantine',
  '.rsync-tmp',
  '.rsync-partial',
  // Immutable source archives are excluded by the legacy page-walker API.
  // They remain in the complete ZIP and outside the public allowlist.
  'update_sources',
  'editable_masters',
  'deploy_tools',
  'hf_export',
  'research_archive_2026-09-29',
]);

function isGeneratedDependencyDirectory(name) {
  const value = String(name || '').toLowerCase();
  return (
    FIXED_GENERATED_DIRECTORIES.has(value)
    || /^\.ss-public-build-(?:claim|empty-overlay|postprocess|tombstones|abandoned)-/.test(value)
    || /^\.?venv(?:[-_].+)?$/.test(value)
    || value === 'env'
    || value === '.env'
  );
}

module.exports = {
  isGeneratedDependencyDirectory,
};
