import test from 'node:test';
import assert from 'node:assert/strict';
import { exportDeckToCsv, exportDeckToJson, parseImportText } from './importer';
import { createNewCard } from './sm2';

test('parseImportText parses CSV with header and quoted commas/semicolons', () => {
  const validCsv = `front,back,hint
"What is CAP theorem?","Consistency, Availability, Partition tolerance","Distributed systems"
"TCP vs UDP","TCP is connection-oriented; UDP is connectionless","Transport"`;

  const res = parseImportText(validCsv);
  assert.equal(res.formatDetected, 'csv');
  assert.equal(res.errors.length, 0);
  assert.equal(res.cards.length, 2);
  assert.equal(res.cards[0].back, 'Consistency, Availability, Partition tolerance');
  assert.equal(res.cards[0].hint, 'Distributed systems');
});

test('parseImportText parses TSV and double-colon formats', () => {
  const tsv = `el gato\tthe cat\nel perro\tthe dog`;
  const tsvRes = parseImportText(tsv);
  assert.equal(tsvRes.formatDetected, 'tsv');
  assert.equal(tsvRes.cards.length, 2);
  assert.equal(tsvRes.cards[1].back, 'the dog');

  const colon = `Mitosis :: Cell division yielding two identical daughter cells\nMeiosis :: Cell division yielding four haploid gametes`;
  const colonRes = parseImportText(colon);
  assert.equal(colonRes.formatDetected, 'colon');
  assert.equal(colonRes.cards.length, 2);
  assert.equal(colonRes.cards[0].front, 'Mitosis');
});

test('parseImportText parses JSON deck format and reports malformed lines/JSON', () => {
  const json = JSON.stringify({
    title: 'Rust Ownership',
    topic: 'Systems',
    description: 'Core Rust memory rules',
    cards: [
      { front: 'Each value has an...', back: 'owner' },
      { question: 'How many mutable refs at once?', answer: 'One' },
    ],
  });

  const res = parseImportText(json);
  assert.equal(res.formatDetected, 'json');
  assert.equal(res.deckTitle, 'Rust Ownership');
  assert.equal(res.deckTopic, 'Systems');
  assert.equal(res.cards.length, 2);
  assert.equal(res.cards[1].back, 'One');

  const invalid = parseImportText('{ bad json');
  assert.equal(invalid.cards.length, 0);
  assert.equal(invalid.errors.length, 1);

  const empty = parseImportText('   ');
  assert.equal(empty.formatDetected, 'empty');
  assert.equal(empty.errors.length, 1);
});

test('exportDeckToCsv and exportDeckToJson round-trip cleanly', () => {
  const deck = {
    id: 'd1',
    title: 'Sample',
    topic: 'Science',
    description: 'Test deck',
    createdAt: 1000,
    updatedAt: 1000,
  };
  const cards = [
    createNewCard({ id: '1', deckId: 'd1', front: 'H2O', back: 'Water, liquid', hint: 'Chemistry', now: 1000 }),
  ];

  const csv = exportDeckToCsv(cards);
  const reparsedCsv = parseImportText(csv);
  assert.equal(reparsedCsv.cards.length, 1);
  assert.equal(reparsedCsv.cards[0].back, 'Water, liquid');

  const json = exportDeckToJson(deck, cards);
  const reparsedJson = parseImportText(json);
  assert.equal(reparsedJson.deckTitle, 'Sample');
  assert.equal(reparsedJson.cards.length, 1);
});
