import type { ClassifierSaveRequest, ClassifierSaveResponse } from '../models';

export async function saveClassifierDefinition(request: ClassifierSaveRequest): Promise<ClassifierSaveResponse> {
  const normalizedKeywords = request.definition.keywords
    .map((keyword, index) => ({ ...keyword, displayOrder: index + 1 }))
    .sort((left, right) => left.displayOrder - right.displayOrder);

  const normalizedRegexPatterns = request.definition.regexPatterns
    .map((pattern, index) => ({ ...pattern, displayOrder: index + 1 }))
    .sort((left, right) => left.displayOrder - right.displayOrder);

  const normalizedExamplePhrases = request.definition.examplePhrases
    .map((phrase, index) => ({ ...phrase, displayOrder: index + 1 }))
    .sort((left, right) => left.displayOrder - right.displayOrder);

  return Promise.resolve({
    definition: {
      ...request.definition,
      keywords: normalizedKeywords,
      regexPatterns: normalizedRegexPatterns,
      examplePhrases: normalizedExamplePhrases,
    },
    serverErrors: request.definition.keywords.length > 2
      ? [{ message: 'Keyword Limit Exceeded' }]
      : [],
    packageState: 'Enabled',
  });
}
