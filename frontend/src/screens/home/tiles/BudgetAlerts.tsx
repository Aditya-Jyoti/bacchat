/**
 * Overspending alerts on Home: inline in the caution container with a reason and a next step
 * ("Raise to Rs 7,000" / "Okay"). Never a modal, never red. Moved here from the old Insight
 * section when Home became a tile grid; shown full width above the tiles while any are open.
 */
import React, { useEffect, useRef } from 'react';
import { Text, View } from 'react-native';

import { Banner } from '../../../components/Banner';
import { takeBudgetAlerts } from '../../../data/db/queries';
import { formatRupees } from '../../../lib/format';
import { t } from '../../../lib/i18n';
import { useNow, useWriters } from '../../../services';
import { useTheme } from '../../../theme';
import { useLookups } from '../../money/parts/live';
import { useBudgetAlerts } from '../alertsStore';
import { alertCopy } from '../liveData';

type Alert = ReturnType<typeof useBudgetAlerts.getState>['alerts'][number];

function AlertBanner({ alert }: { alert: Alert }): React.JSX.Element {
  const { colors, typography } = useTheme();
  const db = useWriters();
  const lookups = useLookups();
  const name = lookups.data?.cats.get(alert.categoryId)?.name ?? t('moneyLive.noCategory');
  const done = (): void => useBudgetAlerts.getState().dismiss(alert.categoryId, alert.month);
  const raise = (): void => {
    void db.budgets.list().then(async (all) => {
      const b = all.find((x) => x.categoryId === alert.categoryId);
      if (b) await db.budgets.put({ ...b, monthlyPaise: alert.raiseToPaise });
      done();
    });
  };
  const link = [typography.labelLarge, { color: colors.onCaution, fontWeight: '700' as const }];
  return (
    <Banner variant="caution" testID={`alert-${alert.categoryId}`}>
      {`${alertCopy(alert, name)} ${t('homeLive.alertTip')}\n`}
      <Text testID={`alert-raise-${alert.categoryId}`} accessibilityRole="button" onPress={raise} style={link}>
        {t('homeLive.raiseTo', { amount: formatRupees(alert.raiseToPaise) })}
      </Text>
      {'   '}
      <Text testID={`alert-okay-${alert.categoryId}`} accessibilityRole="button" onPress={done} style={link}>
        {t('homeLive.okay')}
      </Text>
    </Banner>
  );
}

/** Takes any new alerts once per open and lists the ones not yet dismissed. */
export function BudgetAlerts(): React.JSX.Element | null {
  const db = useWriters();
  const now = useNow();
  const alerts = useBudgetAlerts((s) => s.alerts);
  const asked = useRef(false);
  useEffect(() => {
    if (asked.current) return;
    asked.current = true;
    let live = true;
    void takeBudgetAlerts(db, now).then((fresh) => {
      if (live && fresh.length) useBudgetAlerts.getState().add(fresh);
    });
    return () => {
      live = false;
      asked.current = false;
    };
  }, [db, now]);
  if (alerts.length === 0) return null;
  return (
    <View style={{ gap: 10 }}>
      {alerts.map((a) => (
        <AlertBanner key={`${a.categoryId}-${a.month}`} alert={a} />
      ))}
    </View>
  );
}
