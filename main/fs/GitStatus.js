import { execFile } from 'child_process';
import { promisify } from 'util';
import fs from 'fs';
import os from 'os';
import path from 'path';

const execFileAsync = promisify(execFile);

const TIMEOUT_MS = 15_000;
const MAX_OUTPUT_BYTES = 32 * 1024 * 1024;

// A repository can name programs in its own config that `git status` would run. Opening a
// downloaded project must not start anything, so they are switched off (see also _getFilterOverrides).
const SAFE_CONFIG = [
  '-c', 'core.fsmonitor=false',
  '-c', `core.hooksPath=${os.devNull}`,
  '-c', 'status.submoduleSummary=false',
];

/**
 * Changed and new files below `subFolder` of a folder, read only.
 * @param {string} folderPath - absolute, anywhere inside a repository
 * @param {string} subFolder - relative to folderPath
 * @returns {Promise<{ path: string, status: 'new'|'changed' }[]|null>} paths relative to folderPath with '/';
 *          null: no repository, no git, or git refused
 */
export async function getGitStatus(folderPath, subFolder) {
  if (!path.isAbsolute(folderPath) || !_isInRepository(folderPath))
    return null;
  const git = _findGit();
  if (!git)
    return null;

  try {
    const filters = await _getFilterOverrides(git, folderPath);
    if (!filters)
      return null;

    const prefix = (await _run(git, folderPath, ['rev-parse', '--show-prefix'])).replace(/\r?\n$/, '');
    const output = await _run(git, folderPath, [
      ...filters,
      'status', '--porcelain=v1', '-z', '--untracked-files=all', '--ignore-submodules=all', '--no-renames',
      '--', subFolder,
    ]);
    return _parseStatus(output, prefix);
  } catch {
    return null;
  }
}

async function _run(git, folderPath, args) {
  const env = { ...process.env };
  for (const key of ['GIT_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_PREFIX'])
    delete env[key];

  const { stdout } = await execFileAsync(git, ['-C', folderPath, '--literal-pathspecs', ...SAFE_CONFIG, ...args], {
    env: {
      ...env,
      GIT_OPTIONAL_LOCKS: '0',     // never writes the index, so it can't block a git command of the user
      GIT_TERMINAL_PROMPT: '0',
      GIT_NO_LAZY_FETCH: '1',      // no network (partial clones)
      GIT_ALLOW_PROTOCOL: 'none',
    },
    encoding: 'utf8',
    timeout: TIMEOUT_MS,
    maxBuffer: MAX_OUTPUT_BYTES,
    windowsHide: true,
  });
  return stdout;
}

/**
 * Arguments that switch off the filter programs set in the repository's own config
 * (the ones of the user, e.g. Git LFS, stay).
 * @returns {Promise<string[]|null>} null: a filter that can't be switched off
 */
async function _getFilterOverrides(git, folderPath) {
  const output = await _run(git, folderPath, ['config', '--show-scope', '--includes', '--name-only', '-z', '--list']);
  const parts = output.split('\0');
  const names = new Set();
  for (let i = 0; i + 1 < parts.length; i += 2) {
    const match = /^filter\.(.+)\.[^.]+$/is.exec(parts[i + 1]);
    if (match && (parts[i] === 'local' || parts[i] === 'worktree'))
      names.add(match[1]);
  }

  if ([...names].some(name => !/^[\w.-]+$/.test(name)))
    return null;
  return [...names].flatMap(name => [
    '-c', `filter.${name}.clean=`,
    '-c', `filter.${name}.process=`,
    '-c', `filter.${name}.required=false`,
  ]);
}

/** Entries are 'XY path\0', paths relative to the root of the repository. */
function _parseStatus(output, prefix) {
  const files = [];
  for (const entry of output.split('\0')) {
    const code = entry.slice(0, 2);
    const file = entry.slice(3);
    if (!file || !file.startsWith(prefix) || code === ' D' || code === 'D ')
      continue;
    const isNew = code === '??' || code === 'A ' || code === 'AM';
    files.push({ path: file.slice(prefix.length), status: isNew ? 'new' : 'changed' });
  }
  return files;
}

/** Cheap check first: git is only started where a .git exists. */
function _isInRepository(folderPath) {
  let folder = path.resolve(folderPath);
  for (;;) {
    if (fs.existsSync(path.join(folder, '.git')))
      return true;
    const parent = path.dirname(folder);
    if (parent === folder)
      return false;
    folder = parent;
  }
}

/** Full path from PATH: Windows would look in the current folder first, which can be a downloaded project. */
function _findGit() {
  const name = process.platform === 'win32' ? 'git.exe' : 'git';
  return (process.env.PATH ?? '')
    .split(path.delimiter)
    .map(folder => folder.replace(/^"|"$/g, ''))
    .filter(folder => path.isAbsolute(folder))
    .map(folder => path.join(folder, name))
    .find(file => fs.existsSync(file)) ?? null;
}
