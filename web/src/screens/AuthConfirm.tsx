import { useState } from 'react';
import { Link } from 'react-router-dom';
import { AuthLayout } from '../ui/AuthLayout';
import { AuthBadge, CheckIcon, EmailChip } from '../ui/AuthBits';
import { readRegisterDraft } from '../draft';
import { useI18n } from '../i18n';

/* 36 · confirmed address (390) and 37 · confirmed address (1440). */
export function AuthConfirm() {
  const { t: dict } = useI18n();
  const t = dict.auth.confirm;
  const [email] = useState(() => readRegisterDraft().email ?? 'mostafa@example.com');

  return (
    <AuthLayout>
      <div className="text-center">
        <AuthBadge tone="ok">
          <CheckIcon />
        </AuthBadge>
        <h1 className="mb-0 mt-4 text-title font-bold">{t.title}</h1>
        <p className="mb-0 mt-2 text-sm2 leading-[1.9] text-ink3">{t.sub}</p>
      </div>

      <EmailChip email={email} label={t.emailLabel} />

      <Link
        to="/register"
        className="mt-4 flex h-12 items-center justify-center rounded-[10px] bg-goldgrad text-base2 font-bold text-goldInk shadow-goldBtn"
      >
        {t.submit}
      </Link>

      <p className="mb-0 mt-4 text-center text-sm2 text-ink3">
        <Link to="/login" className="font-semibold text-goldBright">
          {t.back}
        </Link>
      </p>
    </AuthLayout>
  );
}
