// Vue du dessus : lecture du format publié par le moteur et rattachement au Fil du match.
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readdirSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { gunzipSync } from 'node:zlib';
import { Ajv2020 } from 'ajv/dist/2020.js';
import { a5pres, lisible, positions, retrouver, vus } from '../src/lib/vdd-format';
import { vuesDuMatch } from '../src/lib/vdd';
import type { MatchAction } from '../src/lib/types';

const action = (minute: number, type: MatchAction['type'], score: [number, number], playerId = '1'): MatchAction => ({ minute, period: 1, side: 'away', type, playerId, score });

test('les écarts redonnent les positions en mètres', () => {
  assert.deepEqual(positions([205, -3, 0, 10]), [20.5, 20.2, 20.2, 21.2]);
  assert.deepEqual([0, 2, 3, 41, 66].map(a5pres), [0, 0, 5, 40, 65]);
  assert.deepEqual(vus([0, 2, 1]), [0, 0, 1]);
  assert.deepEqual(vus([2, 1]), [1, 1, 0]);
});

test("une Action corrigée par ESPN garde sa Vue du dessus, une autre ne la reçoit pas", () => {
  const essai = action(37, 'try', [0, 12]);
  assert.equal(retrouver(essai, [action(33, 'try', [0, 5]), action(38, 'try', [0, 12], '2')])?.minute, 38);
  assert.equal(retrouver(essai, [action(37, 'try', [0, 14]), action(37, 'penalty', [0, 12])]), null);
  // Deux cartons au même score : le Joueur départage.
  assert.equal(retrouver(action(50, 'yellow', [0, 12], '9'), [action(50, 'yellow', [0, 12], '8'), action(52, 'yellow', [0, 12], '9')])?.minute, 52);
});

test('tous les fichiers publiés suivent le schéma et se rattachent au Fil', () => {
  execFileSync('npx', ['tsx', 'scripts/make-fixtures.ts']);
  const valider = new Ajv2020().compile(JSON.parse(readFileSync('schemas/vdd-positions-v2.schema.json', 'utf8')));
  const fils = { ...JSON.parse(readFileSync('data/fil-du-match.json', 'utf8')), ...JSON.parse(readFileSync('fixtures/data/fil-du-match.json', 'utf8')) };
  for (const f of readdirSync('public/vdd')) {
    const doc = JSON.parse(gunzipSync(readFileSync(`public/vdd/${f}`)).toString('utf8'));
    assert.ok(valider(doc), `${f} : ${JSON.stringify(valider.errors)}`);
    assert.ok(lisible(doc) && f === `${doc.match}.json.gz`);
    assert.equal(vuesDuMatch(doc.match, fils[doc.match]).size, doc.actions.length, f);
  }
  assert.equal(vuesDuMatch('0', []).size, 0);
});
