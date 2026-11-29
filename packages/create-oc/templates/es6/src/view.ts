import { InitialData, serverClient, getSettings } from 'oc-server/client';
import styles from './styles.module.css';
import logo from '../public/logo.png';

const onRender = (cb: (element: HTMLElement) => void) => {
  const isBrowser = typeof window !== 'undefined';
  if (isBrowser) {
    const { id } = getSettings();
    window.oc.events.on('oc:rendered', (e, data) => {
      if (String(data.id) === id) {
        cb(data.element);
      }
    });
  }
};

const errorMessage = (err: unknown) =>
  err instanceof Error ? err.message : String(err);

export default ({ name, year }: InitialData) => {
  onRender((element) => {
    const funFactButton = element.querySelector(
      `.${styles.button}`
    ) as HTMLButtonElement;
    const brokenFactButton = element.querySelector(
      `.${styles.buttonSecondary}`
    ) as HTMLButtonElement;
    const factRegion = element.querySelector('#fun-year-fact') as HTMLElement;
    const errorRegion = element.querySelector('#fact-error') as HTMLElement;

    // Clear the previous outcome before every request so the live regions only
    // announce the result that is current.
    const reset = () => {
      factRegion.className = '';
      factRegion.textContent = '';
      errorRegion.className = '';
      errorRegion.textContent = '';
    };
    const setDisabled = (disabled: boolean) => {
      funFactButton.disabled = disabled;
      brokenFactButton.disabled = disabled;
    };

    funFactButton.addEventListener('click', async () => {
      reset();
      setDisabled(true);
      funFactButton.textContent = 'Loading…';
      try {
        // Call the server action
        const { funFact } = await serverClient.funFact({ year });
        factRegion.className = styles.fact;
        factRegion.textContent = funFact;
      } catch (err) {
        errorRegion.className = styles.error;
        errorRegion.textContent = errorMessage(err);
      } finally {
        setDisabled(false);
        funFactButton.textContent = 'Fun year fact';
      }
    });

    // Every action can fail. This one exists to prove it: the ServerError
    // thrown on the server is shown in the alert region.
    brokenFactButton.addEventListener('click', async () => {
      reset();
      setDisabled(true);
      brokenFactButton.textContent = 'Failing…';
      try {
        await serverClient.brokenFact();
      } catch (err) {
        errorRegion.className = styles.error;
        errorRegion.textContent = errorMessage(err);
      } finally {
        setDisabled(false);
        brokenFactButton.textContent = 'Broken fact';
      }
    });
  });

  return /* html */ `
    <div class="${styles.container}">
      <div class="${styles.card}">
        <div class="${styles.brand}">
          <img class="${styles.logo}" width="40" height="40" src="${logo}" alt="Logo" />
          <p class="${styles.eyebrow}">OpenComponents · Vite</p>
        </div>
        <h1 class="${styles.title}">Hello, <span class="${styles.name}">${name}</span></h1>
        <p class="${styles.subtitle}">Born in <span class="${styles.pill}">${year}</span></p>
        <div id="fun-year-fact" role="status" aria-live="polite"></div>
        <div id="fact-error" role="alert"></div>
        <button class="${styles.button}" type="button">
          Fun year fact
        </button>
        <button class="${styles.buttonSecondary}" type="button">
          Broken fact
        </button>
      </div>
    </div>
  `;
};
