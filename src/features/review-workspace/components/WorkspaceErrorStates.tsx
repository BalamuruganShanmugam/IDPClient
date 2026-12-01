type WorkspaceErrorStateProps = {
  title: string;
  description: string;
};

function WorkspaceErrorState({ title, description }: WorkspaceErrorStateProps) {
  return (
    <section className="review-workspace__error" role="alert">
      <h1>{title}</h1>
      <p>{description}</p>
    </section>
  );
}

export function WorkspaceNotFound() {
  return <WorkspaceErrorState title="Workspace not found" description="The requested document review workspace could not be found." />;
}

export function WorkspaceForbidden() {
  return <WorkspaceErrorState title="Workspace forbidden" description="You do not have permission to access this review workspace." />;
}

export function WorkspaceFailedToLoad() {
  return <WorkspaceErrorState title="Workspace failed to load" description="The review workspace could not be loaded at this time." />;
}

export function WorkspaceDocumentMissing() {
  return <WorkspaceErrorState title="Document missing" description="The review workspace did not return a document record." />;
}

export function WorkspaceViewerLoadFailed() {
  return <WorkspaceErrorState title="Viewer load failed" description="The document preview could not be loaded in the PDF viewer." />;
}

export function WorkspaceExtractionLoadFailed() {
  return <WorkspaceErrorState title="Extraction load failed" description="The extracted field data could not be loaded in the extraction panel." />;
}
