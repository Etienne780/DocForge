import { createProject, createTab, createNode } from '@data/ProjectManager.js';
import { NODE_TYPE } from '@data/NodeTypes.js';
import { generateLinkId } from '@data/LinkManager.js';
import { createTag } from '@data/TagManager.js';
import { createAsset, setAssetBlob } from '@data/AssetManager.js';
import { createExportProfile } from '@data/ExportProfileManager.js';
import { t } from '@core/i18n/I18n.js';

/**
 * name / description are read in the current UI language (hub.presets.<id>), the projects themselves
 * stay as they are. Getters (not spread: a spread would read them once on load).
 */
const _preset = preset => Object.defineProperties(preset, {
  name: { get: () => t(`hub.presets.${preset.id}.name`), enumerable: true },
  description: { get: () => t(`hub.presets.${preset.id}.description`), enumerable: true },
});

/** Built-in presets. In dev the dev presets are added at start (InitPresets). */
export const PROJECT_PRESETS = [
  _preset({
    id: 'blank',
    factory: () => createProject(t('hub.presets.blank.projectName')),
  }),
  _preset({
    id: 'example',
    factory: createExampleProject,
  }),
];

/**
 * Example project: the documentation of a small weather station. Shows the features of
 * DocForge in real use (diagrams, sections, trees, embeds, tags, links, node types, export profiles).
 * @returns {Object}
 */
export function createExampleProject() {
  const project = createProject('Weather Station Docs');
  project.session.builtIn = true;

  _addAsset(project, 'logo.svg', EXAMPLE_LOGO_SVG, { width: 160, height: 160 });
  _addAsset(project, 'station.svg', EXAMPLE_STATION_SVG, { width: 240, height: 320 });
  _addAsset(project, 'config.json', EXAMPLE_CONFIG_JSON);
  _addAsset(project, 'station-1.4.bin', _exampleFirmware());

  project.settings.tags = [
    createTag('intern', { color: '#d65a6a', description: 'Only for the team, not in the public docs' }),
    createTag('beta', { color: '#c9a73e', description: 'Features of the beta firmware' }),
  ];

  // ── Tab 1: Guide ─────────────────────────────────────────────────────────
  const guideTab = project.tabs[0];
  guideTab.name = 'Guide';

  const welcome = createNode('Welcome', `# Weather Station

{width=120 align=center}![Weather Station logo](assets/logo.svg)

The **Skylark** station measures temperature, humidity and pressure and sends them to a gateway every minute.
This project is an example: open any entry in the editor to see how it is written.

{style=card depth=2}
[toc]

## What you get

{bullet=arrow,dash}
- Measurements every 60 seconds
  - Temperature, humidity, pressure
  - Battery level
- Up to 7 days of data in the station[^buffer]
- Live values in the cloud dashboard

Look for the {height=18}![logo](assets/logo.svg) logo on the gateway box.

## Before you start

- [x] A gateway with network access
- [x] Two AA batteries
- [ ] An account for the cloud dashboard

Start with [[quick-start]], then look at the [[config-options]].

<!-- tag: intern -->
> **Team note:** the dashboard account is created by support, see [[internal-notes]].
<!-- /tag -->

[^buffer]: The ring buffer holds 10 080 measurements, older ones are overwritten.
`);

  const gettingStarted = createNode('Getting Started', `# Getting Started

Three steps: install the gateway, pair the station, check the first values.

[toc]
`, [
    createNode('Installation', `# Installation

{float=right width=120 caption="Skylark station"}![Station drawing](assets/station.svg)

Install the gateway software on a Linux machine (a Raspberry Pi is enough):

{copy label="Terminal"}
\`\`\`sh
curl -fsSL https://example.com/install.sh | sh
sudo systemctl enable --now skylark-gateway
\`\`\`

After the install the folder looks like this:

{collapsed=1}
\`\`\`tree
/opt/skylark/
  gateway/              # the service
    config.json         # see Configuration
    + certs/
      ca.pem
      gateway.pem
  firmware/
    station-1.4.bin     # newest station firmware
  logs/
\`\`\`

## Pairing

Hold the button below the antenna for three seconds:

{clip=30%,0,40%,45% width=90 caption="Antenna and status LED"}![Station top](assets/station.svg)

{direction=right edges=curved caption="Pairing"}
\`\`\`diagram:flow
press (Hold button) -> blink [LED blinks] -> scan <Gateway found?>
scan ==> pair [[Pairing]]: yes
pair -> done (Ready)
scan -- wait [Wait 30 s]: no
wait -> scan
\`\`\`

::: The LED does not blink
- Check the batteries.
- Hold the button a bit longer (up to 5 seconds).
:::

::: The gateway finds no station
Move the station closer to the gateway, the radio reaches about 100 m through one wall.
:::
`),
    createNode('Configuration', `# Configuration

The gateway reads \`/opt/skylark/gateway/config.json\` at start:

{lines=8 lang=json caption="gateway/config.json"}![config.json](assets/config.json)

## Options {#options}

{hover=row; striped; col 0: width=160; col 2: align=center}
| Option | Meaning | Default |
|--------|---------|---------|
| \`interval\` | Seconds between two uploads | 60 |
| \`api.url\` | Address of the cloud API | – |
| \`api.token\` | Token of your account | – |
| \`buffer\` | Keep data when offline | true |

An option is read with {lang=js}\`config.get('api.url')\` in plugins.

## Changes in 1.4

{numbers}
\`\`\`diff:json
 {
-  "interval": 120,
+  "interval": 60,
   "buffer": true
 }
\`\`\`
`),
  ]);

  const howItWorks = createNode('How It Works', `# How It Works

The station and the gateway work in two loops: measuring and uploading.
`, [
    createNode('Measuring', `# Measuring

{caption="Measuring cycle"}
\`\`\`diagram:flow
wake (Wake up) -> read [Read sensors] -> check <Values valid?>
check --> read: no, retry
group Radio {
  pack [[Build packet]] -> send [Send]
}
check -> pack: yes
send -> store [(Ring buffer)]
store -> sleep (Sleep 60 s)
\`\`\`

The station sleeps most of the time, so two batteries last about a year.
`),
    createNode('Uploading', `# Uploading

{numbered caption="Upload of one measurement" source}
\`\`\`diagram:sequence
participant st Station
participant gw Gateway
participant api "Cloud API"
st ->> gw: radio packet
gw -> gw: check CRC
alt CRC ok
  gw -> api: POST /v1/readings
  api --> gw: 201 Created
else CRC wrong
  gw ->x st: dropped
end
loop every 10 min
  gw -> api: GET /v1/config
  api --> gw: 200 config
end
note over gw, api: TLS 1.3
\`\`\`
`),
  ], { type: NODE_TYPE.MERGED });

  const internalNotes = createNode('Internal Notes', `# Internal Notes

This entry has the condition \`intern\`: exports with the profile "Public website" leave it out.

- Support creates dashboard accounts by hand.
- Test stations use the ids 200 to 255.

<!-- tag: beta -->
The beta firmware sends a second packet with the wind speed.
<!-- /tag -->
`, [], { tagExpression: 'intern' });

  // replaces the entry of the default tab
  guideTab.nodes = [welcome, gettingStarted, howItWorks, internalNotes];

  // ── Tab 2: Reference ─────────────────────────────────────────────────────
  const referenceTab = createTab('Reference', project);

  const packet = createNode('Radio Packet', `# Radio Packet

Every measurement is one packet of 16 bytes, all numbers little endian.

{unit=B caption="Radio packet"}
\`\`\`diagram:memory
0  +1 head  Sync (0xA5)
   +1 head  Station id
   +2 head  Sequence
   +2 data  Temperature
   +2 data  Humidity
   +4 data  Pressure
14 +2 check CRC-16
group head color=1 Header
group data color=3 Measurements
group check color=4 Check
\`\`\`

Bytes 12 and 13 are free for later versions.

## Status byte

The station id byte holds the status in its upper bits:

{unit=bit offsets=dec scale=equal}
\`\`\`diagram:memory
0 +4 id    Station id
  +1 flag  Battery low
  +1 flag  Sensor fault
  +2 mode  Mode
group id color=1 Id
group flag color=4 Flags
group mode color=5 Mode
\`\`\`

## In C

{copy numbers indent=4}
\`\`\`c
typedef struct {
    uint8_t  sync;
    uint8_t  station;
    uint16_t sequence;
    int16_t  temperature;   /* 0.01 °C */
    uint16_t humidity;      /* 0.01 % */
    uint32_t pressure;      /* Pa */
    uint8_t  reserved[2];
    uint16_t crc;
} packet_t;
\`\`\`
`);

  const api = createNode('Cloud API', `# Cloud API

All calls need the header \`Authorization: Bearer <token>\`.

{hover=row; col 0: width=80 align=center; col 1: width=200}
| Method | Path | Result |
|--------|------|--------|
| GET | \`/v1/readings\` | Measurements of a time range |
| POST | \`/v1/readings\` | Stores one measurement |
| GET | \`/v1/config\` | Settings of the gateway |

{label="Response" copy}
\`\`\`json
{
  "station": 12,
  "time": "2026-05-01T12:00:00Z",
  "temperature": 21.4,
  "humidity": 48.2
}
\`\`\`

<!-- tag: beta -->
::: Beta: wind speed
\`GET /v1/readings?fields=wind\` also returns the wind speed in m/s.
:::
<!-- /tag -->
`);

  const errors = createNode('Error Codes', `# Error Codes

The LED of the station blinks the code.

{hover=row,col; striped; row 3: hl; col 0: width=80 align=center}
| Code | Meaning | What to do |
|------|---------|------------|
| 1 | No gateway | Check that the gateway runs |
| 2 | Weak signal | Move the station closer |
| 3 | Sensor fault | Contact support |
| 4 | Battery low | Change the batteries |
`);

  const appendix = createNode('Appendix', '', [
    createNode('Glossary', `# Glossary

## CRC {#crc}

Check sum at the end of a [[radio-packet]]. A packet with a wrong CRC is dropped.

## Gateway {#gateway}

The machine that receives the packets and sends them to the cloud.

## RSSI {#rssi}

Signal strength in dBm. Above -90 dBm the connection is stable.
`),
    createNode('Firmware', `# Firmware

The newest firmware for the station: [station-1.4.bin](assets/station-1.4.bin)

![Firmware 1.4](assets/station-1.4.bin)

The gateway updates the stations by itself, see [[crc|why the packets are checked]].
`),
  ], { type: NODE_TYPE.FOLDER });

  referenceTab.nodes.push(packet, api, errors, appendix);

  project.links = [
    _link('quick-start', 'Installation', gettingStarted.children[0].id),
    _link('config-options', 'configuration options', gettingStarted.children[1].id, 'options'),
    _link('internal-notes', 'Internal Notes', internalNotes.id),
    _link('radio-packet', 'radio packet', packet.id),
    _link('crc', 'CRC', appendix.children[0].id, 'crc'),
  ];

  project.exportProfiles = [
    createExportProfile('Public website', { format: 'html', tags: [] }),
    createExportProfile('Team handbook (PDF)', { format: 'pdf', tags: ['beta', 'intern'], options: { header: true } }),
  ];

  return project;
}

function _link(slug, name, nodeId, anchor = null) {
  return { id: generateLinkId(), slug, name, target: { nodeId, anchor }, refs: [] };
}

/** Adds a generated file (bytes in memory, written on the first save). */
function _addAsset(project, name, data, meta = {}) {
  const asset = createAsset({ name, meta });
  const blob = new Blob([data], { type: asset.mime });
  asset.size = blob.size;
  project.assets.push(asset);
  setAssetBlob(project, asset.id, blob);
  return asset;
}

function _exampleFirmware() {
  const bytes = new Uint8Array(4096);
  for (let i = 0; i < bytes.length; i++)
    bytes[i] = (i * 31 + 7) & 0xff;
  return bytes;
}

const EXAMPLE_LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="160" height="160" viewBox="0 0 160 160">
  <circle cx="80" cy="80" r="76" fill="#1d2a3a"/>
  <circle cx="62" cy="62" r="24" fill="#f2c14e"/>
  <path d="M44 112a22 22 0 0 1 8-42 30 30 0 0 1 56 4 20 20 0 0 1 8 38z" fill="#e8eef5"/>
  <path d="M58 124l-6 12M80 124l-6 12M102 124l-6 12" stroke="#78a8ff" stroke-width="6" stroke-linecap="round"/>
</svg>
`;

const EXAMPLE_STATION_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="320" viewBox="0 0 240 320">
  <rect width="240" height="320" rx="16" fill="#eef2f6"/>
  <rect x="112" y="120" width="16" height="180" fill="#8a96a3"/>
  <rect x="60" y="40" width="120" height="96" rx="12" fill="#ffffff" stroke="#3a4a5c" stroke-width="4"/>
  <path d="M72 64h96M72 84h96M72 104h96" stroke="#3a4a5c" stroke-width="4"/>
  <circle cx="168" cy="48" r="6" fill="#57b26b"/>
  <path d="M120 40V12" stroke="#3a4a5c" stroke-width="4"/>
  <circle cx="120" cy="10" r="6" fill="#d65a6a"/>
  <rect x="80" y="296" width="80" height="12" rx="4" fill="#3a4a5c"/>
</svg>
`;

const EXAMPLE_CONFIG_JSON = `{
  "interval": 60,
  "buffer": true,
  "api": {
    "url": "https://api.example.com",
    "token": "<your token>"
  },
  "stations": [12, 13, 14],
  "log": { "level": "info", "file": "/opt/skylark/logs/gateway.log" }
}
`;

/**
 * Creates a dedicated showcase project that renders every visual aspect
 * of a Doc Theme — one node per theme parameter category so designers can
 * see exactly what each token controls.
 * @returns {Object}
 */
export function createThemeShowcaseProject() {
  const project = createProject('Theme Showcase');
  project.session.builtIn = true;

  // ── Tab 1: Typography ───────────────────────────────────────────────────
  const typographyTab = project.tabs[0];
  typographyTab.name = 'Typography';

  const headingsNode = createNode('Headings', `# Heading 1 — theme.heading1

The largest heading. Sets the document or page title.

## Heading 2 — theme.heading2

A major section break. Usually the first thing a reader scans.

### Heading 3 — theme.heading3

A subsection. Groups related content within a section.

#### Heading 4 — theme.heading4

Detail level. Rarely used — consider restructuring if needed often.

`);

  const bodyTextNode = createNode('Body Text', `# Body Text

This paragraph uses the base body text style — \`theme.bodyFont\`, \`theme.bodySize\`, \`theme.bodyColor\`, and \`theme.lineHeight\`.

Lorem ipsum dolor sit amet, consectetur adipiscing elit. Pellentesque habitant morbi tristique senectus et netus et malesuada fames ac turpis egestas. Curabitur pretium tincidunt lacus.

A second paragraph follows to show paragraph spacing (\`theme.paragraphSpacing\`). The gap between these two blocks is controlled by that single token.

**Bold text** is rendered with \`theme.boldWeight\` and optionally \`theme.boldColor\`.
*Italic text* uses the default italic style. ***Bold italic*** combines both.
~~Strikethrough~~ uses the base text color.
==Marked text== has a tint of \`mark\` behind it.

Inline \`code\` within a sentence uses \`theme.inlineCodeFont\`, \`theme.inlineCodeBackground\`, and \`theme.inlineCodeColor\`.
`);

  const blockquoteNode = createNode('Blockquote', `# Blockquote

> This is a single-line blockquote. It exercises \`theme.blockquoteBorder\`,
> \`theme.blockquoteBackground\`, \`theme.blockquoteTextColor\`, and \`theme.blockquotePadding\`.

Regular body text follows the blockquote, showing the vertical spacing (\`theme.blockquoteMargin\`).

> A multi-line blockquote continues until the \`>\` prefix stops.
> The left border color is \`theme.blockquoteBorderColor\`.
> The border width is \`theme.blockquoteBorderWidth\`.

---

**Theme tokens exercised:**

| Token                   | Controls                              |
|-------------------------|---------------------------------------|
| \`blockquoteBorderColor\` | Color of the left accent bar         |
| \`blockquoteBorderWidth\` | Thickness of the left accent bar     |
| \`blockquoteBackground\`  | Fill behind the quote block          |
| \`blockquoteTextColor\`   | Text color inside the quote          |
| \`blockquotePadding\`     | Inner spacing                        |
| \`blockquoteMargin\`      | Outer vertical spacing               |

## Callouts

> [!NOTE]
> The color is \`callout-note\`.

> [!TIP]
> The color is \`callout-tip\`.

> [!IMPORTANT]
> The color is \`callout-important\`.

> [!WARNING]
> The color is \`callout-warning\`.

> [!CAUTION]
> The color is \`callout-caution\`.
`);

  typographyTab.nodes = [headingsNode, bodyTextNode, blockquoteNode];

  // ── Tab 2: Code ─────────────────────────────────────────────────────────
  const codeTab = createTab('Code Blocks', project);

  const codeBlockNode = createNode('Code Block Styles', `# Code Block Styles

The block below uses the default \`theme.codeBackground\`, \`theme.codeFont\`, \`theme.codeFontSize\`, and \`theme.codeBorderRadius\`.

\`\`\`javascript
// JavaScript — tests syntax highlight token colors
const fetchUser = async (id) => {
  const res = await fetch(\`/api/users/\${id}\`);
  if (!res.ok) throw new Error('Not found');
  return res.json();
};
\`\`\`

\`\`\`css
/* CSS — tests at-rule, selector, property, and value colors */
:root {
  --accent: oklch(60% 0.2 270);
}

@media (prefers-color-scheme: dark) {
  :root { --accent: oklch(80% 0.15 270); }
}

.card {
  background: var(--accent);
  border-radius: 8px;
}
\`\`\`

\`\`\`html
<!-- HTML — tests tag, attribute, and value highlight colors -->
<section class="card" aria-label="Featured">
  <h2>Title</h2>
  <p>Description text goes here.</p>
</section>
\`\`\`

\`\`\`bash
# Shell — tests comment and command colors
npm install && npm run build
echo "Build complete"
\`\`\`

---

**Theme tokens exercised:**

| Token                   | Controls                              |
|-------------------------|---------------------------------------|
| \`codeBackground\`       | Block background fill                 |
| \`codeBorderColor\`      | Border around the block (if any)      |
| \`codeBorderRadius\`     | Corner rounding                       |
| \`codeFont\`             | Monospace font family                 |
| \`codeFontSize\`         | Font size inside blocks               |
| \`codeLineHeight\`       | Line spacing inside blocks            |
| \`codePadding\`          | Inner spacing                         |
| \`syntaxComment\`        | Color for \`/* comments */\`           |
| \`syntaxKeyword\`        | Color for \`const\`, \`if\`, \`return\` |
| \`syntaxString\`         | Color for string literals             |
| \`syntaxNumber\`         | Color for number literals             |
| \`syntaxFunction\`       | Color for function names              |
| \`syntaxVariable\`       | Color for variable names              |
| \`syntaxOperator\`       | Color for operators (\`=\`, \`+\`, …)   |
| \`syntaxPunctuation\`    | Color for brackets and braces         |
`);

  const codeExtrasNode = createNode('Diff, Guides & Labels', `# Diff, Guides & Labels

## Diff — code-diff-add, code-diff-removed

{numbers}
\`\`\`diff:js
 function total(items) {
-  return items.reduce((a, b) => a + b);
+  return items.reduce((sum, item) => sum + item.price, 0);
 }
\`\`\`

## Indent guides — code-indent-guide

{indent=2 copy}
\`\`\`json
{
  "server": {
    "port": 8080,
    "routes": {
      "/": "index.html"
    }
  }
}
\`\`\`

## Language tag — code-tag-text

{label="Terminal"}
\`\`\`sh
npm run build
\`\`\`

Inline code with a language: {lang=js}\`const answer = 42;\`
`);

  codeTab.nodes.push(codeBlockNode, codeExtrasNode);

  // ── Tab 3: Lists & Tables ───────────────────────────────────────────────
  const listsTab = createTab('Lists & Tables', project);

  const listsNode = createNode('Lists', `# Lists

## Unordered list

- First item — \`theme.listBulletColor\` and \`theme.listBulletSize\`
- Second item
  - Nested item — \`theme.listIndent\` controls the indent depth
  - Another nested item
    - Third level nesting
- Third item

## Ordered list

1. First step — \`theme.listNumberColor\`
2. Second step
   1. Sub-step A
   2. Sub-step B
3. Third step

## Check marks — checkbox

- [x] Done
- [ ] Open
1. [x] Also in ordered lists

## Bullet styles — bullet

{bullet=square,dash,arrow}
- Square
  - Dash
    - Arrow

## Footnotes — footnote

A sentence with a footnote[^1] and a second one[^2].

[^1]: The reference and the list below use the footnote color.
[^2]: The text also shows on hover.

---

**Theme tokens exercised:**

| Token               | Controls                               |
|---------------------|----------------------------------------|
| \`listBulletColor\`  | Color of unordered bullet markers      |
| \`listBulletSize\`   | Size of bullet markers                 |
| \`listNumberColor\`  | Color of ordered list numbers          |
| \`listIndent\`       | Horizontal indent per nesting level    |
| \`listSpacing\`      | Vertical gap between list items        |
| \`listMargin\`       | Outer vertical margin around the list  |
`);

  const tablesNode = createNode('Tables', `# Tables

## Basic table

| Column A      | Column B       | Column C       |
|---------------|----------------|----------------|
| Row 1, Cell A | Row 1, Cell B  | Row 1, Cell C  |
| Row 2, Cell A | Row 2, Cell B  | Row 2, Cell C  |
| Row 3, Cell A | Row 3, Cell B  | Row 3, Cell C  |

The header row uses \`theme.tableHeaderBackground\` and \`theme.tableHeaderColor\`.
Body rows alternate with \`theme.tableRowBackground\` and \`theme.tableRowAltBackground\`.

## Alignment columns

| Left-aligned | Centered     | Right-aligned |
|:-------------|:------------:|--------------:|
| Apple        | Banana       | Cherry        |
| Dog          | Elephant     | Fox           |
| 1            | 2            | 3             |

## Highlights — table-highlight, table-hover, table-stripe

{hover=row,col; striped; row 2: hl; col 3: hl}
| Region  | Q1  | Q2  | Q3  | Q4  |
|---------|----:|----:|----:|----:|
| North   | 120 | 135 | 150 | 160 |
| South   | 98  | 110 | 125 | 140 |
| East    | 143 | 150 | 149 | 170 |
| West    | 87  | 95  | 101 | 120 |

## Wide table (tests horizontal overflow / scroll)

| ID   | Name            | Role           | Department    | Location    | Status   |
|------|-----------------|----------------|---------------|-------------|----------|
| 001  | Alice Hoffmann  | Lead Engineer  | Platform      | Berlin      | Active   |
| 002  | Ben Carter      | Designer       | Product       | London      | Active   |
| 003  | Chloé Dupont    | PM             | Growth        | Paris       | On leave |

---

**Theme tokens exercised:**

| Token                    | Controls                             |
|--------------------------|--------------------------------------|
| \`tableHeaderBackground\` | Header row fill                      |
| \`tableHeaderColor\`      | Header row text color                |
| \`tableHeaderWeight\`     | Header font weight                   |
| \`tableBorderColor\`      | Border color between cells/rows      |
| \`tableBorderWidth\`      | Border thickness                     |
| \`tableRowBackground\`    | Body row fill                        |
| \`tableRowAltBackground\` | Alternating row fill (striped)       |
| \`tableCellPadding\`      | Inner spacing per cell               |
| \`tableBorderRadius\`     | Corner rounding of the whole table   |
`);

  listsTab.nodes.push(listsNode, tablesNode);

  // ── Tab 4: Layout ───────────────────────────────────────────────────────
  const layoutTab = createTab('Layout', project);

  const dividerNode = createNode('Dividers & Spacing', `# Dividers & Spacing

## Horizontal rule

A full-width divider produced with \`---\`.

---

Another divider follows after this paragraph.

---

The vertical space above and below each divider is \`theme.hrMargin\`.
The line itself uses \`theme.hrColor\` and \`theme.hrThickness\`.

## Document spacing

The outer document padding is \`theme.documentPadding\`.
The maximum content width is \`theme.contentMaxWidth\`.

\`\`\`
┌─────────────────────────────────────────┐
│           documentPadding               │
│  ┌───────────────────────────────────┐  │
│  │       contentMaxWidth             │  │
│  │                                   │  │
│  │   Your markdown content here      │  │
│  │                                   │  │
│  └───────────────────────────────────┘  │
│           documentPadding               │
└─────────────────────────────────────────┘
\`\`\`

---

**Theme tokens exercised:**

| Token               | Controls                              |
|---------------------|---------------------------------------|
| \`hrColor\`          | Divider line color                    |
| \`hrThickness\`      | Divider line height / thickness       |
| \`hrMargin\`         | Vertical spacing around \`---\`        |
| \`documentPadding\`  | Outer padding of the whole document   |
| \`contentMaxWidth\`  | Maximum width of the content column   |
| \`documentBackground\` | Background color of the document    |
| \`documentColor\`    | Default text color (root level)       |
`);

  const linksNode = createNode('Links', `# Links

Inline links appear throughout documentation. This node tests link styling.

## Inline links

Visit the [MDN Web Docs](https://developer.mozilla.org) for CSS reference.
Check the [CSS Tricks almanac](https://css-tricks.com/almanac) for practical examples.
The [W3C specification](https://www.w3.org/TR/css/) is the authoritative source.

## Link states (hover and visited)

Click any link above to test \`theme.linkVisitedColor\`.
Hover over a link to test \`theme.linkHoverColor\` and \`theme.linkHoverDecoration\`.

## Link inside a table

| Resource       | URL                               | Type  |
|----------------|-----------------------------------|-------|
| MDN            | [mdn](https://developer.mozilla.org) | Docs  |
| Can I Use      | [caniuse](https://caniuse.com)    | Compatibility |

---

**Theme tokens exercised:**

| Token                 | Controls                              |
|-----------------------|---------------------------------------|
| \`linkColor\`          | Default link text color               |
| \`linkDecoration\`     | Default underline style               |
| \`linkHoverColor\`     | Link color on hover                   |
| \`linkHoverDecoration\` | Underline style on hover             |
| \`linkVisitedColor\`   | Color after the link has been visited |
| \`linkWeight\`         | Font weight of links                  |
`);

  const sectionsNode = createNode('Sections', `# Sections

Collapsible sections are written as \`::: Title\` ... \`:::\` and start collapsed.

{open}
::: Open section — section-title, section-background
The title bar, the title, the border and the arrow have their own colors (Sections in the theme editor).

- Any content works inside
- Also nested sections
:::

::: Collapsed section — click to open
Hidden until the title is clicked.
:::
`);

  const treeNode = createNode('Trees', `# Trees

{collapsible}
\`\`\`tree
src/                # sources
  core/
    Parser.js
    Builder.js
  + assets/
    logo.svg
  ! config/
    app.json
README.md
\`\`\`
`);

  const tocNode = createNode('Table of Contents', `# Table of Contents

The styles of \`[toc]\` use toc-background and toc-text of the export page as well as the accent.

{style=card depth=2}
[toc]

## Card style

{style=tree numbered}
[toc]

## Tree style

{style=outline}
[toc]

## Outline style

{style=leader title="Leader style"}
[toc]

## Leader style
`);

  const embedNode = createNode('Embeds', `# Embeds

{width=120 align=center caption="Image with caption"}![Sample image](assets/sample.svg)

{float=right width=80}![Floating image](assets/sample.svg)
A floating image lets the text flow around it. Lorem ipsum dolor sit amet, consectetur adipiscing elit,
sed do eiusmod tempor incididunt ut labore et dolore magna aliqua. Inline: {height=16}![icon](assets/sample.svg) in a line.

{lines=4 lang=json caption="Text excerpt"}![sample.json](assets/sample.json)

![Card for other files](assets/sample.bin)
`);

  layoutTab.nodes.push(dividerNode, linksNode, sectionsNode, treeNode, tocNode, embedNode);

  _addAsset(project, 'sample.svg', EXAMPLE_LOGO_SVG, { width: 160, height: 160 });
  _addAsset(project, 'sample.json', EXAMPLE_CONFIG_JSON);
  _addAsset(project, 'sample.bin', _exampleFirmware());

  // ── Tab 5: Diagrams ─────────────────────────────────────────────────────
  const diagramTab = createTab('Diagrams', project);

  const memoryNode = createNode('Memory', `# Memory Diagram

Lines, boxes and text use diagram-line, diagram-box, diagram-box-border and diagram-text.
The groups use the palette diagram-color-1 to diagram-color-8.

{unit=B}
\`\`\`diagram:memory
0 +4 c1 Color 1
  +4 c2 Color 2
  +4 c3 Color 3
  +4 c4 Color 4
  +4 c5 Color 5
  +4 c6 Color 6
  +4 c7 Color 7
  +4 c8 Color 8
  +4 -  No group
40 +4 -  After free space
group c1 color=1 diagram-color-1
group c2 color=2 diagram-color-2
group c3 color=3 diagram-color-3
group c4 color=4 diagram-color-4
group c5 color=5 diagram-color-5
group c6 color=6 diagram-color-6
group c7 color=7 diagram-color-7
group c8 color=8 diagram-color-8
\`\`\`
`);

  const sequenceNode = createNode('Sequence', `# Sequence Diagram

Notes use diagram-note, the frames diagram-box-border.

{numbered mirror caption="Caption below the diagram"}
\`\`\`diagram:sequence
participant user User
participant app App
participant db Database
user -> app: open page
alt cached
  app --> user: cached page
else not cached
  app ->> db: query
  db --> app: rows
  app --> user: page
end
note over app, db: diagram-note
\`\`\`
`);

  const flowNode = createNode('Flow', `# Flow Diagram

Every group frame takes the next palette color.

{direction=right}
\`\`\`diagram:flow
group One {
  a (Rounded)
}
group Two {
  b [Box]
}
group Three {
  c <Decision>
}
group Four {
  d [[Subprocess]]
}
group Five {
  e [(Database)]
}
group Six {
  f [Box]
}
group Seven {
  g [Box]
}
group Eight {
  h [Box]
}
a -> b ==> c --> d -- e <-> f -> g -> h
\`\`\`
`);

  const stateNode = createNode('State', `# State Diagram

States use the box colors, start, end and fork / join bars diagram-line, notes the note color and a composite state the palette.

\`\`\`diagram:state
[*] -> Idle
Idle -> Running: start()
state Running "Running" {
  [*] -> Loading -> Ready
}
Running -> check: done
choice check
check -> Idle: ok
check --> Running: retry
Idle -> split
fork split
split -> A
split -> B
join merge
A -> merge
B -> merge
merge -> [*]
note Idle: waits for input
\`\`\`
`);

  const scatterNode = createNode('Scatter', `# Scatter

Groups take the palette colors in order, points without a group use diagram-line; the fields of a matrix use palette colors 1 to 4.

{x="Effort" y="Value" quadrants="Quick wins, Big projects, Later, Drop"}
\`\`\`diagram:scatter
group cloud color=2 Cloud
Dark mode:   0.2, 0.8
Sync server: 0.85, 0.9, 30 cloud
Plugin API:  0.7, 0.65, 18 cloud
New icons:   0.3, 0.2
Tooltips:    0.12, 0.55
\`\`\`

{x="Frame time (ms)" y="Memory (MB)" trend legend=right}
\`\`\`diagram:scatter
Scene A: 8, 210 light
Scene B: 12, 260 light
Scene C: 15, 300 light
Scene D: 22, 520 heavy
Scene E: 28, 610 heavy
Scene F: 35, 760 heavy
\`\`\`
`);

  const timelineNode = createNode('Timeline', `# Timeline

Groups take the palette colors in order, events without a group use diagram-line; the line at today uses the accent color.

{today=2026-08-15}
\`\`\`diagram:timeline
group beta color=3 Beta
group plan Planned
2026-01-15        v2.0  First version with folder projects
2026-03..2026-05  Beta phase  beta
2026-06           v2.5  Export profiles
2026-07..2026-09  Summer break  plan
2026-12           v3.0  Diagrams, tags  milestone
\`\`\`

{orientation=vertical scale=month}
\`\`\`diagram:timeline
2026-02-01        Kickoff
2026-02..2026-04  Concept  First drafts and reviews
2026-05-15        Prototype  milestone
2026-06..2026-08  Build
2026-09-01        Release  milestone
\`\`\`
`);

  const ganttNode = createNode('Gantt', `# Gantt

Sections take the palette colors in order (bars and a light band), tasks without a section use diagram-line; markers use the diagram text color.

{weekends=skip today=2027-01-20}
\`\`\`diagram:gantt
section Planning
concept  Concept         2027-01-04         5d          100%
review   Review          after concept      2d          100%
section Build
impl     Implementation  after review       3w          40%
docs     Documentation   after review       2027-02-05  10%
section Release
release  Release         after impl, docs   milestone
marker 2027-02-01 "Feature freeze"
\`\`\`
`);

  const treeDiagramNode = createNode('Tree', `# Tree

Each main branch takes a palette color (border, light fill and its lines); the root uses diagram-box and diagram-box-border.

\`\`\`diagram:tree
Management
  Development  [Team A]
    Frontend
    Backend
    (QA)
  Sales
    North
    South
  <Support>
\`\`\`

{layout=radial}
\`\`\`diagram:tree
DocForge
  Editor
    Markdown
    Preview
  Diagrams
    flow
    chart
    tree
  Export
    HTML
    PDF
\`\`\`

{layout=treemap unit=MB}
\`\`\`diagram:tree
Project
  assets
    Images: 420
    Videos: 900
  docs: 120
  src
    core: 300
    ui: 180
\`\`\`
`);

  const sankeyNode = createNode('Sankey', `# Sankey

Nodes take the palette colors in order, each band the color of its source (light).

{unit=€}
\`\`\`diagram:sankey
Budget -> Development: 60
Budget -> Marketing: 25
Budget -> Admin: 15
Development -> Frontend: 35
Development -> Backend: 25
Marketing -> Online: 18
Marketing -> Fairs: 7
\`\`\`
`);

  const erNode = createNode('ER', `# ER

Tables use diagram-box and diagram-box-border, the header a mix of both; types, keys and notes use diagram-line.

\`\`\`diagram:er
User {
  id         int   PK
  email      text  UK
  createdAt  date
}
Post {
  id      int   PK
  userId  int   FK  "Author"
  title   text
}
Comment {
  id      int   PK
  postId  int   FK
  body    text
}
User 1--* Post: writes
Post 1--0..* Comment
\`\`\`
`);

  const classNode = createNode('Class', `# Class

Like ER tables; inheritance and aggregation ends are filled with the diagram background.

\`\`\`diagram:class
interface Shape {
  + area(): number
}
abstract class Base : Shape {
  # id: string
  + abstract draw()
}
class Circle : Base {
  - radius: number
  + area(): number
}
enum Color {
  RED
  GREEN
}
Canvas "1" *-- "*" Shape: contains
Canvas o-- Color
\`\`\`
`);

  const complexityNode = createNode('Complexity', `# Complexity

Curves take the palette colors in order; axes, ticks and the marker line use diagram-line.

{n=1..64 marker=32 unit=ops}
\`\`\`diagram:complexity
Hash lookup:    1
Binary search:  log n
Linear search:  n
Mergesort:      O(n log n)
Bubblesort:     n^2
Brute force:    2^n
\`\`\`

{n=1..1000 y=log labels=legend}
\`\`\`diagram:complexity
n log n:  n log n
n^2:      n^2
n^3:      n^3
2^n:      2^n
\`\`\`
`);

  const plotNode = createNode('Plot', `# Plot

Functions take the palette colors in order, points and their texts are in the color of the diagram text.

{x=-2pi..2pi}
\`\`\`diagram:plot
f(x) = sin x
g(x) = cos x
h(x) = x - x^3/6  "Taylor of sin"
point pi/2, 1  "Maximum"
point 0, 0
\`\`\`

{x=-2..2 y=-2..2 axes=box aspect=equal}
\`\`\`diagram:plot
top(x) = sqrt(1 - x^2)  "Circle"
bottom(x) = -sqrt(1 - x^2)  "Circle"
p(x) = x^2 - 1
\`\`\`
`);

  const chartNode = createNode('Chart', `# Chart

Bars, lines, pieces and legends take the palette colors in order; grid lines and ticks use diagram-line.

{type=bar values=on}
\`\`\`diagram:chart
series S1, S2, S3, S4, S5, S6, S7, S8
Colors: 8, 7, 6, 5, 4, 3, 2, 1
\`\`\`

{type=line curve=smooth unit=ms}
\`\`\`diagram:chart
series Release, Debug
v1.0: 120, 340
v1.1: 95, 310
v1.2: 80, 260
v1.3: 70, 220
\`\`\`

{type=area stacked}
\`\`\`diagram:chart
series Images, Code, Docs
Jan: 20, 10, 5
Feb: 30, 15, 8
Mar: 35, 25, 10
Apr: 50, 30, 12
\`\`\`

{type=pie donut total unit=MB legend=right}
\`\`\`diagram:chart
Images: 420
Code: 180
Documents: 95
Other: 30
\`\`\`

{type=radar max=10}
\`\`\`diagram:chart
series Before, After
Speed: 6, 9
Size: 8, 7
Safety: 5, 9
Docs: 3, 8
Tests: 4, 7
\`\`\`

{type=heatmap}
\`\`\`diagram:chart
series Mon, Tue, Wed, Thu, Fri
Morning: 2, 5, 3, 8, 4
Noon: 6, 9, 7, 10, 6
Evening: 3, 4, 2, 5, 9
\`\`\`

{type=funnel}
\`\`\`diagram:chart
Visitors: 1000
Downloads: 420
Installed: 310
Active: 180
\`\`\`
`);

  diagramTab.nodes.push(memoryNode, sequenceNode, flowNode, stateNode, chartNode, scatterNode, timelineNode, ganttNode, treeDiagramNode, sankeyNode, erNode, classNode, complexityNode, plotNode);

  return project;
}