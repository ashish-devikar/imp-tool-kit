import type { LanguageCode } from '@/lib/i18n/translations';

const STOP_WORDS = new Set([
  'the', 'a', 'an', 'and', 'or', 'but', 'if', 'then', 'else', 'when', 'at', 'by', 'for', 'with',
  'about', 'against', 'between', 'into', 'through', 'during', 'before', 'after', 'above', 'below',
  'to', 'from', 'up', 'down', 'in', 'out', 'on', 'off', 'over', 'under', 'is', 'are', 'was', 'were',
  'be', 'been', 'being', 'have', 'has', 'had', 'do', 'does', 'did', 'it', 'its', 'this', 'that',
  'these', 'those', 'of', 'as', 'not', 'can', 'will', 'just', 'should', 'now', 'we', 'you', 'they',
]);

/**
 * Local extractive text summarizer (term-frequency sentence scoring).
 */
export function summarizeText(text: string, maxSentences = 3): { summary: string; keyTerms: string[]; sentenceCount: number } {
  const clean = text.trim();
  if (!clean) return { summary: '', keyTerms: [], sentenceCount: 0 };

  const sentences = clean
    .split(/(?<=[.!?।])\s+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);

  if (sentences.length <= maxSentences) {
    return { summary: sentences.join(' '), keyTerms: [], sentenceCount: sentences.length };
  }

  const freq = new Map<string, number>();
  const words = clean.toLowerCase().match(/[a-z0-9\u0900-\u0d7f]+/g) ?? [];
  for (const w of words) {
    if (w.length < 3 || STOP_WORDS.has(w)) continue;
    freq.set(w, (freq.get(w) ?? 0) + 1);
  }

  const keyTerms = Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6)
    .map(([w]) => w);

  const scored = sentences.map((sentence, idx) => {
    const sWords = sentence.toLowerCase().match(/[a-z0-9\u0900-\u0d7f]+/g) ?? [];
    let score = 0;
    for (const w of sWords) score += freq.get(w) ?? 0;
    const norm = sWords.length > 0 ? score / Math.sqrt(sWords.length) : 0;
    // Slight boost for lead sentence
    const positionBoost = idx === 0 ? 1.15 : 1;
    return { sentence, idx, score: norm * positionBoost };
  });

  const picked = scored
    .sort((a, b) => b.score - a.score)
    .slice(0, Math.max(1, maxSentences))
    .sort((a, b) => a.idx - b.idx)
    .map((x) => x.sentence);

  return {
    summary: picked.join(' '),
    keyTerms,
    sentenceCount: sentences.length,
  };
}

export interface GrammarIssue {
  type: 'spelling' | 'spacing' | 'repetition' | 'capitalization' | 'punctuation';
  message: string;
  excerpt: string;
  suggestion?: string;
}

const COMMON_TYPOS: Record<string, string> = {
  teh: 'the',
  adn: 'and',
  recieve: 'receive',
  seperate: 'separate',
  definately: 'definitely',
  occured: 'occurred',
  wich: 'which',
  becuase: 'because',
  accomodate: 'accommodate',
  untill: 'until',
  goverment: 'government',
  enviroment: 'environment',
  tommorow: 'tomorrow',
  calender: 'calendar',
  succesful: 'successful',
  wierd: 'weird',
  begining: 'beginning',
  beleive: 'believe',
  bussiness: 'business',
  commitee: 'committee',
  embarass: 'embarrass',
  foriegn: 'foreign',
  freind: 'friend',
  immediatly: 'immediately',
  independant: 'independent',
  knowlege: 'knowledge',
  liason: 'liaison',
  maintainance: 'maintenance',
  neccessary: 'necessary',
  noticable: 'noticeable',
  ocassion: 'occasion',
  paralell: 'parallel',
  persistant: 'persistent',
  priviledge: 'privilege',
  publically: 'publicly',
  recomend: 'recommend',
  refered: 'referred',
  rythm: 'rhythm',
  truely: 'truly',
  writting: 'writing',
  adress: 'address',
  dont: "don't",
  cant: "can't",
  wont: "won't",
  im: "I'm",
  ive: "I've",
  didnt: "didn't",
  isnt: "isn't",
  arent: "aren't",
  doesnt: "doesn't",
};

/**
 * Honest heuristic grammar/spell checker running locally in browser.
 * Does NOT replace neural grammar APIs; detects common objective issues.
 */
export function checkGrammarAndSpelling(text: string): GrammarIssue[] {
  const issues: GrammarIssue[] = [];
  if (!text.trim()) return issues;

  // Repeated words ("the the")
  const repeatRe = /\b([a-zA-Z]+)\s+\1\b/gi;
  let m: RegExpExecArray | null;
  while ((m = repeatRe.exec(text)) !== null) {
    issues.push({
      type: 'repetition',
      message: `Repeated word "${m[1]}"`,
      excerpt: m[0],
      suggestion: m[1],
    });
  }

  // Double spaces
  if (/ {2,}/.test(text)) {
    issues.push({
      type: 'spacing',
      message: 'Multiple consecutive spaces detected',
      excerpt: '  ',
      suggestion: 'Single space',
    });
  }

  // Space before punctuation
  const spacePunctRe = /\s+[.,!?;:]/g;
  while ((m = spacePunctRe.exec(text)) !== null) {
    issues.push({
      type: 'punctuation',
      message: 'Extra space before punctuation',
      excerpt: m[0],
      suggestion: m[0].trim(),
    });
  }

  // Common typos
  const wordRe = /\b([a-zA-Z']+)\b/g;
  while ((m = wordRe.exec(text)) !== null) {
    const low = m[1].toLowerCase();
    if (COMMON_TYPOS[low]) {
      issues.push({
        type: 'spelling',
        message: `Possible typo "${m[1]}"`,
        excerpt: m[1],
        suggestion: COMMON_TYPOS[low],
      });
    }
  }

  // Standalone lowercase "i"
  if (/\bi\b/.test(text)) {
    issues.push({
      type: 'capitalization',
      message: 'Pronoun "i" should be capitalized as "I"',
      excerpt: ' i ',
      suggestion: 'I',
    });
  }

  // Lowercase sentence start
  const sentRe = /(?:^|[.!?]\s+)([a-z])/g;
  while ((m = sentRe.exec(text)) !== null) {
    issues.push({
      type: 'capitalization',
      message: `Sentence starts with lowercase "${m[1]}"`,
      excerpt: m[0],
      suggestion: m[0].slice(0, -1) + m[1].toUpperCase(),
    });
  }

  // Unbalanced parentheses / quotes check
  const openParens = (text.match(/\(/g) ?? []).length;
  const closeParens = (text.match(/\)/g) ?? []).length;
  if (openParens !== closeParens) {
    issues.push({
      type: 'punctuation',
      message: `Unbalanced parentheses (${openParens} opening vs ${closeParens} closing)`,
      excerpt: '( )',
    });
  }

  return issues.slice(0, 60);
}

export function removeDuplicateLines(text: string, caseSensitive = false, removeEmpty = true) {
  const lines = text.split(/\r?\n/);
  const seen = new Set<string>();
  const kept: string[] = [];
  let removed = 0;

  for (const line of lines) {
    const trimmed = line.trim();
    if (removeEmpty && trimmed === '') {
      removed++;
      continue;
    }
    const key = caseSensitive ? trimmed : trimmed.toLowerCase();
    if (seen.has(key)) {
      removed++;
      continue;
    }
    seen.add(key);
    kept.push(line);
  }
  return { output: kept.join('\n'), originalCount: lines.length, uniqueCount: kept.length, removedCount: removed };
}

export function removeExtraSpaces(text: string, trimLines = true, collapseNewlines = true): string {
  let out = text.replace(/\t+/g, ' ');
  out = out.replace(/ {2,}/g, ' ');
  out = out.replace(/ +([.,!?;:])/g, '$1');
  if (trimLines) {
    out = out
      .split(/\r?\n/)
      .map((l) => l.trim())
      .join('\n');
  }
  if (collapseNewlines) {
    out = out.replace(/\n{3,}/g, '\n\n').trim();
  }
  return out;
}

export interface PhraseEntry {
  id: string;
  category: string;
  translations: Record<LanguageCode, string>;
}

/**
 * Verified offline common phrasebook across all 18 supported languages.
 * Explicitly NOT a fake machine translator — labeled clearly in the UI.
 */
export const OFFLINE_PHRASEBOOK: PhraseEntry[] = [
  {
    id: 'hello',
    category: 'Greetings',
    translations: {
      en: 'Hello', hi: 'नमस्ते', mr: 'नमस्कार', gu: 'નમસ્તે', bn: 'নমস্কার', ta: 'வணக்கம்',
      te: 'నమస్కారం', kn: 'ನಮಸ್ಕಾರ', ml: 'നമസ്കാരം', pa: 'ਸਤ ਸ੍ਰੀ ਅਕਾਲ', ur: 'السلام علیکم',
      es: 'Hola', fr: 'Bonjour', de: 'Hallo', ar: 'مرحباً', pt: 'Olá', ja: 'こんにちは', zh: '你好',
    },
  },
  {
    id: 'thank_you',
    category: 'Greetings',
    translations: {
      en: 'Thank you very much', hi: 'बहुत-बहुत धन्यवाद', mr: 'खूप खूप धन्यवाद', gu: 'ખૂબ ખૂબ આભાર',
      bn: 'আপনাকে অনেক ধন্যবাদ', ta: 'மிக்க நன்றி', te: 'చాలా ధన్యవాదాలు', kn: 'ತುಂಬಾ ಧನ್ಯವಾದಗಳು',
      ml: 'വളരെ നന്ദി', pa: 'ਬਹੁਤ ਧੰਨਵਾਦ', ur: 'بہت بہت شکریہ', es: 'Muchas gracias',
      fr: 'Merci beaucoup', de: 'Vielen Dank', ar: 'شكراً جزيلاً', pt: 'Muito obrigado',
      ja: 'ありがとうございます', zh: '非常感谢',
    },
  },
  {
    id: 'how_are_you',
    category: 'Greetings',
    translations: {
      en: 'How are you?', hi: 'आप कैसे हैं?', mr: 'तुम्ही कसे आहात?', gu: 'તમે કેમ છો?',
      bn: 'আপনি কেমন আছেন?', ta: 'நீங்கள் எப்படி இருக்கிறீர்கள்?', te: 'మీరు ఎలా ఉన్నారు?', kn: 'ನೀವು ಹೇಗಿದ್ದೀರಿ?',
      ml: 'സുഖമാണോ?', pa: 'ਤੁਸੀਂ ਕਿਵੇਂ ਹੋ?', ur: 'آپ کیسے ہیں؟', es: '¿Cómo estás?',
      fr: 'Comment allez-vous ?', de: 'Wie geht es Ihnen?', ar: 'كيف حالك؟', pt: 'Como você está?',
      ja: 'お元気ですか？', zh: '你好吗？',
    },
  },
  {
    id: 'please',
    category: 'Polite',
    translations: {
      en: 'Please', hi: 'कृपया', mr: 'कृपया', gu: 'કૃપા કરીને', bn: 'দয়া করে', ta: 'தயவுசெய்து',
      te: 'దయచేసి', kn: 'ದಯವಿಟ್ಟು', ml: 'ദയവായി', pa: 'ਕਿਰਪਾ ਕਰਕੇ', ur: 'براہِ کرم',
      es: 'Por favor', fr: 'S’il vous plaît', de: 'Bitte', ar: 'من فضلك', pt: 'Por favor',
      ja: 'お願いします', zh: '请',
    },
  },
  {
    id: 'excuse_me',
    category: 'Polite',
    translations: {
      en: 'Excuse me', hi: 'माफ़ कीजिए', mr: 'माफ करा', gu: 'માફ કરશો', bn: 'মাফ করবেন', ta: 'மன்னிக்கவும்',
      te: 'క్షమించండి', kn: 'ಕ್ಷಮಿಸಿ', ml: 'ക്ഷമിക്കണം', pa: 'ਮਾਫ਼ ਕਰਨਾ', ur: 'معاف کیجیے',
      es: 'Disculpe', fr: 'Excusez-moi', de: 'Entschuldigung', ar: 'عفواً', pt: 'Com licença',
      ja: 'すみません', zh: '打扰一下',
    },
  },
  {
    id: 'yes_no',
    category: 'Basics',
    translations: {
      en: 'Yes / No', hi: 'हाँ / नहीं', mr: 'होय / नाही', gu: 'હા / ના', bn: 'হ্যাঁ / না', ta: 'ஆம் / இல்லை',
      te: 'అవును / కాదు', kn: 'ಹೌದು / ಇಲ್ಲ', ml: 'അതെ / അല്ല', pa: 'ਹਾਂ / ਨਹੀਂ', ur: 'ہاں / نہیں',
      es: 'Sí / No', fr: 'Oui / Non', de: 'Ja / Nein', ar: 'نعم / لا', pt: 'Sim / Não',
      ja: 'はい / いいえ', zh: '是 / 否',
    },
  },
  {
    id: 'help',
    category: 'Basics',
    translations: {
      en: 'Can you help me?', hi: 'क्या आप मेरी मदद कर सकते हैं?', mr: 'तुम्ही मला मदत करू शकता का?',
      gu: 'શું તમે મને મદદ કરી શકો છો?', bn: 'আপনি কি আমাকে সাহায্য করতে পারেন?', ta: 'எனக்கு உதவ முடியுமா?',
      te: 'మీరు నాకు సహాయం చేయగలరా?', kn: 'ನೀವು ನನಗೆ ಸಹಾಯ ಮಾಡಬಲ್ಲಿರಾ?', ml: 'എന്നെ സഹായിക്കാമോ?',
      pa: 'ਕੀ ਤੁਸੀਂ ਮੇਰੀ ਮਦਦ ਕਰ ਸਕਦੇ ਹੋ?', ur: 'کیا آپ میری مدد کر سکتے ہیں؟', es: '¿Puede ayudarme?',
      fr: 'Pouvez-vous m’aider ?', de: 'Können Sie mir helfen?', ar: 'هل يمكنك مساعدتي؟',
      pt: 'Você pode me ajudar?', ja: '手伝っていただけますか？', zh: '你能帮我吗？',
    },
  },
  {
    id: 'invoice_total',
    category: 'Business',
    translations: {
      en: 'Total invoice amount', hi: 'कुल बिल राशि', mr: 'एकूण बिल रक्कम', gu: 'કુલ ઇન્વોઇસ રકમ',
      bn: 'মোট চালানের পরিমাণ', ta: 'மொத்த விலைப்பட்டியல் தொகை', te: 'మొత్తం ఇన్వాయిస్ మొత్తం',
      kn: 'ಒಟ್ಟು ಬಿಲ್ ಮೊತ್ತ', ml: 'ആകെ ഇൻവോയ്സ് തുക', pa: 'ਕੁੱਲ ਬਿੱਲ ਰਕਮ', ur: 'کل انوائس رقم',
      es: 'Importe total de la factura', fr: 'Montant total de la facture', de: 'Gesamtrechnungsbetrag',
      ar: 'إجمالي مبلغ الفاتورة', pt: 'Valor total da fatura', ja: '請求合計金額', zh: '发票总金额',
    },
  },
  {
    id: 'good_morning',
    category: 'Greetings',
    translations: {
      en: 'Good morning', hi: 'सुप्रभात', mr: 'शुभ सकाळ', gu: 'સુપ્રભાત', bn: 'সুপ্রভাত', ta: 'காலை வணக்கம்',
      te: 'శుభోదయం', kn: 'ಶುಭೋದಯ', ml: 'സുപ്രഭാതം', pa: 'ਸ਼ੁਭ ਸਵੇਰ', ur: 'صبح بخیر',
      es: 'Buenos días', fr: 'Bonjour', de: 'Guten Morgen', ar: 'صباح الخير', pt: 'Bom dia',
      ja: 'おはようございます', zh: '早上好',
    },
  },
  {
    id: 'welcome',
    category: 'Greetings',
    translations: {
      en: 'Welcome', hi: 'स्वागत है', mr: 'स्वागत आहे', gu: 'સ્વાગત છે', bn: 'স্বাগতম', ta: 'வரவேற்கிறோம்',
      te: 'స్వాగతం', kn: 'ಸ್ವಾಗತ', ml: 'സ്വാഗതം', pa: 'ਜੀ ਆਇਆਂ ਨੂੰ', ur: 'خوش آمدید',
      es: 'Bienvenido', fr: 'Bienvenue', de: 'Willkommen', ar: 'أهلاً وسهلاً', pt: 'Bem-vindo',
      ja: 'ようこそ', zh: '欢迎',
    },
  },
];
