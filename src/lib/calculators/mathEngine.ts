/**
 * Safe recursive-descent mathematical expression evaluator (no eval / new Function).
 * Supports +, -, *, /, %, ^, parentheses, pi, e, and common scientific functions.
 */
export function evaluateExpression(raw: string): number {
  const input = raw
    .trim()
    .toLowerCase()
    .replace(/×/g, '*')
    .replace(/÷/g, '/')
    .replace(/−/g, '-')
    .replace(/π/g, 'pi');

  if (!input) throw new Error('Enter an expression');
  if (input.length > 240) throw new Error('Expression too long');

  let pos = 0;

  const skipWs = () => {
    while (pos < input.length && /\s/.test(input[pos])) pos++;
  };

  const peek = () => {
    skipWs();
    return input[pos] ?? '';
  };

  const parseNumber = (): number => {
    skipWs();
    const start = pos;
    let hasDot = false;
    while (pos < input.length) {
      const ch = input[pos];
      if (ch >= '0' && ch <= '9') {
        pos++;
      } else if (ch === '.' && !hasDot) {
        hasDot = true;
        pos++;
      } else {
        break;
      }
    }
    if (pos === start) throw new Error(`Unexpected token at position ${pos}`);
    const val = Number(input.slice(start, pos));
    if (!Number.isFinite(val)) throw new Error('Invalid number');
    return val;
  };

  const parseIdent = (): string => {
    skipWs();
    const start = pos;
    while (pos < input.length && /[a-z]/.test(input[pos])) pos++;
    return input.slice(start, pos);
  };

  const parseExpr = (): number => {
    let val = parseTerm();
    while (true) {
      const ch = peek();
      if (ch === '+') {
        pos++;
        val += parseTerm();
      } else if (ch === '-') {
        pos++;
        val -= parseTerm();
      } else {
        break;
      }
    }
    return val;
  };

  const parseTerm = (): number => {
    let val = parsePower();
    while (true) {
      const ch = peek();
      if (ch === '*') {
        pos++;
        val *= parsePower();
      } else if (ch === '/') {
        pos++;
        const rhs = parsePower();
        if (rhs === 0) throw new Error('Division by zero');
        val /= rhs;
      } else if (ch === '%') {
        pos++;
        val %= parsePower();
      } else {
        break;
      }
    }
    return val;
  };

  const parsePower = (): number => {
    let base = parseUnary();
    if (peek() === '^') {
      pos++;
      const exp = parsePower(); // right-associative
      base = Math.pow(base, exp);
    }
    return base;
  };

  const parseUnary = (): number => {
    const ch = peek();
    if (ch === '+') {
      pos++;
      return parseUnary();
    }
    if (ch === '-') {
      pos++;
      return -parseUnary();
    }
    return parsePrimary();
  };

  const parsePrimary = (): number => {
    const ch = peek();
    if (ch === '(') {
      pos++;
      const val = parseExpr();
      if (peek() !== ')') throw new Error('Missing closing parenthesis');
      pos++;
      return val;
    }
    if ((ch >= '0' && ch <= '9') || ch === '.') {
      return parseNumber();
    }
    if (/[a-z]/.test(ch)) {
      const name = parseIdent();
      if (name === 'pi') return Math.PI;
      if (name === 'e') return Math.E;
      if (peek() !== '(') throw new Error(`Expected "(" after function ${name}`);
      pos++;
      const arg = parseExpr();
      if (peek() !== ')') throw new Error(`Missing ")" for function ${name}`);
      pos++;
      switch (name) {
        case 'sin':
          return Math.sin((arg * Math.PI) / 180);
        case 'cos':
          return Math.cos((arg * Math.PI) / 180);
        case 'tan':
          return Math.tan((arg * Math.PI) / 180);
        case 'asin':
          return (Math.asin(arg) * 180) / Math.PI;
        case 'acos':
          return (Math.acos(arg) * 180) / Math.PI;
        case 'atan':
          return (Math.atan(arg) * 180) / Math.PI;
        case 'sqrt':
          if (arg < 0) throw new Error('Negative square root');
          return Math.sqrt(arg);
        case 'cbrt':
          return Math.cbrt(arg);
        case 'abs':
          return Math.abs(arg);
        case 'log':
          if (arg <= 0) throw new Error('Log input must be positive');
          return Math.log10(arg);
        case 'ln':
          if (arg <= 0) throw new Error('Ln input must be positive');
          return Math.log(arg);
        case 'exp':
          return Math.exp(arg);
        case 'floor':
          return Math.floor(arg);
        case 'ceil':
          return Math.ceil(arg);
        case 'round':
          return Math.round(arg);
        default:
          throw new Error(`Unknown function: ${name}`);
      }
    }
    throw new Error(`Unexpected character "${ch || 'EOF'}"`);
  };

  const result = parseExpr();
  skipWs();
  if (pos < input.length) throw new Error(`Unexpected trailing input: "${input.slice(pos)}"`);
  if (!Number.isFinite(result)) throw new Error('Result is not finite');
  return Math.round(result * 1e10) / 1e10;
}

export function gcd(a: number, b: number): number {
  let x = Math.abs(Math.trunc(a));
  let y = Math.abs(Math.trunc(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x;
}

export function lcm(a: number, b: number): number {
  const x = Math.abs(Math.trunc(a));
  const y = Math.abs(Math.trunc(b));
  if (x === 0 || y === 0) return 0;
  return (x / gcd(x, y)) * y;
}

export function isPrime(n: number): boolean {
  const num = Math.trunc(n);
  if (num < 2) return false;
  if (num === 2 || num === 3) return true;
  if (num % 2 === 0 || num % 3 === 0) return false;
  for (let i = 5; i * i <= num; i += 6) {
    if (num % i === 0 || num % (i + 2) === 0) return false;
  }
  return true;
}

export function simplifyFraction(num: number, den: number): { num: number; den: number; decimal: number } {
  if (den === 0) throw new Error('Denominator cannot be zero');
  const sign = den < 0 ? -1 : 1;
  const g = gcd(num, den) || 1;
  const sNum = (num / g) * sign;
  const sDen = (den / g) * sign;
  return { num: sNum, den: sDen, decimal: sNum / sDen };
}

export function calcFractionOp(n1: number, d1: number, n2: number, d2: number, op: '+' | '-' | '*' | '/') {
  if (d1 === 0 || d2 === 0) throw new Error('Denominator cannot be zero');
  let rn = 0;
  let rd = 1;
  if (op === '+') {
    rn = n1 * d2 + n2 * d1;
    rd = d1 * d2;
  } else if (op === '-') {
    rn = n1 * d2 - n2 * d1;
    rd = d1 * d2;
  } else if (op === '*') {
    rn = n1 * n2;
    rd = d1 * d2;
  } else {
    if (n2 === 0) throw new Error('Cannot divide by zero fraction');
    rn = n1 * d2;
    rd = d1 * n2;
  }
  return simplifyFraction(rn, rd);
}

export function calcPercentage(x: number, y: number) {
  return {
    percentOf: (x / 100) * y,
    whatPercent: y !== 0 ? (x / y) * 100 : 0,
    percentChange: x !== 0 ? ((y - x) / x) * 100 : 0,
  };
}

export function calcProfitLoss(costPrice: number, sellingPrice: number) {
  const diff = sellingPrice - costPrice;
  const percent = costPrice > 0 ? (diff / costPrice) * 100 : 0;
  const margin = sellingPrice > 0 ? (diff / sellingPrice) * 100 : 0;
  return {
    diff,
    isProfit: diff >= 0,
    markupPercent: percent,
    marginPercent: margin,
  };
}

export function convertTemp(val: number, from: 'C' | 'F' | 'K') {
  const c = from === 'C' ? val : from === 'F' ? ((val - 32) * 5) / 9 : val - 273.15;
  return {
    C: Math.round(c * 100) / 100,
    F: Math.round(((c * 9) / 5 + 32) * 100) / 100,
    K: Math.round((c + 273.15) * 100) / 100,
  };
}
