import test from 'node:test';
import assert from 'node:assert/strict';
import {
  formatFileSize,
  getInitials,
  normalizeRoomInput,
  parseRoute,
  routeToPath,
} from './format';

test('formatFileSize formats bytes, KB, and MB cleanly', () => {
  assert.equal(formatFileSize(0), '0 B');
  assert.equal(formatFileSize(512), '512 B');
  assert.equal(formatFileSize(2048), '2.0 KB');
  assert.equal(formatFileSize(3 * 1024 * 1024), '3.0 MB');
});

test('getInitials handles single, multi-word, and empty names', () => {
  assert.equal(getInitials('Alex Morgan'), 'AM');
  assert.equal(getInitials('Sasi'), 'SA');
  assert.equal(getInitials('   '), 'U');
});

test('normalizeRoomInput extracts room ID from URL or plain string', () => {
  assert.equal(normalizeRoomInput('https://example.com/room/abc-defg-hij'), 'abc-defg-hij');
  assert.equal(normalizeRoomInput(' ABC-1234-XYZ '), 'abc-1234-xyz');
});

test('parseRoute and routeToPath round-trip core application routes', () => {
  assert.deepEqual(parseRoute('/'), { page: 'landing' });
  assert.deepEqual(parseRoute('/dashboard'), { page: 'dashboard' });
  assert.deepEqual(parseRoute('/join', '?room=abc-defg-hij'), {
    page: 'join',
    prefillRoomId: 'abc-defg-hij',
  });
  assert.deepEqual(parseRoute('/room/abc-defg-hij'), {
    page: 'room',
    roomId: 'abc-defg-hij',
  });
  assert.equal(routeToPath({ page: 'room', roomId: 'abc-defg-hij' }), '/room/abc-defg-hij');
  assert.equal(routeToPath({ page: 'profile' }), '/profile');
});
