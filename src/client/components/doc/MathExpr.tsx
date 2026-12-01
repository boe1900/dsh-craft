import React, { useMemo } from 'react';

const TEX_SYMBOLS: Record<string, string> = {
  '\\min': 'min',
  '\\max': 'max',
  '\\log': 'log',
  '\\ln': 'ln',
  '\\exp': 'exp',
  '\\sin': 'sin',
  '\\cos': 'cos',
  '\\lim': 'lim',
  '\\cdot': '·',
  '\\times': '×',
  '\\div': '÷',
  '\\pm': '±',
  '\\le': '≤',
  '\\leq': '≤',
  '\\ge': '≥',
  '\\geq': '≥',
  '\\neq': '≠',
  '\\ne': '≠',
  '\\approx': '≈',
  '\\equiv': '≡',
  '\\to': '→',
  '\\rightarrow': '→',
  '\\leftarrow': '←',
  '\\Rightarrow': '⇒',
  '\\infty': '∞',
  '\\sum': '∑',
  '\\prod': '∏',
  '\\alpha': 'α',
  '\\beta': 'β',
  '\\gamma': 'γ',
  '\\delta': 'δ',
  '\\epsilon': 'ε',
  '\\theta': 'θ',
  '\\lambda': 'λ',
  '\\mu': 'μ',
  '\\pi': 'π',
  '\\sigma': 'σ',
  '\\tau': 'τ',
  '\\phi': 'φ',
  '\\omega': 'ω',
  '\\Delta': 'Δ',
  '\\Sigma': 'Σ',
  '\\Omega': 'Ω',
  '\\ ': ' ',
  '\\,': ' ',
  '\\;': ' ',
};

function formatMathUnicode(tex: string): string {
  let out = tex.trim();
  for (const [cmd, sym] of Object.entries(TEX_SYMBOLS)) {
    out = out.split(cmd).join(sym);
  }
  out = out.replace(/\\text\{([^}]*)\}/g, '$1');
  out = out.replace(/\\frac\{([^}]*)\}\{([^}]*)\}/g, '($1)/($2)');
  out = out.replace(/\\sqrt\{([^}]*)\}/g, '√($1)');
  out = out.replace(/\\left\(/g, '(').replace(/\\right\)/g, ')');
  out = out.replace(/\\left\[/g, '[').replace(/\\right\]/g, ']');
  return out;
}

export const MathExpr: React.FC<{ tex: string; display?: boolean }> = ({ tex, display }) => {
  const formatted = useMemo(() => {
    const clean = formatMathUnicode(tex);
    const tokens: React.ReactNode[] = [];
    const re =
      /([A-Za-z0-9\u0391-\u03C9)+]+)(?:_\{([^}]+)\}|_([A-Za-z0-9])|\^\{([^}]+)\}|\^([A-Za-z0-9]))/g;
    let last = 0;
    let m: RegExpExecArray | null;
    let k = 0;
    while ((m = re.exec(clean)) !== null) {
      if (m.index > last) tokens.push(clean.slice(last, m.index));
      const base = m[1]!;
      const sub = m[2] ?? m[3];
      const sup = m[4] ?? m[5];
      tokens.push(
        <span key={k++}>
          {base}
          {sub && <sub style={{ fontSize: '0.72em', lineHeight: 0 }}>{sub}</sub>}
          {sup && <sup style={{ fontSize: '0.72em', lineHeight: 0 }}>{sup}</sup>}
        </span>,
      );
      last = re.lastIndex;
    }
    if (last < clean.length) tokens.push(clean.slice(last));
    return tokens;
  }, [tex]);

  if (display) {
    return (
      <div className="adk-math-block">
        <span className="adk-math-expr">{formatted}</span>
      </div>
    );
  }
  return <span className="adk-math-inline">{formatted}</span>;
};
