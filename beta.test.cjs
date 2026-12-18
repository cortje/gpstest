const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const vm = require('node:vm');

const html = readFileSync(__dirname + '/index.html', 'utf8');
const script = html.match(/<script>([\s\S]*?)<\/script>/)[1];

function sensor(tau = 1) {
  let now = 0;
  const element = { value: String(tau), replaceChildren() {}, setAttribute() {} };
  const context = vm.createContext({
    performance: { now: () => now },
    document: { getElementById: () => element, createElement: () => ({}) }
  });
  vm.runInContext(script + '\nactive = true;', context);
  return (beta, alpha = 0, gamma = 0) => {
    context.orientation({ absolute: true, beta, alpha, gamma });
    now += 1000 * Math.LN2; // Bij tau = 1 s telt de volgende meting voor de helft mee.
    return vm.runInContext('data.orientation', context);
  };
}

for (const sign of [1, -1]) {
  test('Beta passeert de grens vanaf ' + sign * 179 + ' graden', () => {
    const read = sensor();
    read(sign * 179);
    const next = read(-sign * 179);
    assert.equal(next.beta, -sign * 179);
    assert.equal(next.filtered.beta, -180);
    assert.equal(read(-sign * 179).filtered.beta, -sign * 179.5);
  });
}

test('Beta blijft getekend, ook zonder demping en na een ontbrekende meting', () => {
  const direct = sensor(0);
  direct(179);
  assert.equal(direct(-179).filtered.beta, -179);
  const read = sensor();
  assert.equal(read(-30).filtered.beta, -30);
  assert.equal(read(10).filtered.beta, -10);
  assert.equal(read(null).filtered.beta, null);
  assert.equal(read(180).filtered.beta, -180);
});

test('Alpha en kompas blijven circulair vanaf nul, gamma blijft lineair', () => {
  const read = sensor();
  read(0, 359, -80);
  const f = read(0, 1, 80).filtered;
  assert.equal(f.alpha, 0);
  assert.equal(f.heading, 0);
  assert.equal(f.gamma, 0);
});
