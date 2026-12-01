import { useNavigate, useParams } from 'react-router-dom';
import { SchemaPackageEditor } from '../workspace/SchemaPackageEditor';
import { schemaManagementRoutePaths } from '../routes';

/** Direct link /admin/schemas/:packageId. Opens the same editor the catalog shows in place. */
export function SchemaPackageWorkspacePage() {
  const { packageId = '' } = useParams();
  const navigate = useNavigate();
  return <SchemaPackageEditor packageId={packageId} onClose={() => navigate(schemaManagementRoutePaths.schemaCatalog)} />;
}
