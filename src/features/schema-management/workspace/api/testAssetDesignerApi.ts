import type { TestAssetSaveRequest, TestAssetSaveResponse } from '../models';

export async function saveTestAssets(request: TestAssetSaveRequest): Promise<TestAssetSaveResponse> {
  return Promise.resolve({
    definition: request.definition,
    serverErrors: request.definition.assets.some((asset) => asset.sampleFileName === 'Broken.pdf')
      ? [{ fieldName: 'Sample File Name', message: 'Save Failure' }]
      : [],
    packageState: 'Enabled',
  });
}
