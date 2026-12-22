export const PLATFORM_WIN = 'win';
export const PLATFORM_LINUX = 'linux';
export const PLATFORM_MAC_OS = 'macOS';
export const PLATFORM_WEB = 'web';

/**
 * Returns the current platform as a string.
 * @returns {string} 'win', 'linux', 'macOS', 'web', 'unknown'.
 */
export function getPlatform() {
  if (window.electronAPI)
    return window.electronAPI.getPlatform();

  return PLATFORM_WEB;
}

/**
 * Returns the current platform detected from the web browser environment.
 *
 * This function is used when running outside of the Electron desktop app,
 * where the platform information is not available through the Electron API.
 *
 * @returns {string} 'win', 'linux', 'macOS', 'web' or null when no in web.
 */
export function getWebPlatform() {
  if (getPlatform() !== PLATFORM_WEB)
    return null;

  const platform = navigator.platform.toLowerCase();

  if (platform.includes('win'))
    return PLATFORM_WIN;
  
  if (platform.includes('mac'))
    return PLATFORM_MAC_OS;
  
  if (platform.includes('linux'))
    return PLATFORM_LINUX;
  
  return PLATFORM_WEB;
}

/**
 * Checks if a given string is a valid platform. (use the PLATFORM constants for better compatibility)
 * @param {string} platform - The platform string to check.
 * @returns {boolean} True if the platform is one of 'win', 'linux', 'macOS', or 'web'.
 */
export function isPlatform(platform) {
  return platform === PLATFORM_WIN || platform === PLATFORM_LINUX || 
    platform === PLATFORM_MAC_OS || platform === PLATFORM_WEB;
}

/**
 * Checks if the current platform is 'web'/PLATFORM_WEB.
 * @returns {boolean} True if the platform is 'web'/PLATFORM_WEB.
 */
export function isPlatformWeb() {
  return getPlatform() === PLATFORM_WEB;
}

/**
 * Checks if the current platform is 'macOS'.
 * @returns {boolean} True if the platform is 'macOS'.
 */
export function isPlatformMacOS() {
  return getPlatform() === PLATFORM_MAC_OS;
}

/**
 * Determines if the current platform matches a platform specification string.
 * Supports multiple platforms separated by spaces and negation with '!'.
 * Use isPlatform internally to validate the given platform.
 * 
 * Examples:
 *  - "win linux"   -> matches only if platform is 'win' or 'linux'
 *  - "!win linux"  -> matches if platform is not 'win' but is 'linux'
 *  - "!macOS !web" -> matches if platform is neither 'macOS' nor 'web'
 *  - "any" or ""   -> always matches
 *
 * @param {string} itemPlat - Platform specification string.
 * @returns {boolean} True if the current platform matches the specification.
 */
export function isPlatformMatch(itemPlat) {
  if (!itemPlat || itemPlat === 'any')
    return true;

  const plat = getPlatform();
  const items = itemPlat.split(' ');

  return items.some(i => {
    const negation = i.startsWith('!');
    const platform = i.slice(negation ? 1 : 0);

    if (!isPlatform(platform)) {
      console.warn(`Invalid platform '${platform}' skipped in 'isPlatformMatch'`);
      return false;
    }

    return negation ? plat !== platform : plat === platform;
  });
}

/**
 * Toggles the developer tools panel in an Electron environment.
 */
export function toggleDeveloperTools() {
  if (window.electronAPI)
    window.electronAPI.toggleDevTools();
}

/**
 * Zooms the app window one step (Electron only; the web version keeps the browser zoom).
 * @param {-1|0|1} step 1 in, -1 out, 0 reset to 100 %
 * @returns {boolean} false without Electron (the key is left to the browser)
 */
export function zoomWindow(step) {
  if (!window.electronAPI?.zoom)
    return false;
  window.electronAPI.zoom(step);
  return true;
}

/**
 * @brief Determines whether the current runtime is in development mode.
 *
 * This function provides a unified way to detect development mode across
 * different environments:
 *
 * - **Vite (Renderer / Browser)**:
 *   Uses `import.meta.env.DEV`, which is statically replaced at build time
 *   by the Vite bundler.
 *
 * - **Node.js / Electron (Fallback)**:
 *   Falls back to `process.env.NODE_ENV === 'development'` when Vite-specific
 *   environment variables are not available.
 *
 * If neither environment indicator is present, the function safely defaults
 * to `false`.
 *
 * @return {boolean} `true` if running in development mode, otherwise `false`.
 */
export function isDevelopment() {
  // Vite environment (renderer / browser)
  if(typeof import.meta !== 'undefined' && import.meta.env) {
    return !!import.meta.env.DEV;
  }

  // Node / Electron fallback
  if(typeof process !== 'undefined') {
    return process.env.NODE_ENV === 'development';
  }

  return false;
}

export async function onAppClose(callback) {
  if(window.electronAPI) {
    window.electronAPI.onBeforeClose(async () => {
      callback();
    });
    return;
  }

  warnNotSupportedInWeb('onAppClose');
}


export function confirmAppSaveComplete() {
  if(window.electronAPI) {
    window.electronAPI.confirmSaveComplete();
    return;
  }

  warnNotSupportedInWeb('onAppClose');
}

/** Keeps the app open after onAppClose (e.g. the user canceled the unsaved changes dialog). */
export function cancelAppClose() {
  if(window.electronAPI) {
    window.electronAPI.cancelClose();
    return;
  }

  warnNotSupportedInWeb('cancelAppClose');
}

/** Console note for desktop-only calls in the web version. */
export function warnNotSupportedInWeb(funcName) {
  console.warn(`${funcName} is not supported in web mode`);
}