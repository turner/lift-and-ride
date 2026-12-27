// Stands in for GitHub's API, with one private repo holding the shared log. It answers
// as GitHub was found to (#27): 401 for a wrong key, 409 for an out-of-date write, and
// 404 both for a missing file and for a repo the key can't see.
export const KEY = 'github_pat_good';

const REPO = 'https://api.github.com/repos/turner/lift-and-ride-log';
const FILE = `${REPO}/contents/log.json`;

const reply = (status, body = {}, headers = {}) => ({
  ok: status < 300, status, headers: new Headers(headers), json: async () => body,
});

export class FakeGitHub {
  online = true;
  key = KEY; // the key it accepts
  seesRepo = true; // whether that key was given the repo
  text = null; // the file's text; null when there is no file
  version = 0;
  writes = 0; // attempts included
  failure = null; // a reply to give to everything, e.g. { status: 500 }
  beforeWrite = null; // runs once, as the next write arrives
  afterRead = null; // runs once, when the next read has its answer but the app doesn't

  constructor(shared) { if (shared) this.shared = shared; }

  // What the file holds: { version, log, changed }
  get shared() { return JSON.parse(this.text); }
  set shared(data) { this.put(JSON.stringify({ version: 1, ...data })); }

  put(text) {
    this.text = text;
    this.version++;
  }

  fetch = async (url, { method = 'GET', headers, body, cache, signal } = {}) => {
    if (!this.online) throw new TypeError('Load failed');
    await null; // the app carries on before the answer comes
    const checkCancelled = () => { if (signal?.aborted) throw new DOMException('Aborted', 'AbortError'); };
    checkCancelled();
    if (cache !== 'no-store') throw new Error('The browser could answer this from its cache');
    if (method === 'PUT') this.writes++;
    if (this.failure) return reply(this.failure.status, {}, this.failure.headers);
    if (headers.Authorization !== `Bearer ${this.key}`) return reply(401);
    if (!this.seesRepo) return reply(404);
    if (url === REPO) return reply(200);
    if (url !== FILE) throw new Error(`Unexpected request: ${url}`);

    if (method === 'GET') {
      if (this.text === null) return reply(404);
      // GitHub breaks its base64 into lines
      const answer = reply(200, { sha: `v${this.version}`, content: btoa(this.text).replace(/.{60}/g, '$&\n') });
      const then = this.afterRead;
      this.afterRead = null;
      then?.();
      return answer;
    }
    const interrupt = this.beforeWrite;
    this.beforeWrite = null;
    interrupt?.();
    checkCancelled();
    const { content, sha } = JSON.parse(body);
    if (this.text !== null && !sha) return reply(422);
    if (sha && sha !== `v${this.version}`) return reply(409);
    this.put(atob(content));
    return reply(sha ? 200 : 201);
  };
}
