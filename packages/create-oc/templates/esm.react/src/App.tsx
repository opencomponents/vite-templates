import { useState } from 'react';
import {
  serverClient,
  type InitialData,
  type ActionOutput,
} from 'oc-server/client';
import styles from './styles.module.css';
import logo from '../public/logo.png';

type FunFact = ActionOutput<'funFact'>;
type PendingAction = 'funFact' | 'brokenFact' | null;

const App: React.FC<InitialData> = (props: InitialData) => {
  // These come from the entry.server.ts handler return value
  const { name, year } = props;
  const [fact, setFact] = useState<FunFact | null>(null);
  const [error, setError] = useState('');
  const [pending, setPending] = useState<PendingAction>(null);

  const getFunFact = async () => {
    setPending('funFact');
    setError('');
    try {
      // Call the server action with type safety
      setFact(await serverClient.funFact({ year }));
    } catch (err) {
      setFact(null);
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setPending(null);
    }
  };

  // Every action can fail. This one exists to prove it: the ServerError thrown
  // on the server is caught here and rendered in the alert region.
  const getBrokenFact = async () => {
    setPending('brokenFact');
    setFact(null);
    setError('');
    try {
      await serverClient.brokenFact();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setPending(null);
    }
  };

  return (
    <div className={styles.container}>
      <div className={styles.card}>
        <div className={styles.brand}>
          {/* Static assets are imported from ../public/ */}
          <img
            className={styles.logo}
            width="40"
            height="40"
            src={logo}
            alt="Logo"
          />
          <p className={styles.eyebrow}>OpenComponents · Vite</p>
        </div>
        <h1 className={styles.title}>
          Hello, <span className={styles.name}>{name}</span>
        </h1>
        <p className={styles.subtitle}>
          Born in <span className={styles.pill}>{year}</span>
        </p>
        {/* The live regions stay mounted so screen readers announce updates. */}
        <div role="status" aria-live="polite">
          {fact && <div className={styles.fact}>{fact.funFact}</div>}
        </div>
        <div role="alert">
          {error && <div className={styles.error}>{error}</div>}
        </div>
        <button
          className={styles.button}
          type="button"
          onClick={getFunFact}
          disabled={pending !== null}
        >
          {pending === 'funFact' ? 'Loading…' : 'Fun year fact'}
        </button>
        <button
          className={styles.buttonSecondary}
          type="button"
          onClick={getBrokenFact}
          disabled={pending !== null}
        >
          {pending === 'brokenFact' ? 'Failing…' : 'Broken fact'}
        </button>
      </div>
    </div>
  );
};

// Default export is required for OC build process
export default App;
