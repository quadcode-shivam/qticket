import type { Session } from '@supabase/supabase-js';
import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Animated, BackHandler, Image, Pressable, RefreshControl, ScrollView, StatusBar as NativeStatusBar, StyleSheet, Text, View } from 'react-native';
import { gateStats, isNetworkError, myAssignments, scanHistory, type Assignment, type LogRow } from './src/gate';
import Login from './src/Login';
import Scanner from './src/Scanner';
import { supabase } from './src/supabase';
import { Body, Button, Card, colors, Muted, Picture, Title } from './src/ui';

type Screen = 'home' | 'events' | 'scan' | 'history';
const when = (iso: string) => new Date(iso).toLocaleString();

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [notice, setNotice] = useState('');

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => setSession(data.session));
    const { data } = supabase.auth.onAuthStateChange((_event, s) => setSession(s));
    return () => data.subscription.unsubscribe();
  }, []);

  return (
    <View style={s.root}>
      <StatusBar style="dark" />
      {session === undefined ? (
        <View style={s.splash}><Picture name="logo" size={120} /><Title>QTicket</Title><ActivityIndicator color={colors.red} /></View>
      ) : session ? (
        <Gate userId={session.user.id} onDenied={async (m) => { setNotice(m); await supabase.auth.signOut(); }} />
      ) : (
        <ScrollView contentContainerStyle={s.page} keyboardShouldPersistTaps="handled"><Login message={notice} /></ScrollView>
      )}
    </View>
  );
}

/** Everything after sign-in. Only active gate staff get past the profile check. */
function Gate({ userId, onDenied }: { userId: string; onDenied: (message: string) => void }) {
  const [screen, setScreen] = useState<Screen>('home');
  const [name, setName] = useState<string>();
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [current, setCurrent] = useState<Assignment>();
  const [stats, setStats] = useState<{ sold: number; checked_in: number }>();
  const [history, setHistory] = useState<LogRow[]>([]);
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);
  const eventId = current?.events.id;

  const load = useCallback(async () => {
    setBusy(true);
    try {
      const { data: profile, error } = await supabase.from('profiles').select('full_name, role, disabled').eq('id', userId).single();
      if (error) throw error;
      if (profile.role !== 'staff' || profile.disabled) return onDenied('This account is not active gate staff.');
      setName(profile.full_name);
      const list = await myAssignments();
      setAssignments(list);
      const selected = list.find((a) => a.events.id === eventId) ?? list[0];
      setCurrent(selected);
      if (selected) {
        setStats(await gateStats(selected.events.id));
        setHistory(await scanHistory(selected.events.id));
      }
      setProblem('');
    } catch (e) {
      const message = (e as { message?: string }).message ?? '';
      setProblem(isNetworkError(message) ? 'No internet. Tickets cannot be checked until you are back online.' : message);
    } finally {
      setBusy(false);
    }
  }, [userId, eventId]);

  useEffect(() => { load(); }, [load, screen]);

  // Android back button returns to the dashboard instead of closing the app
  useEffect(() => {
    const sub = BackHandler.addEventListener('hardwareBackPress', () => { if (screen === 'home') return false; setScreen('home'); return true; });
    return () => sub.remove();
  }, [screen]);

  if (screen === 'scan' && eventId) return <View style={s.page}><Scanner eventId={eventId} onDone={() => setScreen('home')} /></View>;

  return (
    <View style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={s.page} refreshControl={<RefreshControl refreshing={busy} onRefresh={load} tintColor={colors.red} />}>
        {!!problem && <Card><Picture name="offline" size={90} /><Body>{problem}</Body><Button title="Retry" onPress={load} /></Card>}

        {screen === 'home' && (name === undefined ? (!problem && <ActivityIndicator color={colors.red} />) : (
          <>
            <Muted>Signed in as</Muted><Title>{name}</Title>
            {current ? (
              <>
                <Card>
                  <Title>{current.events.title}</Title>
                  <Muted>{when(current.events.starts_at)} · {current.events.venue} · {current.gate}</Muted>
                  {current.events.status === 'cancelled' && <Text style={{ color: '#d61f47' }}>This event is cancelled.</Text>}
                </Card>
                <Card>
                  <Muted>Checked in</Muted>
                  <Title>{stats ? `${stats.checked_in} of ${stats.sold} sold` : '—'}</Title>
                  <View style={s.bar}><View style={[s.fill, { width: `${stats?.sold ? (stats.checked_in / stats.sold) * 100 : 0}%` }]} /></View>
                </Card>
                <Button title="Scan ticket" icon={require('./assets/tab-scan.png')} disabled={current.events.status !== 'live'} onPress={() => setScreen('scan')} />
                <Button title="Change event" icon={require('./assets/tab-change.png')} secondary onPress={() => setScreen('events')} />
              </>
            ) : <Card><Picture name="empty" size={110} /><Body>No event is assigned to you yet.</Body></Card>}
            <Button title="Log out" icon={require('./assets/tab-logout.png')} secondary onPress={() => supabase.auth.signOut()} />
          </>
        ))}

        {screen === 'events' && (
          <>
            <Title>Choose event</Title>
            {assignments.map((a) => (
              <Pressable key={a.events.id} accessibilityRole="button" onPress={() => { setCurrent(a); setStats(undefined); setScreen('home'); }}>
                <Card><Body>{a.events.title}{a.events.id === eventId ? '  (selected)' : ''}</Body><Muted>{when(a.events.starts_at)} · {a.gate} · {a.events.status}</Muted></Card>
              </Pressable>
            ))}
          </>
        )}

        {screen === 'history' && (
          <>
            <Title>Scan history</Title>
            <Muted>Your last 100 scans for this event.</Muted>
            {history.map((h) => (
              <Card key={h.id}>
                <Text style={{ color: h.result === 'valid' ? colors.green : h.result === 'already_used' ? colors.amber : '#d61f47', fontWeight: '700' }}>{h.result.replace('_', ' ').toUpperCase()}</Text>
                <Muted>{when(h.scanned_at)}</Muted>
              </Card>
            ))}
            {!history.length && <Muted>No scans yet.</Muted>}
          </>
        )}
      </ScrollView>
      <TabBar screen={screen} canScan={current?.events.status === 'live'} onPick={setScreen} />
    </View>
  );
}

const tabIcons = { home: require('./assets/tab-home.png'), scan: require('./assets/tab-scan.png'), history: require('./assets/tab-history.png') };

/** Floating bottom bar: the highlight glides between Home and History, Scan is the raised button in the middle. */
function TabBar({ screen, canScan, onPick }: { screen: Screen; canScan: boolean; onPick: (s: Screen) => void }) {
  const [width, setWidth] = useState(0);
  const at = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(at, { toValue: screen === 'history' ? 2 : 0, useNativeDriver: true, bounciness: 8 }).start();
  }, [screen, at]);
  const slot = width / 3;
  return (
    <View style={s.tabs} onLayout={(e) => setWidth(e.nativeEvent.layout.width - 16)}>
      {width > 0 && screen !== 'events' && <Animated.View style={[s.pill, { width: slot, transform: [{ translateX: Animated.multiply(at, slot) }] }]} />}
      {([['home', 'Home'], ['scan', 'Scan'], ['history', 'History']] as const).map(([key, label]) => (
        <Pressable key={key} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{ selected: screen === key, disabled: key === 'scan' && !canScan }}
          disabled={key === 'scan' && !canScan} onPress={() => onPick(key)} style={({ pressed }) => [s.tab, pressed && { transform: [{ scale: 0.94 }] }]}>
          {key === 'scan'
            ? <View style={[s.fab, !canScan && { backgroundColor: '#9a9aa2' }]}><Image source={tabIcons.scan} style={{ width: 30, height: 30 }} /></View>
            : <Image source={tabIcons[key]} style={{ width: 22, height: 22, tintColor: screen === key ? '#fff' : colors.muted }} />}
          <Text style={{ color: screen === key ? '#fff' : colors.muted, fontSize: 11, fontWeight: '700' }}>{label}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg, paddingTop: NativeStatusBar.currentHeight ?? 24, paddingBottom: 24 },
  page: { flexGrow: 1, padding: 20, gap: 14 },
  splash: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 },
  bar: { height: 8, borderRadius: 8, backgroundColor: '#e4e4e8' },
  fill: { height: 8, borderRadius: 8, backgroundColor: colors.red },
  tabs: { flexDirection: 'row', marginHorizontal: 12, paddingHorizontal: 8, paddingVertical: 6, borderRadius: 34, backgroundColor: colors.ink, elevation: 12 },
  pill: { position: 'absolute', left: 8, top: 6, bottom: 6, borderRadius: 24, backgroundColor: 'rgba(255,255,255,0.12)' },
  tab: { flex: 1, minHeight: 56, alignItems: 'center', justifyContent: 'center', gap: 3 },
  fab: { width: 66, height: 66, borderRadius: 33, marginTop: -34, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.red, borderWidth: 5, borderColor: '#ffe4ea' },
});
