import {
  serverClient,
  type ActionOutput,
  getInitialData,
} from 'oc-server/client';
import { on, type Handle } from '@remix-run/component';
import styles from './styles.module.css';
import logo from '../public/logo.png';

type FunFact = ActionOutput<'funFact'>;
type PendingAction = 'funFact' | 'brokenFact' | null;

export default function App(handle: Handle) {
  // This comes from the entry.server.ts handler return value
  const { name, year } = getInitialData();
  let fact: FunFact | null = null;
  let error = '';
  let pending: PendingAction = null;

  const getFunFact = async () => {
    pending = 'funFact';
    error = '';
    handle.update();
    try {
      // Call the server action with type safety
      fact = await serverClient.funFact({ year });
    } catch (err) {
      fact = null;
      error = err instanceof Error ? err.message : String(err);
    } finally {
      pending = null;
      handle.update();
    }
  };

  // Every action can fail. This one exists to prove it: the ServerError thrown
  // on the server is caught here and rendered in the alert region.
  const getBrokenFact = async () => {
    pending = 'brokenFact';
    fact = null;
    error = '';
    handle.update();
    try {
      await serverClient.brokenFact();
    } catch (err) {
      error = err instanceof Error ? err.message : String(err);
    } finally {
      pending = null;
      handle.update();
    }
  };

  return () => (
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
          mix={[on<HTMLButtonElement>('click', getFunFact)]}
          disabled={pending !== null}
        >
          {pending === 'funFact' ? 'Loading…' : 'Fun year fact'}
        </button>
        <button
          className={styles.buttonSecondary}
          type="button"
          mix={[on<HTMLButtonElement>('click', getBrokenFact)]}
          disabled={pending !== null}
        >
          {pending === 'brokenFact' ? 'Failing…' : 'Broken fact'}
        </button>
      </div>
    </div>
  );
}
