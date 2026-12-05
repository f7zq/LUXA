// Certificate calls. Everything here is computed on the server: eligibility, mastery and the verification code.
import { pub, rpc } from '../auth/api';
import type { Certs, VerifyResult } from './format';

export const myCertificates = () => rpc('certificates') as Promise<Certs>;
// a certificate link is meant for anyone: it must verify in a browser with no account at all
export const verifyCertificate = (username: string, code: string) =>
  pub('certificate_verify', { p_username: username, p_code: code }) as Promise<VerifyResult>;
