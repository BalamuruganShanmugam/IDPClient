import { describe, expect, it } from 'vitest';
import { afterImportLabel, folderLeaf, newFolderDraft, pathError, toFolderRequest, validateFolderDraft } from './watchedFolderRules';

describe('watched folder rules (S-009D)', () => {
  it('defaults to PDF, JPG and PNG, Move to Processed and a 30 second wait', () => {
    const draft = newFolderDraft();
    expect(draft.fileTypes).toEqual(['PDF', 'JPG', 'PNG']);
    expect(draft.afterImport).toBe('Move');
    expect(draft.processedFolder).toBe('Processed');
    expect(draft.settleSeconds).toBe(30);
  });

  it('rejects network shares, relative paths and ".."', () => {
    expect(pathError('\\\\server\\scans')).toMatch(/Network shares/);
    expect(pathError('Invoices')).toMatch(/full folder path/);
    expect(pathError('D:\\Intake\\..\\Windows')).toMatch(/\.\./);
    expect(pathError('D:\\BoldIdpIntake\\Invoices')).toBeUndefined();
  });

  it('requires a name, a type and distinct single-name subfolders', () => {
    const errors = validateFolderDraft({ ...newFolderDraft(), path: 'D:\\In', fileTypes: [], processedFolder: 'a/b', failedFolder: 'Failed' });
    expect(errors).toMatchObject({ name: 'Enter a name.', fileTypes: 'Choose at least one file type.', processedFolder: 'Enter a folder name (no slashes).' });
    const same = validateFolderDraft({ ...newFolderDraft(), name: 'x', path: 'D:\\In', processedFolder: 'Done', failedFolder: 'done' });
    expect(same.failedFolder).toBe('Use different folders for processed and failed files.');
  });

  it('does not need a processed subfolder when files are deleted', () => {
    const draft = { ...newFolderDraft(), name: 'x', path: 'D:\\In', afterImport: 'Delete' as const, processedFolder: '' };
    expect(validateFolderDraft(draft)).toEqual({});
    expect(toFolderRequest(draft).processedFolder).toBeNull();
    expect(afterImportLabel(draft)).toBe('Delete the file');
  });

  it('sends types in a fixed order and an empty pattern as null', () => {
    const body = toFolderRequest({ ...newFolderDraft(), name: ' Scanner ', path: ' D:\\In ', fileTypes: ['PNG', 'PDF'] });
    expect(body).toMatchObject({ name: 'Scanner', path: 'D:\\In', fileTypes: ['PDF', 'PNG'], namePattern: null });
  });

  it('takes the last folder name as a default name', () => {
    expect(folderLeaf('D:\\BoldIdpIntake\\Invoices')).toBe('Invoices');
    expect(folderLeaf('D:\\')).toBe('');
  });
});
