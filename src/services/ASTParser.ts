import * as Babel from '@babel/standalone';

export const updateASTCodeSurgically = (
  code: string,
  lineNum: number,
  prop: string,
  val: string
): string => {
  let newCode = code;
  const reactPropMap: Record<string, string> = {
    'background': 'backgroundColor',
    'font-size': 'fontSize',
    'font-weight': 'fontWeight',
    'border-radius': 'borderRadius',
    'margin': 'margin',
    'padding': 'padding',
    'opacity': 'opacity',
    'text-align': 'textAlign'
  };
  const reactProp = reactPropMap[prop] || prop;
  
  // We use Babel to safely find the JSX string ranges without mutating the AST to preserve 100% formatting.
  let targetStart = -1;
  let targetEnd = -1;
  let styleAttrLoc: { start: number, end: number, content: string } | null = null;
  let hasStyleObj = false;

  try {
    Babel.transform(code, {
      presets: ['react', 'typescript'],
      plugins: [
        function({ types: t }: any) {
          return {
            visitor: {
              JSXOpeningElement(path: any) {
                const node = path.node;
                const matchesLine = node.loc?.start.line === lineNum;
                const matchesDataTl = node.attributes.some((a: any) => a.name?.name === 'data-tl-line' && a.value?.value === String(lineNum));
                
                if (matchesLine || matchesDataTl) {
                  targetStart = node.start;
                  targetEnd = node.end;
                  
                  const styleAttr = node.attributes.find((a: any) => a.name?.name === 'style');
                  if (styleAttr) {
                    styleAttrLoc = { start: styleAttr.start, end: styleAttr.end, content: code.slice(styleAttr.start, styleAttr.end) };
                    if (t.isJSXExpressionContainer(styleAttr.value) && t.isObjectExpression(styleAttr.value.expression)) {
                      hasStyleObj = true;
                    }
                  }
                }
              }
            }
          };
        }
      ],
      filename: 'file.tsx'
    });
  } catch (e) {
    console.error("AST Parse Error", e);
    return code; // Fallback to raw code on syntax blocks
  }

  const htmlAttributes = ['src', 'alt', 'href', 'title', 'id', 'className'];
  const isAttribute = htmlAttributes.includes(prop);

  if (targetStart === -1) {
    // Fallback logic for pure HTML
    const lines = code.split('\n');
    const index = lineNum - 1;
    if (index >= 0 && index < lines.length) {
      let targetLine = lines[index];
      
      if (isAttribute) {
        const attrRegex = new RegExp(`${prop}=["'][^"']*["']`);
        if (targetLine.match(attrRegex)) {
          targetLine = targetLine.replace(attrRegex, `${prop}="${val}"`);
        } else {
          const insertPos = targetLine.indexOf('>');
          targetLine = targetLine.slice(0, insertPos) + ` ${prop}="${val}"` + targetLine.slice(insertPos);
        }
      } else {
        const cssProp = prop === 'background' ? 'background-color' : prop.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
        const styleMatch = targetLine.match(/style=["']([^"']*)["']/);
        if (styleMatch) {
           let styleContent = styleMatch[1];
           const cssRegex = new RegExp(`(${cssProp}\\s*:\\s*)([^;]+)`);
           if (styleContent.match(cssRegex)) {
             styleContent = styleContent.replace(cssRegex, `$1${val}`);
           } else {
             styleContent = styleContent.trim() + (styleContent.trim().endsWith(';') || styleContent.trim() === '' ? ' ' : '; ') + `${cssProp}: ${val}`;
           }
           targetLine = targetLine.replace(/style=["'][^"']*["']/, `style="${styleContent}"`);
        } else {
           const insertPos = targetLine.indexOf('>');
           targetLine = targetLine.slice(0, insertPos) + ` style="${cssProp}: ${val};"` + targetLine.slice(insertPos);
        }
      }
      lines[index] = targetLine;
      return lines.join('\n');
    }
    return code;
  }

  // String mutation for JSX
  if (isAttribute) {
    // Handle attribute injection/replacement
    const attrRegex = new RegExp(`${prop}=(\{["'\`][^'"\`]*["'\`\}]|["'][^"']*["'])`);
    const match = code.slice(targetStart, targetEnd).match(attrRegex);
    if (match) {
      const globalStart = targetStart + match.index!;
      const globalEnd = globalStart + match[0].length;
      newCode = code.slice(0, globalStart) + `${prop}="${val}"` + code.slice(globalEnd);
    } else {
      const insertPos = code.lastIndexOf('>', targetEnd) - (code.slice(targetStart, targetEnd).endsWith('/>') ? 1 : 0);
      newCode = code.slice(0, insertPos) + ` ${prop}="${val}"` + code.slice(insertPos);
    }
  } else if (styleAttrLoc && hasStyleObj) {
    // Inject or replace the prop in the style object
    let styleContent = (styleAttrLoc as any).content;
    const regex = new RegExp(`(${reactProp}\\s*:\\s*)(['"\`][^'"\`]*['"\`]|[^,}]*)`, 'g');
    
    if (styleContent.match(regex)) {
      styleContent = styleContent.replace(regex, `$1'${val}'`);
    } else {
      styleContent = styleContent.replace(/}}$/, `, ${reactProp}: '${val}' }}`);
    }
    newCode = code.slice(0, (styleAttrLoc as any).start) + styleContent + code.slice((styleAttrLoc as any).end);
  } else if (!styleAttrLoc) {
    const injection = ` style={{ ${reactProp}: '${val}' }}`;
    const insertPos = code.lastIndexOf('>', targetEnd) - (code.slice(targetStart, targetEnd).endsWith('/>') ? 1 : 0);
    newCode = code.slice(0, insertPos) + injection + code.slice(insertPos);
  }

  return newCode;
};

export const updateASTTextSurgically = (
  code: string,
  lineNum: number,
  newText: string
): string => {
  let targetChildStart = -1;
  let targetChildEnd = -1;

  try {
    Babel.transform(code, {
      presets: ['react', 'typescript'],
      plugins: [
        function() {
          return {
            visitor: {
              JSXOpeningElement(path: any) {
                const node = path.node;
                const matchesLine = node.loc?.start.line === lineNum;
                const matchesDataTl = node.attributes.some((a: any) => a.name?.name === 'data-tl-line' && a.value?.value === String(lineNum));
                
                if (matchesLine || matchesDataTl) {
                  const parent = path.parentPath.node;
                  if (parent.children && parent.children.length > 0) {
                    targetChildStart = parent.children[0].start;
                    targetChildEnd = parent.children[parent.children.length - 1].end;
                  }
                }
              }
            }
          };
        }
      ],
      filename: 'file.tsx'
    });
  } catch (e) {
    // Fallback to regex for HTML
  }

  if (targetChildStart !== -1) {
    return code.slice(0, targetChildStart) + newText + code.slice(targetChildEnd);
  }

  // Regex fallback for HTML
  const lines = code.split('\n');
  const index = lineNum - 1;
  if (index >= 0 && index < lines.length) {
    let targetLine = lines[index];
    // Find content between > and <
    const match = targetLine.match(/(<[^>]+>)([^<]*)(<\/[^>]+>)/);
    if (match) {
      targetLine = targetLine.replace(/(<[^>]+>)([^<]*)(<\/[^>]+>)/, `$1${newText}$3`);
      lines[index] = targetLine;
      return lines.join('\n');
    }
  }
  return code;
};

export const tagCodeWithLines = (code: string): string => {
  const lines = code.split('\n');
  const taggedLines = lines.map((line, i) => {
    const lineNum = i + 1;
    // Simple regex to inject data-tl-line into opening tags that don't have it
    // We target tags like <div, <h1, <p, etc. but avoid closing tags </div
    // We also avoid tags already containing data-tl-line
    if (line.trim().startsWith('<') && !line.trim().startsWith('</') && !line.includes('data-tl-line=')) {
      // Find the first space or >
      const match = line.match(/<([a-zA-Z0-9]+)/);
      if (match) {
        const tag = match[1];
        const insertPos = line.indexOf(tag) + tag.length;
        return line.slice(0, insertPos) + ` data-tl-line="${lineNum}"` + line.slice(insertPos);
      }
    }
    return line;
  });
  return taggedLines.join('\n');
};
