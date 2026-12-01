import { describe, expect, it } from 'vitest';
import { MAX_UPLOAD_MB, validateUploadFile } from './upload.service';

const file = (name: string, type: string, size = 1024) => new File([new Uint8Array(size)], name, { type });
const big = (name: string, type: string, bytes: number) => {
  const f = file(name, type, 1);
  Object.defineProperty(f, 'size', { value: bytes });
  return f;
};

describe('upload validation (before anything is sent)', () => {
  it('accepts PDF, JPG and PNG', () => {
    expect(validateUploadFile(file('a.pdf', 'application/pdf'))).toBeNull();
    expect(validateUploadFile(file('a.jpg', 'image/jpeg'))).toBeNull();
    expect(validateUploadFile(file('a.png', 'image/png'))).toBeNull();
  });
  it('accepts a valid extension when the browser reports no MIME type', () => {
    expect(validateUploadFile(file('Scan.PDF', ''))).toBeNull();
    expect(validateUploadFile(file('photo.jpeg', ''))).toBeNull();
  });
  it('rejects unsupported types, with or without a MIME type', () => {
    expect(validateUploadFile(file('a.exe', 'application/x-msdownload'))).toMatch(/Unsupported/);
    expect(validateUploadFile(file('a.exe', ''))).toMatch(/Unsupported/);
    expect(validateUploadFile(file('noextension', ''))).toMatch(/Unsupported/);
  });
  it('rejects empty files', () => {
    expect(validateUploadFile(file('a.pdf', 'application/pdf', 0))).toBe('File is empty.');
  });
  it('rejects files over the limit and says how big the file is', () => {
    const message = validateUploadFile(big('a.pdf', 'application/pdf', (MAX_UPLOAD_MB + 2) * 1024 * 1024));
    expect(message).toContain(`exceeds ${MAX_UPLOAD_MB} MB`);
    expect(message).toContain('52.0 MB');
    expect(validateUploadFile(big('a.pdf', 'application/pdf', MAX_UPLOAD_MB * 1024 * 1024))).toBeNull();
  });
});
