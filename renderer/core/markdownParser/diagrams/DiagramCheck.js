import { getFencedCodeBlocks } from '@core/markdownParser/MarkdownParser.js';
import { DIAGRAM_PREFIX, checkDiagram, getDiagramTypeId, isDiagramBlock, diagramErrorText } from './Diagrams.js';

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
      .map(error => ({
        severity: error.severity ?? 'error',
        message: diagramErrorText(error),
        // block.line is the 0-based line of the opening fence; problems of the whole block point to it
        line: block.line + 1 + (error.line > 0 ? error.line - 1 + block.codeOffset : 0),
      })));
}
