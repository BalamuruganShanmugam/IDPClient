import { useContext, useEffect, useState } from 'react';
import { ReactReduxContext } from 'react-redux';
import { getDashboardDocuments, subscribeToDocumentRepositoryChanges } from '@/services/document.service';
import type { MockDocument } from '@/services/mockData';
import { ErrorState, LoadingState } from '@/shared/components/StateViews';
import { canAccess, type AccessUser } from '@/app/access/roleAccess';
import { countDocumentsPerDay } from '../documentsPerDay';
import { HomeKpis } from '../components/HomeKpis';
import { UploadDropZone } from '../components/UploadDropZone';
import { PipelineTracker } from '../components/PipelineTracker';
import { AttentionList } from '../components/AttentionList';
import { DocumentsPerDayChart } from '../components/DocumentsPerDayChart';

/**
 * Home (S-011): KPIs and the pipeline come from the server's metrics; the attention list uses the document list.
 * Each card loads and fails on its own, so one failure never hides the rest of the page (R1.4).
 */
export function DashboardPage() {
  const [documents, setDocuments] = useState<MockDocument[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Read from the signed-in session. The page also renders without a store (isolated tests), so the lookup is optional.
  const sessionUser = (useContext(ReactReduxContext)?.store.getState() as { auth?: { user?: (AccessUser & { userName?: string }) | null } } | undefined)?.auth?.user;
  const userName = sessionUser?.userName;
  const canReview = canAccess(sessionUser ?? null, 'review');
  const canMonitor = canAccess(sessionUser ?? null, 'monitor');
  const canAnalyze = canAccess(sessionUser ?? null, 'analytics');

  useEffect(() => {
    let isActive = true;
    const loadDocuments = () => {
      getDashboardDocuments()
        .then((items) => {
          if (isActive) {
            setDocuments(items);
            setError(null);
          }
        })
        .catch((fetchError) => {
          if (isActive) setError(fetchError instanceof Error ? fetchError.message : 'Failed to load dashboard');
        });
    };

    loadDocuments();
    const unsubscribe = subscribeToDocumentRepositoryChanges(loadDocuments);
    return () => {
      isActive = false;
      unsubscribe();
    };
  }, [reloadKey]);

  return (
    <>
      <div className="ph">
        <div>
          <h1>{userName ? `Welcome, ${userName}` : 'Welcome'}</h1>
          <p className="sub">Here is what needs your attention today.</p>
        </div>
      </div>

      <HomeKpis />

      <div className="grid c2" style={{ marginBottom: 14 }}>
        <UploadDropZone />
      </div>

      <PipelineTracker canReview={canReview} canMonitor={canMonitor} />

      {error ? (
        <ErrorState title="Dashboard unavailable" description={error} onRetry={() => { setError(null); setReloadKey((key) => key + 1); }} />
      ) : !documents ? (
        <LoadingState title="Loading dashboard" description="Fetching documents and workflow status." />
      ) : (
        <div className="grid c2">
          <AttentionList documents={documents} canReview={canReview} />
          <DocumentsPerDayChart useServer={canAnalyze} localCounts={countDocumentsPerDay(documents)} />
        </div>
      )}
    </>
  );
}
