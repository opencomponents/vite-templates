import { serverClient } from 'oc-server/client';
import { Elm } from './Main.elm';

export default {
  js: (app) => {
    app.ports.askFunFact.subscribe(async (params) => {
      try {
        const data = await serverClient.funFact(params);
        app.ports.getFunFact.send({ funFact: data.funFact, error: '' });
      } catch (err) {
        app.ports.getFunFact.send({
          funFact: '',
          error: err instanceof Error ? err.message : String(err),
        });
      }
    });
    app.ports.askBrokenFact.subscribe(async () => {
      try {
        // The broken action always rejects; a success would be a demo bug.
        await serverClient.brokenFact();
        app.ports.getBrokenFact.send({
          error: 'brokenFact unexpectedly succeeded',
        });
      } catch (err) {
        app.ports.getBrokenFact.send({
          error: err instanceof Error ? err.message : String(err),
        });
      }
    });
  },
  program: Elm.Main,
};
