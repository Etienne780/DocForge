import { t } from '@core/i18n/I18n.js';
import { getFencedCodeBlocks } from '@core/markdownParser/MarkdownParser.js';
import { DIAGRAM_PREFIX, checkDiagram, getDiagramTypeId, isDiagramBlock } from './Diagrams.js';

/**
 * Problems of all diagrams in a Markdown text, for the console.
 * @param {string} content
 * @returns {import('@data/ConsoleManager.js').ConsoleProblem[]}
 */
export function findDiagramProblems(content) {
  if (!content.toLowerCase().includes(DIAGRAM_PREFIX))
    return [];

  return getFencedCodeBlocks(content).filter(isDiagramBlock).flatMap(block =>
    checkDiagram(getDiagramTypeId(block.langName), block.code, block.properties?.props ?? {})
      .map(({ line, key, vars, severity = 'error' }) => ({
        severity,
        message: t(`diagrams.errors.${key}`, vars),
        // block.line is the 0-based line of the opening fence; problems of the whole block point to it
        line: block.line + 1 + (line > 0 ? line - 1 + block.codeOffset : 0),
      })));
}
