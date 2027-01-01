import { Menu } from 'electron';

/**
 * Application menu: Electron's default menu without the zoom items. Their accelerators
 * (Ctrl++, Ctrl+-, Ctrl+0) would react to every key the renderer leaves unhandled, also after the
 * zoom shortcuts were changed in the preferences. Zooming goes through the renderer (window:zoom).
 * Also without the reload items: they don't ask about unsaved changes, the renderer handles Ctrl+R (InitHotkeys.js).
 * The menu bar is hidden (frameless window), the remaining accelerators and the macOS app / edit menus stay.
 */
export function setupAppMenu() {
  const isMac = process.platform === 'darwin';

  const template = [
    ...(isMac ? [{ role: 'appMenu' }] : []),
    { role: 'fileMenu' },
    { role: 'editMenu' },
    {
      label: 'View',
      submenu: [
        { role: 'toggleDevTools' },
        { type: 'separator' },
        { role: 'togglefullscreen' },
      ],
    },
    { role: 'windowMenu' },
  ];

  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}
