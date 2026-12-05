// Save as PDF, from the page itself (phase 12). The browser draws the page and prints it, so Arabic comes out right
// and nothing is built or stored on the server. print.css removes the navigation and the controls around it.
import { useSettings } from '../settings';

export function PrintButton({ label, className = 'btn ghost' }: { label?: string; className?: string }) {
  const { t } = useSettings();
  return (
    <button type="button" className={className} onClick={() => window.print()}>{label ?? t('savePdf')}</button>
  );
}
