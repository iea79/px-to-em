const vscode = require('vscode');

const PX_REGEX = /(\d*\.?\d+)\s*px/gi;
const EM_REGEX = /(\d*\.?\d+)\s*em/gi;

function getBasePx() {
  return vscode.workspace.getConfiguration('pxToEm').get('basePx', 16);
}

function pxToEm(pxValue, basePx) {
  const num = parseFloat(pxValue);
  if (Number.isNaN(num)) return null;
  const em = num / basePx;
  return em % 1 === 0 ? String(em) : String(Number(em.toFixed(3)));
}

function emToPx(emValue, basePx) {
  const num = parseFloat(emValue);
  if (Number.isNaN(num)) return null;
  const px = num * basePx;
  return px % 1 === 0 ? String(px) : String(Number(px.toFixed(2)));
}

function toggleUnitsInText(text, basePx) {
  const hasPx = /(\d*\.?\d+)\s*px/i.test(text);
  const hasEm = /(\d*\.?\d+)\s*em/i.test(text);

  if (hasPx) {
    return text.replace(PX_REGEX, (match, num) => {
      const em = pxToEm(num, basePx);
      return em !== null ? `${em}em` : match;
    });
  }

  if (hasEm) {
    return text.replace(EM_REGEX, (match, num) => {
      const px = emToPx(num, basePx);
      return px !== null ? `${px}px` : match;
    });
  }

  return text;
}

function activate(context) {
  const disposable = vscode.commands.registerCommand('pxToEm.convert', function () {
    const editor = vscode.window.activeTextEditor;
    if (!editor) return;

    const basePx = getBasePx();
    const document = editor.document;
    let rangesToReplace = [];
    let replacements = [];

    const selection = editor.selection;
    const hasSelection = !selection.isEmpty;

    if (hasSelection) {
      for (let i = selection.start.line; i <= selection.end.line; i++) {
        const line = document.lineAt(i);
        const lineText = line.text;
        const startCol = i === selection.start.line ? selection.start.character : 0;
        const endCol = i === selection.end.line ? selection.end.character : lineText.length;
        const fragment = lineText.slice(startCol, endCol);
        const converted = toggleUnitsInText(fragment, basePx);
        if (converted !== fragment) {
          rangesToReplace.push(new vscode.Range(i, startCol, i, endCol));
          replacements.push(converted);
        }
      }
    } else {
      const position = selection.active;
      const line = document.lineAt(position.line);
      const lineText = line.text;

      const unitRegex = /(\d*\.?\d+)\s*(px|em)/gi;
      let match;
      let targetRange = null;

      while ((match = unitRegex.exec(lineText)) !== null) {
        const startCol = match.index;
        const endCol = startCol + match[0].length;
        if (position.character >= startCol && position.character <= endCol) {
          targetRange = new vscode.Range(position.line, startCol, position.line, endCol);
          break;
        }
      }

      if (!targetRange) {
        vscode.window.showInformationMessage('Поставьте курсор на значение в px или em (например 12px или 0.75em)');
        return;
      }
      const word = lineText.slice(targetRange.start.character, targetRange.end.character);
      const converted = toggleUnitsInText(word, basePx);
      if (converted !== word) {
        rangesToReplace.push(targetRange);
        replacements.push(converted);
      }
    }

    if (rangesToReplace.length === 0) {
      vscode.window.showInformationMessage('Не найдено значений в px или em для конвертации');
      return;
    }

    editor.edit((editBuilder) => {
      rangesToReplace.forEach((range, i) => {
        editBuilder.replace(range, replacements[i]);
      });
    });
  });

  context.subscriptions.push(disposable);
}

function deactivate() {}

module.exports = { activate, deactivate };
