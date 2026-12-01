import { Link } from 'react-router-dom';
import { AppRoutes } from '@/app/routing/RouteConstants';

type UnderDevelopmentProps = {
  /** Page heading, e.g. "Integrations". */
  title: string;
  /** Subtitle under the heading. */
  subtitle: string;
  /** Feature name used in the message, e.g. "Integrations are" / "Monitoring is". */
  feature: string;
  /** What will be available later, e.g. "Live processing health". */
  upcoming: string;
};

/** Honest placeholder for modules that have no real data yet (instead of showing sample numbers). */
export function UnderDevelopment({ title, subtitle, feature, upcoming }: UnderDevelopmentProps) {
  return (
    <>
      <div className="ph">
        <div>
          <h1>{title}</h1>
          <p className="sub">{subtitle}</p>
        </div>
      </div>
      <div className="card" role="status" style={{ padding: 24, textAlign: 'center', maxWidth: 760 }}>
        <h2>{feature} currently under development</h2>
        <p className="muted">{upcoming} will be available in a future release.</p>
        <p style={{ marginTop: 12 }}><Link to={AppRoutes.dashboard}>Return to dashboard</Link></p>
      </div>
    </>
  );
}
