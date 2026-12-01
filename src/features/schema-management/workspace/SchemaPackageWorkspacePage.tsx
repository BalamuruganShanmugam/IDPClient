import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { SplitterComponent, PanesDirective, PaneDirective } from '@syncfusion/ej2-react-layouts';
import { TabComponent, TabItemDirective, TabItemsDirective } from '@syncfusion/ej2-react-navigations';
import { TreeViewComponent } from '@syncfusion/ej2-react-navigations';
import { getCapabilityNotice } from '../futureCompatibility/capabilityService';
import { classifierDesignerMock, mappingDesignerMock, readmeDesignerMock, schemaDesignerMock, schemaWorkspaceMock, testAssetDesignerMock } from './mocks/schemaWorkspaceMock';
import { useWorkspaceProtection } from './WorkspaceProtection';
import type { ArtifactModel } from './models';
import { SchemaDefinitionDesigner } from './components/SchemaDefinitionDesigner';
import { ClassifierDefinitionDesigner } from './components/ClassifierDefinitionDesigner';
import { MappingRegistryDesigner } from './components/MappingRegistryDesigner';
import { TestAssetDesigner } from './components/TestAssetDesigner';
import { ReadmeDesigner } from './components/ReadmeDesigner';
import { GovernanceSummaryPanel } from './components/GovernanceSummaryPanel';
import { DuplicatePackageDialog } from '../catalog/components/DuplicatePackageDialog';
import { PackageExportShell } from '../catalog/components/PackageExportShell';
import type { SchemaPackageDto } from '../catalog/models';

function artifactLabel(artifact: ArtifactModel) {
  return artifact.type === 'Unknown' ? 'Unknown Artifact Type' : artifact.name;
}

function validationLabel(count: number, label: string) {
  return `${count} ${label}`;
}

export function SchemaPackageWorkspacePage() {
  const workspace = schemaWorkspaceMock;
  const [activeArtifact, setActiveArtifact] = useState<ArtifactModel>(workspace.artifacts[0]);
  const [openArtifacts, setOpenArtifacts] = useState<ArtifactModel[]>([workspace.artifacts[0]]);
  const [dirty, setDirty] = useState(true);
  const [openedRoute, setOpenedRoute] = useState<string | null>(null);
  const protection = useWorkspaceProtection(dirty);
  const navigate = useNavigate();

  const versionHistoryNotice = getCapabilityNotice('versionHistory');
  const workspacePackage: SchemaPackageDto = {
    packageId: workspace.packageId,
    packageName: workspace.packageName,
    documentType: workspace.documentType,
    schemaName: workspace.packageName,
    schemaVersion: workspace.schemaVersion,
    packageVersion: workspace.packageVersion,
    source: workspace.source,
    status: workspace.status,
    updatedBy: workspace.updatedBy,
    updatedDate: workspace.updatedDate,
    createdDate: workspace.createdDate,
    permissions: workspace.permissions,
  };
  const treeNodes = useMemo(() => (
    [
      { id: workspace.manifest.schema, text: 'Schema', selected: activeArtifact.id === workspace.manifest.schema },
      { id: workspace.manifest.classifier, text: 'Classifier', selected: activeArtifact.id === workspace.manifest.classifier },
      { id: 'mappings', text: 'Mappings', selected: activeArtifact.id === 'mappings' },
      { id: 'invoice-tests.json', text: 'Tests', selected: activeArtifact.id === 'invoice-tests.json' },
      { id: workspace.manifest.documentation, text: 'Documentation', selected: activeArtifact.id === workspace.manifest.documentation },
    ]
  ), [activeArtifact.id, workspace.manifest]);

  function openArtifact(artifact: ArtifactModel) {
    setActiveArtifact(artifact);
    setOpenArtifacts((current) => current.some((item) => item.id === artifact.id) ? current : [...current, artifact]);
  }

  function handleNodeSelect(args: { nodeData: { id: string } }) {
    const artifact = workspace.artifacts.find((item) => item.id === args.nodeData.id);
    if (artifact) openArtifact(artifact);
    if (args.nodeData.id === 'custom-note.json') openArtifact(workspace.artifacts.find((item) => item.id === 'custom-note.json') ?? workspace.artifacts[0]);
  }

  return (
    <section aria-label="Schema Package Workspace" className="card" style={{ padding: 24 }}>
      <header>
        <div className="badge">Schema administration</div>
        <h1>Package Workspace</h1>
        <p><b>Package Name:</b> {workspace.packageName}</p>
        <p><b>Document Type:</b> {workspace.documentType}</p>
        <p><b>Source:</b> {workspace.source}</p>
        <p><b>Status:</b> {workspace.status}</p>
        <PackageExportShell packageItem={workspacePackage} onDownload={() => undefined} />
        <DuplicatePackageDialog packageItem={workspacePackage} onOpenPackage={(workspaceRoute) => { setOpenedRoute(workspaceRoute); navigate(workspaceRoute); }} />
      </header>

      <GovernanceSummaryPanel workspace={workspace} />
      {openedRoute && <p aria-label="Opened Package Route">{openedRoute}</p>}
      {workspace.readOnly && <div role="status" aria-label="System Package Read Only">System Package · Read Only · Managed By Platform</div>}
      {workspace.conflictDetected && <div role="alert" aria-label="Conflict Banner">This package was modified elsewhere. Please reload before continuing.</div>}

      <SplitterComponent height="100%" width="100%">
        <PanesDirective>
          <PaneDirective size="22%" min="18%" content={() => (
            <aside aria-label="Manifest Navigation Tree">
              <TreeViewComponent fields={{ dataSource: treeNodes, id: 'id', text: 'text', selected: 'selected' }} nodeSelected={handleNodeSelect} />
            </aside>
          )} />
          <PaneDirective size="48%" min="35%" content={() => (
            <main aria-label="Artifact Workspace">
              <TabComponent heightAdjustMode="Auto" selectedItem={openArtifacts.findIndex((artifact) => artifact.id === activeArtifact.id)} selecting={(args) => setActiveArtifact(openArtifacts[args.selectingIndex] ?? openArtifacts[0])}>
                <TabItemsDirective>
                  {openArtifacts.map((artifact) => (
                    <TabItemDirective key={artifact.id} header={{ text: artifact.name }} content={() => (
                      <section aria-label={`${artifact.name} Details`}>
                        <h2>{artifactLabel(artifact)}</h2>
                        {artifact.id === 'schema.json' ? (
                          <SchemaDefinitionDesigner state={schemaDesignerMock} />
                        ) : artifact.id === 'classifier.json' ? (
                          <ClassifierDefinitionDesigner state={classifierDesignerMock} />
                        ) : artifact.id === 'mappings' ? (
                          <MappingRegistryDesigner state={mappingDesignerMock} />
                        ) : artifact.id === 'invoice-tests.json' ? (
                          <TestAssetDesigner state={testAssetDesignerMock} />
                        ) : artifact.id === 'README.md' ? (
                          <ReadmeDesigner state={readmeDesignerMock} />
                        ) : (
                          <>
                            <p>{artifact.type === 'Unknown' ? 'Read Only Mode' : 'Placeholder View'}</p>
                            {artifact.type === 'Unknown' ? <p>Unknown Artifact Type</p> : <p>Metadata Views</p>}
                          </>
                        )}
                      </section>
                    )} />
                  ))}
                  <TabItemDirective header={{ text: 'Version History' }} content={() => (
                    <section aria-label="Version History Placeholder">
                      <h2>Version History</h2>
                      <p aria-live="polite">{versionHistoryNotice?.message ?? 'Feature not yet available.'}</p>
                    </section>
                  )} />
                </TabItemsDirective>
              </TabComponent>
            </main>
          )} />
          <PaneDirective size="30%" min="25%" content={() => (
            <aside aria-label="Validation Panel">
              <h2>Validation Panel</h2>
              <p>{validationLabel(workspace.validation.errors, 'Errors')}</p>
              <p>{validationLabel(workspace.validation.warnings, 'Warnings')}</p>
              <p>{validationLabel(workspace.validation.information, 'Information')}</p>
              <p><b>Package Information</b></p>
              <p><b>Conflict Warnings</b></p>
            </aside>
          )} />
        </PanesDirective>
      </SplitterComponent>

      <div aria-label="Unsaved changes actions">
        <button type="button" onClick={() => protection.requestLeave('route')}>Leave</button>
        <button type="button" onClick={() => setDirty((value) => !value)}>Toggle Dirty</button>
      </div>

      {protection.promptOpen && (
        <div role="dialog" aria-modal="true" aria-label="Unsaved Change Prompt">
          <p>You have unsaved changes.</p>
          <p>Leave without saving?</p>
          <button type="button" onClick={protection.leave}>Leave</button>
          <button type="button" onClick={protection.stay}>Stay</button>
        </div>
      )}
    </section>
  );
}
