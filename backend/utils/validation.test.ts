import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'path';
import {
  isAllowedUploadFile,
  isValidAvatarValue,
  isValidRoomId,
  normalizeRoomId,
  resolveConfinedPath,
  sanitizeDisplayFileName,
  whiteboardItemSchema,
} from './validation';

test('normalizeRoomId strips unsafe characters and lowercases', () => {
  assert.equal(normalizeRoomId(' ABC-DEFG-HIJ '), 'abc-defg-hij');
  assert.equal(normalizeRoomId('room/../../id!'), 'roomid');
});

test('isValidRoomId validates generated and custom room identifiers', () => {
  assert.equal(isValidRoomId('abc-defg-hij'), true);
  assert.equal(isValidRoomId('team_sync_01'), true);
  assert.equal(isValidRoomId('ab'), false);
  assert.equal(isValidRoomId('bad room id!'), false);
});

test('sanitizeDisplayFileName strips directory traversal and control chars', () => {
  assert.equal(sanitizeDisplayFileName('../../secret.pdf'), 'secret.pdf');
  assert.equal(sanitizeDisplayFileName('report:final?.txt'), 'report_final_.txt');
  assert.equal(sanitizeDisplayFileName(''), 'shared_file');
});

test('isAllowedUploadFile enforces extension and MIME allowlists', () => {
  assert.equal(isAllowedUploadFile('spec.pdf', 'application/pdf'), true);
  assert.equal(isAllowedUploadFile('diagram.png', 'image/png'), true);
  assert.equal(isAllowedUploadFile('payload.exe', 'application/octet-stream'), false);
  assert.equal(isAllowedUploadFile('script.html', 'text/html'), false);
  assert.equal(isAllowedUploadFile('notes.txt', 'text/html'), false);
});

test('resolveConfinedPath blocks directory traversal attempts', () => {
  const baseDir = path.resolve('/tmp/syncspace-test-uploads');
  const safe = resolveConfinedPath(baseDir, '1234-5678.pdf');
  assert.equal(safe, path.join(baseDir, '1234-5678.pdf'));
  assert.equal(resolveConfinedPath(baseDir, '../etc/passwd'), null);
  assert.equal(resolveConfinedPath(baseDir, 'nested/file.pdf'), null);
  assert.equal(resolveConfinedPath(baseDir, ''), null);
});

test('isValidAvatarValue accepts presets and safe image data URLs only', () => {
  assert.equal(isValidAvatarValue(''), true);
  assert.equal(isValidAvatarValue('preset:cobalt'), true);
  assert.equal(isValidAvatarValue('data:image/png;base64,iVBORw0KGgo='), true);
  assert.equal(isValidAvatarValue('javascript:alert(1)'), false);
  assert.equal(isValidAvatarValue('data:image/svg+xml;base64,PHN2Zz4='), false);
});

test('whiteboardItemSchema validates normalized stroke and text items', () => {
  const stroke = whiteboardItemSchema.safeParse({
    id: 'wb-12345',
    type: 'stroke',
    tool: 'pen',
    color: '#2563EB',
    size: 4,
    points: [
      { x: 0.1, y: 0.2 },
      { x: 0.5, y: 0.6 },
    ],
  });
  assert.equal(stroke.success, true);

  const outOfBounds = whiteboardItemSchema.safeParse({
    id: 'wb-12345',
    type: 'stroke',
    color: '#2563EB',
    size: 4,
    points: [{ x: 1.5, y: 0.2 }],
  });
  assert.equal(outOfBounds.success, false);
});
