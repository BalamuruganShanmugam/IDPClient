import { describeExtractionError } from '../describeExtractionError';
import { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { AppRoutes } from '@/app/routing/RouteConstants';
import { LifecycleTimeline } from '@/features/documents/components/LifecycleTimeline';
import type { DocumentExtractionDto, ExtractedFieldDto } from '@/features/documents/models';
import { AppPage } from '@/shared/components/Shell';
import { EmptyState, ErrorState } from '@/shared/components/StateViews';
import { useDocumentExtractionQuery, useDocumentLifecycleQuery } from '../extraction.queries';
import { Badge, CardComponent, ColumnDirective, ColumnsDirective, ExcelExport, Filter, GridComponent, Inject, Page, ProgressBarComponent, Search, Sort } from '../components/syncfusion';

type ConfidenceBand = 'high' | 'medium' | 'low';
type ConfidenceTone = 'success' | 'warning' | 'danger';

type ExtractionFieldRow = ExtractedFieldDto & {
  id: string;
  confidenceBand: ConfidenceBand;
  confidenceLabel: string;
  confidenceTone: ConfidenceTone;
};

const dateFormatter = new Intl.DateTimeFormat(undefined, {
  dateStyle: 'medium',
  timeStyle: 'short',
});

function formatDate(value: string) {
  const parsed = new Date(value);

  if (Number.isNaN(parsed.getTime())) {
    return value;
  }

  return dateFormatter.format(parsed);
}

function confidenceBand(confidence: number): ConfidenceBand {
  if (confidence >= 90) {
    return 'high';
  }

  if (confidence >= 75) {
    return 'medium';
  }

  return 'low';
}

function confidenceTone(confidence: number): ConfidenceTone {
  if (confidence >= 90) {
    return 'success';
  }

  if (confidence >= 75) {
    return 'warning';
  }

  return 'danger';
}

function toneLabel(band: ConfidenceBand) {
  switch (band) {
    case 'high':
      return 'High';
    case 'medium':
      return 'Medium';
    default:
      return 'Low';
  }
}

function buildFieldRows(fields: DocumentExtractionDto['fields']): ExtractionFieldRow[] {
  return fields.map((field, index) => {
    const band = confidenceBand(field.confidence);
    return {
      ...field,
      id: `${field.fieldName}-${field.pageNumber}-${index}`,
      confidenceBand: band,
      confidenceLabel: `${toneLabel(band)} confidence`,
      confidenceTone: confidenceTone(field.confidence),
    };
  });
}

function ExtractionViewerSkeleton() {
  return (
    <AppPage>
      <div className="extraction-viewer" aria-busy="true" aria-label="Loading extraction viewer">
        <div className="extraction-viewer__header extraction-viewer__header--skeleton">
          <div className="extraction-viewer__skeleton-copy">
            <div className="extraction-viewer__skeleton-line extraction-viewer__skeleton-line--eyebrow" />
            <div className="extraction-viewer__skeleton-line extraction-viewer__skeleton-line--title" />
            <div className="extraction-viewer__skeleton-line extraction-viewer__skeleton-line--subtitle" />
          </div>
          <div className="extraction-viewer__header-actions extraction-viewer__header-actions--skeleton">
            <div className="extraction-viewer__skeleton-pill" />
            <div className="extraction-viewer__skeleton-pill" />
            <div className="extraction-viewer__skeleton-pill" />
          </div>
        </div>

        <div className="extraction-viewer__layout">
          <CardComponent>
            <div className="extraction-viewer__section-header">
              <div className="extraction-viewer__skeleton-line extraction-viewer__skeleton-line--section" />
              <div className="extraction-viewer__skeleton-pill" />
            </div>
            <div className="extraction-viewer__summary-list extraction-viewer__summary-list--skeleton">
              {Array.from({ length: 6 }).map((_, index) => (
                <div key={index} className="extraction-viewer__skeleton-block extraction-viewer__skeleton-block--summary" />
              ))}
            </div>
          </CardComponent>

          <CardComponent>
            <div className="extraction-viewer__section-header">
              <div className="extraction-viewer__skeleton-line extraction-viewer__skeleton-line--section" />
              <div className="extraction-viewer__skeleton-pill" />
            </div>
            <div className="extraction-viewer__metrics-grid">
              {Array.from({ length: 4 }).map((_, index) => (
                <div key={index} className="extraction-viewer__skeleton-block extraction-viewer__skeleton-block--metric" />
              ))}
            </div>
          </CardComponent>

          <CardComponent>
            <div className="extraction-viewer__section-header">
              <div className="extraction-viewer__skeleton-line extraction-viewer__skeleton-line--section" />
              <div className="extraction-viewer__skeleton-pill" />
            </div>
            <div className="extraction-viewer__skeleton-progress" />
            <div className="extraction-viewer__skeleton-progress extraction-viewer__skeleton-progress--wide" />
          </CardComponent>

          <CardComponent>
            <div className="extraction-viewer__section-header">
              <div className="extraction-viewer__skeleton-line extraction-viewer__skeleton-line--section" />
              <div className="extraction-viewer__skeleton-pill" />
            </div>
            <div className="extraction-viewer__skeleton-grid" />
          </CardComponent>
        </div>
      </div>
    </AppPage>
  );
}

export function ExtractionViewerPage() {
  const { documentId } = useParams<{ documentId: string }>();
  const extractionQuery = useDocumentExtractionQuery(documentId);
  const lifecycleQuery = useDocumentLifecycleQuery(documentId);
  const [selectedFieldId, setSelectedFieldId] = useState<string | undefined>();

  const errorInfo = useMemo(() => {
    if (extractionQuery.isError) {
      return describeExtractionError(extractionQuery.error);
    }

    if (lifecycleQuery.isError) {
      return describeExtractionError(lifecycleQuery.error);
    }

    return null;
  }, [extractionQuery.error, extractionQuery.isError, lifecycleQuery.error, lifecycleQuery.isError]);

  const extraction = extractionQuery.data;
  const lifecycle = lifecycleQuery.data;

  const fieldRows = useMemo(() => buildFieldRows(extraction?.fields ?? []), [extraction?.fields]);

  const selectedField = useMemo(() => {
    if (!fieldRows.length) {
      return undefined;
    }

    return fieldRows.find((field) => field.id === selectedFieldId) ?? fieldRows[0];
  }, [fieldRows, selectedFieldId]);

  useEffect(() => {
    if (!fieldRows.length) {
      setSelectedFieldId(undefined);
      return;
    }

    setSelectedFieldId((current) => (current && fieldRows.some((field) => field.id === current) ? current : fieldRows[0].id));
  }, [fieldRows]);

  if (!documentId) {
    return <ErrorState title="Extraction unavailable" description="A document identifier is required to open the extraction viewer." />;
  }

  if (errorInfo) {
    return <ErrorState title={errorInfo.title} description={errorInfo.description} />;
  }

  if (extractionQuery.isPending || lifecycleQuery.isPending || !extraction || !lifecycle) {
    return <ExtractionViewerSkeleton />;
  }

  const totalFields = fieldRows.length;
  const highConfidenceFields = fieldRows.filter((field) => field.confidenceBand === 'high').length;
  const mediumConfidenceFields = fieldRows.filter((field) => field.confidenceBand === 'medium').length;
  const lowConfidenceFields = fieldRows.filter((field) => field.confidenceBand === 'low').length;
  const overallTone = confidenceTone(extraction.overallConfidence);
  const overallConfidenceLabel = overallTone === 'success' ? 'High confidence' : overallTone === 'warning' ? 'Medium confidence' : 'Low confidence';
  const selectedConfidenceTone = selectedField ? selectedField.confidenceTone : 'neutral';

  return (
    <AppPage>
      <div className="extraction-viewer">
        <div className="extraction-viewer__header">
          <div>
            <p className="eyebrow">Document extraction</p>
            <h1>{extraction.documentName}</h1>
            <p className="muted">Document {documentId} · {extraction.documentType}</p>
          </div>
          <div className="page-header__meta extraction-viewer__header-actions">
            <Badge tone={overallTone}>{overallConfidenceLabel}</Badge>
            <Badge tone="neutral">{extraction.documentStatus}</Badge>
            <Link className="button secondary" to={AppRoutes.documentsRepository}>Back to repository</Link>
            <Link className="button secondary" to={AppRoutes.documentStatus.replace(':documentId', documentId)}>Open status</Link>
          </div>
        </div>

        <div className="extraction-viewer__layout">
          <CardComponent>
            <div className="extraction-viewer__section-header">
              <h2>Document summary</h2>
              <Badge tone={overallTone}>{extraction.overallConfidence}% overall confidence</Badge>
            </div>
            <dl className="extraction-viewer__summary-list">
              <div><dt>Document Name</dt><dd>{extraction.documentName}</dd></div>
              <div><dt>Document Type</dt><dd>{extraction.documentType}</dd></div>
              <div><dt>Document Status</dt><dd>{lifecycle.documentStatus}</dd></div>
              <div><dt>Current Stage</dt><dd>{lifecycle.currentStage}</dd></div>
              <div><dt>Progress</dt><dd>{lifecycle.progress}%</dd></div>
              <div><dt>Extraction Timestamp</dt><dd>{formatDate(extraction.extractedAt)}</dd></div>
              <div><dt>Extraction Engine</dt><dd>{extraction.extractionEngine}</dd></div>
              <div><dt>Extraction Version</dt><dd>{extraction.extractionVersion}</dd></div>
            </dl>
          </CardComponent>

          <CardComponent>
            <div className="extraction-viewer__section-header">
              <h2>Extraction metrics</h2>
              <Badge tone="neutral">{totalFields} fields</Badge>
            </div>
            <div className="extraction-viewer__metrics-grid" aria-label="Extraction confidence counts">
              <div className="extraction-viewer__metric-card">
                <div className="label">High confidence fields</div>
                <div className="value">{highConfidenceFields}</div>
                <Badge tone="success">≥ 90%</Badge>
              </div>
              <div className="extraction-viewer__metric-card">
                <div className="label">Medium confidence fields</div>
                <div className="value">{mediumConfidenceFields}</div>
                <Badge tone="warning">75% - 89%</Badge>
              </div>
              <div className="extraction-viewer__metric-card">
                <div className="label">Low confidence fields</div>
                <div className="value">{lowConfidenceFields}</div>
                <Badge tone="danger">&lt; 75%</Badge>
              </div>
              <div className="extraction-viewer__metric-card">
                <div className="label">Lifecycle progress</div>
                <div className="value">{lifecycle.progress}%</div>
                <Badge tone={lifecycle.progress >= 90 ? 'success' : lifecycle.progress >= 75 ? 'warning' : 'brand'}>{lifecycle.currentStage}</Badge>
              </div>
            </div>
          </CardComponent>

          <CardComponent>
            <div className="extraction-viewer__section-header">
              <h2>Lifecycle information</h2>
              <Badge tone={lifecycle.documentStatus === 'Completed' ? 'success' : lifecycle.documentStatus === 'Failed' ? 'danger' : lifecycle.documentStatus === 'Review Required' ? 'warning' : 'brand'}>{lifecycle.documentStatus}</Badge>
            </div>
            <LifecycleTimeline currentStage={lifecycle.currentStage} progress={lifecycle.progress} stages={lifecycle.stages} title="Extraction lifecycle" />
          </CardComponent>

          <CardComponent>
            <div className="extraction-viewer__section-header">
              <h2>Confidence visualization</h2>
              <Badge tone={overallTone}>{extraction.overallConfidence}% overall</Badge>
            </div>
            <div className="extraction-viewer__confidence-grid">
              <div>
                <div className="label">Overall confidence</div>
                <div className="value">{extraction.overallConfidence}%</div>
                <ProgressBarComponent value={extraction.overallConfidence} aria-label={`${extraction.documentName} overall extraction confidence`} />
              </div>
              <div>
                <div className="label">Selected field confidence</div>
                <div className="value">{selectedField ? `${selectedField.confidence}%` : 'Unavailable'}</div>
                <ProgressBarComponent value={selectedField?.confidence ?? 0} aria-label="Selected field extraction confidence" />
              </div>
            </div>
            <div className="extraction-viewer__confidence-legend">
              <Badge tone="success">High: ≥ 90%</Badge>
              <Badge tone="warning">Medium: 75% - 89%</Badge>
              <Badge tone="danger">Low: &lt; 75%</Badge>
              <Badge tone={selectedConfidenceTone}>{selectedField ? selectedField.confidenceLabel : 'No field selected'}</Badge>
            </div>
          </CardComponent>

          <CardComponent>
            <div className="extraction-viewer__section-header">
              <h2>Extracted fields</h2>
              <div className="extraction-viewer__section-actions">
                <Badge tone="neutral">Search</Badge>
                <Badge tone="neutral">Paging</Badge>
                <Badge tone="neutral">Filtering</Badge>
                <Badge tone="neutral">Export-ready</Badge>
              </div>
            </div>
            {fieldRows.length > 0 ? (
              <GridComponent id="extraction-viewer-grid"
                dataSource={fieldRows}
                allowPaging
                allowSorting
                allowFiltering
                allowExcelExport
                height="auto"
                gridLines="Both"
                toolbar={['Search', 'ExcelExport']}
                searchSettings={{ fields: ['fieldName', 'fieldValue', 'source', 'validationStatus'] }}
                pageSettings={{ pageSize: 6 }}
                recordClick={(args: unknown) => {
                  const data = (args as { rowData?: ExtractionFieldRow }).rowData;
                  if (data?.id) {
                    setSelectedFieldId(data.id);
                  }
                }}
              >
                <ColumnsDirective>
                  <ColumnDirective field="fieldName" headerText="Field Name" width="220" />
                  <ColumnDirective field="fieldValue" headerText="Field Value" width="260" />
                  <ColumnDirective
                    field="confidence"
                    headerText="Confidence"
                    width="160"
                    template={(row: ExtractionFieldRow) => <Badge tone={row.confidenceTone}>{row.confidence}%</Badge>}
                  />
                  <ColumnDirective field="pageNumber" headerText="Page Number" width="130" textAlign="Center" />
                  <ColumnDirective field="source" headerText="Source" width="160" />
                  <ColumnDirective
                    field="validationStatus"
                    headerText="Validation Status"
                    width="180"
                    template={(row: ExtractionFieldRow) => <Badge tone={row.validationStatus.toLowerCase().includes('pend') ? 'warning' : row.validationStatus.toLowerCase().includes('fail') ? 'danger' : 'success'}>{row.validationStatus}</Badge>}
                  />
                </ColumnsDirective>
                <Inject services={[Sort, Filter, Page, Search, ExcelExport]} />
              </GridComponent>
            ) : (
              <EmptyState title="No extracted fields" description="The server returned a valid extraction payload without field rows." />
            )}
          </CardComponent>

          <CardComponent>
            <div className="extraction-viewer__section-header">
              <h2>Field details</h2>
              <Badge tone={selectedField ? selectedField.confidenceTone : 'neutral'}>{selectedField ? selectedField.confidenceLabel : 'Awaiting selection'}</Badge>
            </div>
            {selectedField ? (
              <dl className="extraction-viewer__details-list">
                <div><dt>Field Name</dt><dd>{selectedField.fieldName}</dd></div>
                <div><dt>Field Value</dt><dd>{selectedField.fieldValue || 'Unavailable'}</dd></div>
                <div><dt>Confidence</dt><dd>{selectedField.confidence}%</dd></div>
                <div><dt>Source</dt><dd>{selectedField.source}</dd></div>
                <div><dt>Page Number</dt><dd>{selectedField.pageNumber}</dd></div>
                <div><dt>Validation Status</dt><dd>{selectedField.validationStatus}</dd></div>
                <div><dt>Bounding Box Reference</dt><dd>{selectedField.boundingBoxReference ?? 'Unavailable'}</dd></div>
                <div><dt>Confidence Band</dt><dd>{toneLabel(selectedField.confidenceBand)}</dd></div>
              </dl>
            ) : (
              <EmptyState title="Select a field" description="Choose a row in the extraction grid to inspect field metadata." />
            )}
          </CardComponent>
        </div>
      </div>
    </AppPage>
  );
}
