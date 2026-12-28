'use strict';
const test = require('node:test');
const assert = require('node:assert');
const V = require('./valores-restritos');

test('só Gelson e Diego veem valores, sem diferenciar maiúsculas', () => {
  assert.equal(V.pode('Gelson.Simoes@verticalparts.com.br '), true);
  assert.equal(V.pode('diego@verticalparts.com.br'), true);
  assert.equal(V.pode('jessica@verticalparts.com.br'), false);
  assert.equal(V.pode(''), false);
  assert.equal(V.pode(undefined), false);
});
