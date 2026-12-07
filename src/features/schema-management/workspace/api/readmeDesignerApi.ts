import type { ReadmeSaveRequest, ReadmeSaveResponse } from '../models';

export async function saveReadme(request: ReadmeSaveRequest): Promise<ReadmeSaveResponse> {
  const hasUnsafe = /<script|javascript:|<iframe|<embed|<object|onload=|onclick=/i.test(request.content);
  return Promise.resolve({
    content: request.content,
    serverErrors: hasUnsafe ? [{ message: 'Markdown Validation Failure' }] : [],
    packageState: 'Enabled',
  });
}
