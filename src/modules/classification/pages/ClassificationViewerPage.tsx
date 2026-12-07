import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AppRoutes } from '@/app/routing/RouteConstants';
import { useHasPermission } from '@/app/access/SectionGuard';
import { AppPage } from '@/shared/components/Shell';
import { ErrorState, LoadingState } from '@/shared/components/StateViews';
import { Badge } from '@/shared/components/SyncfusionWrappers';
import { useApplyClassificationOverrideMutation, useDocumentClassificationQuery, useDocumentLifecycleQuery } from '../classification.queries';
import { ButtonComponent, CardComponent, ColumnDirective, ColumnsDirective, DropDownListComponent, GridComponent, ProgressBarComponent } from '../components/syncfusion';

type CandidateRow = {
  rank: number;
  candidateClass: string;
  detected: string;
};

export function ClassificationViewerPage() {
  const { documentId } = useParams<{ documentId: string }>();
  const classificationQuery = useDocumentClassificationQuery(documentId);
  const lifecycleQuery = useDocumentLifecycleQuery(documentId);
  const overrideMutation = useApplyClassificationOverrideMutation(documentId);
  const canClassify = useHasPermission('Documents.Classify');
  const [selectedOverride, setSelectedOverride] = useState<string | undefined>();

  useEffect(() => {
    if (!classificationQuery.data) {
      return;
    }

    setSelectedOverride((current) => current ?? classificationQuery.data.candidateClasses[0] ?? classificationQuery.data.documentType);
  }, [classificationQuery.data]);

  const candidateRows = useMemo<CandidateRow[]>(() => {
    if (!classificationQuery.data) {
      return [];
    }

    return classificationQuery.data.candidateClasses.map((candidateClass, index) => ({
      rank: index + 1,
      candidateClass,
      detected: candidateClass === classificationQuery.data?.documentType ? 'Yes' : 'No',
    }));
  }, [classificationQuery.data]);

  if (!documentId) {
    return <ErrorState title="Classification unavailable" description="A document identifier is required to open the classification viewer." />;
  }

  if (classificationQuery.isError) {
    return <ErrorState title="Classification unavailable" description={classificationQuery.error instanceof Error ? classificationQuery.error.message : 'Unable to load the classification result.'} onRetry={() => { void classificationQuery.refetch(); }} />;
  }

  if (lifecycleQuery.isError) {
    return <ErrorState title="Lifecycle unavailable" description={lifecycleQuery.error instanceof Error ? lifecycleQuery.error.message : 'Unable to load the lifecycle snapshot.'} onRetry={() => { void lifecycleQuery.refetch(); }} />;
  }

  if (!classificationQuery.data || !lifecycleQuery.data) {
    return <LoadingState title="Loading classification viewer" description="Fetching the classification result and lifecycle snapshot." />;
  }

  const classification = classificationQuery.data;
  const lifecycle = lifecycleQuery.data;
  const confidenceTone = classification.confidence >= 95 ? 'success' : classification.confidence >= 80 ? 'brand' : 'warning';
  const canOverride = canClassify && classification.allowOverride && classification.candidateClasses.length > 0;
  const classificationTime = new Date(classification.classifiedAt).toLocaleString();

  return (
    <AppPage>
      <div className="page-header classification-viewer__header">
        <div>
          <p className="eyebrow">Document classification</p>
          <h1>{classification.documentName}</h1>
          <p className="muted">Route {documentId} · detected type {classification.documentType}</p>
        </div>
        <div className="page-header__meta">
          <Badge tone="neutral">{classification.classificationStatus}</Badge>
          <Link className="button secondary" to={AppRoutes.documentsRepository}>Back to repository</Link>
          <Link className="button secondary" to={AppRoutes.documentStatus.replace(':documentId', documentId)}>Open status</Link>
        </div>
      </div>

      <CardComponent>
        <div className="classification-viewer__status-grid" aria-label="Lifecycle status summary">
          <div>
            <div className="label">DocumentStatus</div>
            <div className="value">{lifecycle.documentStatus}</div>
          </div>
          <div>
            <div className="label">CurrentStage</div>
            <div className="value">{lifecycle.currentStage}</div>
          </div>
          <div>
            <div className="label">Progress</div>
            <div className="value">{lifecycle.progress}%</div>
          </div>
        </div>
        <ProgressBarComponent value={lifecycle.progress} aria-label={`${classification.documentName} lifecycle progress`} />
      </CardComponent>

      <div className="classification-viewer__layout">
        <CardComponent>
          <div className="classification-viewer__section-header">
            <h2>Document summary</h2>
            <Badge tone="neutral">{classification.classificationModel}</Badge>
          </div>
          <dl className="classification-viewer__summary-list">
            <div><dt>Document Name</dt><dd>{classification.documentName}</dd></div>
            <div><dt>Document Type</dt><dd>{classification.documentType}</dd></div>
            <div><dt>Status</dt><dd>{lifecycle.documentStatus}</dd></div>
            <div><dt>Current Stage</dt><dd>{lifecycle.currentStage}</dd></div>
            <div><dt>Progress</dt><dd>{lifecycle.progress}%</dd></div>
          </dl>
        </CardComponent>

        <CardComponent>
          <div className="classification-viewer__section-header">
            <h2>Classification result</h2>
            <Badge tone={confidenceTone}>{classification.confidence}% confidence</Badge>
          </div>
          <div className="classification-viewer__result">
            <div>
              <div className="label">Detected Type</div>
              <div className="value">{classification.documentType}</div>
            </div>
            <div>
              <div className="label">Classification Confidence</div>
              <div className="value">{classification.confidence}%</div>
            </div>
          </div>
          <ProgressBarComponent value={classification.confidence} aria-label={`${classification.documentName} classification confidence`} />
        </CardComponent>

        <CardComponent>
          <div className="classification-viewer__section-header">
            <h2>Classification details</h2>
            <Badge tone="neutral">{classification.classificationVersion}</Badge>
          </div>
          <dl className="classification-viewer__summary-list classification-viewer__summary-list--compact">
            <div><dt>Classification Model</dt><dd>{classification.classificationModel}</dd></div>
            <div><dt>Version</dt><dd>{classification.classificationVersion}</dd></div>
            <div><dt>Classification Time</dt><dd>{classificationTime}</dd></div>
          </dl>
        </CardComponent>

        <CardComponent>
          <div className="classification-viewer__section-header">
            <h2>Candidate types</h2>
            <Badge tone="neutral">{classification.candidateClasses.length} candidates</Badge>
          </div>
          <GridComponent id="classification-candidates-grid" dataSource={candidateRows} allowPaging={false} allowSorting={false} height="auto" gridLines="Both">
            <ColumnsDirective>
              <ColumnDirective field="rank" headerText="#" width="70" textAlign="Center" />
              <ColumnDirective field="candidateClass" headerText="Candidate Type" width="220" />
              <ColumnDirective field="detected" headerText="Detected" width="120" textAlign="Center" />
            </ColumnsDirective>
          </GridComponent>
        </CardComponent>

        <CardComponent>
          <div className="classification-viewer__section-header">
            <h2>Manual override</h2>
            <Badge tone={classification.allowOverride ? 'brand' : 'neutral'}>{classification.allowOverride ? 'Override enabled' : 'Override disabled'}</Badge>
          </div>
          <div className="classification-viewer__override">
            <DropDownListComponent
              dataSource={classification.candidateClasses}
              value={selectedOverride}
              placeholder="Select classification override"
              enabled={classification.allowOverride}
              change={(args) => setSelectedOverride(typeof args.value === 'string' ? args.value : undefined)}
            />
            <ButtonComponent
              type="button"
              cssClass="e-primary"
              disabled={!canOverride || !selectedOverride || overrideMutation.isPending}
              onClick={() => {
                if (selectedOverride) {
                  void overrideMutation.mutateAsync(selectedOverride);
                }
              }}
            >
              {overrideMutation.isPending ? 'Applying…' : 'Apply Override'}
            </ButtonComponent>
          </div>
          <p className="muted">
            {classification.allowOverride
              ? 'Manual override is available and will update the classification record when the backend override endpoint is enabled.'
              : 'Manual override is disabled for this document.'}
          </p>
        </CardComponent>
      </div>
    </AppPage>
  );
}
