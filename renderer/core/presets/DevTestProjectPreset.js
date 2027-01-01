// ─── DevTestProjectPreset ─────────────────────────────────────────────────────
//
// Dev-only project preset that exercises everything a project can hold in one
// place, to test the editor, preview, export and folder save/load:
//
//  - Markdown: headings, emphasis, lists, quotes, rules, links, comments,
//    unsupported syntax (must stay text)
//  - Tables + table properties (hover, striped, hl, width, line, align)
//  - Code blocks: languages, diff, diff:lang, unknown tags, nested fences,
//    code properties (copy, numbers, label, indent), inline highlighted code
//  - Sections (::: Title ... :::): collapsed / open, nested, unclosed, stray close
//  - Lists (bullets, check marks, auto numbers), footnotes, trees, toc styles
//  - Diagrams (memory, sequence, flow, state, chart, scatter, timeline, gantt, tree, sankey, er, class, complexity, plot) with every property and error cases
//  - Assets + embeds (image, text, card, clip, fit, float, inline, missing, remote)
//  - Tags: project list, regions (nested, inline, invalid), node conditions
//  - Export profiles (every format, scope and split)
//  - Node types: page, folder, merged (embed + separate), deep nesting
//  - Reference links + anchors, incl. broken / unknown / missing anchors
//  - Several tabs: an empty tab, names that need a filesystem-safe slug
//  - Two project themes (one active) incl. per-theme language styles
//  - Format guide settings, tab size 4 (tabs in code blocks, indent=tab)

import { createProject, createTab, createNode } from '@data/ProjectManager.js';
import { NODE_TYPE, NODE_MERGE_MODE } from '@data/NodeTypes.js';
import { generateLinkId } from '@data/LinkManager.js';
import { createDocTheme, modifyThemeValue } from '@data/DocThemeManager.js';
import { findSyntaxDefinitionByAlias, getHighlightStylesForLang } from '@data/SyntaxDefinitionManager.js';
import { createTag } from '@data/TagManager.js';
import { createAsset, setAssetBlob } from '@data/AssetManager.js';
import { createExportProfile } from '@data/ExportProfileManager.js';

export function createDevTestProject() {
  const project = createProject('DocForge Test Project');

  const markdownTab = project.tabs[0];
  markdownTab.name = 'Markdown';
  markdownTab.nodes = _createMarkdownNodes();

  const structureTab = createTab('Structure', project);
  structureTab.nodes = _createStructureNodes();

  const linksTab = createTab('Links', project);
  const { nodes: linkNodes, targets } = _createLinkNodes();
  linksTab.nodes = linkNodes;

  const featuresTab = createTab('Features', project);
  featuresTab.nodes = _createFeatureNodes();

  createTab('Empty Tab', project);

  const specialTab = createTab('Special / Chars: *?"<>|', project);
  specialTab.nodes = _createSpecialNameNodes();

  project.links = _createLinks(project, targets);
  project.settings.tags = _createTags();
  _createAssets(project);
  project.exportProfiles = _createExportProfiles(project);

  const themes = _createThemes();
  project.themes = themes;
  project.settings.isThemePreset = false;
  project.settings.currentThemeId = themes[0].id;

  project.settings.formatGuide = {
    enabled: true,
    preferences: 'Test preferences: write short entries, one topic per entry.',
  };
  project.settings.tabSize = 4;

  return project;
}

// ─── Markdown ───────────────────────────────────────────────────────────────

function _createMarkdownNodes() {
  const text = createNode('Text & Headings', `# Heading 1

Paragraph directly below h1. **Bold**, *italic*, _italic underscore_, ***bold italic***, ~~strikethrough~~, ==marked text==, ==marked **bold** ~~struck~~== and \`inline code\`. Inside of a word: a==b==c. Not marked: a == b, x === y.

## Heading 2

Automatic link: https://example.com/a_b_c?x=1&y=2. In brackets (https://example.com/a_(b)), not in \`https://example.com\` or https\\://example.com.

A second paragraph with an [external link](https://example.com) and a long line that should wrap: Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua.

### Heading 3

#### Heading 4

##### Heading 5

###### Heading 6

> A single blockquote line.

> First quote line.
> Second quote line with **bold** and \`code\`.
>
> Second paragraph:
>
> - item
>   - nested item
>
> > Nested quote
>
> \`\`\`js
> const a = 1;
> \`\`\`

>= 5 stays text

> [!NOTE]
> Text of a note callout with **bold** and \`code\`.

> [!TIP]
> Text of a tip callout with **bold** and \`code\`.

> [!IMPORTANT]
> Text of a important callout with **bold** and \`code\`.

> [!WARNING]
> Text of a warning callout with **bold** and \`code\`.

> [!CAUTION]
> Text of a caution callout with **bold** and \`code\`.

> [!tip] Own *title*
>
> - item
> - item
>
> > [!WARNING]
> > Callout inside of a callout

> [!UNKNOWN]
> Unknown type, stays a quote

---

## Comments

Text before a comment line.
<!-- this comment line must not render -->
Text after a comment line.

<!--
A multi-line comment
that must not render.
-->

Paragraph after a multi-line comment. Inline <!-- hidden --> comment inside a sentence.

Comment inside inline code stays text: \`<!-- visible -->\`.

Unclosed comment stays text: <!-- never closed

## Unsupported syntax (must stay text)

![image](https://example.com/image.png)

<b>raw html</b> and <div>block html</div>

- [ ] task list item

Footnote[^1]

Setext heading
==============
`);

  const lists = createNode('Lists', `# Lists

## Unordered

- Item with dash
- Item with **bold**
  - Nested with 2 spaces
    - Nested with 4 spaces
      - Third level
- Back to root

* Item with star
* Second star item

## Ordered

1. First
2. Second
3. Third
   1. Nested ordered
   2. Nested ordered

## Mixed

1. Ordered root
  - Unordered child
  - Unordered child
2. Ordered root again

## Spacing

- Item before a paragraph

Paragraph between two lists.

- Item after a paragraph
`);

  const tables = createNode('Tables', `# Tables

## Basic

| Name | Value | Notes |
|------|-------|-------|
| a    | 1     | first |
| b    | 2     | **bold** and \`code\` |

## Separator alignment

| Left | Center | Right |
|:-----|:------:|------:|
| l    | c      | r     |
| left | center | right |

## All properties

{
  hover=cell,row,col; striped
  row 0: line=3
  row 2: hl
  col 1: hl width=120 align=center line=2
  col 3: width=20%
  cell 3,2: hl align=right
}
| Row | Col 1 (hl, 120px) | Col 2 | Col 3 (20%) |
|-----|-------------------|-------|-------------|
| 1   | a                 | b     | c           |
| 2   | hl row            | hl row| hl row      |
| 3   | d                 | hl cell, right | e  |
| 4   | f                 | g     | h           |

## Hover variants

{hover}
| hover = cell | b |
|---|---|
| 1 | 2 |

{hover=row}
| hover = row | b |
|---|---|
| 1 | 2 |

{hover=col}
| hover = col | b |
|---|---|
| 1 | 2 |

## Properties inside a comment

<!-- {striped; col 0: hl} -->
| Striped | via comment |
|---------|-------------|
| 1       | a           |
| 2       | b           |
| 3       | c           |

## Invalid values (ignored)

{line=12; col 0: width=abc align=diagonal; row 99: hl}
| line=12 clamped/ignored | b |
|---|---|
| 1 | 2 |

## Not property syntax (stays text)

{ "json": 1 }
| a | b |
|---|---|
| 1 | 2 |

## Property block without element (removed)

{striped}

Paragraph after the dangling property block.

## Long table (sticky header)

{striped; hover=row}
| # | Name | Description |
|---|------|-------------|
${Array.from({ length: 40 }, (_, i) => `| ${i + 1} | Row ${i + 1} | Scroll down, the header should stay visible |`).join('\n')}
`);

  const code = createNode('Code', `# Code

## Languages

\`\`\`js
// JavaScript
const answer = 42;
function greet(name) {
  return \`Hello \${name}\`;
}
\`\`\`

\`\`\`cpp
#include <mutex>
std::mutex m;
int main() { std::lock_guard<std::mutex> lock(m); return 0; }
\`\`\`

\`\`\`python
def greet(name: str) -> str:
    return f"Hello {name}"
\`\`\`

\`\`\`json
{ "name": "DocForge", "version": 1, "enabled": true }
\`\`\`

\`\`\`test
// TestLang (dev-only built-in language)
let value = 1;
\`\`\`

## Diff

\`\`\`diff
unchanged line
-removed line
+added line
unchanged line
\`\`\`

\`\`\`diff:js
const a = 1;
-const b = 2;
+const b = 3;
+const c = 4;
\`\`\`

## Unknown and missing tags

\`\`\`notalanguage
Unknown tag, no highlighting.
\`\`\`

\`\`\`
No tag at all.
\`\`\`

## Nested fence (4 backticks)

\`\`\`\`md
\`\`\`js
const nested = true;
\`\`\`
\`\`\`\`

## Long line (horizontal scroll)

\`\`\`js
const longLine = 'Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor incididunt ut labore et dolore magna aliqua';
\`\`\`

## Code properties

{copy}
\`\`\`js
// copy button
const copy = true;
\`\`\`

{numbers}
\`\`\`js
// line numbers
const a = 1;
const b = 2;
const c = 3;
\`\`\`

{label="Custom Label"}
\`\`\`js
const label = 'custom';
\`\`\`

{label=none}
\`\`\`js
const label = 'none';
\`\`\`

{indent=2}
\`\`\`cpp
// indent guides, 2 spaces per level
{
  {
    int i;

    int j;
  }
}
\`\`\`

{indent=tab; numbers}
\`\`\`js
// indent guides, tabs
function run() {
	if (true) {
		return 1;
	}
}
\`\`\`

{
  copy
  numbers
  label="All Properties"
}
\`\`\`diff:js
const a = 1;
-const b = 2;
+const b = 3;
const c = 4;
\`\`\`

<!-- {copy; numbers} -->
\`\`\`python
# properties inside a comment
print("hello")
\`\`\`

## Inline code

Plain \`inline code\`, highlighted {lang=cpp}\`std::vector<int> v;\`, {lang=js}\`const x = 1;\`, unknown {lang=nope}\`still code\`.

Invalid property in front stays text: { nope }\`code\`.

Comment-like text in code: \`<!-- not a comment -->\`.
`);

  const sections = createNode('Sections', `# Sections

[toc]

::: Collapsed section with **bold** title
Text inside a section.

- list item
- list item

| a | b |
|---|---|
| 1 | 2 |
:::

{open}
::: Open section
\`\`\`js
// ::: inside code is no section
const x = 1;
\`\`\`

::: Nested section
## Heading inside a nested section
Linked from the [toc] above (a click opens the sections around it).
:::
:::

:: not a section (two colons) and a stray close below stays text

:::

::: Unclosed section ends with the entry
Last text.
`);

  return [text, lists, tables, code, sections];
}

// ─── Features (lists, trees, toc, diagrams, embeds, tags) ───────────────────

function _createFeatureNodes() {
  const lists = createNode('Lists & Checks', `# Lists & Checks

{bullet=dash}
- Dash
  - Dash on every level

{bullet=disc,circle,square,dash,arrow,none}
- disc
  - circle
    - square
      - dash
        - arrow
          - none
            - disc again

{bullet=nope}
- Invalid bullet value is ignored

- [x] Checked
- [ ] Unchecked
  - [x] Nested checked
1. [x] Ordered checked
2. [ ] Ordered unchecked

Inline a[x]b and a[ ]b, escaped \\[ ] stays text, [x](https://example.com) is a link.

n. Auto number
n. Next auto number
7. Written number
n. After written number

Footnotes[^a] in order of use[^b], reused[^a], unknown[^missing].

[^b]: Second footnote, defined first.
[^a]: First footnote with **bold** and \`code\`.
[^unused]: Never used, not listed.
`);

  const trees = createNode('Trees', `# Trees

\`\`\`tree
src/              # sources
  core/
    Parser.js     # comment
  + assets/
    logo.png
README.md
\`\`\`

{collapsible}
\`\`\`tree
+ collapsed/
  a.txt
- open/
  b.txt
! fixed/
  c.txt
\`\`\`

{collapsed=1}
\`\`\`tree
level1/
  level2/
    level3/
      file.txt
\`\`\`

From the tree command:

\`\`\`tree
.
├── package.json
├── src
│   ├── index.js
│   └── util
│       └── math.js
└── README.md
\`\`\`

Pipe prefixes and tabs (tab size 4):

\`\`\`tree
root/
|-a.txt
|-sub/
|-|-b.txt
	tabbed/
		deep.txt
\`\`\`

Empty tree:

\`\`\`tree
\`\`\`
`);

  const toc = createNode('TOC Styles', `# TOC Styles

[toc]

## Default {#toc-default}

{style=card depth=2 title="Card, depth 2"}
[toc]

### Card

{style=tree numbered}
[toc]

### Tree numbered

{style=outline depth=3}
[toc]

#### Outline

{style=leader}
[toc]

## Leader

{style=nope depth=99}
[toc]

## Invalid values are ignored
`);

  const diagrams = createNode('Diagrams', `# Diagrams

## Memory

{unit=B offsets=hex caption="Memory with caption" source}
\`\`\`diagram:memory
# comment line
0x0000 +16  header  File header
       +4   header  Version
       +236 data    Payload
0x0100 ..0x0104 check CRC32
0b1_0000_0100 +0x10 -  Binary start, no group
group header color=2 Header data
group data Payload text
\`\`\`

{unit=bit wrap=32 offsets=dec legend=off}
\`\`\`diagram:memory
+4  ver   Version
+4  ihl   IHL
+8  tos   TOS
+16 len   Total length
+16 id    Identification
+3  flags Flags
+13 frag  Fragment offset
\`\`\`

{scale=equal offsets=none width=300 align=right}
\`\`\`diagram:memory
+1 a Small
+1000 b Large
\`\`\`

## Sequence

{numbered mirror spacing=24}
\`\`\`diagram:sequence
participant a Alice
participant b "Bob Builder"
a -> b: call
b --> a: reply
a ->> b: async
a ->x b: lost
b -->> a: dashed async
b -->x a: dashed lost
a -> a: self\\nwith break
note left of a: left
note right of b: right
note over a, b: over both
loop retry
  opt optional
    alt ok
      b --> a: fine
    else fail
      b --> a: error
    end
  end
end
c -> a: implicit participant
\`\`\`

## Flow

{direction=right edges=straight spacing=48}
\`\`\`diagram:flow
start (Start) -> input [Read\\ninput] -> check <Valid?>
check --> input: no
check -.-> skip [Skip]
group Backend {
  save [[Save]] -> db [(Database)]
  group Cache {
    cache [Cache]
  }
  db ==> cache
}
check -> save: yes
cache -> done (Done)
a <-> b
b -- c
group Tools: a, b
done -> done: retry
\`\`\`

{edges=curved}
\`\`\`diagram:flow
x -> y -> z -> x
\`\`\`

## State

\`\`\`diagram:state
# comment
[*] -> Idle
Idle -> Running: start()
state Running "Running\\nnow" {
  [*] -> Loading
  Loading -> Ready --> [*]
  state Inner {
    [*] -> Deep
  }
}
Running -> Paused: pause()
Paused -> Running: resume()
Running -> [*]: stop()
Idle -> Idle: tick
choice check
fork f
join j
Paused -> check
check -> f: ok
f -> A
f -> B
A -> j
B -> j
j -> Idle
Lonely
note Paused: keeps\\nthe timer
\`\`\`

{direction=right edges=curved spacing=48}
\`\`\`diagram:state
[*] -> A -> B -> [*]
B --> A: back
\`\`\`

{edges=straight}
\`\`\`diagram:state
[*] -> X
state X {
  [*] -> Y
}
X -> Z
\`\`\`

## Chart

{type=bar orientation=horizontal values=on unit=ms legend=right}
\`\`\`diagram:chart
series Release, Debug color=4
Startup: 120, 340
Parse: 45, 90 "slow in debug"
Render: 80, 210
\`\`\`

{type=bar stacked=percent values=percent grid=off height=200}
\`\`\`diagram:chart
series A, B, C
Q1: 10, 20, 30
Q2: 25, 25, 10
Q3: 5, 40, 15
\`\`\`

{type=bar min=-20 max=40 format=short}
\`\`\`diagram:chart
Gain: 32000
Loss: -15000
Flat: 0
\`\`\`

{type=line points=off values=on}
\`\`\`diagram:chart
series Up, Gap
1: 1, 5
2: 3,
3: 2, 4
4: 6, 7
\`\`\`

{type=radar max=10}
\`\`\`diagram:chart
series Before layer=1, After
Speed: 6, 9
Size: 8, 7
Safety: 5, 9
Docs: 3, 8
\`\`\`

{type=pie sort=desc others=5 values=on legend=bottom}
\`\`\`diagram:chart
A: 50
B: 3
C: 2
D: 30
E: 1
F: 14
\`\`\`

{type=heatmap values=percent min=0 max=1}
\`\`\`diagram:chart
series One, Two color=3
X: 0.2, 0.9
Y: , 0.5
\`\`\`

{type=funnel values=percent caption="Funnel in percent"}
\`\`\`diagram:chart
Step 1: 200
Step 2: 120
Step 3: 30
\`\`\`

## Scatter

{x="Effort" y="Value" quadrants="Quick, Big, Later, Drop" labels=on}
\`\`\`diagram:scatter
# comment
group cloud color=5 Cloud services
A: 0.2, 0.8
B: 0.85, 0.9, 30 cloud
C: 0.7, 0.65, 10 cloud
D: 0.3, 0.2, 5 local
Ratio a:b: 0.5, 0.5
\`\`\`

{trend legend=right format=short min-x=0 max-x=50000 min-y=-10 max-y=100 grid=off labels=off height=220}
\`\`\`diagram:scatter
P1: 1000, 10 g1
P2: 12000, 30 g1
P3: 30000ms, 70 g2
P4: 45000, 95 g2
Out: 90000, 200 g2
\`\`\`

## Timeline

{today legend=off}
\`\`\`diagram:timeline
# comment
group a color=2 Group A
2025              Year only
2026-02..2026-03  Period  a
2026-04-10        Day  with text  a milestone
2026-04-12        Close by
2026-04-14        Close by too
\`\`\`

{orientation=vertical scale=week today=2026-03-01}
\`\`\`diagram:timeline
2026-02-02        Start
2026-02-02..2026-03-15  Long period  milestone
2026-02-20..2026-02-28  Overlap
2026-03-20        End
\`\`\`

{scale=year}
\`\`\`diagram:timeline
2020  A
2026  B
\`\`\`

## Gantt

{weekends=skip today scale=day progress=on}
\`\`\`diagram:gantt
# comment
free  Without section  2027-01-01  3d
section One
a  Task with a long text that gets cut  2027-01-04  1w  50%
b  After a          after a     2d
m  Milestone        after b     milestone
section Two
c  After m and a    after m, a  2027-01-29
d  Short            2027-01-05  1d  0%
marker 2027-01-15 "Marker"
marker 2027-01-20
\`\`\`

{scale=month progress=off weekends=show}
\`\`\`diagram:gantt
x  Months  2027-01  2027-03  30%
y  Weeks   after x  4w
\`\`\`

## Tree

{layout=right spacing=16}
\`\`\`diagram:tree
# comment
First tree
  [Box]
  (Round)  [detail line]
    <Diamond>
      [[Sub]]
        [(DB)]
  Text\\nwith break
Second tree
  Child
\`\`\`

{layout=down depth=2}
\`\`\`diagram:tree
Root
  A
    A1
    A2
  B
    B1
      B11
\`\`\`

{layout=radial depth=3}
\`\`\`diagram:tree
Center
  One
    1a
    1b
    1c
  Two
    2a
  Three
  Four
    4a
      4a1
      4a2
\`\`\`

{layout=treemap values=on unit=kB depth=2}
\`\`\`diagram:tree
Root
  Big: 1_000
  Group
    Small: 5
    Medium: 120
    Deep
      Hidden: 50
  Zero: 0
\`\`\`

{layout=treemap values=off}
\`\`\`diagram:tree
No values
  A
  B
    B1
    B2
\`\`\`

## Sankey

{values=percent}
\`\`\`diagram:sankey
# comment
Solar -> Grid: 30
Wind -> Grid: 50
Grid -> Homes: 45
Grid -> Industry: 35
Wind -> Industry: 10
Homes -> Losses: 5
Solar -> Grid: 10
\`\`\`

{direction=down values=off}
\`\`\`diagram:sankey
A -> B: 5
A -> C: 3
B -> D: 5
C -> D: 1
C -> E: 2
\`\`\`

## ER

{notation=crow types=on fields=all direction=right}
\`\`\`diagram:er
# comment
Customer {
  id     int   PK
  name   text  "Full name"
  email  text  UK
}
Order {
  id          int   PK
  customerId  int   FK
  total       num
}
Item {
  id       int   PK
  order_id int   FK
  sku      text
}
Customer 1--* Order: places
Order 1--1..* Item
Customer 0..1--0..* Customer: refers
Order.total 1--0..1 Invoice.amount
\`\`\`

{notation=uml types=off fields=keys direction=down}
\`\`\`diagram:er
A {
  id   int  PK
  bId  int  FK
  x    text
}
B {
  id  int  PK
}
A *--1 B: belongs to
\`\`\`

{fields=none}
\`\`\`diagram:er
A {
  id  int  PK
}
A 1--* B
\`\`\`

## Class

{direction=down members=all}
\`\`\`diagram:class
# comment
interface Shape {
  + area(): number
}
abstract class Base : Shape {
  # id: string
  # a comment inside
  ~ pkg
  + static count: int
  + abstract draw()
}
class Circle : Base {
  - radius: number
  + area(): number
}
class Empty
enum Color {
  RED
  GREEN
}
Canvas "1" *-- "*" Shape: contains
Canvas o-- Color
Circle ..> Color: uses
Logger <-- Canvas
Square --|> Base
Thing -- Other: links
Thing .. Other
Child <|.. Shape
\`\`\`

{direction=right members=public}
\`\`\`diagram:class
class A {
  + pub
  - priv
  # prot: int
}
A --o B
B --* C
\`\`\`

## Complexity

\`\`\`diagram:complexity
# comment
Constant:     1
Logarithmic:  O(log n)
Root:         sqrt n
Linear:       2n + 1
Linearithmic: n log n
Quadratic:    n^2
Exponential:  2^n
Factorial:    n!
\`\`\`

{n=1..1000 y=log marker=512 labels=legend unit=ops}
\`\`\`diagram:complexity
Cubic:      n^3
Quadratic:  n^2/2
Min:        min(n, 100)
\`\`\`

{n=1..20 max=100}
\`\`\`diagram:complexity
Same:   n
Same:   n
Gap:    1/(n - 5)
\`\`\`

## Plot

\`\`\`diagram:plot
# comment
f(x) = x^2/10
g(x) = 1/x  "Pole at 0"
h(x) = ln x
point 2, 0.4  "f(2)"
point -pi, -1
\`\`\`

{x=-2pi..2pi y=-1.5..1.5 axes=box grid=off legend=off}
\`\`\`diagram:plot
s(x) = sin x
c(x) = cos(x)^2
t(x) = tan x
\`\`\`

{x=-3..3 aspect=equal}
\`\`\`diagram:plot
a(x) = sqrt(9 - x^2)
b(x) = -sqrt(9 - x^2)
point 0, 0  "Center"
\`\`\`

{x=-2pi..2pi y=-6..6}
\`\`\`diagram:plot
t(x) = 1/sin(x) * tan(x) + 1 + s(x)
s(x) = cos(x) + sin(x)
d(x) = s(2x) - s(x - 1)
\`\`\`

## Errors

\`\`\`diagram:memory
0 +8 a First
4 +8 b Overlaps
nonsense line
+x c Bad length
group a color=9 Bad color
\`\`\`

\`\`\`diagram:sequence
a -> b: ok
alt never closed
a ~> b: bad arrow
end
end
\`\`\`

\`\`\`diagram:flow
a -> -> b
group Open {
a -> b
\`\`\`

\`\`\`diagram:state
a -> -> b
a -> [*] -> b
state A
state A
}
state Box {
  b
}
Box -> b
state Open {
c -> d
\`\`\`

\`\`\`diagram:scatter
group a color=9
group a
Only x: 1
Bad size: 1, 2, -3
Bad value: x, 2
\`\`\`

\`\`\`diagram:timeline
group g color=0
group g
2026-13           Bad month
2026-02-30        Bad day
2026-05..2026-02  Backwards
no date here
\`\`\`

{scale=hour today=tomorrow orientation=up}
\`\`\`diagram:timeline
2026  Invalid props
\`\`\`

\`\`\`diagram:gantt
a  Twice  2027-01-01  1d
a  Twice  2027-01-02  1d
b  Unknown  after nope  1d
c  Loop  after d  1d
d  Loop  after c  1d
e  Bad date  2027-02-30  1d
f  Ends before  2027-03-01  2027-02-01
g  Too much  2027-01-01  1d  150%
marker 2027-13-01 "Bad marker"
not a task
\`\`\`

{weekends=never progress=maybe}
\`\`\`diagram:gantt
a  Invalid props  2027-01-01  1d
\`\`\`

\`\`\`diagram:tree
Root: 5
    Deep
  Wrong indent
  Negative: -3
\`\`\`

{layout=treemap spacing=10 depth=0}
\`\`\`diagram:tree
Root: 10
  With: 4
  Without
\`\`\`

{layout=circle values=percent}
\`\`\`diagram:tree
Invalid props
\`\`\`

\`\`\`diagram:sankey
A -> B: 5
A -> A: 2
B -> A: 1
A -> C: 0
A -> D: -4
not a flow
A -> E: lots
\`\`\`

{direction=up values=maybe}
\`\`\`diagram:sankey
A -> B: 1
\`\`\`

\`\`\`diagram:er
T {
  id int PK "a" extra
  id int
  two words more
}
T {
}
T 2--* U
T 1--* Missing
T.nope 1--1 T
U {
  open
\`\`\`

{notation=chen fields=some types=maybe}
\`\`\`diagram:er
T {
}
\`\`\`

\`\`\`diagram:class
class A {
}
class A
A <|-- A
A <=> B
nonsense
class Open {
  + x
\`\`\`

{members=private direction=left}
\`\`\`diagram:class
class A
\`\`\`

\`\`\`diagram:complexity
No colon here
Empty:
Paren:     (n + 1
Close:     n + 1)
Unknown:   x^2
Args:      max(n)
Bare:      log
End:       n +
Syntax:    n $ 2
\`\`\`

{n=5..1 y=cubic max=lots marker=? labels=top}
\`\`\`diagram:complexity
A: n
\`\`\`

\`\`\`diagram:plot
f(x) = x^2
f(x) = x^3
g(x) = n + 1
point a, 1
point 1
nonsense
\`\`\`

\`\`\`diagram:plot
a(x) = b(x) + 1
b(x) = a(x / 2)
c(x) = a(x) * 2
d(x) = (x
k(x) = d(x) + 1
sin(x) = x
\`\`\`

{x=abc y=1..0 axes=none grid=maybe aspect=wide legend=no}
\`\`\`diagram:plot
f(x) = x
\`\`\`

\`\`\`diagram:chart
series A, B color=9 layer=x
series again
Row one: 1, 2
Not a row
Bad value: 3, abc
Too many: 1, 2, 3
\`\`\`

{type=pie}
\`\`\`diagram:chart
Plus: 10
Minus: -5
\`\`\`

{type=radar}
\`\`\`diagram:chart
Only: 1
Two: 2
\`\`\`

{type=bar stacked donut=55 curve=smooth ds}
\`\`\`diagram:chart
series A, B
Row: 1, 2
\`\`\`

Empty:

\`\`\`diagram:memory
\`\`\`

\`\`\`diagram:chart
\`\`\`

\`\`\`diagram:state
\`\`\`

\`\`\`diagram:scatter
\`\`\`

\`\`\`diagram:timeline
\`\`\`

\`\`\`diagram:gantt
\`\`\`

\`\`\`diagram:tree
\`\`\`

\`\`\`diagram:sankey
\`\`\`

\`\`\`diagram:er
\`\`\`

\`\`\`diagram:class
\`\`\`

\`\`\`diagram:complexity
\`\`\`

\`\`\`diagram:plot
\`\`\`

Unknown type (normal code block):

\`\`\`diagram:nope
a -> b
\`\`\`
`);

  const embeds = createNode('Embeds', `# Embeds

{width=50% caption="Image, 50 %"}![Image](assets/test-image.svg)

{width=200 height=100 fit=cover align=right}![Cover](assets/test-image.svg)

{width=200 height=100 fit=contain align=center}![Contain](assets/test-image.svg)

{clip=0,0,50%,50% width=120}![Clip](assets/test-image.svg)

{float=left width=80}![Float left](assets/test-image.svg)
Text flowing around a left float. Lorem ipsum dolor sit amet, consectetur adipiscing elit, sed do eiusmod tempor
incididunt ut labore et dolore magna aliqua. Ut enim ad minim veniam, quis nostrud exercitation ullamco.

Inline {height=16}![icon](assets/test-image.svg) and {display=block width=40}![block](assets/test-image.svg) in a line.

{lines=6 lang=json caption="Text excerpt"}![JSON](assets/test-data.json)

{lines=2}![Code without lang](assets/test-code.cpp)

{as=text}![Image as text](assets/test-image.svg)

{as=card}![Image as card](assets/test-image.svg)

![Binary card](assets/test-binary.bin)

![Name with spaces](<assets/name with spaces.txt>)

![Escaped spaces](assets/name%20with%20spaces.txt)

[Link to a file](assets/test-binary.bin)

![Missing asset](assets/does-not-exist.png)

![Remote image](https://example.com/image.png)

{width=nope clip=bad}![Invalid props](assets/test-image.svg)
`);

  const tags = createNode('Tag Regions', `# Tag Regions

<!-- tag: intern -->
Only intern.

<!-- tag: beta -->
Intern and beta (nested).
<!-- /tag -->
<!-- /tag -->

Text with <!-- tag: beta && !intern -->an inline part<!-- /tag --> in a sentence.

<!-- tag: (intern || beta) && !legacy -->
::: Section inside a tag region
Content.
:::
<!-- /tag -->

<!-- tag: unknownTag -->
Uses a tag that is not in the project list.
<!-- /tag -->

<!-- tag: intern && -->
Invalid expression.
<!-- /tag -->

\`\`\`
<!-- tag: intern --> inside code is text
\`\`\`

<!-- /tag -->
Stray close above.

<!-- tag: beta -->
Unclosed region until the end of the entry.
`);

  const conditions = createNode('Node Conditions', `# Node Conditions

Children have conditions on the entry.
`, [
    createNode('Intern Only', '# Intern Only\n\nCondition `intern`.\n', [
      createNode('Inherits Intern', '# Inherits Intern\n\nNo own condition, inherits `intern`.\n'),
      createNode('Does Not Inherit', '# Does Not Inherit\n\nCondition `beta`, inheritTags off.\n', [], { tagExpression: 'beta', inheritTags: false }),
    ], { tagExpression: 'intern' }),
    createNode('Beta Not Propagated', '# Beta Not Propagated\n\nCondition `beta`, propagateTags off.\n', [
      createNode('Free Child', '# Free Child\n\nParent condition does not apply.\n'),
    ], { tagExpression: 'beta', propagateTags: false }),
    createNode('Complex Condition', '# Complex Condition\n\n`(intern || beta) && !legacy`.\n', [], { tagExpression: '(intern || beta) && !legacy' }),
    createNode('Unknown Tag Condition', '# Unknown Tag Condition\n\nUses `ghost`, not in the project list.\n', [], { tagExpression: 'ghost' }),
  ]);

  return [lists, trees, toc, diagrams, embeds, tags, conditions];
}

function _createTags() {
  return [
    createTag('intern', { color: '#d65a6a', description: 'Internal docs' }),
    createTag('beta', { color: '#c9a73e' }),
    createTag('legacy', { description: 'No color' }),
    createTag('unused', { color: '#4f8fd8', description: 'Not used anywhere' }),
  ];
}

const DEV_IMAGE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="120" viewBox="0 0 200 120">
  <rect width="200" height="120" fill="#4f8fd8"/>
  <rect x="100" width="100" height="60" fill="#e0864a"/>
  <rect y="60" width="100" height="60" fill="#57b26b"/>
  <circle cx="100" cy="60" r="24" fill="#ffffff"/>
</svg>
`;

function _createAssets(project) {
  const add = (name, data, meta = {}) => {
    const asset = createAsset({ name, meta });
    const blob = new Blob([data], { type: asset.mime });
    asset.size = blob.size;
    project.assets.push(asset);
    setAssetBlob(project, asset.id, blob);
  };
  const binary = new Uint8Array(1024).map((_, i) => (i * 13) & 0xff);

  add('test-image.svg', DEV_IMAGE_SVG, { width: 200, height: 120 });
  add('test-data.json', '{\n  "name": "test",\n  "values": [1, 2, 3],\n  "nested": { "ok": true },\n  "more": null,\n  "last": "line"\n}\n');
  add('test-code.cpp', '#include <vector>\n\nint main() {\n  std::vector<int> v{1, 2, 3};\n  return 0;\n}\n');
  add('test-binary.bin', binary);
  add('name with spaces.txt', 'A file name with spaces.\nSecond line.\n');
  add('unused-asset.txt', 'Not embedded anywhere.\n');
}

function _createExportProfiles(project) {
  const tab = name => project.tabs.find(t => t.name === name);
  const features = tab('Features');
  return [
    createExportProfile('HTML, everything', { format: 'html' }),
    createExportProfile('HTML per tab, public', { format: 'html', split: 'perTab', tags: [], options: { includeIndex: true } }),
    createExportProfile('PDF intern, landscape', {
      format: 'pdf', tags: ['intern'],
      options: { pageSize: 'A5', landscape: true, header: true, pageBreak: 'entry', refPages: true },
    }),
    createExportProfile('Features tab only', { format: 'html', scope: { mode: 'tab', tabId: features.id } }),
    createExportProfile('One entry', { format: 'pdf', scope: { mode: 'entry', tabId: features.id, nodeId: features.nodes[3].id } }),
    createExportProfile('Project copy without empty tab', { format: 'project', scope: { mode: 'project', excludedTabIds: [tab('Empty Tab').id] } }),
    createExportProfile('Folder export', { format: 'folder', fileName: 'dev-test-folder' }),
  ];
}

// ─── Structure (node types) ─────────────────────────────────────────────────

function _createStructureNodes() {
  const page = createNode('Page Parent', `# Page Parent

Type \`page\`: own page, children are own pages.
`, [
    createNode('Page Child A', '# Page Child A\n\nOwn page.\n', [
      createNode('Page Grandchild', '# Page Grandchild\n\nOwn page, level 3.\n'),
    ]),
    createNode('Page Child B', '# Page Child B\n\nOwn page.\n'),
  ]);

  const folder = createNode('Folder Group', `# Folder Group

THIS CONTENT MUST NOT BE EXPORTED (type folder).
`, [
    createNode('Folder Child A', '# Folder Child A\n\nOwn page inside a folder.\n'),
    createNode('Nested Folder', '# Nested Folder\n\nHidden content.\n', [
      createNode('Nested Folder Child', '# Nested Folder Child\n\nOwn page inside a nested folder.\n'),
    ], { type: NODE_TYPE.FOLDER }),
  ], { type: NODE_TYPE.FOLDER });

  const mergedEmbed = createNode('Merged Embed', `# Merged Embed

Type \`merged\` with \`embed\`: every descendant is a section on this page.
`, [
    createNode('Section A', `# Section A

Heading shifted by one level.

## Sub heading of Section A
`, [
      createNode('Section A.1', `# Section A.1

Heading shifted by two levels.

## Sub heading (becomes h4)

### Deeper sub heading (becomes h5)

##### Deepest sub heading (capped at h6)
`),
    ]),
    createNode('Folder Section', 'THIS CONTENT MUST BE HIDDEN (folder inside merged page).\n', [
      createNode('Section in Folder', '# Section in Folder\n\nShown as a section.\n'),
    ], { type: NODE_TYPE.FOLDER }),
    createNode('Page Typed Section', '# Page Typed Section\n\nType page is ignored inside a merged page.\n', [], { type: NODE_TYPE.PAGE }),
  ], { type: NODE_TYPE.MERGED, mergeDescendants: NODE_MERGE_MODE.EMBED });

  const mergedSeparate = createNode('Merged Separate', `# Merged Separate

Type \`merged\` with \`separate\`: only direct children are sections, their children stay own pages.
`, [
    createNode('Separate Section A', '# Separate Section A\n\nSection on the merged page.\n', [
      createNode('Lifted Page A.1', '# Lifted Page A.1\n\nOwn page, moved one level up in the nav.\n'),
    ]),
    createNode('Separate Section B', '# Separate Section B\n\nSection on the merged page.\n'),
  ], { type: NODE_TYPE.MERGED, mergeDescendants: NODE_MERGE_MODE.SEPARATE });

  let deepest = createNode('Level 6', '# Level 6\n\nDeepest node.\n');
  for (let level = 5; level >= 1; level--)
    deepest = createNode(`Level ${level}`, `# Level ${level}\n\nNesting level ${level}.\n`, [deepest]);

  const emptyNode = createNode('Empty Content', '');

  return [page, folder, mergedEmbed, mergedSeparate, deepest, emptyNode];
}

// ─── Links ──────────────────────────────────────────────────────────────────

function _createLinkNodes() {
  const targetNode = createNode('Link Targets', `# Link Targets

Whole entry is a link target.

## First anchor {#first-anchor}

Text at the first anchor.

${'Filler paragraph to make scrolling visible.\n\n'.repeat(15)}
## Second anchor {#second-anchor}

Text at the second anchor. Inline anchor in a sentence: {#inline-anchor} here.

Duplicate anchor: {#first-anchor}

Invalid anchor stays text: {#Upper_Case}
`);

  const usageNode = createNode('Link Usages', `# Link Usages

- Default text: [[link-targets]]
- Custom text: [[link-targets|custom text]]
- Anchor: [[first-anchor]]
- Anchor with custom text: [[second-anchor|go to second anchor]]
- Inline anchor: [[inline-anchor]]
- Section in merged page: [[merged-section]]
- Page in folder: [[folder-child]]
- Other tab: [[markdown-tables]]
- Folder node (no page): [[folder-node]]
- Missing anchor (broken): [[missing-anchor]]
- Missing entry (broken): [[missing-entry]]
- Unknown slug: [[does-not-exist]]

In a table:

| Case | Usage |
|------|-------|
| Default text | [[link-targets]] |
| Anchor | [[first-anchor]] |

In a paragraph: see [[link-targets]] and [[first-anchor|the first anchor]].

Inside code (ignored): \`[[link-targets]]\`

\`\`\`md
[[link-targets]] {#not-an-anchor}
\`\`\`
`);

  return { nodes: [targetNode, usageNode], targets: { targetNode, usageNode } };
}

function _createLinks(project, { targetNode }) {
  const findNode = (tabName, path) => {
    let nodes = project.tabs.find(t => t.name === tabName)?.nodes ?? [];
    let node = null;
    for (const name of path) {
      node = nodes.find(n => n.name === name);
      nodes = node?.children ?? [];
    }
    return node;
  };

  const link = (slug, name, nodeId, anchor = null) => ({
    id: generateLinkId(),
    slug,
    name,
    target: { nodeId, anchor },
    refs: [],   // rebuilt when the project is opened
  });

  return [
    link('link-targets', 'Link Targets', targetNode.id),
    link('first-anchor', 'First Anchor', targetNode.id, 'first-anchor'),
    link('second-anchor', 'Second Anchor', targetNode.id, 'second-anchor'),
    link('inline-anchor', 'Inline Anchor', targetNode.id, 'inline-anchor'),
    link('merged-section', 'Section A.1', findNode('Structure', ['Merged Embed', 'Section A', 'Section A.1'])?.id),
    link('folder-child', 'Folder Child A', findNode('Structure', ['Folder Group', 'Folder Child A'])?.id),
    link('markdown-tables', 'Tables', findNode('Markdown', ['Tables'])?.id),
    link('folder-node', 'Folder Group', findNode('Structure', ['Folder Group'])?.id),
    link('missing-anchor', 'Missing Anchor', targetNode.id, 'does-not-exist'),
    link('missing-entry', 'Missing Entry', null),
    link('unused-link', 'Unused Link', targetNode.id),
  ];
}

// ─── Special names (folder project slugs) ───────────────────────────────────

function _createSpecialNameNodes() {
  return [
    createNode('Same Name', '# Same Name\n\nFirst node with this name.\n'),
    createNode('Same Name', '# Same Name\n\nSecond node with this name (unique file name needed).\n'),
    createNode('same name', '# same name\n\nOnly differs in case.\n'),
    createNode('Slash / Colon: Star* Question?', '# Special characters\n\nNode name with characters that are invalid in file names.\n'),
    createNode('Umlaute äöü ß', '# Umlaute äöü ß\n\nNon-ASCII characters.\n'),
    createNode('   Spaces   ', '# Spaces\n\nLeading and trailing spaces in the name.\n'),
    createNode('CON', '# CON\n\nReserved file name on Windows.\n'),
  ];
}

// ─── Themes ─────────────────────────────────────────────────────────────────

function _createThemes() {
  const main = createDocTheme('Dev Test Theme');
  _setThemeValues(main, {
    'background':          '#101418',
    'background-surface':  '#161c22',
    'background-elevated': '#1e262e',
    'text-primary':        '#e6edf3',
    'accent':              '#ff7b72',
    'accent-hover':        '#ffa198',
    'link':                '#d2a8ff',
    'heading':             '#ffa657',
    'code-tag-text':       '#79c0ff',
    'header-show':         'sidebar',
    'toc-position':        'left',
    'typography-heading':  'serif',
  });
  // inactive by default, activate to test the custom table colors
  ['table-highlight', 'table-hover', 'table-stripe'].forEach(key => modifyThemeValue(main, key, { active: true }));
  _setThemeValues(main, {
    'table-highlight': '#ffa657',
    'table-hover':     '#79c0ff',
    'table-stripe':    '#8b949e',
  });

  const alt = createDocTheme('Dev Test Theme Alt');
  _setThemeValues(alt, {
    'background':         '#fafaf7',
    'background-surface': '#f0f0eb',
    'text-primary':       '#1f2328',
    'heading':            '#0b0b0b',
    'code-background':    '#eaeef2',
    'code-text':          '#1f2328',
    'header-style':       'blur',
    'toc-show':           'never',
    'content-show-nav':   'never',
    'search-position':    'tab-nav',
    'search-show-in-tab': true,
    'sidebar-width-type': 'percent',
    'sidebar-width-per':  25,
    'typography-body':    'mono',
  });
  _setLastLanguageStyle(alt, 'js');

  return [main, alt];
}

function _setThemeValues(theme, values) {
  Object.entries(values).forEach(([key, value]) => modifyThemeValue(theme, key, { value }));
}

/** Uses the last built-in style of a language, to test the per-theme language style. */
function _setLastLanguageStyle(theme, alias) {
  const lang = findSyntaxDefinitionByAlias(alias);
  const style = lang ? getHighlightStylesForLang(null, lang.id).at(-1) : null;
  if (style)
    theme.settings.langStyleIds[lang.id] = { id: style.id, isBuiltIn: true };
}
