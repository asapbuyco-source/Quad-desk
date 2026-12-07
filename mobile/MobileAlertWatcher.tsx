import React, { useEffect } from 'react';
import { checkAlerts, readAlerts } from './alerts';

/**
 * Global app-level alert watcher. Mounted once in MobileApp so alerts keep
 * checking while the user is on any tab. Runs while the app is in the foreground;
 * this is not a 24/7 server-side alert service.
 */
const MobileAlertWatcher: React.FC = () => {
  useEffect(() => {
    let running = false;
    let alive = true;

    const run = async () => {
      if (!alive || running) return;
      const alerts = readAlerts();
      if (!alerts.some(alert => !alert.triggeredAt)) return;
      running = true;
      try {
        await checkAlerts(alerts);
      } catch {
        /* the next interval retries */
      } finally {
        running = false;
      }
    };

    run();
    const id = window.setInterval(run, 20000);
    return () => {
      alive = false;
      window.clearInterval(id);
    };
  }, []);

  return null;
};

export default MobileAlertWatcher;
