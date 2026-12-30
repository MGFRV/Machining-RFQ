/*
 * Folds the explanatory parts of a tool page into click-to-open blocks, so the calculator, the data tables and the result stay
 * in view and the long text sits one tap away. Nothing is removed: the text is in the HTML (and in the page for search engines
 * and for print), only closed by default.
 *   - h2 sections whose title is explanatory (how it was checked, formulas, worked examples, standards used, ...) become
 *     <details class="fold"><summary><h2>..</h2></summary>..</details>
 *   - each "h3 question + p answer" of the FAQ section becomes <details class="faq">.
 * Data sections (tables, charts, conversion factors) are left open.
 */
const FOLD_TITLE = /^(How |Formulas?\b|Worked example|Standards used|Relations in the table|What |Why |Which |Where to |The equations|The parameters|Densities used|Limits)/i;
const FAQ_TITLE = /^Frequently asked questions/i;

const textOf = (h) => h.replace(/<[^>]+>/g, '').trim();

function foldFaq(chunk) {
  // chunk: <h2>FAQ</h2> then repeated <h3>Q</h3>\n<p>A</p>
  const m = /^(<h2[^>]*>[\s\S]*?<\/h2>)([\s\S]*)$/.exec(chunk);
  const rest = m[2].replace(/<h3>([\s\S]*?)<\/h3>\s*(<p>[\s\S]*?<\/p>)/g, (_, q, a) => `<details class="faq"><summary>${q}</summary>${a}</details>`);
  return `${m[1]}\n${rest}`;
}

/*
 * The intro paragraphs that stand above the calculator push it below the first screen of a phone. They move into a closed
 * block right under the calculator card (before the first h2 that follows it); the text is unchanged.
 */
function moveIntro(body) {
  const at = body.indexOf('<div class="tool-card"');
  if (at <= 0) return body;
  const pre = body.slice(0, at);
  if (!/^\s*(<p>[\s\S]*?<\/p>\s*)+$/.test(pre)) return body;
  const rest = body.slice(at);
  const h2 = rest.search(/<h2[ >]|<details class="(fold|faq)">/);
  if (h2 < 0) return body;
  const fold = `<details class="fold"><summary><h2>About this tool</h2></summary><div class="fold-body">${pre.trim()}</div></details>\n`;
  return rest.slice(0, h2) + fold + rest.slice(h2);
}

function foldSections(body) {
  const parts = body.split(/(?=<h2[ >])/);
  return parts.map((chunk) => {
    if (!chunk.startsWith('<h2')) return chunk;
    const m = /^<h2[^>]*>([\s\S]*?)<\/h2>/.exec(chunk);
    if (!m) return chunk;
    const title = textOf(m[1]);
    if (FAQ_TITLE.test(title)) return foldFaq(chunk);
    if (!FOLD_TITLE.test(title)) return chunk;
    // keep any trailing script/noscript outside the fold
    let tail = '';
    let inner = chunk.slice(m[0].length);
    const sc = inner.search(/<script\b|<noscript\b/);
    if (sc >= 0) { tail = inner.slice(sc); inner = inner.slice(0, sc); }
    return `<details class="fold"><summary>${m[0]}</summary><div class="fold-body">${inner}</div></details>\n${tail}`;
  }).join('');
}

function collapse(rawBody) { return moveIntro(foldSections(rawBody)); }

module.exports = { collapse, FOLD_TITLE };
