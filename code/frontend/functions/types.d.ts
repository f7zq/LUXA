// Minimal Cloudflare Pages Functions types: this project does not install workers-types, and without a
// declaration the functions folder is never typechecked. Keeping it here means tsc covers it.
type PagesContext<Env> = {
  request: Request;
  env: Env;
  params: Record<string, string | string[]>;
  next: () => Promise<Response>;
  waitUntil: (p: Promise<unknown>) => void;
};
type PagesFunction<Env = unknown> = (ctx: PagesContext<Env>) => Response | Promise<Response>;
