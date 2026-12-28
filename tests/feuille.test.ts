// Feuille de match : Joueurs absents qui ont porté le même numéro.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { absentsDuNumero, porteursParNumero } from '../src/lib/feuille';
import type { LineupEntry, Player } from '../src/lib/types';

const joueur = (id: string, ...joues: [match: string, equipe: string, numero: number | null][]) =>
  ({ id, name: id, appearances: joues.map(([matchId, teamId, jersey]) => ({ matchId, teamId, jersey })) }) as unknown as Player;
const ligne = (playerId: string, jersey: number, starter = true): LineupEntry => ({ playerId, jersey, starter, position: null });

const players = Object.fromEntries(
  [
    joueur('titulaire', ['m1', 'A', 9]),
    joueur('banc', ['m2', 'A', 9]),
    joueur('une-fois', ['m2', 'A', 9]),
    joueur('deux-fois', ['m3', 'A', 9], ['m4', 'A', 9], ['m5', 'A', 10]),
    joueur('autre-equipe', ['m3', 'B', 9]),
    joueur('non-suivi', ['ancien', 'A', 9]),
    joueur('sans-numero', ['m3', 'A', null]),
  ].map((p) => [p.id, p]),
);
const porteurs = porteursParNumero(players, (id) => id !== 'ancien');
const feuille = [ligne('titulaire', 9), ligne('banc', 21, false)];

test('seuls les absents de la même équipe au même numéro sortent, du plus au moins utilisé', () => {
  assert.deepEqual(absentsDuNumero(porteurs, 'A', 9, feuille), [{ playerId: 'deux-fois', matchs: 2 }, { playerId: 'une-fois', matchs: 1 }]);
  assert.deepEqual(absentsDuNumero(porteurs, 'A', 10, feuille), [{ playerId: 'deux-fois', matchs: 1 }]);
});

test('sans numéro ou sans autre porteur, rien', () => {
  assert.deepEqual(absentsDuNumero(porteurs, 'A', null, feuille), []);
  assert.deepEqual(absentsDuNumero(porteurs, 'A', 15, feuille), []);
});
