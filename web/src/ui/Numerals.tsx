import { useEffect } from 'react';
import { useI18n } from '../i18n';

/* Every digit on screen is Arabic-Indic while the interface is Arabic. One pass over the rendered text keeps the
   whole site on one form of the number, instead of each screen converting its own figures and drifting.
   Left-to-right runs (English words, code, addresses), form fields, and anything marked data-num="latin" are left
   alone: those are content, not counts. */
const HINDI = ['٠', '١', '٢', '٣', '٤', '٥', '٦', '٧', '٨', '٩'];
const SKIP = new Set(['INPUT', 'TEXTAREA', 'SELECT', 'OPTION', 'SCRIPT', 'STYLE', 'CODE', 'PRE']);
const toHindi = (text: string) => text.replace(/[0-9]/g, (d) => HINDI[Number(d)]);

function keepLatin(node: Node): boolean {
  for (let el = node.parentElement; el; el = el.parentElement) {
    if (SKIP.has(el.tagName)) return true;
    if (el.getAttribute('dir') === 'ltr') return true;
    if (el.getAttribute('data-num') === 'latin') return true;
  }
  return false;
}

function convert(root: Node) {
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  const work: Text[] = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const t = n as Text;
    if (/[0-9]/.test(t.data) && !keepLatin(t)) work.push(t);
  }
  for (const t of work) t.data = toHindi(t.data);
}

export function Numerals() {
  const { lang } = useI18n();
  useEffect(() => {
    if (lang !== 'ar') return;
    const root = document.getElementById('root');
    if (!root) return;
    convert(root);
    let queued = false;
    const observer = new MutationObserver(() => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(() => {
        queued = false;
        convert(root);
      });
    });
    observer.observe(root, { childList: true, subtree: true, characterData: true });
    return () => observer.disconnect();
  }, [lang]);
  return null;
}
