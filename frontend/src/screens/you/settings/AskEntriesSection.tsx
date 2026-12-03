/**
 * k24 (AI group): "Let Ask read entries and notes". Off by default, so Ask sees totals only. When
 * on, the advisor may call find_entries for single entries with their notes.
 */
import React from 'react';
import { Switch, Text, View } from 'react-native';

import { useAiPreferences } from '../../../lib/ai';
import { t } from '../../../lib/i18n';
import { useTheme } from '../../../theme';
import { YouRow } from '../parts/YouRow';

export function AskEntriesSection(): React.JSX.Element {
  const { colors, typography } = useTheme();
  const on = useAiPreferences((s) => s.aiAskEntries);
  const setOn = useAiPreferences((s) => s.setAskEntries);
  const title = t('aiUi.entriesTitle');
  return (
    <View testID="settings-ask-entries" style={{ paddingTop: 8 }}>
      <YouRow
        testID="settings-row-ask-entries"
        icon="receipt_long"
        title={title}
        subtitle={on ? t('aiUi.entriesOn') : t('aiUi.entriesOff')}
        trailing={<Switch testID="settings-switch-ask-entries" value={on} onValueChange={setOn} accessibilityLabel={title} />}
      />
      <Text testID="ask-entries-disclosure" style={[typography.bodySmall, { color: colors.onSurfaceVariant, paddingTop: 4 }]}>
        {t('aiUi.entriesDisclosure')}
      </Text>
    </View>
  );
}
