import { useContext, useEffect, useState, useSyncExternalStore } from 'react';
import { ReactReduxContext } from 'react-redux';
import { Link } from 'react-router-dom';
import { getDashboardDocuments, subscribeToDocumentRepositoryChanges } from '@/services/document.service';
import { subscribeToLiveDocumentRefresh } from '@/services/liveDocumentActivity';
import type { MockDocument } from '@/services/mockData';
import { ErrorState, LoadingState } from '@/shared/components/StateViews';
import { AppRoutes } from '@/app/routing/RouteConstants';
import { canAccess, type AccessUser } from '@/app/access/roleAccess';
import { countDocumentsPerDay } from '../documentsPerDay';
import { dashboardSections } from '../dashboardSections';
import { DashboardBlock } from '../components/DashboardBlock';
import { HomeKpis } from '../components/HomeKpis';
import { UploadDropZone } from '../components/UploadDropZone';
import { PipelineTracker } from '../components/PipelineTracker';
import { AttentionList } from '../components/AttentionList';
import { DocumentsPerDayChart } from '../components/DocumentsPerDayChart';

/**
 * Home (S-011): KPIs and the pipeline come from the server's metrics; the attention list uses the document list.
 * Each card loads and fails on its own, so one failure never hides the rest of the page (R1.4).
 * Every card keeps its place; a card the user's roles do not allow is greyed out instead of removed (enable/disable model).
 */
export function DashboardPage() {
  const [documents, setDocuments] = useState<MockDocument[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  // Subscribed (not read once), so the cards follow a change of the signed-in roles, such as the testing role switch.
  // The page also renders without a store (isolated tests), so the store is optional.
  const store = useContext(ReactReduxContext)?.store;
  const sessionUser = useSyncExternalStore(
    (onChange) => store?.subscribe(onChange) ?? (() => undefined),
    () => (store?.getState() as { auth?: { user?: (AccessUser & { userName?: string }) | null } } | undefined)?.auth?.user,
  );
  const userName = sessionUser?.userName;
  const canReview = canAccess(sessionUser ?? null, 'review');
  const canMonitor = canAccess(sessionUser ?? null, 'monitor');
  const canAnalyze = canAccess(sessionUser ?? null, 'analytics');
  const show = dashboardSections(sessionUser ?? null);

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
    // Background processing moves documents into review without a user action: follow the live heartbeat too.
    const unsubscribeLive = subscribeToLiveDocumentRefresh(loadDocuments);
    return () => {
      isActive = false;
      unsubscribe();
      unsubscribeLive();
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

      <DashboardBlock name="Schemas" enabled={show.has('schemas')} style={{ marginBottom: 14 }}>
        <div className="card" style={{ marginBottom: 14 }}>
          <h2>Schemas</h2>
          <p className="muted">Create, edit and publish the schemas that classify and extract your documents.</p>
          <Link to={AppRoutes.adminSchemas} className="btn sm pri">Open schemas</Link>
        </div>
      </DashboardBlock>

      <DashboardBlock name="Key figures" enabled={show.has('kpis')} style={{ marginBottom: 14 }}>
        <HomeKpis />
      </DashboardBlock>

      <DashboardBlock name="Upload" enabled={show.has('upload')} style={{ marginBottom: 14 }}>
        <div className="grid c2" style={{ marginBottom: 14 }}>
          <UploadDropZone />
        </div>
      </DashboardBlock>

      <DashboardBlock name="Pipeline right now" enabled={show.has('pipeline')} style={{ marginBottom: 14 }}>
        <PipelineTracker canReview={canReview} canMonitor={canMonitor} />
      </DashboardBlock>

      {error ? (
        <ErrorState title="Dashboard unavailable" description={error} onRetry={() => { setError(null); setReloadKey((key) => key + 1); }} />
      ) : !documents ? (
        <LoadingState title="Loading dashboard" description="Fetching documents and workflow status." />
      ) : (
        <div className="grid c2">
          <DashboardBlock name="Needs your attention" enabled={show.has('attention')}>
            <AttentionList documents={documents} canReview={canReview} />
          </DashboardBlock>
          <DashboardBlock name="Documents per day" enabled={show.has('documentsPerDay')}>
            <DocumentsPerDayChart useServer={canAnalyze} localCounts={countDocumentsPerDay(documents)} />
          </DashboardBlock>
        </div>
      )}
    </>
  );
}
