/**
 * k1: Home. A greeting, the net worth hero tile, then the tiles chosen in k2 (useHomeConfig) in a
 * two-column grid. Every tile reads one HomeSummary, computed in a single pass (tiles/homeSummary).
 */
import React, { useRef } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Button } from 'react-native-paper';
import { SafeAreaView } from 'react-native-safe-area-context';

import { EmptyAccounts } from '../../components/illustrations';
import { Glyph } from '../../components/Glyph';
import { useTabScrollToTop } from '../../components/useTabScrollToTop';
import { useHomeConfig, visibleSections } from '../../data';
import { formatDateLong, formatDateShort } from '../../lib/format';
import { t } from '../../lib/i18n';
import { useDbQuery, useNow, useProfile, useServices } from '../../services';
import { useTheme } from '../../theme';
import { useGo } from '../useGo';
import { homeCopy as c } from './copy';
import { BudgetAlerts } from './tiles/BudgetAlerts';
import { useHomeSummaryQuery } from './tiles/homeSummary';
import { NetWorthTile } from './tiles/NetWorthTile';
import { GRID_EDGE, TILE_GAP, TileGrid } from './tiles/TileGrid';

export default function K1_Home(): React.JSX.Element {
  const { colors, typography, spacing } = useTheme();
  const { go } = useGo();
  const scrollRef = useRef<ScrollView>(null);
  useTabScrollToTop(scrollRef);
  const config = useHomeConfig((s) => s.config);
  const services = useServices();
  const now = useNow();
  const sample = services.isSample();
  const summary = useHomeSummaryQuery();
  const navDay = useDbQuery(async (db) => {
    const days = (await db.holdings.list()).map((h) => h.lastNavDate).filter((d): d is string => !!d);
    return days.length ? days.sort().pop() ?? null : null;
  }).data;
  // A brand new notebook: no accounts and no entries yet. Offer the first step instead of a page of zeros.
  const counts = useDbQuery(async (db) => ({ accounts: (await db.accounts.list()).length, entries: (await db.entries.list()).length })).data;
  const isNew = !!counts && counts.accounts === 0 && counts.entries === 0;
  const hour = new Date(now).getHours();
  const profile = useProfile();
  const salute = t(hour < 12 ? 'homeLive.morning' : hour < 17 ? 'homeLive.afternoon' : 'homeLive.evening');
  const hello = profile.firstName ? t('homeLive.greetingName', { greeting: salute, name: profile.firstName }) : salute;
  const privacy = sample || !navDay ? (sample ? c.privacy : t('homeLive.privacyPlain')) : t('homeLive.privacyNav', { date: formatDateShort(navDay + 'T12:00:00') });
  const arrange = () => go('k2');

  return (
    <SafeAreaView testID="screen-k1" edges={['top', 'left', 'right']} style={{ flex: 1, backgroundColor: colors.surface }}>
      <ScrollView ref={scrollRef} contentContainerStyle={{ paddingHorizontal: GRID_EDGE, paddingTop: 4, paddingBottom: 96 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 52, paddingHorizontal: 8 }}>
          <View>
            <Text style={[typography.bodySmall, { color: colors.onSurfaceVariant }]}>{sample ? c.today : formatDateLong(now)}</Text>
            <Text style={[typography.bodyLarge, { fontSize: 17, fontWeight: '600', color: colors.onSurface }]}>{sample && !profile.custom ? c.greeting : hello}</Text>
          </View>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
            <Pressable
              testID="ask-pill"
              accessibilityRole="button"
              accessibilityLabel={t('homeUi.askBacchat')}
              onPress={() => go('k18')}
              style={{ minHeight: spacing.touchTarget, justifyContent: 'center' }}
            >
              <View
                style={{
                  height: 36,
                  paddingLeft: 10,
                  paddingRight: 14,
                  borderRadius: 18,
                  borderWidth: 1,
                  borderColor: colors.outline,
                  flexDirection: 'row',
                  alignItems: 'center',
                  gap: 6,
                }}
              >
                <Glyph name="auto_awesome" size={18} color={colors.primary} />
                <Text style={[typography.labelLarge, { color: colors.primary }]}>{c.ask}</Text>
              </View>
            </Pressable>
            <View
              accessibilityLabel={t('homeUi.profile')}
              style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primaryContainer, alignItems: 'center', justifyContent: 'center' }}
            >
              <Text style={[typography.labelLarge, { color: colors.onPrimaryContainer }]}>{profile.initial || t('homeLive.initialFallback')}</Text>
            </View>
          </View>
        </View>

        <View style={{ marginTop: 6 }}>
          <NetWorthTile data={summary.data ?? null} onPress={() => go('k10')} onLongPress={arrange} />
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: 10, paddingHorizontal: 8 }}>
          <Glyph name="lock" size={14} color={colors.onSurfaceVariant} />
          <Text style={[typography.bodySmall, { color: colors.onSurfaceVariant }]}>{privacy}</Text>
        </View>
        {sample ? (
          <Pressable
            testID="sample-note"
            accessibilityRole="link"
            accessibilityLabel={t('homeUi.sampleNote')}
            onPress={() => go('k24')}
            style={{ minHeight: spacing.touchTarget, justifyContent: 'center' }}
          >
            <Text style={[typography.bodySmall, { color: colors.primary }]}>{t('homeUi.sampleNote')}</Text>
          </Pressable>
        ) : null}

        {isNew ? (
          <View testID="home-start" style={{ marginTop: 20, paddingTop: 16, borderTopWidth: 1, borderTopColor: colors.outlineVariant }}>
            <EmptyAccounts height={120} />
            <Text style={[typography.titleMedium, { color: colors.onSurface, marginTop: 14 }]}>{t('homeUi.startTitle')}</Text>
            <Text style={[typography.bodyMedium, { color: colors.onSurfaceVariant, marginTop: 4 }]}>{t('homeUi.startBody')}</Text>
            <View style={{ flexDirection: 'row', gap: 10, marginTop: 14, flexWrap: 'wrap' }}>
              <Button testID="home-add-account" mode="contained-tonal" icon="plus" onPress={() => go('k11')} contentStyle={{ height: 48 }}>
                {t('youUi.addAccount')}
              </Button>
              <Button testID="home-add-entry" mode="outlined" onPress={() => go('k5')} contentStyle={{ height: 48 }}>
                {t('moneyUi.addFirst')}
              </Button>
            </View>
          </View>
        ) : null}
        <View style={{ marginTop: TILE_GAP, gap: TILE_GAP }}>
          <BudgetAlerts />
          <TileGrid ids={visibleSections(config)} data={summary.data ?? null} go={go} arrange={arrange} />
        </View>
      </ScrollView>
      <Pressable
        testID="fab-add"
        accessibilityRole="button"
        accessibilityLabel={c.addEntry}
        onPress={() => go('k5')}
        style={{
          position: 'absolute',
          right: 16,
          bottom: 16,
          width: 56,
          height: 56,
          borderRadius: 16,
          backgroundColor: colors.primaryContainer,
          alignItems: 'center',
          justifyContent: 'center',
          elevation: 3,
        }}
      >
        <Glyph name="add" size={26} color={colors.onPrimaryContainer} />
      </Pressable>
    </SafeAreaView>
  );
}
