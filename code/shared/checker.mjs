// One way to record and print test checks, shared by every test suite.
/** Records every check; `done` prints the total and returns the process exit code. */
export function checker(log = console.log) {
  const results = [];
  const t = {
    results,
    ok(name, cond, detail = '') { results.push([name, !!cond, detail]); log(`${cond ? 'PASS' : 'FAIL'} ${name}${detail ? ' | ' + detail : ''}`); },
    get failed() { return results.filter((r) => !r[1]).length; },
    done(label) { log(`# ${label}: ${results.length - t.failed}/${results.length} passed, ${t.failed} failed`); return t.failed ? 1 : 0; },
  };
  return t;
}
