// Rules that read the words and the page skeleton.
import { elementsByName, stripTags } from './parse.mjs';

const CLICHES = [
  /unlock (?:your |the )?(?:full |true )?(?:potential|power)/i, /\bunleash/i, /\bsupercharge/i, /\belevate your\b/i,
  /\bseamless(?:ly)?\b/i, /\brevolutioniz(?:e|es|ing) (?:the way|your|how)\b/i, /\bgame[- ]chang(?:er|ing)\b/i,
  /\bto the next level\b/i, /\bin today'?s fast[- ]paced\b/i, /\bcutting[- ]edge\b/i, /\bharness the power\b/i,
  /\bthe future of [\w ]{2,20} is here\b/i, /\ball[- ]in[- ]one (?:platform|solution|workspace)\b/i,
  /\bempower(?:s|ing)? (?:you|your|teams|businesses)\b/i, /\beffortless(?:ly)?\b/i, /\bstreamline your\b/i,
  /\breimagined\b/i, /\bworld[- ]class\b/i, /\bbest[- ]in[- ]class\b/i, /\btransform (?:the way|your|how)\b/i,
  /\bnext[- ]generation\b/i, /\bboost your productivity\b/i, /\bat your fingertips\b/i, /\blike never before\b/i,
  /\bsay goodbye to\b/i, /\bwhether you'?re an? \w+ or\b/i, /\bbuilt for the (?:future|modern)\b/i,
  // Portuguese and Spanish equivalents.
  /\bleve (?:seu|sua|o seu|a sua) [\w ]{1,25} ao próximo nível/i, /\bao próximo nível\b/i, /\bal siguiente nivel\b/i,
  /\btransforme (?:sua|seu|a forma|o jeito)\b/i, /\btransforma (?:tu|la forma)\b/i, /\bpotencialize\b/i, /\bpotencia tu\b/i,
  /\brevolucione\b/i, /\brevoluciona (?:tu|la forma)\b/i, /\bsoluç(?:ões|ão) inovador(?:as|a)\b/i,
  /\bsoluciones innovadoras\b/i, /\bde forma simples e prática\b/i, /\bsem complicaç(?:ão|ões)\b/i,
  /\bsin complicaciones\b/i, /\bdesbloqueie\b/i, /\bexperiência (?:única|incrível)\b/i, /\bexperiencia única\b/i,
  /\bready to (?:get started|transform|take|elevate)\b/i, /\bwelcome back,? \w+!/i, /\bjoin thousands of\b/i, /\bdive into\b/i,
];

const CLAIMS = [
  /\b(?:trusted|loved|used|chosen|relied on) by (?:over |more than )?[\d.,]+\s*[kKmM]?\+?/i,
  /\bjoin (?:over |more than )?[\d.,]+\s*[kKmM]?\+?\s+\w+/i,
  /\b\d+(?:\.\d+)?x (?:faster|more|better|cheaper|quicker)\b/i,
  /(?:★|⭐\uFE0F?){5}/u,
  /(?:\+\s?\d[\d.,]*\s*(?:mil|k|mi)?|\d[\d.,]*\s*(?:mil|k)\+?|\d[\d.,]*\+)\s+(?:clientes|pacientes|usuários|usuarios|empresas|alunos|alumnos|famílias|familias|customers|users|patients|companies|teams)\b/i,
  /\b(?:trusted|loved) by (?:thousands|millions|leading|top)\b/i,
  /\b\d{2,3}(?:\.\d)?% (?:of )?(?:customers|users|teams|clients) (?:say|report|love|recommend)\b/i,
];

const PLACEHOLDERS = [/\blorem ipsum\b/i, /\bjohn doe\b/i, /\bjane doe\b/i, /\bacme(?: corp| inc)?\b/i, /\bglobex\b/i, /\binitech\b/i, /\[your [a-z ]+\]/i, /\bcompany name\b/i];

function scanText(ctx, patterns, message) {
  const out = [];
  for (const doc of ctx.docs) {
    if (doc.kind === 'style') continue;
    for (const re of patterns) {
      const global = new RegExp(re.source, re.flags.includes('g') ? re.flags : `${re.flags}g`);
      for (const m of doc.visible.matchAll(global)) {
        out.push({ file: doc.path, line: doc.lineOf(m.index), message: message(m[0].trim()), evidence: m[0].trim() });
      }
    }
  }
  return out;
}

const clicheCopy = (ctx) => scanText(ctx, CLICHES, (w) => `Stock marketing phrase: "${w}".`);
const unsourcedClaims = (ctx) => scanText(ctx, CLAIMS, (w) => `Unsourced metric or social proof: "${w}".`);
const placeholderCopy = (ctx) => scanText(ctx, PLACEHOLDERS, (w) => `Placeholder content left in the page: "${w}".`);

function shoutyCopy(ctx) {
  const out = [];
  for (const doc of ctx.docs) {
    if (doc.kind === 'style') continue;
    for (const el of elementsByName(doc.markup ?? doc.text, ['h[1-6]', 'button', 'a', 'Button'])) {
      const text = stripTags(el.inner).replace(/\s+/g, ' ').trim();
      if (/!/.test(text) && text.length < 140) out.push({ file: doc.path, line: doc.lineOf(el.offset), message: `Exclamation mark in a <${el.name}>.`, evidence: text.slice(0, 60) });
    }
  }
  return out.length >= 2 ? out : [];
}

// The landing-page kit: centered hero, three-up feature cards, testimonials, pricing trio, CTA band.
function templateLayout(ctx) {
  const docs = ctx.docs.filter((d) => d.kind !== 'style');
  if (!docs.length) return [];
  const all = docs.map((d) => d.text).join('\n');
  const css = ctx.docs.flatMap((d) => d.cssBlocks);
  const beforeH1 = docs.map((d) => d.text.slice(Math.max(0, d.text.search(/<h1\b/i) - 600), d.text.search(/<h1\b/i) + 1)).join('\n');
  const signals = {
    'centered hero': /(?<![\w-])text-center(?![\w-])/.test(beforeH1)
      || css.some((b) => /hero|header|banner/i.test(b.selector) && b.decls.some(([p, v]) => p === 'text-align' && v === 'center')),
    'three-up card grid': /(?<![\w-])(?:[\w-]{1,30}:){0,5}grid-cols-3(?![\w-])/.test(all)
      || css.some((b) => b.decls.some(([p, v]) => p === 'grid-template-columns' && /repeat\(\s*(3|auto-fit|auto-fill)\s*,/.test(v))),
    'testimonial block': /testimonial|what (?:our )?(?:customers|users|clients|people) (?:are )?say/i.test(all),
    'pricing trio': /most popular|best value|recommended plan/i.test(all),
    'closing CTA band': /ready to (?:get started|start|transform|take|join|try)|get started (?:today|now|for free)|start your free trial/i.test(all),
  };
  const present = Object.entries(signals).filter(([, v]) => v).map(([k]) => k);
  if (present.length < 3) return [];
  return [{ file: docs[0].path, line: 1, message: `Landing-page template skeleton: ${present.join(', ')}.`, evidence: present.join(', ') }];
}

export const COPY_RULES = [
  { id: 'template-layout', severity: 'high', weight: 10, cap: 10, title: 'Template page skeleton', fix: 'Structure the page around the product\'s own content: lead with the thing itself (menu, diff, portfolio piece, account view), vary section shapes, cut sections with nothing specific to say.', check: templateLayout },
  { id: 'cliche-copy', severity: 'medium', weight: 2, cap: 10, title: 'Stock marketing copy', fix: 'Say what the product does, for whom, with its own nouns and one hard fact.', check: clicheCopy },
  { id: 'unsourced-claims', severity: 'medium', weight: 3, cap: 9, title: 'Unsourced numbers or social proof', fix: 'Keep a claim only if it is real and you can source it; otherwise remove it. Never invent customers, logos, ratings or metrics.', check: unsourcedClaims },
  { id: 'placeholder-copy', severity: 'medium', weight: 3, cap: 9, title: 'Placeholder content', fix: 'Write plausible, specific content for this product, or mark the slot clearly for the client.', check: placeholderCopy },
  { id: 'shouty-copy', severity: 'low', weight: 1, cap: 3, title: 'Exclamation marks in UI text', fix: 'Plain statements. Let the layout carry emphasis.', check: shoutyCopy },
];
