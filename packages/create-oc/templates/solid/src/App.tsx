import { createSignal, Show } from 'solid-js';
import {
  serverClient,
  type InitialData,
  type ActionOutput,
} from 'oc-server/client';
import styles from './styles.module.css';
import logo from '../public/logo.png';

type FunFact = ActionOutput<'funFact'>;
type PendingAction = 'funFact' | 'brokenFact' | null;

const App = (props: InitialData) => {
  // These come from the server.ts handler return value
  const [fact, setFact] = createSignal<FunFact | null>(null);
  const [error, setError] = createSignal('');
  const [pending, setPending] = createSignal<PendingAction>(null);

  async function getFunFact() {
    setPending('funFact');
    setError('');
    try {
      // Call the server action with type safety
      setFact(await serverClient.funFact({ year: props.year }));
    } catch (err) {
      setFact(null);
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setPending(null);
    }
  }

  // Every action can fail. This one exists to prove it: the ServerError thrown
  // on the server is caught here and rendered in the alert region.
  async function getBrokenFact() {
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
  }

  return (
    <div class={styles.container}>
      <div class={styles.card}>
        <div class={styles.brand}>
          {/* Static assets are imported from ../public/ */}
          <img
            class={styles.logo}
            width="40"
            height="40"
            src={logo}
            alt="Logo"
          />
          <p class={styles.eyebrow}>OpenComponents · Vite</p>
        </div>
        <h1 class={styles.title}>
          Hello, <span class={styles.name}>{props.name}</span>
        </h1>
        <p class={styles.subtitle}>
          Born in <span class={styles.pill}>{props.year}</span>
        </p>
        {/* The live regions stay mounted so screen readers announce updates. */}
        <div role="status" aria-live="polite">
          <Show when={fact()}>
            <div class={styles.fact}>{fact()!.funFact}</div>
          </Show>
        </div>
        <div role="alert">
          <Show when={error()}>
            <div class={styles.error}>{error()}</div>
          </Show>
        </div>
        <button
          class={styles.button}
          type="button"
          onClick={getFunFact}
          disabled={pending() !== null}
        >
          {pending() === 'funFact' ? 'Loading…' : 'Fun year fact'}
        </button>
        <button
          class={styles.buttonSecondary}
          type="button"
          onClick={getBrokenFact}
          disabled={pending() !== null}
        >
          {pending() === 'brokenFact' ? 'Failing…' : 'Broken fact'}
        </button>
      </div>
    </div>
  );
};

export default App;
